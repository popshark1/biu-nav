"""Makes public/voice-<lang>.bin/.json: each sentence part as an Ogg Opus clip, and where it is in the file.
Run it in a folder that holds m/ (the voices) and w/ (Whisper medium, used to pick the clearest Hebrew takes).
usage: make.py clips.json modelsDir outDir lang. Models: Piper voices from the sherpa-onnx releases."""
import sys,json,re,subprocess,io,os,difflib,numpy as np,soundfile as sf
sys.path[:0]=[os.path.dirname(os.path.abspath(__file__))]
from tts import P
from hebrew import ipa as he
clips,_,out,lang=sys.argv[1:5]; keys=json.load(open(clips))[lang]
V={'he':('cs_CZ-jirka-medium',1.22),'en':('en_US-ljspeech-medium',1.05),'ar':('ar_JO-SA_dii-high',1.08),'am':('cs_CZ-jirka-medium',1.15)}[lang]; p=P('vits-piper-'+V[0])
esp=lambda t,v:' '.join(subprocess.run(['espeak-ng','-q','--ipa','-v',v,t],capture_output=True,text=True).stdout.split())
AM=str.maketrans({'ɨ':'ɪ','ə':'ɛ','`':None,'ʼ':None,'ʔ':None,'h':'ɦ','w':'v','ʕ':None})
def ipa(t):
    if lang=='he': return re.sub(r'ˈ([aeiou])(?!ː)',r'ˈ\1ː',he(t))
    if lang=='am': return esp(t,'am').translate(AM)
    return esp(t,{'en':'en-us','ar':'ar'}[lang])
def voice(t,noise=.25):
    i=ipa(t)+'.'; a=p.say(''.join(c for c in i if c in p.m),speed=V[1],noise=noise,nw=.3)
    e=np.convolve(np.abs(a),np.ones(200)/200,'same'); k=np.where(e>.012)[0]; a=a[max(0,k[0]-300):k[-1]+900]
    f=250; a[:f]*=np.linspace(0,1,f); a[-f:]*=np.linspace(1,0,f); rms=np.sqrt((a**2).mean()); a=np.tanh(a*(.13/rms)); return a*min(1,.95/np.abs(a).max())
CORE=[k for k in keys if not re.search(r'\d',k)][:30]+['בעוד %d מטרים'%m for m in (30,50,100,200,300)] if lang=='he' else []
if CORE:
    from asr import hear
    n=lambda s:re.sub(r'[^א-ת0-9]','',s); num={'30':'שלושים','50':'חמישים','100':'מאה','200':'מאתיים','300':'שלושמאות'}
raw=b''; index={}; log=[]
for k in keys:
    if k in CORE:
        best=(-1,None,'')
        for noise in (.1,.25,.45,.6):
            a=voice(k,noise); h=hear(a,p.sr,'he'); g=max(difflib.SequenceMatcher(None,n(k),n(h)).ratio(),difflib.SequenceMatcher(None,n(re.sub(r'\d+',lambda m:num[m[0]],k)),n(h)).ratio())
            if g>best[0]: best=(g,a,h)
            if g==1: break
        a=best[1]; log.append(f'{best[0]:.2f} {k} | {best[2]}')
    else: a=voice(k)
    w=io.BytesIO(); sf.write(w,a,p.sr,format='WAV'); o=subprocess.run(['ffmpeg','-v','error','-i','-','-ac','1','-c:a','libopus','-b:a','16k','-application','voip','-f','ogg','-'],input=w.getvalue(),capture_output=True,check=True).stdout
    index[k]=[len(raw),len(o)]; raw+=o
open(f'{out}/voice-{lang}.bin','wb').write(raw); json.dump(index,open(f'{out}/voice-{lang}.json','w'),ensure_ascii=False,separators=(',',':')); print(lang,len(index),len(raw)>>10,'KB'); print('\n'.join(log))
