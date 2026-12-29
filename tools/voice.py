"""Builds the tape voice. voice/custom/en_<id>_<n>.wav (your own recording) wins over synthesis."""
import json, os, subprocess, sys, wave, base64, re
from concurrent.futures import ThreadPoolExecutor
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VOICE,SPEED='am_onyx',0.86
kok=None
def synth(text,out):
    """Kokoro-82M (Apache 2.0), runs locally. KOKORO_DIR = folder with model.onnx and voices.bin"""
    global kok
    if kok is None:
        from kokoro_onnx import Kokoro
        k=os.environ['KOKORO_DIR']; kok=Kokoro(k+'/model.onnx',k+'/voices.bin')
    import numpy as np
    x,rate=kok.create(text,voice=VOICE,speed=SPEED,lang='en-us')
    with wave.open(out,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes((np.clip(x,-1,1)*32000).astype('<i2').tobytes())
def custom(name):
    for e in ('mp3','wav','ogg','m4a','flac','opus','webm'):
        f=f'{root}/voice/custom/{name}.{e}'
        if os.path.exists(f): return f
def split(f,lines):
    """find the longest pauses near the expected places (by text length) and return [(from,to)]"""
    dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
    t=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','silencedetect=noise=-38dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
    st=[float(x) for x in re.findall(r'silence_start: ([-\d.]+)',t)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',t)]
    if len(en)<len(st): en.append(dur)
    sil=list(zip(st,en)); a=sil[0][1] if sil and sil[0][0]<=.05 else 0; b=sil[-1][0] if sil and sil[-1][1]>=dur-.05 else dur
    inner=[s for s in sil if s[0]>a+.05 and s[1]<b-.05]; n=len(lines)-1
    if n==0: return [(a,b)]
    if len(inner)<n: raise SystemExit(f'{f}: found {len(inner)} pauses, need at least {n}. Leave longer pauses between lines.')
    sents=[re.findall(r'[^.?!]+[.?!]+["”]?\s*',l) or [l] for l in lines]
    if len(inner)<sum(map(len,sents))-1: sents=[[l] for l in lines]      # too few pauses: lines only
    seg=[len(x)+4 for r in sents for x in r]; ends=[]; c=0
    for r in sents: c+=len(r); ends.append(c)                             # sentence after which each line ends
    talk=(b-a)-sum(y-x for x,y in sorted(inner,key=lambda z:z[0]-z[1])[:len(seg)-1]); k=talk/sum(seg)
    P=[(a,a)]+inner+[(b,b)]; N=len(seg); m=len(P); INF=1e18
    D=[[INF]*m for _ in range(N+1)]; B=[[0]*m for _ in range(N+1)]; D[0][0]=0
    for i in range(1,N+1):
        e=seg[i-1]*k; bonus=6 if i in ends else 1.5
        for j in ([m-1] if i==N else range(i,m-1)):
            for q in range(i-1,j):
                if D[i-1][q]<INF:
                    v=D[i-1][q]+(P[j][0]-P[q][1]-e)**2/e-bonus*min(P[j][1]-P[j][0],1.2)*.3
                    if v<D[i][j]: D[i][j]=v; B[i][j]=q
    path=[m-1]
    for i in range(N,0,-1): path.append(B[i][path[-1]])
    path.reverse(); at=[0]+[path[e] for e in ends]
    return [(max(0,P[at[i]][1]-.05),P[at[i+1]][0]+.08) for i in range(len(lines))]
# deep voice + doubled lower tone + phone/tape band + noise
FX=("[0:a]aresample=44100,asplit=3[a][b][c];"
 "[a]asetrate=44100*0.88,aresample=44100,atempo=1.08[a1];"
 "[b]asetrate=44100*0.70,aresample=44100,atempo=1.357,volume=0.55[b1];"
 "[c]asetrate=44100*0.90,aresample=44100,atempo=1.056,adelay=26,volume=0.3[c1];"
 "[a1][b1][c1]amix=3:duration=longest:normalize=0,highpass=f=130,lowpass=f=4200,"
 "acompressor=threshold=0.08:ratio=5:makeup=3,vibrato=f=4.5:d=0.04,aecho=0.8:0.6:41|77:0.22|0.12,volume=2,alimiter=limit=0.85[v];"
 "anoisesrc=color=pink:amplitude=0.016:r=44100,lowpass=f=5000[n];[v][n]amix=2:duration=first:normalize=0")
lines=json.load(open(root+'/src/voice_lines.json')); out={}
os.makedirs(root+'/voice/raw',exist_ok=True); os.makedirs(root+'/voice/fx',exist_ok=True); os.makedirs(root+'/voice/custom',exist_ok=True)
def run(*a): subprocess.run(['ffmpeg','-nostdin','-y','-loglevel','error',*a],check=True,timeout=60)
def length(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
# subtitles stay the same, the voice reads this instead (same spelling, different pronunciation)
SAY={'Live or die':'Liv or die','finally read it':'finally red it'}
def spoken(t):
    for x,y in SAY.items(): t=t.replace(x,y)
    return t
jobs=[]; tag=f'{VOICE} {SPEED} '
for k,v in lines.items():
    for lang in('en',):
        whole=custom(f'{lang}_{k}'); parts=split(whole,v) if whole else None
        if whole: print(f'{lang}_{k}: your recording ->',[f'{y-x:.1f}s' for x,y in parts])
        for i,t in enumerate(v):
            n=f'{lang}_{k}_{i}'; r=custom(n); cut=None
            if whole and not r: r=whole; cut=parts[i]
            if not r:
                r=f'{root}/voice/raw/{n}.wav'; m=r+'.txt'
                if not (os.path.exists(r) and os.path.exists(m) and open(m).read()==tag+spoken(t)): print('new clip:',n); synth(spoken(t),r); open(m,'w').write(tag+spoken(t))
            jobs.append((n,r,cut))
def fx(job):
    n,r,cut=job; o=f'{root}/voice/fx/{n}.mp3'; w=f'{root}/voice/fx/{n}.tmp.wav'
    run(*(['-ss',f'{cut[0]:.3f}','-t',f'{cut[1]-cut[0]:.3f}'] if cut else []),'-i',r,'-ac','1','-ar','44100',w)
    d=length(w)+.25
    run('-i',w,'-filter_complex',FX.replace('anoisesrc=',f'anoisesrc=d={d:.2f}:'),'-t',f'{d:.2f}','-ac','1','-ar','32000','-c:a','libmp3lame','-b:a','48k',o)
    os.remove(w); return n,{'d':round(length(o),2),'b':base64.b64encode(open(o,'rb').read()).decode()}
with ThreadPoolExecutor(4) as ex: out=dict(ex.map(fx,jobs))
json.dump(out,open(root+'/src/voice_data.json','w'))
print(len(out),'files',sum(x['d'] for x in out.values()),'s',os.path.getsize(root+'/src/voice_data.json')//1024,'KB')
