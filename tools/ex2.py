import cv2,numpy as np,math,json,re
z=np.load('/tmp/osm/m.npz');M=z['M'];S=z['S'];x0,y0,k=z['o'];W=256*2**18
s=open('/home/claude/biu-nav/public/campus.js').read();C=json.loads(s[s.index('{'):s.rindex('}')+1])
KX=100000*math.cos(math.radians(32.07))
def px(la,lo): return ((lo+180)/360*W*k-x0,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*W*k-y0)
def XY(x,y,dx=0,dy=0):
  x=(x-dx+x0)/k;y=(y-dy+y0)/k; lo=x/W*360-180;la=math.degrees(math.atan(math.sinh(math.pi*(1-2*y/W)))); return [round((lo-34.839)*KX,1),round((32.0755-la)*100000,1)]
def near(rgb,t): d=np.abs(M.astype(int)-np.array(rgb[::-1])).max(2); return ((d<=t)&S).astype(np.uint8)
K=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
cl=lambda m,n:cv2.morphologyEx(m,cv2.MORPH_CLOSE,K(n)); op=lambda m,n:cv2.morphologyEx(m,cv2.MORPH_OPEN,K(n))
b=near((217,208,201),9)|near((196,182,171),8)
b=op(cl(b,7),5)
# calibration: road nodes should lie on white; try offsets
white=cv2.blur((M.min(2)>=245).astype(np.float32),(3,3))
pts=[px(*C['nodes'][i]) for a,c,t in C['edges'] if t==2 for i in(a,c)]
best=max(((sum(white[int(y+dy),int(x+dx)] for x,y in pts if 0<=y+dy<M.shape[0] and 0<=x+dx<M.shape[1]),dx,dy) for dx in range(-14,15) for dy in range(-14,15)))
print('road fit',best,len(pts)); 
bp=[px(q['lat'],q['lon']) for q in C['buildings']]
print('bld in mask, no offset',sum(b[int(y),int(x)] for x,y in bp),len(bp))
json.dump(1,open('/tmp/osm/x','w'))
dx,dy=best[1],best[2]
def polys(m,eps,minA,hole=0):
  cs,h=cv2.findContours(m,cv2.RETR_CCOMP if hole else cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);o=[]
  for i,c in enumerate(cs):
    if cv2.contourArea(c)<minA: continue
    if hole and h[0][i][3]>=0: continue
    p=cv2.approxPolyDP(c,eps,True)[:,0]
    if len(p)<3: continue
    o.append((p,cv2.contourArea(c)))
  return o
camp=cl(near((255,255,229),5),9); text=0
# campus = yellow + everything drawn on it, closed
cm=cl(camp|b*0,25); 
n,l,st,_=cv2.connectedComponentsWithStats(cm); keep=np.zeros_like(cm)
for q in ((32.0667,34.8430),(32.0690,34.8430),(32.0737,34.8475),(32.0722,34.8490),(32.0725,34.8462)):
  x,y=px(*q); w=l[int(y)-110:int(y)+110,int(x)-110:int(x)+110]; w=w[w>0]; keep[l==np.bincount(w).argmax()]=1
cs,_=cv2.findContours(keep,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE); keep[:]=0; cv2.drawContours(keep,cs,-1,1,-1)
keep=op(keep,9)
green=op(cl(near((200,250,204),6)|near((205,235,176),6),11),7)
hw=op(cl(near((249,178,156),14)|near((232,146,162),16)|near((247,250,191),8),13),9)
wr=op((M.min(2)>=250).astype(np.uint8)&S.astype(np.uint8),9); wr=op(cl(wr|near((250,250,250),4)*0,19),11)
grow=cv2.dilate(keep,K(45))

B=[]
P=[(q['num'],float(px(q['lat'],q['lon'])[0]+dx),float(px(q['lat'],q['lon'])[1]+dy)) for q in C['buildings']]
raw=[]
for p,a in polys(b,1.2,90):
  m=np.zeros(b.shape,np.uint8); cv2.drawContours(m,[p],-1,1,-1); c=p.mean(0)
  f=[n for n,x,y in P if cv2.pointPolygonTest(p.astype(np.float32),(x,y),True)>-9]
  if not f and (a<330 or not keep[int(c[1]),int(c[0])]): continue
  raw.append([p,a,f,m])
used={n for r in raw for n in r[2]}
for n,x,y in P:
  if n in used or n in('508','509','510','801','906','110','1501'): continue
  d=[(abs(cv2.pointPolygonTest(r[0].astype(np.float32),(x,y),True)),i) for i,r in enumerate(raw) if not r[2] or n=='101']
  d=min(d); print(n,d); raw[d[1]][2].append(n)
for p,a,f,m in raw:
  if f and f[0].startswith('1300'):
    (cx,cy),r=cv2.minEnclosingCircle(p); r*=.985; A=[2*math.pi*i/28 for i in range(29)]
    q=[(cx+r*math.cos(t),cy+r*math.sin(t)) for t in A]+[(cx+r*.52*math.cos(t),cy+r*.52*math.sin(t)) for t in A[::-1]]
  else:
    R=cv2.minAreaRect(p); ra=R[1][0]*R[1][1]
    if (a/ra>.8 and '301' not in f) or (f and f[0] in('202','203','207','307','407','605','108','106')): q=cv2.boxPoints(R).tolist()
    else:
      x,y,w,h=cv2.boundingRect(p); mm=cv2.copyMakeBorder(m[y:y+h,x:x+w],20,20,20,20,cv2.BORDER_CONSTANT); mm=op(cl(mm,13 if f not in(['103'],['101']) else 5),7)
      cs,_=cv2.findContours(mm,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=cv2.contourArea); q=(cv2.approxPolyDP(c,3.2,True)[:,0]+[x-20,y-20]).tolist()
  B.append({'n':f,'p':[XY(*v,dx,dy) for v in q],'px':np.array(q).round().astype(int)})
T=lambda ps:[XY(*v,dx,dy) for v in ps]
streets=[{'t':"מקס ואנה ווב",'w':17,'at':[1340,735],'p':T([(1190,1970),(1200,1780),(1220,1480),(1235,1180),(1242,1000),(1250,860),(1290,770),(1350,722),(1450,700),(1540,722),(1610,785),(1700,870),(1790,950),(1880,1025),(1980,1065),(2120,1090),(2400,1120)])},
{'t':"ז'בוטינסקי",'w':16,'p':T([(1380,20),(1540,110),(1710,205),(1850,275),(2000,345),(2150,425),(2240,490),(2230,570),(2190,760),(2150,940),(2120,1090),(2060,1400)])},
{'t':"כביש 4",'w':30,'major':1,'p':T([(1000,-60),(990,55),(955,250),(900,560),(830,750),(750,920),(670,1110),(580,1260),(430,1460),(350,1620),(240,1820),(120,1990),(0,2150)])},
{'t':"",'w':12,'major':1,'p':T([(1160,1985),(880,2040),(530,2100),(330,2070),(205,1985),(190,1900),(270,1770)])},{'t':"",'w':16,'p':T([(1190,1970),(1210,2250)])}]
for s_ in streets: s_.pop('at',0)
gr=green&cv2.dilate(keep,K(41)); gr[:, :]=gr
out={'campus':[T(p.tolist()) for p,a in polys(keep,3,3000)][0],'green':[T(p.tolist()) for p,a in polys(green&keep,2.5,500)],'streets':streets,'buildings':[{'n':q['n'],'p':q['p']} for q in B]}
have={n for q in B for n in q['n']}; print(len(B),'without a shape',[n for n,_,_ in P if n not in have])
t_=json.dumps(out,ensure_ascii=False,separators=(',',':')); print(len(t_)); open('/home/claude/biu-nav/data/shapes.json','w').write(t_)
v=(M//2+127).astype(np.uint8)
def un(q): 
  return None
for q in B: cv2.polylines(v,[q['px']],True,(200,0,0) if q['n'] else (0,0,0),2); cv2.putText(v,'/'.join(q['n']),tuple(int(t) for t in q['px'].mean(0)),0,.45,(0,0,200),1)
cv2.imwrite('/tmp/osm/c.jpg',cv2.resize(np.vstack([v[400:1000,950:2300],v[1000:2050,250:1600]]),None,fx=.9,fy=.9))
