import json,glob,numpy as np,onnxruntime as ort,unicodedata
class P:
  def __init__(s,d):
    f=[x for x in glob.glob(f'm/{d}/*.onnx')][0]; s.c=json.load(open(f+'.json')); s.m=s.c['phoneme_id_map']; s.s=ort.InferenceSession(f); s.sr=s.c['audio']['sample_rate']
  def say(s,ipa,speed=1.0,noise=.5,nw=.6,seed=None):
    ids=[s.m['^'][0],0]
    for ch in unicodedata.normalize('NFD',ipa):
      if ch not in s.m: print('missing',repr(ch)); continue
      ids+=[s.m[ch][0],0]
    ids+=s.m['$']
    a=s.s.run(None,{'input':np.array([ids],dtype=np.int64),'input_lengths':np.array([len(ids)],dtype=np.int64),'scales':np.array([noise,speed,nw],dtype=np.float32)})[0].squeeze()
    return a/max(.01,abs(a).max())*.85
