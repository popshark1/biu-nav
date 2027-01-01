import cv2,numpy as np,math,glob,json,re,subprocess
D='/tmp/claude-tool-results/5463ddf8-d8a3-5d5d-b33b-87d6012ae807/mcp-remote-browser-blob-'
I=[('1798805740926-zdnc5n-afee32ea',32.06665,34.8419),('1798805756574-fy327c-ddf011e5',32.069999,34.843301),('1798805756574-4vr50c-70e71fab',32.0731,34.844599),('1798805760659-xcpp5x-44e017f7',32.0731,34.8483),('1798805760659-8hnn3r-e66035e3',32.070004,34.847501)]
W=256*2**18
def merc(la,lo): return ((lo+180)/360*W,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*W)
k=None;ims=[]
for f,la,lo in I:
  im=cv2.imread(D+f+'.jpg'); h,w=im.shape[:2]; k=w/1400; print(im.shape,k)
  x,y=merc(la,lo); ims.append((im,x*k-700*k,y*k-522.5*k))
x0=min(i[1] for i in ims);y0=min(i[2] for i in ims);X=int(max(i[1] for i in ims)-x0+w+2);Y=int(max(i[2] for i in ims)-y0+h+2)
M=np.zeros((Y,X,3),np.uint8);S=np.zeros((Y,X),bool)
for im,x,y in ims:
  ok=np.ones(im.shape[:2],bool);ok[:53]=0;ok[:453,:328]=0;ok[53:390,1262:]=0;ok[885:,:110]=0;ok[903:,890:]=0
  a,b=int(round(y-y0)),int(round(x-x0)); s=S[a:a+h,b:b+w]; n=ok&~s; M[a:a+h,b:b+w][n]=im[n]; s|=ok
np.savez('/tmp/osm/m.npz',M=M,S=S,o=[x0,y0,k]); cv2.imwrite('/tmp/osm/m.png',M)
