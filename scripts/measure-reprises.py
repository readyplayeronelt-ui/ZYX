"""Measure screen-space falling tracks, flicker and successive brightening in the actual show footage."""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks

ROOT=Path(__file__).resolve().parents[1]
# These two portrait exports turn the camera image sideways after the first excerpt.
# The sky crops exclude the waterline and its mirrored sparks.
WINDOWS=[
    ('procession',6.6,10.5,False,.831),('procession',9.8,16.4,False,.831),
    ('peacock',.2,3.8,False,.493),('peacock',15.5,18.1,True,.49),
    ('peacock',29.2,33.1,True,.49),('rings',1.2,5.3,False,.493),
    ('rings',9.1,12.6,False,.493),('rings',22.5,27.0,True,.49)]

def read_window(file,begin,stop,rotate,shore):
    cap=cv2.VideoCapture(str(file))
    if not cap.isOpened():raise FileNotFoundError(file)
    cap.set(cv2.CAP_PROP_POS_MSEC,max(0,(begin-.10)*1000))
    times=[];frames=[];edges=[]
    kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))
    while True:
        ok,img=cap.read()
        if not ok:break
        t=cap.get(cv2.CAP_PROP_POS_MSEC)/1000
        if t>=stop:break
        if t<begin:continue
        if rotate:img=cv2.rotate(img,cv2.ROTATE_90_CLOCKWISE)
        h,w=img.shape[:2];field=img[:int(h*shore)]
        field=cv2.resize(field,(432,round(432*field.shape[0]/w)),interpolation=cv2.INTER_AREA)
        light=field.max(axis=2)
        edge=cv2.subtract(light,cv2.morphologyEx(light,cv2.MORPH_OPEN,kernel))
        times.append(t);frames.append(field);edges.append(edge)
    cap.release()
    return np.array(times),frames,edges

def follow(times,frames,edges):
    active=[];all_paths=[];energy=[];h,w=edges[0].shape
    for i,(t,color,edge) in enumerate(zip(times,frames,edges)):
        if active:
            old=np.float32([p[-1][1:3] for p in active]).reshape(-1,1,2)
            k=dict(winSize=(13,13),maxLevel=2,criteria=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,18,.025))
            new,forward,_=cv2.calcOpticalFlowPyrLK(edges[i-1],edge,old,None,**k)
            back,reverse,_=cv2.calcOpticalFlowPyrLK(edge,edges[i-1],new,None,**k)
            n=new.reshape(-1,2);err=np.linalg.norm((back-old).reshape(-1,2),axis=1)
            good=forward.ravel().astype(bool)&reverse.ravel().astype(bool)&(err<1.05)&(np.max(abs(n-old[:,0]),axis=1)<12)
            carry=[]
            for j,path in enumerate(active):
                x,y=n[j];ix,iy=round(float(x)),round(float(y))
                if not good[j] or not(4<ix<w-5 and 4<iy<h-5) or edge[iy-1:iy+2,ix-1:ix+2].max()<16:
                    all_paths.append(path);continue
                patch=color[iy-1:iy+2,ix-1:ix+2].reshape(-1,3)
                rgb=patch[patch.max(axis=1).argmax(),::-1]
                path.append([t,float(x),float(y),*rgb]);carry.append(path)
            active=carry
        if i%3==0 and len(active)<290:
            mask=np.zeros_like(edge);mask[5:h-5,9:w-9]=(edge[5:h-5,9:w-9]>21)*255
            mask[:round(h*.14),:round(w*.17)]=0;mask[:round(h*.14),round(w*.83):]=0
            for p in active:
                _,x,y,*_=p[-1];cv2.circle(mask,(round(x),round(y)),4,0,-1)
            fresh=cv2.goodFeaturesToTrack(edge,maxCorners=290-len(active),qualityLevel=.018,minDistance=4,mask=mask,blockSize=3)
            if fresh is not None:
                for x,y in fresh[:,0]:
                    active.append([[t,float(x),float(y),*color[round(float(y)),round(float(x)),::-1]]])
        energy.append([np.maximum(patch.astype(float)-18,0).mean() for patch in np.array_split(edge[h//6:],3,axis=1)])
    all_paths.extend(active)
    tracks=[]
    for p in all_paths:
        if len(p)<8:continue
        a=np.asarray(p);xy=a[:,1:3];dt=a[-1,0]-a[0,0]
        if dt<=.15:continue
        # Use the descending portion only, including the bend from a near-horizontal apex.
        top=int(np.argmin(gaussian_filter1d(xy[:,1],1.6)))
        a=a[top:];xy=a[:,1:3]
        if len(a)<8 or xy[-1,1]-xy[0,1]<2.4:continue
        d=xy[-1]-xy[0];span=np.linalg.norm(d);length=np.linalg.norm(np.diff(xy,axis=0),axis=1).sum()
        if span<3.5 or span/length<.42:continue
        dt=a[-1,0]-a[0,0];axis=d/span
        local=(xy-xy[0])/span;travel=local@axis;side=local@np.array([-axis[1],axis[0]])
        knots=np.linspace(a[0,0],a[-1,0],9);lv=a[:,3:6].max(axis=1)
        fit=np.array([np.interp(knots,a[:,0],z) for z in [travel,side,lv/max(24.,np.percentile(lv,85))]]).T
        tracks.append(dict(t0=round(a[0,0],3),t1=round(a[-1,0],3),height=round(d[1]/h,5),
             dx=round(d[0]/w,5),curve=np.round(np.clip(fit,[-.2,-.44,.06],[1.22,.44,1.24]),3).tolist(),
             rgb=np.rint(np.median(a[:,3:6],axis=0)).astype(int).tolist(),length=len(a)))
    fps=1/np.median(np.diff(times));intervals=[];swells=[]
    for signal in np.asarray(energy).T:
        sm=gaussian_filter1d(signal,max(1.,fps*.052));peaks,_=find_peaks(sm,distance=max(3,round(fps*.21)),
                prominence=max(.42,.08*(sm.max()-sm.min())))
        for previous,current in zip(peaks,peaks[1:]):
            trough=previous+int(np.argmin(sm[previous:current]))
            interval=float(times[current]-times[previous]);swell=float(times[current]-times[trough])
            if .25<=interval<=1.9 and .07<=swell<=1.05:
                intervals.append(interval);swells.append(swell)
    return tracks,intervals,swells

def main(folder):
    cv2.setNumThreads(2)
    clips=json.loads((ROOT/'dist/assets/hanabi/score.json').read_text(encoding='utf8'))['clips']
    files={c['key']:folder/c['file'] for c in clips};rows=[];pool=[];all_gaps=[];all_swells=[]
    for key,lo,hi,rotate,shore in WINDOWS:
        ts,colors,edges=read_window(files[key],lo,hi,rotate,shore)
        tr,gaps,swells=follow(ts,colors,edges)
        rows.append(dict(source=key,seconds=[lo,hi],rotateClockwise=rotate,frames=len(ts),descendingTracks=len(tr),
                         lobePeakIntervals=np.round(gaps,3).tolist(),valleyToPeak=np.round(swells,3).tolist()))
        all_gaps+=gaps;all_swells+=swells
        # Spread selections over the shot as well as choosing sustained moving sparks.
        bins=np.linspace(lo,hi,9)
        for a,b in zip(bins,bins[1:]):
            in_bin=[p for p in tr if a<=p['t0']<b]
            if in_bin:
                winner=max(in_bin,key=lambda p:p['length']*min(.08,p['height'])**.45)
                pool.append(dict(source=key,rotated=rotate,**winner))
    def quantiles(v):return np.round(np.quantile(v,[.25,.5,.75]),3).tolist()
    assert len(pool)>=24 and all_gaps and all_swells
    output=dict(windows=rows,tracks=pool,pulseIntervals=quantiles(all_gaps),brightening=quantiles(all_swells))
    (ROOT/'src/descent-phrases.json').write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print('windows',len(rows),'frames',sum(r['frames'] for r in rows),'descending intervals',sum(r['descendingTracks'] for r in rows),
          'curves retained',len(pool),'interquartile intervals',output['pulseIntervals'],'valley to peak',output['brightening'],flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('video_folder',type=Path);main(ap.parse_args().video_folder)
