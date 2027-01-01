package il.biunav.app;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.security.cert.Certificate;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.HashSet;
import javax.net.ssl.X509TrustManager;

/**
 * For servers that leave out their intermediate certificate. Desktop browsers fetch the missing one from the address written in the
 * server's own certificate; Android does not. This does the same, and then hands the completed chain to the system's own check,
 * which alone decides. Nothing is accepted that the system refuses; the host name is checked by HttpsURLConnection as always.
 */
final class ChainTrust implements X509TrustManager {
    private static final int STEPS = 4, LIMIT = 200000;
    private final X509TrustManager system;
    private final List<X509Certificate> known = Collections.synchronizedList(new ArrayList<X509Certificate>());
    volatile String problem = "";
    ChainTrust(X509TrustManager system) { this.system = system; }

    @Override public void checkClientTrusted(X509Certificate[] c, String t) throws CertificateException { system.checkClientTrusted(c, t); }
    @Override public X509Certificate[] getAcceptedIssuers() { return system.getAcceptedIssuers(); }
    @Override public void checkServerTrusted(X509Certificate[] sent, String type) throws CertificateException {
        problem = "";
        try { system.checkServerTrusted(sent, type); return; } catch (CertificateException first) {
            for (int i = 1; i < sent.length; i++) if (!known.contains(sent[i])) known.add(sent[i]);
            List<X509Certificate> chain = new ArrayList<X509Certificate>(); chain.add(sent[0]);
            StringBuilder log = new StringBuilder();
            if (complete(chain, type, new HashSet<String>(), log)) return;
            X509Certificate c = sent[0]; boolean old = c.getNotAfter().getTime() < System.currentTimeMillis();
            problem = (old ? "expired " : "untrusted, valid to ") + new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(c.getNotAfter())
                + "; sent " + sent.length + "; issuer " + name(c) + log;
            throw first;
        }
    }
    /** Adds issuers to the chain until the system accepts it. */
    private boolean complete(List<X509Certificate> chain, String type, Set<String> asked, StringBuilder log) {
        X509Certificate last = chain.get(chain.size() - 1);
        if (chain.size() > 1) try { system.checkServerTrusted(chain.toArray(new X509Certificate[0]), type); return true; } catch (CertificateException e) { /* go on */ }
        if (chain.size() > STEPS || last.getSubjectX500Principal().equals(last.getIssuerX500Principal())) return false;
        if (climb(chain, type, asked, log)) return true;
        boolean more = false;
        for (String u : issuersOf(last)) if (asked.add(u)) {
            try { for (X509Certificate c : fetch(u)) if (!known.contains(c)) { known.add(c); more = true; } }
            catch (Exception e) { log.append("; ").append(URI.create(u).getHost()).append(' ').append(e.getClass().getSimpleName()); }
        }
        return more && climb(chain, type, asked, log);
    }
    private boolean climb(List<X509Certificate> chain, String type, Set<String> asked, StringBuilder log) {
        X509Certificate last = chain.get(chain.size() - 1);
        for (X509Certificate c : known.toArray(new X509Certificate[0])) {
            if (chain.contains(c) || !c.getSubjectX500Principal().equals(last.getIssuerX500Principal())) continue;
            try { last.verify(c.getPublicKey()); } catch (Exception e) { continue; }
            chain.add(c); if (complete(chain, type, asked, log)) return true; chain.remove(chain.size() - 1);
        }
        return false;
    }
    private static String name(X509Certificate c) { String s = c.getIssuerX500Principal().getName(); int i = s.indexOf("CN="), j = s.indexOf(',', i); return i < 0 ? s : s.substring(i + 3, j < 0 ? s.length() : j); }

    /** The "CA Issuers" addresses in the Authority Information Access extension. */
    static List<String> issuersOf(X509Certificate c) {
        List<String> out = new ArrayList<String>(); byte[] b = c.getExtensionValue("1.3.6.1.5.5.7.1.1"); if (b == null) return out;
        byte[] id = { 6, 8, 0x2b, 6, 1, 5, 5, 7, 0x30, 2, (byte) 0x86 };
        for (int i = 0; i + id.length < b.length; i++) {
            if (!Arrays.equals(id, Arrays.copyOfRange(b, i, i + id.length))) continue;
            int p = i + id.length, n = b[p++] & 255; if (n == 0x81 && p < b.length) n = b[p++] & 255; else if (n > 127) continue;
            if (p + n <= b.length) { String u = new String(b, p, n, java.nio.charset.StandardCharsets.US_ASCII); if (u.startsWith("http://")) out.add(u); }
        }
        return out;
    }
    /** These addresses are plain http by design: a certificate proves itself by its signature. A bare socket, so that the app's ban on http stays in place for everything else. */
    private static List<X509Certificate> fetch(String address) throws Exception {
        URI u = new URI(address); String path = u.getRawPath() == null || u.getRawPath().isEmpty() ? "/" : u.getRawPath(); if (u.getRawQuery() != null) path += "?" + u.getRawQuery();
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(u.getHost(), u.getPort() < 0 ? 80 : u.getPort()), 6000); s.setSoTimeout(6000);
            s.getOutputStream().write(("GET " + path + " HTTP/1.0\r\nHost: " + u.getHost() + "\r\nUser-Agent: biu-nav\r\nConnection: close\r\n\r\n").getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            InputStream in = s.getInputStream(); ByteArrayOutputStream all = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) { all.write(b, 0, n); if (all.size() > LIMIT) throw new java.io.IOException("too long"); }
            byte[] r = all.toByteArray(); int body = -1;
            for (int i = 0; i + 3 < r.length; i++) if (r[i] == 13 && r[i + 1] == 10 && r[i + 2] == 13 && r[i + 3] == 10) { body = i + 4; break; }
            String[] head = new String(r, 0, Math.max(0, Math.min(r.length, 20)), java.nio.charset.StandardCharsets.US_ASCII).split(" ");
            if (body < 0 || head.length < 2 || !head[1].startsWith("200")) throw new java.io.IOException("http");
            List<X509Certificate> out = new ArrayList<X509Certificate>();
            for (Certificate c : CertificateFactory.getInstance("X.509").generateCertificates(new ByteArrayInputStream(r, body, r.length - body))) out.add((X509Certificate) c);   // one certificate, or a .p7c bundle
            return out;
        } finally { s.close(); }
    }
}
