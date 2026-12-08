"""Resolve sub-pixel-width spark ribbons at native resolution and measure their local flow."""
import argparse
import gzip
import json
import struct
from pathlib import Path
import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'dist/assets/hanabi'
TILE=3
GRID_W,GRID_H=40,30

def ribbons(img,allowed):
    # One positive ridge sample per 3px neighborhood. Its local tensor gives direction and coherence.
    h,w=img.shape[:2]
    rgb=img[:,:,::-1]
    val=rgb.max(axis=2).astype(np.float32)
    f=cv2.GaussianBlur(val,(0,0),.54)
    local=cv2.GaussianBlur(f,(0,0),3.5)
    relief=f-local
    quality=np.maximum(0,relief)*(.66+.34*f/255)*allowed
    th,tw=(h//TILE)*TILE,(w//TILE)*TILE
    cells=quality[:th,:tw].reshape(th//TILE,TILE,tw//TILE,TILE).transpose(0,2,1,3).reshape(th//TILE,tw//TILE,TILE*TILE)
    peak=cells.max(axis=2)
    by,bx=np.nonzero(peak>3.45)
    idx=cells[by,bx].argmax(axis=1)
    y,x=by*TILE+idx//TILE,bx*TILE+idx%TILE
    if len(x)>12200:
        rank=peak[by,bx]*(.52+.48*np.abs(np.sin(x*12.77+y*3.91)))
        order=np.sort(np.argpartition(rank,-12200)[-12200:])
        x,y=x[order],y[order]
    gx=cv2.Sobel(f,cv2.CV_32F,1,0,ksize=3);gy=cv2.Sobel(f,cv2.CV_32F,0,1,ksize=3)
    xx,xy,yy=[cv2.GaussianBlur(arr,(0,0),1.18)[y,x] for arr in (gx*gx,gx*gy,gy*gy)]
    angle=(.5*np.arctan2(2*xy,xx-yy)+np.pi*.5)%np.pi
    coherence=np.sqrt((xx-yy)**2+4*xy**2)/(xx+yy+1)
    # Fit the original RGB radiance after subtracting the diffuse contribution already represented by the light field.
    diffuse=cv2.GaussianBlur(rgb,(0,0),4.5)[y,x].astype(np.float32)
    radiance=np.clip(rgb[y,x].astype(np.float32)-.57*diffuse,0,255).astype(np.uint8)
    packed=np.empty((len(x),8),np.uint8)
    sx=np.rint(x*65535./max(1,w-1)).astype(np.uint16);sy=np.rint(y*65535./max(1,h-1)).astype(np.uint16)
    packed[:,0]=sx&255;packed[:,1]=sx>>8;packed[:,2]=sy&255;packed[:,3]=sy>>8
    packed[:,4:7]=radiance
    packed[:,7]=np.rint(angle/np.pi*63).astype(np.uint8)+(np.clip(coherence*3.7,0,3).astype(np.uint8)<<6)
    return packed,cv2.resize(f,(round(w*.38),round(h*.38)),interpolation=cv2.INTER_AREA).astype(np.uint8)

def run(folder,c):
    cap=cv2.VideoCapture(str(folder/c['file']));w,oh=c['sourceDimensions'];h=round(oh*c['shore'])
    allowed=np.ones((h,w),np.float32);allowed[:3]=0;allowed[-4:]=0;allowed[:,:3]=0;allowed[:,-3:]=0
    if c['key']=='procession':
        allowed[:round(h*.19),:round(w*.17)]=0
        allowed[:round(h*.19),round(w*.82):]=0
    pieces=[];flows=[];offsets=[0];previous=None
    for _ in range(c['candidateFrames']):
        ok,img=cap.read()
        if not ok:raise ValueError('Video ended early')
        packet,mono=ribbons(img[:h],allowed)
        if previous is not None:
            motion=cv2.calcOpticalFlowFarneback(previous,mono,None,.5,3,15,3,5,1.1,0)
            motion=cv2.resize(motion,(GRID_W,GRID_H),interpolation=cv2.INTER_AREA)/.38
            flows.append(np.uint8(np.clip(np.rint(motion*6)+128,0,255)))
        previous=mono
        # Byte transposition before gzip preserves positions/radiance exactly and reduces download size.
        pieces.append(packet.T.copy().tobytes());offsets.append(offsets[-1]+len(packet))
    cap.release();flows.append(np.full((GRID_H,GRID_W,2),128,np.uint8))
    dest=DEST/(c['key']+'.detail.gz')
    with dest.open('wb') as disk,gzip.GzipFile(fileobj=disk,mode='wb',compresslevel=5,mtime=0) as out:
        out.write(struct.pack('<4sIIIII',b'HDT1',len(pieces),w,h,GRID_W,GRID_H))
        out.write(np.array(offsets,'<u4').tobytes())
        for flow in flows:out.write(flow.tobytes())
        for block in pieces:out.write(block)
    print(c['key'],offsets[-1],dest.stat().st_size,flush=True)
    return offsets[-1]

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('folder',type=Path);args=p.parse_args()
    cv2.setNumThreads(3)
    score=json.loads((DEST/'score.json').read_text(encoding='utf8'))
    for clip in score['clips']:clip['fineSamples']=run(args.folder,clip)
    (DEST/'score.json').write_text(json.dumps(score,ensure_ascii=False,indent=2),encoding='utf8')

