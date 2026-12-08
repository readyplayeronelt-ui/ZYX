"""Fit individual moving filaments in the growing centres of the newest lake recording."""
from pathlib import Path
import argparse
import json
import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
STEM="92c3b0647ba7d0a23e746624dc4ddf99"
# Native pixel centres of the two inner blue/pearl blooms and the rose upper crown.
SHOTS=[("ice",.53,2.19,354,322,175),("silver",9.22,11.02,403,374,193),
       ("rose",5.35,6.92,417,70,132)]


def capture(path,row):
    label,start,end,cx,cy,radius=row
    cap=cv2.VideoCapture(str(path))
    fps=cap.get(cv2.CAP_PROP_FPS);first=round(start*fps);cap.set(cv2.CAP_PROP_POS_FRAMES,first)
    tracks,live=[],[]
    last=None
    for i in range(first,round(end*fps)+1):
        ok,image=cap.read()
        if not ok:break
        t=i/fps-start
        maxr=radius*(.095+1.08*(1-np.exp(-1.14*max(0,t))))
        y0,x0=max(0,cy-radius-6),max(0,cx-radius-6)
        crop=image[y0:cy+radius+6,x0:cx+radius+6]
        light=crop.max(axis=2)
        edge=cv2.subtract(light,cv2.GaussianBlur(light,(0,0),2.0))
        h,w=edge.shape;yy,xx=np.ogrid[:h,:w]
        radial=np.hypot(xx+x0-cx,yy+y0-cy)
        mask=((radial<maxr)&(radial>max(4.,maxr*.27))&(edge>10)).astype("uint8")*255
        mask[:4]=mask[-4:]=0;mask[:,:4]=mask[:,-4:]=0
        if last is not None and live:
            pts=np.float32([tr[-1][1:3] for tr in live]).reshape(-1,1,2)
            nxt,status,_=cv2.calcOpticalFlowPyrLK(last,edge,pts,None,winSize=(13,13),maxLevel=2)
            back,reverse,_=cv2.calcOpticalFlowPyrLK(edge,last,nxt,None,winSize=(13,13),maxLevel=2)
            good=(status[:,0]&reverse[:,0]) & (np.linalg.norm(back[:,0]-pts[:,0],axis=1)<.95)
            keep=[]
            for j,tr in enumerate(live):
                x,y=nxt[j,0];ix,iy=round(float(x)),round(float(y))
                if not good[j] or not(3<ix<w-4 and 3<iy<h-4) or radial[iy,ix]>1.09*maxr or edge[iy-1:iy+2,ix-1:ix+2].max()<7:
                    tracks.append(tr);continue
                tr.append((t,x,y,float(edge[iy-1:iy+2,ix-1:ix+2].max()),*crop[iy,ix,::-1]))
                keep.append(tr)
            live=keep
        if i%2==0 and len(live)<230:
            for tr in live:
                cv2.circle(mask,(int(tr[-1][1]),int(tr[-1][2])),3,0,-1)
            corners=cv2.goodFeaturesToTrack(edge,230-len(live),.016,3,mask=mask)
            if corners is not None:
                for x,y in corners[:,0]:
                    ix,iy=round(float(x)),round(float(y))
                    live.append([(t,x,y,float(edge[iy,ix]),*crop[iy,ix,::-1])])
        last=edge
    cap.release();tracks.extend(live);fitted=[]
    for seq in tracks:
        a=np.array(seq)
        if len(seq)<6 or np.linalg.norm(a[-1,1:3]-a[0,1:3])<2.7:continue
        if a[-1,0]<.13:continue
        xy=(a[:,1:3]+[x0-cx,y0-cy])/radius
        displacement=xy[-1]-xy[0]
        if xy[-1]@displacement<-.012:continue
        times=np.linspace(a[0,0],a[-1,0],min(9,len(a)))
        knots=np.stack([np.interp(times,a[:,0],v) for v in [xy[:,0],xy[:,1],np.clip(a[:,3]/73,.12,1.25)]],axis=-1)
        fitted.append(dict(at=round(float(a[0,0]),3),to=round(float(a[-1,0]),3),
              curve=knots.round(3).tolist(),rgb=np.median(a[:,4:7],axis=0).astype(int).tolist()))
    fitted.sort(key=lambda tr:tr["at"])
    return dict(shape=label,start=start,end=end,center=[cx,cy],radius=radius,tracks=fitted)


if __name__=="__main__":
    cli=argparse.ArgumentParser();cli.add_argument("folder",type=Path);args=cli.parse_args()
    cv2.setNumThreads(2)
    data=[capture(args.folder/(STEM+".mp4"),row) for row in SHOTS]
    print([(s["shape"],len(s["tracks"])) for s in data])
    (ROOT/"src/lake-corollas.json").write_text(json.dumps(data,separators=(",",":")),encoding="utf8")
