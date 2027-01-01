package il.biunav.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * Shows the app from the APK's own files at https://biunav.local/ (a made-up address that never
 * reaches the network), and answers /api/* from the public shuttle site.
 */
public class MainActivity extends Activity {
    private static final String HOST = "biunav.local", SOURCE = "https://biu.tracer.co.il/api/";
    private static final List<String> API = Arrays.asList("live", "stations", "messages");
    private static final String PARKING = "https://webcounter.ipi.co.il:8080/api/Facility/GetFacilityCounters/34FC30E8-2357-4AEA-8B7A-D399713245E4";
    private static final int ASK_LOCATION = 1;
    private WebView web;
    private GeolocationPermissions.Callback pending;
    private String pendingOrigin;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try { if (android.net.http.HttpResponseCache.getInstalled() == null) android.net.http.HttpResponseCache.install(new java.io.File(getCacheDir(), "http"), 60L << 20); } catch (IOException e) { /* works without */ }
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);      // the spoken directions are recordings inside the app
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath() == null || u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1);
                if (path.startsWith("net/")) return net(path.substring(4), u);
                if (path.equals("api/forget")) return forget();
                if (path.startsWith("api/awake/")) return awake(path.endsWith("/1"));
                return path.equals("api/parking") ? parking() : path.startsWith("api/") ? api(path.substring(4)) : asset(path);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                Uri u = Uri.parse(url);
                if (HOST.equals(u.getHost())) return false;
                if ("https".equals(u.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (android.content.ActivityNotFoundException e) { /* no browser */ }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!HOST.equals(Uri.parse(origin).getHost())) { cb.invoke(origin, false, false); return; }
                if (hasLocation()) { cb.invoke(origin, true, false); return; }
                pending = cb; pendingOrigin = origin;
                requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, ASK_LOCATION);
            }
        });
        if (state == null) web.loadUrl("https://" + HOST + "/"); else web.restoreState(state);
    }

    private boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }
    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == ASK_LOCATION && pending != null) { pending.invoke(pendingOrigin, hasLocation(), false); pending = null; }
    }

    /**
     * Map tiles, roads and addresses for the country, from services that need no key. They ask callers to name themselves, to keep what they
     * already have (the HTTP cache below follows their cache headers) and, for addresses, to ask at most once a second.
     */
    private static final String AGENT = "biu-nav/3.7 (il.biunav.app; Android; non-commercial academic project; +https://github.com/popshark1/biu-nav)";
    private static final String[] ROADS = { "https://routing.openstreetmap.de/routed-car/", "https://router.project-osrm.org/" };
    private static long lastAddress;
    private static WebResourceResponse net(String path, Uri u) {
        if (path.matches("tile/\\d{1,2}/\\d{1,7}/\\d{1,7}\\.png")) return pass("https://tile.openstreetmap.org/" + path.substring(5), "image/png");
        if (path.matches("names/\\d{1,5}/\\d{1,5}")) return pass("https://vector.openstreetmap.org/shortbread_v1/14/" + path.substring(6) + ".mvt", "application/octet-stream");
        if (path.matches("osrm/foot/[0-9.,;\\-]{10,80}")) return pass("https://routing.openstreetmap.de/routed-foot/route/v1/driving/" + path.substring(10) + "?overview=full&geometries=polyline&steps=false", "application/json");
        if (path.matches("osrm/(route|table)/[0-9.,;\\-]{10,260}")) {
            boolean route = path.startsWith("osrm/route/"); String p = path.substring(11), q = route ? "?overview=false&steps=true&geometries=polyline&alternatives=" + (p.indexOf(';') == p.lastIndexOf(';') ? "3" : "false") : "?sources=0&annotations=duration"; WebResourceResponse r = null;
            for (String s : ROADS) { r = pass(s + (route ? "route" : "table") + "/v1/driving/" + p + q, "application/json"); if (r.getStatusCode() == 200) return r; }
            return r;
        }
        if (path.equals("news/ynet")) return pass("https://www.ynet.co.il/Integration/StoryRss1854.xml", "application/xml");
        if (path.equals("news/walla")) return pass("https://www.walla.co.il/rss/feed/news/breaking-news", "application/xml");
        if (path.equals("transit")) {
            String a = u.getQueryParameter("fromPlace"), b = u.getQueryParameter("toPlace"), t = u.getQueryParameter("time"), via = u.getQueryParameter("via"); boolean by = "true".equals(u.getQueryParameter("arriveBy")); String xy = "\\d{2}\\.\\d{1,6},\\d{2}\\.\\d{1,6}";
            if (a != null && b != null && t != null && a.matches(xy) && b.matches(xy) && t.matches("\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\dZ")) return pass("https://api.transitous.org/api/v1/plan?fromPlace=" + a + "&toPlace=" + b + "&time=" + t + "&arriveBy=" + by + "&numItineraries=6&detailedTransfers=false" + (via != null && via.matches("il-Israel-MOT_\\d{1,7}") ? "&via=" + via + "&viaMinimumStay=0" : ""), "application/json");
        }
        String q = u.getQueryParameter("q"), lang = u.getQueryParameter("lang");
        if (path.equals("geo") && q != null && q.length() > 1 && q.length() < 200) {
            synchronized (AGENT) { long wait = lastAddress + 1100 - System.currentTimeMillis(); if (wait > 0 && wait < 1200) try { Thread.sleep(wait); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } lastAddress = System.currentTimeMillis(); }
            return pass("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=il,ps&limit=8&accept-language=" + (lang != null && lang.matches("[a-z]{2}") ? lang : "he") + "&q=" + Uri.encode(q), "application/json");
        }
        return answer(404, "Not Found", new ByteArrayInputStream(new byte[0]));
    }
    private static WebResourceResponse pass(String address, String type) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(address).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(20000); c.setRequestProperty("User-Agent", AGENT);
            if (c.getResponseCode() == 200) {
                InputStream in = c.getInputStream(); java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
                in.close(); String keep = c.getHeaderField("Cache-Control");
                return new WebResourceResponse(type, type.startsWith("image") || type.endsWith("octet-stream") ? null : "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", keep == null ? "no-store" : keep), new ByteArrayInputStream(out.toByteArray()));
            }
        } catch (IOException e) { /* the page says that there is no connection */ } finally { if (c != null) c.disconnect(); }
        return answer(502, "Bad Gateway", new ByteArrayInputStream(new byte[0]));
    }

    private WebResourceResponse asset(String path) {
        try {
            String type = path.endsWith(".html") ? "text/html" : path.endsWith(".css") ? "text/css" : path.endsWith(".js") ? "text/javascript" : path.endsWith(".webp") ? "image/webp" : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".bin") ? "application/octet-stream" : "application/json";
            return new WebResourceResponse(type, "utf-8", getAssets().open(path));
        } catch (IOException e) { return answer(404, "Not Found", new ByteArrayInputStream(new byte[0])); }
    }
    /** Car park counters. The operator's server leaves out part of its certificate chain; see ChainTrust. */
    private static ChainTrust trust;
    private static javax.net.ssl.SSLSocketFactory sockets;
    private static synchronized WebResourceResponse parking() {
        String why; HttpURLConnection c = null;
        try {
            if (sockets == null) {
                javax.net.ssl.TrustManagerFactory f = javax.net.ssl.TrustManagerFactory.getInstance(javax.net.ssl.TrustManagerFactory.getDefaultAlgorithm());
                f.init((java.security.KeyStore) null);
                for (javax.net.ssl.TrustManager m : f.getTrustManagers()) if (m instanceof javax.net.ssl.X509TrustManager) { trust = new ChainTrust((javax.net.ssl.X509TrustManager) m); break; }
                javax.net.ssl.SSLContext x = javax.net.ssl.SSLContext.getInstance("TLS"); x.init(null, new javax.net.ssl.TrustManager[] { trust }, null);
                sockets = x.getSocketFactory();
            }
            c = (HttpURLConnection) new URL(PARKING).openConnection();
            ((javax.net.ssl.HttpsURLConnection) c).setSSLSocketFactory(sockets);
            c.setConnectTimeout(10000); c.setReadTimeout(15000);
            c.setRequestProperty("Accept", "application/json"); c.setRequestProperty("User-Agent", "biu-nav (unofficial client)");
            int code = c.getResponseCode();
            if (code == 200) {
                InputStream in = c.getInputStream(); java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
                String s = out.toString("UTF-8").trim();
                if (s.startsWith("[")) return json(200, "OK", s);
                why = "not a list: " + s.substring(0, Math.min(40, s.length()));
            } else why = "HTTP " + code;
        } catch (javax.net.ssl.SSLException e) { why = trust == null || trust.problem.isEmpty() ? e.getClass().getSimpleName() + ": " + e.getMessage() : "certificate " + trust.problem;
        } catch (IOException e) { why = e.getClass().getSimpleName();
        } catch (java.security.GeneralSecurityException e) { why = e.getClass().getSimpleName();
        } finally { if (c != null) c.disconnect(); }
        return json(502, "Bad Gateway", "{\"error\":" + org.json.JSONObject.quote(why) + "}");
    }
    private static WebResourceResponse json(int code, String reason, String s) { return answer(code, reason, new ByteArrayInputStream(s.getBytes(java.nio.charset.StandardCharsets.UTF_8))); }
    /** The screen stays on while the first-person view is open. */
    private WebResourceResponse awake(final boolean on) {
        runOnUiThread(new Runnable() { @Override public void run() { web.setKeepScreenOn(on); } });
        return json(200, "OK", "{}");
    }
    /** Erases what the system kept of earlier answers: addresses, routes and map pictures. */
    private WebResourceResponse forget() {
        android.net.http.HttpResponseCache k = android.net.http.HttpResponseCache.getInstalled();
        try { if (k != null) { k.delete(); android.net.http.HttpResponseCache.install(new java.io.File(getCacheDir(), "http"), 60L << 20); } } catch (IOException e) { /* works without */ }
        runOnUiThread(new Runnable() { @Override public void run() { web.clearCache(true); } });
        return json(200, "OK", "{}");
    }
    private static WebResourceResponse api(String name) {
        if (!API.contains(name)) return answer(404, "Not Found", new ByteArrayInputStream(new byte[0]));
        return read(SOURCE + name);
    }
    private static WebResourceResponse read(String address) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "biu-nav/1.0 (unofficial client)");
            int code = c.getResponseCode();
            if (code == 200) return answer(200, "OK", c.getInputStream());
            c.disconnect();
        } catch (IOException e) { /* offline: the page shows that there is no live data */ }
        return answer(502, "Bad Gateway", new ByteArrayInputStream(new byte[0]));
    }
    private static WebResourceResponse answer(int code, String reason, InputStream body) {
        return new WebResourceResponse("application/json", "utf-8", code, reason, Collections.singletonMap("Cache-Control", "no-store"), body);
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); android.net.http.HttpResponseCache k = android.net.http.HttpResponseCache.getInstalled(); if (k != null) k.flush(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
