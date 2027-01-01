# Draws the realistic campus map from the outlines and the extracted surroundings.
import numpy as np,cv2,json,math,re,sys
sys.argv=['x'];src=open('/tmp/osm/ex2.py').read();src=src[:src.index("have={n for q in B for n in q['n']}; print(len(B),'without")]
exec(src)
SH=json.load(open('/home/claude/biu-nav/data/shapes.json'))
s_=open('/home/claude/biu-nav/public/campus.js').read();CC=json.loads(s_[s_.index('{'):s_.rindex('}')+1])
import os
OUT=os.environ.get('PASS')=='outer'
Z,X0,Y0,U=(1.5,-730,-870,2500) if OUT else (3.5,-60,-10,1100);N=int(U*Z);rng=np.random.default_rng(7)
q=lambda ps:((np.array(ps,float)-[X0,Y0])*Z)
# unit -> mosaic affine
A=np.float32([[400,500],[1400,400],[900,1900]]);Bq=np.float32([[ (v[0]-X0)*Z,(v[1]-Y0)*Z] for v in (XY(*p,dx,dy) for p in A.tolist())]);T_=cv2.getAffineTransform(A,Bq)
W_=lambda m:cv2.GaussianBlur(cv2.warpAffine(m.astype(np.float32),T_,(N,N),flags=cv2.INTER_LINEAR),(0,0),1.6)
def noise(scale,seed):
  r=np.random.default_rng(seed);n=max(2,int(N/scale));return cv2.resize(r.random((n,n),np.float32),(N,N),interpolation=cv2.INTER_CUBIC)
fb=lambda s,k:(noise(s,k)+.5*noise(s/2,k+1)+.25*noise(s/4,k+2)+.12*noise(s/8,k+3))/1.87
rgb=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)
I_=np.zeros((N,N,3),np.float32)
def lay(m,c,a=1.):
  global I_
  h=cv2.boundingRect((m>.003).astype(np.uint8)); x,y,w,hh=h
  if not w: return
  s=(slice(y,y+hh),slice(x,x+w)); k=np.clip(m[s]*a,0,1)[...,None]; I_[s]=I_[s]*(1-k)+(c[s] if c.ndim==3 else c)*k
def poly(ps,bl=.7): m=np.zeros((N,N),np.uint8); cv2.fillPoly(m,[np.round(q(ps)*8).astype(np.int32)],255,cv2.LINE_AA,3); return m.astype(np.float32)/255
def line(segs,w,m=None):
  m=np.zeros((N,N),np.uint8) if m is None else m
  for p in segs: cv2.polylines(m,[np.round(q(p)*8).astype(np.int32)],False,255,max(1,round(w*Z)),cv2.LINE_AA,3)
  return m.astype(np.float32)/255
def mix(a,b,t): return rgb(a)*(1-t[...,None])+rgb(b)*t[...,None]
f1,f2,f3=fb(260,1),fb(60,11),fb(14,21); g=rng.normal(0,1,(N,N)).astype(np.float32); g2=cv2.GaussianBlur(g,(0,0),1.2)*3
# surroundings: the close pictures where there are any, the wide ones elsewhere
T2=json.load(open('/tmp/osm/t2.json')); W2=cv2.imread('/tmp/osm/wide.png').astype(int); ok2=cv2.imread('/tmp/osm/wideok.png',0)
AF=np.float32(T2)@np.float32([[1,0,0],[0,1,0],[0,0,1]]); AF=np.float32([[AF[0][0]*Z,AF[0][1]*Z,(AF[0][2]-X0)*Z],[AF[1][0]*Z,AF[1][1]*Z,(AF[1][2]-Y0)*Z]])
V=lambda m,s=1.2:cv2.GaussianBlur(cv2.warpAffine(m.astype(np.float32),AF,(N,N),flags=cv2.INTER_LINEAR if Z>1 else cv2.INTER_AREA),(0,0),s)
n2=lambda c,t:(np.abs(W2-np.array(c[::-1])).max(2)<=t)
bl2=((W2[...,0]>190)&(W2[...,1]<70)&(W2[...,2]<70)); rd2=((W2[...,2]>190)&(W2[...,1]<70)&(W2[...,0]<70)); gr2=((W2[...,1]>190)&(W2[...,0]<70)&(W2[...,2]<70))
U8=lambda m:m.astype(np.uint8)
road2=op(cl(U8(bl2)|U8(W2.min(2)>=251),5),5); road2=cv2.erode(road2,K(3))
bld2=op(cl(U8(rd2)|U8(n2((217,208,201),10)),3),3)
green2=op(cl(U8(gr2)|U8(n2((205,235,176),8))|U8(n2((200,250,204),8))|U8(n2((170,203,175),9))|U8(n2((223,252,226),6)),9),7); sand2=op(cl(U8(n2((199,199,180),8)),9),7); play2=op(cl(U8(n2((136,224,190),8)),7),5)
known2=V(cv2.erode(ok2,K(5))//255); known=W_(cv2.erode(S.astype(np.uint8),K(9))); near1=np.clip(known*3-2,0,1) if not OUT else np.zeros((N,N),np.float32)
outside=S.astype(np.uint8)
both=lambda a,b:a*near1+b*(1-near1)
city=np.clip((f2-.35)*2.2,0,1); I_=mix('#a9a595','#8f9a70',city*.75)
lay(np.maximum(W_(green|near((170,224,203),8))*near1,V(green2)),mix('#7b9455','#5f7d45',f2)); lay(V(sand2)*(1-near1),mix('#b9ab86','#a89b78',f2)); lay(V(play2)*(1-near1),rgb('#6f9a86'))
cityroad=V(road2); lay(cv2.dilate(cityroad,np.ones((3,3))),rgb('#b9b4a8'),.8); lay(np.clip(cityroad*1.6-.25,0,1),rgb('#6c6e72'))
ob=op(cl(near((217,208,201),9)|near((196,182,171),8),7),5); obw=np.clip(both(W_(ob),V(bld2,.8))*1.8-.4,0,1)
# street trees of the town
cityt=[]; tp='/tmp/osm/citytrees.json'
if OUT:
  free=cv2.dilate(np.maximum(cityroad,obw),np.ones((7,7)))+(poly(SH['campus'])>.1)+(known2<.9); rt_=np.random.default_rng(3); g_=V(green2)
  for _ in range(90000):
    x,y=rt_.uniform(X0,X0+U),rt_.uniform(Y0,Y0+U); i,j=min(N-1,int((y-Y0)*Z)),min(N-1,int((x-X0)*Z))
    if free[i,j]>.25 or rt_.random()>(.20 if g_[i,j]>.5 else .07): continue
    cityt.append([round(x,1),round(y,1),round(rt_.uniform(1.8,3.8),1)])
  json.dump(cityt,open(tp,'w')); print(len(cityt),'town trees')
else: cityt=[c for c in json.load(open(tp)) if X0<c[0]<X0+U and Y0<c[1]<Y0+U]
st_=Z/3.5
sh=np.zeros((N,N),np.float32)
for k_ in range(0,9): sh=np.maximum(sh,np.roll(obw,(-int(k_*2.0*st_),int(k_*1.5*st_)),(0,1)))
lay(sh,rgb('#3f4348'),.5)
n_,lab,_,ce=cv2.connectedComponentsWithStats((obw>.5).astype(np.uint8)); pal=np.array([rgb(c) for c in('#cfc8ba','#c2bbae','#d8d2c6','#bcae9c','#c9b8a4','#c98f6f')]); lab=cv2.dilate(lab.astype(np.float32),np.ones((3,3))).astype(int); lay(obw,pal[np.array([int(abs(math.sin(round((X0+c[0]/Z)/9)*12.9+round((Y0+c[1]/Z)/9)*78.2))*9973)%6 for c in ce]+[0])][lab])
# campus
camp=poly(SH['campus']); lay(cv2.GaussianBlur(camp,(0,0),2),mix('#a8a878','#7f9657',np.clip((f2*.6+f1*.6-.38)*2.2,0,1)))
for p in SH['green']: lay(cv2.GaussianBlur(poly(p),(0,0),2),mix('#7d9a55','#64853f',f2))
I_*=(1+.05*g2+.10*(f3-.5))[...,None]
TALL={'307':26,'1300A':24,'1300B':24,'107':9,'302':7,'303':7,'408':7,'409':7,'217':7,'606':7}
bl=[(b,(TALL.get((b['n'] or [''])[0],12 if b['n'] else 7))*.9) for b in SH['buildings']]
allb=np.zeros((N,N),np.float32)
for b,h in bl: allb=np.maximum(allb,poly(b['p']))
pv=cv2.GaussianBlur(cv2.dilate(allb,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(9*Z),int(9*Z)))),(0,0),5); pc=mix('#cabfaa','#b9ae9a',f2)
tx,ty=np.meshgrid(np.arange(N),np.arange(N)); tile=(((tx%7)==0)|((ty%7)==0)); pc=pc*(1-.06*tile[...,None]); lay(np.clip(pv*1.4-.3,0,1),pc,.9)
pk=W_(cl(op(near((238,238,238),3)&outside,9),27)); asph=lambda c='#717377':rgb(c)*(1+.035*g+.05*(f3-.5))[...,None]
lay(pk,asph('#7d7f82'))
XYn=[[( lo-34.839)*KX,(32.0755-la)*100000] for la,lo in CC['nodes']]
E_=lambda k:[[XYn[a],XYn[b]] for a,b,t in CC['edges'] if t==k]
lay(line(E_(0),3.9),rgb('#a3977f'),.8); lay(line(E_(0),3.0),mix('#d6cab3','#c6b99f',f3)*(1-.07*tile[...,None]))
st=line(E_(1),3.2); lay(st,mix('#c9bda6','#a99c84',((ty//5)%2).astype(np.float32)))
def street(segs,w,c,dash,lw=.28):
  lay(line(segs,w+1.5),rgb('#c5c0b4')); lay(line(segs,w),asph(c))
  m=np.zeros((N,N),np.uint8)
  for s in segs:
    P_=q(s)
    for a,b in zip(P_,P_[1:]):
      L=np.hypot(*(b-a)); d=(b-a)/max(L,1e-6); nrm=np.array([-d[1],d[0]])
      for off,solid in dash:
        t=0
        while t<L:
          e=L if solid else min(L,t+9); cv2.line(m,tuple((( a+d*t+nrm*off*Z)*8).astype(int)),tuple(((a+d*e+nrm*off*Z)*8).astype(int)),255,max(1,round(lw*Z)),cv2.LINE_AA,3); t=L if solid else t+22
  lay(m.astype(np.float32)/255,rgb('#eeeee8'),.75)
street([s['p'] for s in SH['streets'] if s['major'] ] if False else [s['p'] for s in SH['streets'] if s.get('major') and s['w']>20],30,'#63656a',[(-11,0),(-7,0),(7,0),(11,0),(-14.2,1),(14.2,1),(-1.5,1),(1.5,1)])
street([s['p'] for s in SH['streets'] if s.get('major') and s['w']<20],12,'#66686c',[(0,0),(-5.2,1),(5.2,1)])
street([s['p'] for s in SH['streets'] if not s.get('major')],16.5,'#686a6e',[(-4,0),(4,0),(-.8,1),(.8,1),(-7.6,1),(7.6,1)])
street(E_(2),6.6,'#75777a',[(0,0)],.2)
roads=np.maximum(line(E_(2),10),line([s['p'] for s in SH['streets']],22)); ways=np.maximum(roads,line(E_(0)+E_(1),6.5))
# shadows
su=np.zeros((N,N),np.uint8)
for b,h in bl:
  for k_ in np.linspace(0,1,12): cv2.fillPoly(su,[np.round(q(np.array(b['p'],float)+np.array([.5,-.62])*h*k_)*8).astype(np.int32)],255,cv2.LINE_AA,3)
sw=su.astype(np.float32)/255
lay(cv2.GaussianBlur(sw,(0,0),1.3),rgb('#2f3540'),.52)
ground=I_.copy()
# trees: placed by eye-free rules (green areas dense, lawns sparse), kept off paths, roads and buildings
block=np.maximum(cv2.dilate(allb,np.ones((int(6*Z),)*2)),np.maximum(ways,pk)); gm=np.zeros((N,N),np.float32)
for p in SH['green']: gm=np.maximum(gm,poly(p))
trees=[];cell={}
if OUT: trees=SH['trees']
for _ in range(0 if OUT else 60000):
  x,y=rng.uniform(0,1010),rng.uniform(40,1060); i,j=int((y-Y0)*Z),int((x-X0)*Z)
  if not(0<=i<N and 0<=j<N) or camp[i,j]<.5 or block[i,j]>.05: continue
  dens=.55 if gm[i,j]>.5 else .16 if f2[i,j]>.5 else .05
  if rng.random()>dens: continue
  r=rng.uniform(2.1,4.4); key=(int(x//9),int(y//9))
  if any((x-a)**2+(y-b)**2<(r+c)**2*.9 for di in(-1,0,1) for dj in(-1,0,1) for a,b,c in cell.get((key[0]+di,key[1]+dj),[])): continue
  if gm[i,j]>.5 and f2[i,j]<.42: continue
  cell.setdefault(key,[]).append((x,y,r)); trees.append([round(x,1),round(y,1),round(r,1)])
print(len(trees),'trees')
keep_trees=trees; trees=trees+cityt
tm=np.zeros((N,N),np.uint8)
for x,y,r in trees: c=q([[x+r*.9,y-r*1.1]])[0]; cv2.circle(tm,tuple((c*8).astype(int)),int(r*Z*8),255,-1,cv2.LINE_AA,3)
lay(cv2.GaussianBlur(tm.astype(np.float32)/255,(0,0),2),rgb('#27301f'),.5)
cols=[rgb(c) for c in('#56723a','#4b6a35','#647f43','#3f5c31','#6f8648')]
for x,y,r in trees:
  c=q([[x,y]])[0]; R=r*Z; col=cols[rng.integers(0,5)]; n=int((26+r*8)*(.45 if OUT else 1))
  w=int(R*1.3)+3; i0,j0=int(c[1])-w,int(c[0])-w
  if i0<0 or j0<0 or i0+2*w>=N or j0+2*w>=N: continue
  pat=I_[i0:i0+2*w,j0:j0+2*w].astype(np.float32).copy()
  for k_ in range(n):
    a,d=rng.uniform(0,6.28),R*math.sqrt(rng.random())*.85; px_,py_=d*math.cos(a),d*math.sin(a); lit=1+.42*((-px_*.6+py_*.55)/R)+rng.uniform(-.13,.13)
    cv2.circle(pat,(int((w+px_)*8),int((w+py_)*8)),int(R*rng.uniform(.2,.34)*8),tuple(float(v) for v in np.clip(col*lit,0,255)),-1,cv2.LINE_AA,3)
  I_[i0:i0+2*w,j0:j0+2*w]=pat
def roofs():
  for i,(b,h) in enumerate(bl):
    r=np.random.default_rng(i+40); p=b['p']; m=poly(p); base=rgb(['#d5cebf','#cbc4b6','#ddd7ca','#c4bcae'][r.integers(0,4)])*(.94 if not b['n'] else 1)
    lay(m,base*(1+.05*(f3-.5)+.02*g2+.12*(f2-.5))[...,None]); e=np.zeros((N,N),np.uint8); P_=np.round(q(p)*8).astype(np.int32); cv2.polylines(e,[P_],True,255,5,cv2.LINE_AA,3); inn=m*(e/255.); lay(inn,rgb('#f0ebe0')); 
    e[:]=0; cv2.polylines(e,[P_],True,255,1,cv2.LINE_AA,3); lay(e/255.,rgb('#7c7568'),.8)
    d=cv2.distanceTransform((m>.9).astype(np.uint8),cv2.DIST_L2,3); ys,xs=np.where(d>4.2*Z/1.6); 
    if not len(ys): continue
    R_=cv2.minAreaRect(np.float32(q(p))); ang=R_[2]
    for _ in range(int(min(14,len(ys)/(300*Z)))):
      k_=r.integers(len(ys)); sz=(r.uniform(1.4,3.6)*Z,r.uniform(1.2,2.4)*Z)
      if d[ys[k_],xs[k_]]<max(sz)*.75: continue
      x0_,y0_=xs[k_]-24,ys[k_]-24
      if min(x0_,y0_)<0 or max(x0_,y0_)+48>=N: continue
      w_=I_[y0_:y0_+48,x0_:x0_+48].copy(); bx=cv2.boxPoints(((24.,24.),sz,ang))
      for sh_,co,al in (([4,-5],'#4b4a47',.45),([0,0],['#a9adb0','#e9e7e1','#8c9196','#5b6b80'][r.integers(0,4)],1)):
        mm=np.zeros((48,48),np.uint8); cv2.fillPoly(mm,[np.round((bx+sh_)*8).astype(np.int32)],255,cv2.LINE_AA,3); k2=(mm/255.*al)[...,None].astype(np.float32); w_=w_*(1-k2)+rgb(co)*k2
      I_[y0_:y0_+48,x0_:x0_+48]=w_
roofs()
far=rgb('#a3a68c'); D='/home/claude/biu-nav/public/'
ed=np.minimum.reduce([tx,ty,N-1-tx,N-1-ty]).astype(np.float32)/Z
if OUT:
  kn=cv2.erode((known2>.6).astype(np.uint8),np.ones((3,3))); a,b_=np.where(kn.any(1))[0],np.where(kn.any(0))[0]; y0_,y1_,x0_,x1_=a[0],a[-1],b_[0],b_[-1]
  im=np.clip(I_,0,255).astype(np.uint8)[y0_:y1_,x0_:x1_,::-1]; cv2.imwrite(D+'area.webp',im,[cv2.IMWRITE_WEBP_QUALITY,66]); SH['area']=[round(float(v),2) for v in (X0+x0_/Z,Y0+y0_/Z,(x1_-x0_)/Z,(y1_-y0_)/Z)]; print('area',SH['area'],im.shape); cv2.imwrite('/tmp/osm/r3.jpg',cv2.resize(im,None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
else:
  al=(np.clip(ed/28,0,1)*255).astype(np.uint8); im=np.dstack([np.clip(I_,0,255).astype(np.uint8)[...,::-1],al]); cv2.imwrite(D+'map.webp',im,[cv2.IMWRITE_WEBP_QUALITY,74])
  fd=np.clip(ed/45,0,1)[...,None]; fin=lambda a:np.clip(a*fd+far*(1-fd),0,255).astype(np.uint8)[...,::-1]; cv2.imwrite(D+'ground.webp',cv2.resize(fin(ground),(2048,2048),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,72])
  SH['image']=[X0,Y0,U]; SH['trees']=keep_trees; cv2.imwrite('/tmp/osm/r1.jpg',cv2.resize(fin(I_),(1100,1100),interpolation=cv2.INTER_AREA))
json.dump(SH,open('/home/claude/biu-nav/data/shapes.json','w'),ensure_ascii=False,separators=(',',':'))
sys.exit()
# two tree pictures, side by side
t=np.zeros((256,512,4),np.float32)
for v in (0,1):
  r=np.random.default_rng(90+v); pt=t[:,v*256:(v+1)*256].copy(); cv2.line(pt,(128,255),(126,140),(58,74,92,255),11,cv2.LINE_AA); cv2.line(pt,(127,170),(90,120),(58,74,92,255),6,cv2.LINE_AA); cv2.line(pt,(127,165),(166,116),(58,74,92,255),6,cv2.LINE_AA)
  for k_ in range(900):
    a=r.uniform(0,6.28);d=math.sqrt(r.random()); ex,ey=(108,78) if v==0 else (78,98); x=128+ex*d*math.cos(a)*(1+.12*math.sin(3*a)); y=(98 if v==0 else 104)+ey*d*math.sin(a)
    lit=.72+.5*(k_/900)-.45*((y-98)/90)-.18*((x-128)/110)+r.uniform(-.14,.14); c=np.clip(rgb('#5d7c3d' if v==0 else '#4d6e3a')*lit,0,255); cv2.circle(pt,(int(x*8),int(y*8)),int(r.uniform(3.5,9)*8),(float(c[2]),float(c[1]),float(c[0]),255.),-1,cv2.LINE_AA,3)
  t[:,v*256:(v+1)*256]=pt
cv2.imwrite(D+'tree.webp',t.clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
cv2.imwrite('/tmp/osm/r1.jpg',cv2.resize(fin(I_),(1100,1100),interpolation=cv2.INTER_AREA)); cv2.imwrite('/tmp/osm/r2.jpg',fin(I_)[1900:2900,900:2100])
