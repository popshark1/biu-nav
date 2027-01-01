// every sentence part the app can say, in each language
import {writeFileSync} from 'fs';import '../../public/campus.js';const langs=['he','en','ar','am'],out={};
globalThis.localStorage={getItem:()=>null};await import('../../public/i18n.js');const {translate,lookup}=I18N,C=CAMPUS;
for(const l of langs){const V=(s,...a)=>translate(l,s,a),L=s=>lookup(l,s),brief=t=>t.replace(/ ע"ש.*$/,''),S=new Set(),add=t=>{for(const p of String(t).split(/[.,،፣።]+(?:\s+|$)/))if(p.trim())S.add(p.trim())};
for(const t of ['מתחילים.','מחשב מסלול חדש.','סטית מהמסלול.','הגעת ליעד.','עדיין לא נבחר מסלול.','היעד שלך','לנסוע לחניון','הגעת לחניון','ללכת לבניין','ללכת לתחנה','החניון מלא.','שימו לב, דיווח על חסימה או עומס בדרך.','הנקודה שבחרת','לפנות שמאלה','לפנות ימינה','פנייה חדה שמאלה','פנייה חדה ימינה','לפנות קלות שמאלה','לפנות קלות ימינה','לחזור לאחור','הגעה ליעד','לעשות פרסה','להישאר משמאל','להישאר מימין','לצאת משמאל','לצאת מימין','להשתלב בתנועה','הגעה לחניון'])add(V([t]));
const f=(t,x)=>add(V(t.split('{0}'),x));for(let m=10;m<1000;m+=m<90?10:m===90?10:50){f('בעוד {0} מטרים',m);f('{0} מטרים',m)}for(let k=10;k<=50;k++){const x=(k/10).toFixed(1).replace('.0','');f('בעוד {0} קילומטרים',x);f('{0} קילומטרים',x)}for(let m=1;m<=120;m++)f('{0} דקות',m);
for(let i=1;i<=8;i++)f('בכיכר, יציאה {0}',i);for(const d of C.around.drive)f('להיכנס לקמפוס בשער {0}',d.num);for(const s of C.stops){f('לעלות לשאטל בתחנה {0}',s.id);f('לרדת מהשאטל בתחנה {0}',s.id);add(L(s.name))}
for(const b of C.buildings){f('בניין {0}',b.num);f('ליד בניין {0}',b.num);add(brief(L(b.name)))}for(const g of [...C.gates.filter(g=>g.foot),...C.parking,...C.around.inner])add(L(g.name));for(const s of C.around.lots)add(L(s.name));
for(const t of ['חדר {0}','קו {0}'])S.add(V(t.split('{0}'),'').trim());for(let d=0;d<10;d++)S.add(String(d));out[l]=[...S]}
writeFileSync('clips.json',JSON.stringify(out,null,0));console.log(langs.map(l=>l+' '+out[l].length).join(', '));console.log(out.he.filter(t=>!/\d/.test(t)).join('\n'));
