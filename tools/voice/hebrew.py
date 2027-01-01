"""Hand-written pronunciation (IPA) of every Hebrew sentence part the app says. Stress is marked; glottal stops are left out, as the voice has none."""
ONE=['ˈefes','axˈat','ʃtˈajim','ʃalˈoʃ','ˈarba','xamˈeʃ','ʃˈeʃ','ʃˈeva','ʃmˈone','tˈeʃa']
TEEN=['ˈeser','axˈat esrˈe','ʃtˈeim esrˈe','ʃlˈoʃ esrˈe','ˈarba esrˈe','xamˈeʃ esrˈe','ʃˈeʃ esrˈe','ʃvˈa esrˈe','ʃmonˈe esrˈe','tʃˈa esrˈe']
TENS=[0,0,'esrˈim','ʃloʃˈim','arbaˈim','xamiʃˈim','ʃiʃˈim','ʃivˈim','ʃmonˈim','tiʃˈim']
HUND=[0,'mˈea','matˈajim','ʃlˈoʃ meˈot','ˈarba meˈot','xamˈeʃ meˈot','ʃˈeʃ meˈot','ʃvˈa meˈot','ʃmonˈe meˈot','tʃˈa meˈot']
ORD=[0,'riʃonˈa','ʃnijˈa','ʃliʃˈit','reviˈit','xamiʃˈit','ʃiʃˈit','ʃviˈit','ʃminˈit']
def num(n):
    p=[]; n0=n
    if n>=1000: p.append('ˈelef'); n-=1000
    if n>=100: p.append(HUND[n//100]); n%=100
    if n>=20: p.append(TENS[n//10]); n%=10; 
    if n>=10: p.append(TEEN[n-10])
    elif n or not p: p.append(ONE[n])
    if len(p)>1 and (n or n0%100): p[-1]='ve'+p[-1]
    return ' '.join(p)
def metres(n): return ('asarˈa' if n==10 else num(n))+' mˈetrim'
def km(s):
    a,_,b=s.partition('.'); M={'1':'exˈad','2':'ʃnˈajim','3':'ʃloʃˈa','4':'arbaˈa','5':'xamiʃˈa'}
    if s=='1': return 'kilomˈeter'
    if s=='2': return 'ʃnˈei kilomˈetrim'
    return M[a]+(' nekudˈa '+ONE[int(b)] if b else '')+' kilomˈetrim'
W={'מתחילים':'matxilˈim','מחשב מסלול חדש':'mexaʃˈev maslˈul xadˈaʃ','סטית מהמסלול':'satˈita mehamaslˈul','הגעת ליעד':'iɡˈata laˈjaad','עדיין לא נבחר מסלול':'adˈain lˈo nivxˈar maslˈul','היעד שלך':'hajˈaad ʃelxˈa','לנסוע לחניון':'linsˈoa laxanjˈon','הגעת לחניון':'iɡˈata laxanjˈon','ללכת לבניין':'lalˈexet labinjˈan','ללכת לתחנה':'lalˈexet lataxanˈa','החניון מלא':'haxanjˈon malˈe','שימו לב':'sˈimu lˈev','דיווח על חסימה או עומס בדרך':'divˈuax al xasimˈa o ˈomes badˈerex','הנקודה שבחרת':'hanekudˈa ʃebaxˈarta',
'לפנות שמאלה':'lifnˈot smˈola','לפנות ימינה':'lifnˈot jamˈina','פנייה חדה שמאלה':'pnijˈa xadˈa smˈola','פנייה חדה ימינה':'pnijˈa xadˈa jamˈina','לפנות קלות שמאלה':'lifnˈot kalˈot smˈola','לפנות קלות ימינה':'lifnˈot kalˈot jamˈina','לחזור לאחור':'laxzˈor leaxˈor','הגעה ליעד':'haɡaˈa laˈjaad','לעשות פרסה':'laasˈot parsˈa','להישאר משמאל':'lehiʃaˈer mismˈol','להישאר מימין':'lehiʃaˈer mijamˈin','לצאת משמאל':'latsˈet mismˈol','לצאת מימין':'latsˈet mijamˈin','להשתלב בתנועה':'lehiʃtalˈev batnuˈa','הגעה לחניון':'haɡaˈa laxanjˈon','בכיכר':'bakikˈar','חדר':'xˈeder','קו':'kˈav',
'המרכז הפרה-קליני':'hamerkˈaz hapre klˈini','מעונות שרמן':'meonˈot ʃˈerman','ביראד':'bˈirad','מעונות גאון':'meonˈot ɡaˈon','מעונות וולפסון':'meonˈot vˈolfson','כיתות אקסודוס':'kitˈot ˈeksodus','מעונות מוסקוביץ':'meonˈot mˈoskovitʃ','בית הסטודנט':'bˈet hastudˈent','מעונות סטולמן':'meonˈot stˈolman','בית הספר לתקשורת':'bˈet hasˈefer letikʃˈoret','מרכז בס"א':'merkˈaz besˈa','פארק שאפל':'pˈark ʃˈapel','מעבדות':'maabadˈot','ביולוגיה':'biolˈoɡia','פיזיקה':'fˈizika','מדעי החיים':'madaˈei haxajˈim','ננוטכנולוגיה':'nˈano texnolˈoɡia','כימיה':'xˈimia','חקר הסרטן':'xˈeker hasartˈan','טכנולוגיה מתקדמת':'texnolˈoɡia mitkadˈemet','מוזיאון הננו':'muzeˈon hanˈano','מדעים מדויקים':'madaˈim medujakˈim','מדעי החברה':'madaˈei haxevrˈa','שוטנשטיין':'ʃˈotenʃtain','בית מכונות':'bˈet mexonˈot','מתמטיקה':'matemˈatika','אגף התקשוב':'aɡˈaf hatikʃˈuv','רשות המחקר':'raʃˈut hamexkˈar','UnBox':'ˈanboks','שיווק ופיתוח משאבים':'ʃivˈuk ufitˈuax maʃabˈim','מרכז הקונגרסים':'merkˈaz hakonɡrˈesim','לוגיסטיקה':'loɡˈistika','אחזקה וביטחון':'axzakˈa uvitaxˈon','אולמות הרצאה':'ulamˈot hartsaˈa','משפטים':'miʃpatˈim','מקרקעין':'mekarkeˈin','המגדל':'hamiɡdˈal','לב הקמפוס':'lˈev hakˈampus','הספרייה המרכזית':'hasifrijˈa hamerkazˈit','הנהלה':'hanhalˈa','שירות לסטודנט':'ʃerˈut lastudˈent','אקדימה':'akadˈima','המדרשה':'hamidraʃˈa','ייעוץ':'jiˈuts','רכש ומכרזים':'rˈexeʃ umixrazˈim','משאבי אנוש':'maʃabˈei enˈoʃ','מדעי היהדות':'madaˈei hajahadˈut','המכון הגבוה לתורה':'hamaxˈon haɡavˈoa latorˈa','אולם הספורט':'ulˈam haspˈort','כיתות ומשרדים':'kitˈot umisradˈim','מדעי המחשב':'madaˈei hamaxʃˈev','כלכלה':'kalkalˈa','מנהל עסקים':'minhˈal asakˈim','מעונות':'meonˈot','כיתות':'kitˈot','בית מורשת ישראל':'bˈet morˈeʃet israˈel','דקן הסטודנטים':'dekˈan hastudˈentim','רב הקמפוס':'rˈav hakˈampus','מרחב למידה':'merxˈav lemidˈa','הקובייה':'hakubijˈa','לימודים בין-תחומיים':'limudˈim bˈein txumijˈim','מעבדות מחשב':'maabadˈot maxʃˈev','מרכז שירות וגיוס':'merkˈaz ʃerˈut veɡijˈus','כיכר שנים עשר השבטים':'kikˈar ʃnˈeim asˈar haʃvatˈim','מעון יום':'meˈon jˈom','המרכז לחקר המוח':'hamerkˈaz lexˈeker hamˈoax','פסיכולוגיה':'psixolˈoɡia','חינוך':'xinˈux','תשתיות':'taʃtijˈot','מדעי הרוח':'madaˈei harˈuax','שפות':'safˈot','מוזיקה':'mˈuzika','הנדסת מחשבים':'handasˈat maxʃevˈim','הנדסה':'handasˈa','טכנולוגיות מידע':'texnolˈoɡiot meidˈa','אלקטרוניקה':'elektrˈonika','ביו-הנדסה':'bˈio handasˈa','מגדל A':'miɡdˈal ˈej','מגדל B':'miɡdˈal bˈi','מעונות פארק ה-100':'meonˈot pˈark hamˈea','מרכז וואהל':'merkˈaz vˈol','אמפיתיאטרון':'amfiteatrˈon','הולכי רגל':'holxˈei rˈeɡel','חניון יהודית':'xanjˈon jehudˈit','חניון ספורט':'xanjˈon spˈort','חניון וואהל':'xanjˈon vˈol','חניון הנדסה (מוזיקה)':'xanjˈon handasˈa, mˈuzika','חניון פנימי ליד הספרייה':'xanjˈon pnimˈi lejˈad hasifrijˈa','חניון פנימי ליד כלכלה':'xanjˈon pnimˈi lejˈad kalkalˈa',"חניה בז'בוטינסקי":'xanajˈa beʒabotˈinski','ליד ההנדסה':'lejˈad hahandasˈa','חניה ברחוב יצחק שמיר':'xanajˈa berexˈov jitsxˈak ʃamˈir','חניה ברחוב השקד':'xanajˈa berexˈov haʃakˈed','חניה ברחוב אלונים':'xanajˈa berexˈov alonˈim'}
GATE={'5':'hadkalˈim','10':'dahˈan','15':'meonˈot','20':'kˈurt','25':'hˈertsoɡ','30':'ɡˈeha'}
import re
def ipa(t):
    if t in W: return W[t]
    if re.fullmatch(r'\d+',t): return num(int(t))
    m=re.fullmatch(r'(.*?)(\d[\d.]*)([A-Z]?)(.*)',t); a,n,x,b=m.groups(); a=a.strip(); b=b.strip()
    if b=='מטרים': return ('beˈod ' if a else '')+metres(int(n))
    if b=='קילומטרים': return ('beˈod ' if a else '')+km(n)
    if b=='דקות': return 'dakˈa axˈat' if n=='1' else 'ʃtˈei dakˈot' if n=='2' else num(int(n))+' dakˈot'
    if a=='יציאה': return 'jetsiˈa '+ORD[int(n)]
    if a=='שער': return 'ʃˈaar '+num(int(n))+(' '+GATE[n] if b else '')
    P={'בניין':'binjˈan','בתוך בניין':'betˈox binjˈan','ליד בניין':'lejˈad binjˈan','להיכנס לקמפוס בשער':'lehikanˈes lakˈampus beʃˈaar','לעלות לשאטל בתחנה':'laalˈot laʃˈatel betaxanˈa','לרדת מהשאטל בתחנה':'larˈedet mehaʃˈatel betaxanˈa','תחנה':'taxanˈa'}
    assert a in P and not b,t; return P[a]+' '+num(int(n))+({'A':' ˈej','B':' bˈi'}.get(x,''))
