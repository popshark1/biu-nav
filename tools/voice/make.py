"""Makes public/voice-<lang>.bin/.json: each sentence part as an Ogg Opus clip, and where it is in the file.
Run it in a folder that holds m/ (the voices) and w/ (Whisper medium, used to pick the clearest Hebrew takes).
usage: make.py clips.json modelsDir outDir lang. Models: Piper voices from the sherpa-onnx releases; for Hebrew,
BlueTTS (pip install blue-onnx) with the files of huggingface.co/notmax123/BlueV3-onnx in the folder $BLUE."""
import sys,json,re,subprocess,io,os,difflib,numpy as np,soundfile as sf
sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))]
from tts import P
from hebrew import ipa as he
clips,_,out,lang=sys.argv[1:5]; keys=json.load(open(clips))[lang]
V={'en':('en_US-ljspeech-medium',1.05),'ar':('ar_JO-SA_dii-high',1.08),'am':('cs_CZ-jirka-medium',1.15)}.get(lang); p=P('vits-piper-'+V[0]) if V else None
esp=lambda t,v:' '.join(subprocess.run(['espeak-ng','-q','--ipa','-v',v,t],capture_output=True,text=True).stdout.split())
AM=str.maketrans({'ɨ':'ɪ','ə':'ɛ','`':None,'ʼ':None,'ʔ':None,'h':'ɦ','w':'v','ʕ':None})
def ipa(t):
    if lang=='am': return esp(t,'am').translate(AM)
    return esp(t,{'en':'en-us','ar':'ar'}[lang])
if lang=='he':
    from blue_onnx import BlueTTS
    blue=BlueTTS(os.environ['BLUE']+'/onnx',os.environ['BLUE']+'/voices/noa.json',precision='fp32')
def hebrew(t,take):                                                      # take: another seed, and other ways to mark the glottal stop
    i=re.sub(r'ˈj([aeiou])',r'jˈ\1',he(t))
    if take%2: i=re.sub(r'(?<=[aeiou])(?=ˈ?[aeiou])','ʔ',i)
    if take%4>1: i=re.sub(r'(^| )(?=ˈ?[aeiou])',r'\1ʔ',i)
    np.random.seed(take+1); return blue.synthesize(i,lang='he',text_is_phonemes=True)[0]
sr=44100 if lang=='he' else p.sr
def voice(t,take=0):
    a=hebrew(t,take) if lang=='he' else p.say(''.join(c for c in ipa(t)+'.' if c in p.m),speed=V[1],noise=.25,nw=.3)
    e=np.convolve(np.abs(a),np.ones(sr//100)/(sr//100),'same'); k=np.where(e>.012)[0]; a=a[max(0,k[0]-sr//70):k[-1]+sr//22]
    f=sr//90; a[:f]*=np.linspace(0,1,f); a[-f:]*=np.linspace(1,0,f); rms=np.sqrt((a**2).mean()); a=np.tanh(a*(.13/rms)); return a*min(1,.95/np.abs(a).max())
if lang=='he':
    from asr import hear
    num={'30':'שלושים','50':'חמישים','100':'מאה','200':'מאתיים','300':'שלושמאות'}; n=lambda s:re.sub(r'[^א-ת0-9]','',s)
    like=lambda k,h:max(difflib.SequenceMatcher(None,n(x),n(h)).ratio() for x in (k,re.sub(r'\d+',lambda m:num.get(m[0],m[0]),k)))
raw=b''; index={}; log=[]; redo=sys.argv[5:]                                 # more arguments: record only these, keep the rest
old=(open(f'{out}/voice-{lang}.bin','rb').read(),json.load(open(f'{out}/voice-{lang}.json'))) if redo else None
for k in keys:
    if redo and k not in redo: o=old[0][old[1][k][0]:][:old[1][k][1]]; index[k]=[len(raw),len(o)]; raw+=o; continue
    if lang=='he':                                                       # the take that Whisper understands best
        best=(-1,None,'')
        for take in range(16 if redo else 4):
            a=voice(k,take); h=hear(a,sr,'he'); g=like(k,h)
            if g>best[0]: best=(g,a,h)
            if g==1: break
        a=best[1]; log.append(f'{best[0]:.2f} {k} | {best[2]}'); print(log[-1],flush=True)
    else: a=voice(k)
    w=io.BytesIO(); sf.write(w,a,sr,format='WAV'); o=subprocess.run(['ffmpeg','-v','error','-i','-','-ac','1','-c:a','libopus','-b:a','24k' if lang=='he' else '16k','-application','audio' if lang=='he' else 'voip','-f','ogg','-'],input=w.getvalue(),capture_output=True,check=True).stdout
    index[k]=[len(raw),len(o)]; raw+=o
open(f'{out}/voice-{lang}.bin','wb').write(raw); json.dump(index,open(f'{out}/voice-{lang}.json','w'),ensure_ascii=False,separators=(',',':')); print(lang,len(index),len(raw)>>10,'KB')
