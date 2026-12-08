"""Trace curved, subpixel highlight ridges inside a filmed exposure."""
import argparse
import gzip
import json
import struct
from pathlib import Path
import cv2
import numpy as np
ROOT=Path(__file__).resolve().parents[1];DEST=ROOT/'dist/assets/hanabi'

def extract(folder,c):
    w,oh=c['sourceDimensions'];h=round(oh*c['shore'])
    lsd=cv2.createLineSegmentDetector(cv2.LSD_REFINE_NONE,.84,.55,1.35,25.,0.,.55,512)
    cap=cv2.VideoCapture(str(folder/c['file']));chunks=[];counts=[0]
    for _ in range(c['candidateFrames']):
        ok,img=cap.read()
        if not ok:raise ValueError(c['file'])
        rgb=img[:h,:,::-1];lum=rgb.max(axis=2)
        lines=lsd.detect(lum)[0];pieces=np.empty((0,16),np.uint8)
        if lines is not None:
            a=lines[:,0,:2];b=lines[:,0,2:];d=b-a;length=np.linalg.norm(d,axis=1)
            m=(a+b)*.5
            good=(length>4)&(length<.16*w)&(m[:,1]<h-4)&~((m[:,1]>h*.86)&(np.abs(d[:,1])<.07*length))
            if c['key']=='procession':good&=~((m[:,1]<h*.19)&((m[:,0]<w*.17)|(m[:,0]>w*.82)))
            a,b,d,length=a[good],b[good],d[good],length[good]
            normal=np.column_stack((-d[:,1],d[:,0]))/np.maximum(length,1)[:,None]
            # LSD estimates a contrast edge. Recenter it on the luminous ridge and fit its curvature.
            def probe(points):
                x=np.clip(np.rint(points[:,:,0]).astype(int),0,w-1);y=np.clip(np.rint(points[:,:,1]).astype(int),0,h-1)
                return rgb[y,x]
            rails=[];colors=[];strengths=[]
            steps=np.arange(-3,4,dtype=np.float32)
            for frac in (.08,.5,.92):
                p=(a+d*frac)[:,None,:]+normal[:,None,:]*steps[None,:,None]
                vals=probe(p);powers=vals.max(axis=2).astype(float)
                pick=np.argmax(powers-.85*np.abs(steps),axis=1);idx=np.arange(len(pick))
                rails.append(p[idx,pick]);cols=vals[idx,pick].astype(float)
                low=np.minimum(vals[:,0],vals[:,-1]).astype(float);colors.append(np.maximum(0,cols-.50*low))
                strengths.append(powers[idx,pick]-np.minimum(powers[:,0],powers[:,-1]))
            keep=np.mean(strengths,axis=0)>7.0
            begin,mid,end=[x[keep] for x in rails]
            # Control point of a quadratic Bezier passing through the observed middle sample.
            control=2*mid-(begin+end)*.5
            coords=np.clip(np.column_stack((begin,control,end))*4,0,65535).astype('<u2')
            colors=np.clip(np.mean(colors,axis=0)[keep],0,255).astype(np.uint8)
            weight=np.clip(np.mean(strengths,axis=0)[keep],0,255).astype(np.uint8)
            pieces=np.column_stack((coords.view(np.uint8).reshape(-1,12),colors,weight)).astype(np.uint8)
        chunks.append(pieces.tobytes());counts.append(counts[-1]+len(pieces))
    cap.release()
    with (DEST/(c['key']+'.curves.gz')).open('wb') as out,gzip.GzipFile(fileobj=out,mode='wb',mtime=0,compresslevel=6) as gz:
        gz.write(struct.pack('<4sIII',b'CRV1',len(chunks),w,h));gz.write(np.array(counts,'<u4').tobytes())
        for chunk in chunks:gz.write(chunk)
    print(c['key'],counts[-1],flush=True);return counts[-1]
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('folder',type=Path);args=p.parse_args();cv2.setNumThreads(3)
    clips=json.loads((DEST/'score.json').read_text(encoding='utf8'))['clips']
    result={c['key']:extract(args.folder,c) for c in clips}
    (ROOT/'analysis/strand-counts.json').write_text(json.dumps(result,indent=2),encoding='utf8')

