import sherpa_onnx,numpy as np
d='w/sherpa-onnx-whisper-medium/medium-'; R={}
def hear(a,sr,lang):
  if lang not in R: R[lang]=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d+'encoder.int8.onnx',decoder=d+'decoder.int8.onnx',tokens=d+'tokens.txt',language=lang,task='transcribe',num_threads=8)
  s=R[lang].create_stream(); a=np.concatenate([np.zeros(sr//4,np.float32),a.astype(np.float32),np.zeros(sr//2,np.float32)]); s.accept_waveform(sr,a); R[lang].decode_stream(s); return s.result.text.strip()
