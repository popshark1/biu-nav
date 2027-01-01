# The houses around the campus, for the first-person view: outlines traced from the OpenStreetMap picture, in map units.
# usage: town.py osmDir  (wide.png, t2.json) -> data/town.json
import cv2,numpy as np,json,sys,pathlib
O=pathlib.Path(sys.argv[1]); R=pathlib.Path(__file__).resolve().parent.parent
W=cv2.imread(str(O/'wide.png')).astype(int); T=np.array(json.load(open(O/'t2.json'))); SH=json.load(open(R/'data/shapes.json'))
near=lambda c,t:(np.abs(W-np.array(c[::-1])).max(2)<=t)
K=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
red=((W[...,2]>190)&(W[...,1]<70)&(W[...,0]<70)).astype(np.uint8); grey=near((217,208,201),7).astype(np.uint8)
unit=lambda p:(T[:2,:2]@np.array(p,float).T+T[:2,2:]).T
camp=np.array(SH['campus'],np.float32); own=[np.array(b['p'],np.float32) for b in SH['buildings']]
out=[]
for m,grow in((red,0),(cv2.morphologyEx(grey,cv2.MORPH_CLOSE,np.ones((2,2),np.uint8)),.8)):
    m=cv2.morphologyEx(cv2.resize(m,None,fx=3,fy=3,interpolation=cv2.INTER_LINEAR if 0 else cv2.INTER_NEAREST),cv2.MORPH_OPEN,K(7))
    if grow: m=cv2.dilate(m,K(5))
    for c in cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0]:
        a=cv2.contourArea(c)/9*T[0,0]**2
        if a<28: continue
        r=cv2.minAreaRect(c); ra=r[1][0]*r[1][1]/9*T[0,0]**2
        if min(r[1])/3*T[0,0]<3.5: continue
        p=cv2.boxPoints(r) if a/ra>.80 or (ra<330 and a/ra>.62) else cv2.approxPolyDP(c,4.2,True)[:,0]
        if len(p)<4: continue
        u=unit((np.array(p,float)+.5)/3-.5); x,y=u.mean(0)
        if any(cv2.pointPolygonTest(b,(float(x),float(y)),True)>-3 for b in own): continue
        inside=cv2.pointPolygonTest(camp,(float(x),float(y)),False)>=0
        if inside: continue
        out.append((a,u))
print(len(out),'houses', sum(len(u) for _,u in out),'corners', np.percentile([a for a,_ in out],[10,50,90,99]))
# heights are a guess from the footprint (square metres): small houses 1-3 floors, blocks of flats 4-9, wide halls low
import base64
g=np.random.default_rng(5); o=[]; fl=[]
for a,u in sorted(out,key=lambda q:(q[1][0][1],q[1][0][0])):
    m=a*1.232; w=cv2.minAreaRect(u.astype(np.float32))[1]; slim=max(w)/max(1,min(w))
    f=int(g.choice([1,2,2,3])) if m<170 else int(g.choice([2,3,3,4])) if m<300 else int(g.choice([4,4,5,6])) if m<480 else int(g.choice([6,7,8,9]) if slim<1.9 else g.choice([4,5,6])) if m<1000 else int(g.choice([4,5,6]) if m<1800 else 3)
    q=np.round(u*4).astype(int); o+=[len(q)*16+f,*q.ravel()]; fl.append(f)
t=[c for c in json.load(open(O/'citytrees.json')) if not any(abs(u[0][0]-c[0])<60 and abs(u[0][1]-c[1])<60 and cv2.pointPolygonTest(u.astype(np.float32),(c[0],c[1]),True)>-2 for _,u in out)]
pack=lambda v:base64.b64encode(np.array(v,'<i2').tobytes()).decode()
d=dict(houses=pack(o),trees=pack([round(v*4) for c in t for v in c])); (R/'data/town.json').write_text(json.dumps(d,separators=(',',':')))
print(np.bincount(fl),len(t),'trees',sum(map(len,d.values()))>>10,'KB')
