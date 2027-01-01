"""data/ways.txt + the tables below -> public/campus.js, and one self-contained page in dist/."""
import json,re,os,pathlib
R=pathlib.Path(__file__).resolve().parent.parent
# number | lat | lon (1e-6 deg after 32 / 34.8) | name | extra search words. ~ = position estimated by eye. Official points: data/official.txt
B='''100|065462|041011|המרכז הפרה-קליני|
101|065893|040120|מעונות שרמן|מעונות
102|065731|040748|ביראד|BIRAD
103|066554|040443|מעונות גאון|מעונות
104|066209|040737|מעונות וולפסון|מעונות
105|065996|041749|כיתות אקסודוס ע"ש אסרף|כיתות
106|065938|042150|מעונות מוסקוביץ|מעונות
107|065755|042727|בית הסטודנט|אגודת הסטודנטים, חדר כושר, חנות ספרים מכלול, מינימרקט אקדמרקט, סנדלרייה ושכפול מפתחות
108|065972|043277|מעונות סטולמן|מעונות
109|066371|041756|בית הספר לתקשורת, מרכז בס"א|לאוטרמן
110|066408|042652|פארק שאפל|אמפיתיאטרון פארק שאפל
201|066526|040944|מעבדות, ביולוגיה ע"ש פריימן|
202|066685|041475|פיזיקה|מדעים מדויקים
203|066692|042113|פיזיקה ע"ש שטרן|מדעים מדויקים
204|066817|040800|מעבדות ע"ש גונדה|
205|066804|040609|מעבדות, מדעי החיים|
206|067110|041385|ננוטכנולוגיה|ננו טריפלקס
207|066978|042099|כימיה ע"ש קרפל|הפקולטה למדעי החיים
208|067206|040754|חקר הסרטן|
209|067444|040841|מעבדות, טכנולוגיה מתקדמת|רזניק
210|067110|041385|מוזיאון הננו, בתוך בניין 206|מרכז מבקרים
211|067390|041847|מדעים מדויקים, כימיה|לכטר, הפקולטה למדעים מדויקים
212|067704|041851|מדעי החיים|סוויסה
213|068046|041864|מדעי החברה|מקסיקו, הפקולטה למדעי החברה, עבודה סוציאלית, מדעי המדינה, סביבה תכנון וקיימות, סוציולוגיה ואנתרופולוגיה, קרימינולוגיה
214|067663|040839|מעבדות, שוטנשטיין|אנרגיה
215|067874|041106|בית מכונות|אנרגיה קינדרלרר
216|068601|042001|מתמטיקה, אגף התקשוב|מחשבים
217|069158|042025|רשות המחקר, UnBox|
300|066395|043484|שיווק ופיתוח משאבים|
301|066462|043624|מרכז הקונגרסים ע"ש פלדמן|
302|066420|044285|לוגיסטיקה|
303|066811|044298|אחזקה וביטחון|
304|066894|043177|אולמות הרצאה ע"ש פולק|בית כנסת
305|067031|043695|משפטים|הפקולטה למשפטים
306|067708|044323|משפטים, מקרקעין|הפקולטה למשפטים
307|067330|043012|המגדל, לב הקמפוס|מצפה
401|067692|042606|הספרייה המרכזית ע"ש וורצווילר|מערך הספריות
402|068057|043164|הנהלה ע"ש סטולמן|מנהלה
403|068413|043188|שירות לסטודנט, אקדימה|גרוסברג, תכניות ייעודיות
404|068743|043170|שירות לסטודנט ע"ש וולפסון|
405|068508|043753|המדרשה|
407|068639|044820|שירות לסטודנט, ייעוץ|
408|068995|042556|רכש ומכרזים|
409|069291|042679|משאבי אנוש|בית הסגל
410|069096|043619|מדעי היהדות|רפפורט, הפקולטה למדעי היהדות, אמנות יהודית, היסטוריה כללית, לימודי ארץ ישראל וארכיאולוגיה, לימודי המזרח התיכון, לשון עברית ולשונות שמיות, ספרות עם ישראל, תולדות ישראל ויהדות זמננו, תלמוד ותושב"ע, תנ"ך
411|068983|044341|המכון הגבוה לתורה|בית שאול
501|069794|042579|אולם הספורט|סובל
502|070022|043141|כיתות ומשרדים|מדעי המידע, מדור בחינות, יישומי בינה מלאכותית, בית תפילה מוסלמי
503|069838|043760|מדעי המחשב|
504|069789|044395|כלכלה, מנהל עסקים|
505|070455|044486|כיתות אקסודוס ע"ש דהאן|
506|070859|044890|מעונות|
507|071097|044508|כיתות, בית מורשת ישראל ע"ש נגל|
508|071579|043976|כיתות ומשרדים|
509|071835|043985~|דקן הסטודנטים, רב הקמפוס|דיקן
510|071990|044045|מרחב למידה, הקובייה|
604|070290|043832|כיתות, לימודים בין-תחומיים|כץ
605|070341|043499|כיתות, מעבדות מחשב|שטרן
606|070687|043332|מרכז שירות וגיוס|
801|071318|044229~|כיכר שנים עשר השבטים|
802|072000|044705|מעון יום|
901|072566|045965|המרכז לחקר המוח ע"ש גונדה|
902|072835|046353|פסיכולוגיה|
905|073111|045792|חינוך|הפקולטה לחינוך
906|073210|046301~|תשתיות|
1002|073813|046734|מדעי הרוח|פילוסופיה, הפקולטה למדעי הרוח, לימודי אסיה, לימודים קלאסיים, פילוסופיה יהודית, לימודים בין-תחומיים במדעי הרוח
1004|073839|047356|שפות ע"ש קורט|אנגלית כשפה זרה, ספרות משווה, ערבית, תרבות צרפת, תרגום
1005|074005|047640|מוזיקה|
1102|073373|048917|הנדסת מחשבים|הנדסה, הפקולטה להנדסה
1103|073221|049094|הנדסה, טכנולוגיות מידע|הפקולטה להנדסה
1104|073047|049281|הנדסה, אלקטרוניקה|הפקולטה להנדסה
1105|072897|049457|הנדסה, ביו-הנדסה|הפקולטה להנדסה
1300A|072506|050095|מעונות פארק ה-100, מגדל A|מעונות, בית כנסת
1300B|071384|049995|מעונות פארק ה-100, מגדל B|מעונות, מרכז מסחרי, בית תפילה מוסלמי
1401|071622|046688|מרכז וואהל|ווהל
1501|072727|048430|אמפיתיאטרון|פארק דהאן'''
# Hours in minutes: week (Sun-Thu), fri. null = closed; all = always. From the university's transport page, Jan 2027.
H=lambda a,b:[a,b]
G=[('1','שער 1 פיצ\'וטו (רכב בלבד)',['67744468','67784469'],None,None,False),
('2','שער 2, הולכי רגל',['68254480'],'all','all',True),
('5','שער 5 הדקלים',['71854531'],H(390,1080),H(390,780),True),
('10','שער 10 דהאן',['71974826','71934835'],H(390,1200),H(390,840),True),
('15','שער 15 מעונות',['72265029'],'all','all',True),
('20','שער 20 קורט',['73914820','73884832'],H(390,1110),H(390,780),True),
('25','שער 25 הרצוג',['72294417'],H(390,1080),H(390,780),True),
('30','שער 30 גהה',['67334027'],H(390,1260),H(390,780),True),
('40','שער 40 אונו',[],None,None,False)]
P=[('חניון יהודית',72382,47231,'רח\' מקס ואנה ווב, ליד שער 5'),('חניון ספורט',71350,48709,'רח\' מקס ואנה ווב, ליד שער 10'),('חניון וואהל',71250,46199,'מול שער 5'),('חניון הנדסה (מוזיקה)',74493,47372,'רח\' ז\'בוטינסקי, מאחורי בניין 1005')]
def num(n): return [round(32+int(n[:4])/1e5,5),round((34.7 if int(n[4:])>9000 else 34.8)+int(n[4:])/1e5,5)]
ids,nodes,edges={},[],[]
def node(n):
    # 39xx nodes lie west of 34.84
    if n not in ids: ids[n]=len(nodes); nodes.append([round(32+int(n[:4])/1e5,5),round(34.8+int(n[4:])/1e5,5)])
    return ids[n]
seen=set(); kind=0
for l in (R/'data/ways.txt').read_text().splitlines():
    if l.startswith('#') or not l: continue
    if l[0]=='@': kind=['@foot','@steps','@road','@link'].index(l); continue
    n=[node(x) for x in l.split()]
    for a,b in zip(n,n[1:]):
        k=(min(a,b),max(a,b))
        if a!=b and k not in seen: seen.add(k); edges.append([a,b,min(kind,2) if kind<3 else 0])
places=[]
for l in B.splitlines():
    n,la,lo,name,x=l.split('|'); approx=lo.endswith('~'); lo=lo.strip('~')
    places.append(dict(id=n,type='building',num=n,name=name,words=x,lat=round(32+int(la)/1e6,6),lon=round(34.8+int(lo)/1e6,6),approx=approx))
gates=[]
for n,name,nd,w,f,foot in G:
    for x in nd: assert x in ids,(n,x)
    c=nodes[ids[nd[-1]]] if nd else [32.065727,34.844018]
    gates.append(dict(id='g'+n,type='gate',num=n,name=name,lat=c[0],lon=c[1],nodes=[ids[x] for x in nd],week=w,fri=f,foot=foot))
parks=[dict(id='p%d'%i,type='parking',name=a,lat=round(32+b/1e6,6),lon=round(34.8+c/1e6,6),where=d) for i,(a,b,c,d) in enumerate(P)]
stops=[dict(id=s['routeOrder'],name=s['name'],description=s['description'],lat=s['lat'],lon=s['lon'],dropOffOnly='הורדה בלבד' in s['description']) for s in json.loads((R/'src/stations.sample.json').read_text())['stations']]
# One version number, in package.json. It goes to the app, the Android package and the offline cache; changed files need a new one.
V=json.loads((R/'package.json').read_text())['version']; code=sum(int(x)*k for x,k in zip(V.split('.'),(10000,100,1)))
def put(f,pat,new):
    t=(R/f).read_text(); u,n=re.subn(pat,new,t); assert n==1,(f,pat); (R/f).write_text(u)
put('public/sw.js',r"const C = '[^']*'","const C = 'nav-%s'"%V)
put('android/AndroidManifest.xml',r'android:versionCode="\d+" android:versionName="[^"]*"','android:versionCode="%d" android:versionName="%s"'%(code,V))
assert '## %s '%V in (R/'CHANGELOG.md').read_text(),'add version %s to CHANGELOG.md'%V
shelters={}
for l in (R/'data/shelters.txt').read_text().splitlines():
    if l.startswith('#') or not l: continue
    n,k,c,w,r,o,a,t=l.split('|'); a=a.split(',') if a else []; assert n not in shelters and k in ('shelter','room','cover','none') and o in ('','all','part','kids'),l
    assert n in {p['id'] for p in places} and all(x in {p['id'] for p in places} for x in a),l; shelters[n]={x:y for x,y in dict(kind=k,places=int(c or 0),where=w,rooms=r,lock=o,alt=a,note=t).items() if y}
js='// Generated by scripts/build.py. Paths and most positions (c) OpenStreetMap contributors, ODbL 1.0.\nglobalThis.CAMPUS='+json.dumps(dict(version=V,nodes=nodes,edges=edges,buildings=places,gates=gates,parking=parks,stops=stops,shelters=shelters,shapes=json.loads((R/'data/shapes.json').read_text()),around=json.loads((R/'data/around.json').read_text()),town=json.loads((R/'data/town.json').read_text())),ensure_ascii=False,separators=(',',':'))+';\n'
(R/'public/campus.js').write_text(js)
D={}
for l in (R/'data/i18n.txt').read_text().splitlines():
    if not l.strip() or l[0]=='#': continue
    k,*v=[x.strip() for x in l.split(' | ')]; assert len(v)==3 and all(v),l; assert k not in D,l
    for x in v: assert sorted(re.findall(r'\{\d\}',x))==sorted(re.findall(r'\{\d\}',k)),l
    D[k]=v
I="""// Generated by scripts/build.py from data/i18n.txt: key is the Hebrew text; English, Arabic, Amharic.
globalThis.I18N=(()=>{const D=%s,N={en:0,ar:1,am:2};
const STORE='biu-nav.',KEYS=['lang','size','contrast','calm','classes','recent','places','usual','farmode','mode','jam','layers','lots','pace','steps','permit','voice','back'];
try{const s=localStorage;if(!s.getItem(STORE+'v')){for(const k of KEYS){const v=s.getItem(k);if(v!=null){s.setItem(STORE+k,v);s.removeItem(k)}}s.setItem(STORE+'v','1')}}catch{}   // other pages on the same address keep their own data
const has=l=>l==='he'||l in N;let L=null;try{L=JSON.parse(localStorage.getItem(STORE+'lang'))}catch{}
if(!has(L)){L=((globalThis.navigator?.language??'he').slice(0,2)).replace('iw','he');if(!has(L))L='en'}
const lookup=(l,s)=>{if(l==='he'||s==null)return s;const t=String(s).trim(),m=/^תחנה (\\d+)$/.exec(t);if(m)return D['תחנה {0}'][N[l]].replace('{0}',m[1]);return D[t]?.[N[l]]??s};
const translate=(l,s,a)=>{const k=s.reduce((x,q,i)=>x+'{'+(i-1)+'}'+q),e=l==='he'?null:D[k.trim()]?.[N[l]];const t=e==null?k:k.match(/^\\s*/)[0]+e+k.match(/\\s*$/)[0];return t.replace(/\\{(\\d)\\}/g,(_,i)=>a[i]??'')};
return{LANG:L,STORE,D,lookup,translate,T:(s,...a)=>translate(L,s,a)}})();
"""
(R/'public/i18n.js').write_text(I.replace('%%s','@@',1) if False else I.replace('%s',json.dumps(D,ensure_ascii=False,separators=(',',':')),1))
h=(R/'public/index.html').read_text()
for f in ('campus.js','i18n.js','engine.js','street.js','app.js'):
    t='<script src="%s"></script>'%f; assert t in h
    h=h.replace(t,'<script>'+(R/'public'/f).read_text().replace('</script','<\\/script')+'</script>')
h=h.replace('<link rel="stylesheet" href="rubik.css">','<style>'+(R/'public/rubik.css').read_text()+'</style>')
h=re.sub(r'<link rel="(manifest|icon|apple-touch-icon)"[^>]*>|<meta http-equiv="Content-Security-Policy"[^>]*>','',h)
import base64
for n in ('map','area','ground','tree'):
    d='data:image/webp;base64,'+base64.b64encode((R/('public/%s.webp'%n)).read_bytes()).decode(); h=h.replace("'%s.webp'"%n,"'%s'"%d)
# the page that GitHub Pages opens: the same app, with its files in public/
w=(R/'public/index.html').read_text(); a='<title>'; assert w.count(a)==1; w=w.replace('<meta http-equiv','<base href="public/"><meta http-equiv',1).replace('href="manifest.webmanifest"','href="../manifest.webmanifest"'); assert 'base href' in w and '../manifest' in w; (R/'index.html').write_text(w); (R/'.nojekyll').write_text('')
m=json.loads((R/'public/manifest.webmanifest').read_text())
for i in m['icons']: i['src']='public/'+i['src']
(R/'manifest.webmanifest').write_text(json.dumps(m,ensure_ascii=False)+'\n'); k=(R/'public/sw.js').read_text(); z="const AT = '';"; assert z in k; (R/'sw.js').write_text(k.replace(z,"const AT = 'public/';"))
(R/'dist').mkdir(exist_ok=True); (R/'dist/biu-nav.html').write_text(h)
import hashlib
src=sorted([*(R/'public').iterdir(),*(R/'android/src').rglob('*.java')]); seal=hashlib.sha256(b''.join(p.read_bytes() for p in src)).hexdigest(); lock=R/'data/version.lock'
old=lock.read_text().split() if lock.exists() else ['','']
if old[0]==V and old[1]!=seal: raise SystemExit('files changed but the version is still %s: raise it in package.json and CHANGELOG.md'%V)
lock.write_text(V+' '+seal+'\n')
print('version',V,'code',code); print(len(nodes),'nodes',len(edges),'edges',len(places),'buildings',sum(p['approx'] for p in places),'estimated')
