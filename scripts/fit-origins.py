"""Fit screen-space lift paths and the first branching tips to the three recorded sequences."""
import argparse
import gzip
import json
import math
import struct
from pathlib import Path
from zipfile import ZipFile

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'dist/assets/hanabi'
# Approximate edit/ignition windows from the source contact sheets. Refine each lane independently.
# Each window contains a time, a formation, a horizontal range, an elevation and the number of groups.
WINDOWS = {
    'procession': [
        (.65, 'row', .14, .84, .80, 7), (4.38, 'row', .15, .85, .57, 7),
        (6.98, 'row', .14, .88, .62, 6), (7.52, 'crown', .15, .85, .52, 5),
        (8.55, 'crown', .19, .86, .54, 4), (9.39, 'crown', .14, .86, .48, 5),
        (10.08, 'crown', .16, .88, .45, 5)],
    'peacock': [
        (.26, 'crown', .14, .90, .65, 5), (1.90, 'crown', .15, .87, .47, 4),
        (3.70, 'crown', .15, .83, .68, 3), (4.84, 'fan', .51, .51, .91, 1),
        (6.26, 'crown', .11, .88, .44, 6), (8.07, 'fan', .50, .50, .91, 1),
        (8.84, 'crown', .14, .84, .43, 5), (10.54, 'crown', .24, .78, .72, 3),
        (11.08, 'row', .32, .72, .78, 3), (12.04, 'crown', .12, .87, .45, 5)],
    'rings': [
        (.15, 'fan', .50, .50, .90, 1), (.81, 'crown', .14, .89, .43, 5),
        (2.94, 'crown', .31, .73, .78, 3), (3.46, 'fan', .51, .51, .91, 1),
        (4.80, 'crown', .13, .87, .44, 5), (7.27, 'crown', .17, .85, .68, 3),
        (9.18, 'row', .22, .79, .74, 4), (9.54, 'crown', .13, .87, .45, 5),
        (11.16, 'crown', .12, .88, .42, 5)]
}
POINTS = np.dtype([('xy','<u2',2), ('move','<i2',2), ('id','<u4'), ('rgb','u1',3),
                   ('width','u1'),('angle','u1'),('length','u1'),('prev','u1'),('next','u1')])

def clip_frames(clip, folder):
    cap = cv2.VideoCapture(str(folder / clip['file']))
    edges, times = [], []
    if not cap.isOpened():
        raise FileNotFoundError(folder / clip['file'])
    w = 400
    h = round(w * clip['sampleDimensions'][1] / clip['sampleDimensions'][0])
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7,7))
    for i in range(clip['candidateFrames']):
        ok, frame = cap.read()
        if not ok:
            raise ValueError(f"{clip['key']} ended at frame {i}")
        sky = frame[:round(frame.shape[0] * clip['shore'])]
        gray = cv2.resize(sky, (w,h), interpolation=cv2.INTER_AREA).max(axis=2)
        edges.append(cv2.subtract(gray, cv2.morphologyEx(gray, cv2.MORPH_OPEN, kernel)))
        times.append(cap.get(cv2.CAP_PROP_POS_MSEC)/1000)
    cap.release()
    return np.stack(edges), np.asarray(times) - times[0]

def track_packets(name, source):
    filename = name+'.hnb.gz'
    if source.is_file():
        with ZipFile(source) as archive:
            entry = next(p for p in archive.namelist() if p.endswith('/dist/assets/hanabi/'+filename))
            raw = gzip.decompress(archive.read(entry))
    else:
        raw = gzip.decompress((source/filename).read_bytes())
    _, n, w, h = struct.unpack_from('<4sIII',raw)
    return (np.frombuffer(raw,'<u4',n,16)/1000, np.frombuffer(raw,'<u4',n+1,16+4*n),
            np.frombuffer(raw,POINTS,offset=20+8*n), w/h)

def locate(movie, ts, t, lane, y, dx, kind):
    n,h,w = movie.shape
    if kind == 'fan':
        xspan, yspan = .27, .26
    else:
        xspan, yspan = dx*.43, .17 if kind=='crown' else .145
    x0,x1 = max(0,int((lane-xspan)*w)),min(w,int((lane+xspan)*w)+1)
    y0,y1 = max(0,int((y-yspan)*h)),min(h,int((y+yspan)*h)+1)
    idx = np.where(abs(ts-t) < .20)[0]
    small = movie[:,y0:y1,x0:x1]
    power = np.array([np.maximum(small[k].astype('f4')-small[max(0,k-4)].astype('f4'),0).mean() for k in idx])
    # Find the rising edge of the first sustained increase, preceding its brightest frame.
    peak = int(np.argmax(power))
    eligible = np.where(power[:peak+1] >= max(.3,power[peak]*.55))[0]
    frame = int(idx[eligible[0] if len(eligible) else peak])
    prior = np.median(small[max(0,frame-7):max(1,frame-2)],axis=0)
    current = small[frame:min(n,frame+5)].astype('f4').mean(0)
    gained = cv2.GaussianBlur(np.maximum(current-prior,0), (0,0), 2.8)
    yy,xx = np.mgrid[y0:y1,x0:x1]
    gained *= np.exp(-.75*(((xx/w-lane)/xspan)**2+((yy/h-y)/yspan)**2))
    if kind=='fan':
        return float(ts[frame]), np.array([lane,y])
    py,px=np.unravel_index(int(np.argmax(gained)),gained.shape)
    return float(ts[frame]),np.array([(px+x0+.5)/w,(py+y0+.5)/h])

def center_from_flow(packets,opened,first,lane,expected_y,dx):
    """Back-project outgoing stars across exposures to find the junction inside a photographed crown."""
    ts,off,stars,aspect=packets
    width,height=440,round(440/aspect)
    votes=np.zeros((height,width),'f4');direction=np.zeros((2,height,width),'f4')
    yspan=.18
    for i in np.flatnonzero((ts>=opened+.10)&(ts<=opened+.43)) [::2]:
        p=stars[off[i]:off[i+1]]
        pos=p['xy'].astype(float)/65535
        mask=(abs(pos[:,0]-lane)<dx*.62)&(abs(pos[:,1]-expected_y)<yspan)&(p['next']>0)
        p=p[mask];pos=pos[mask]
        if not len(p):continue
        v=p['move'].astype(float)/65535/(ts[min(i+1,len(ts)-1)]-ts[i])
        speed=np.hypot(v[:,0]*aspect,v[:,1])
        radiance=p['rgb'].max(1).astype(float)/255
        weight=radiance**2*np.clip(speed/.06,.15,1)*np.clip(.9/(speed+.001),.12,1)
        for travel in [.86,1.18,1.52]:
            cp=pos-(ts[i]-opened)*travel*v
            take=(abs(cp[:,0]-lane)<dx*.48)&(abs(cp[:,1]-expected_y)<yspan)&(cp[:,1]>.035)&(cp[:,1]<.95)
            ix=np.clip(np.rint(cp[take,0]*(width-1)).astype(int),0,width-1)
            iy=np.clip(np.rint(cp[take,1]*(height-1)).astype(int),0,height-1)
            np.add.at(votes,(iy,ix),weight[take])
            for dim,m in enumerate([aspect,1]):
                np.add.at(direction[dim],(iy,ix),weight[take]*m*v[take,dim]/(speed[take]+.001))
    if votes.sum()<8:return first
    blur=lambda v:cv2.GaussianBlur(v,(0,0),2.8)
    strength=blur(votes)
    coherence=np.hypot(blur(direction[0]),blur(direction[1]))/(strength+.0001)
    yy,xx=np.mgrid[:height,:width]
    prior=np.exp(-.75*((xx/(width-1)-lane)/(.46*dx))**2-.4*((yy/(height-1)-expected_y)/yspan)**2)
    # Converging votes from different outgoing directions outrank a single older falling streak.
    density=strength*prior*(1.28-.88*np.clip(coherence,0,1))
    py,px=np.unravel_index(density.argmax(),density.shape)
    return np.array([px/(width-1),py/(height-1)])

def lift_knots(movie, ts, hit, center, foot, duration):
    """Accept a tip only when preceding frames support upward travel in the same narrow corridor."""
    count,h,w=movie.shape
    steps=np.linspace(0,1,13)
    # Smooth photographic prior for invisible portions. All distances are fractions of the cropped image.
    ascent=1-(1-steps)**1.34
    predicted=foot[None,:]+(center-foot)[None,:]*ascent[:,None]
    fitted=predicted.copy()
    good=np.zeros(len(steps),bool)
    for i,u in enumerate(steps[1:-1],1):
        time=hit-duration+duration*u
        if time<ts[3] or time>ts[-1]: continue
        k=int(np.abs(ts-time).argmin()); x,y=predicted[i]
        rx=max(4,round(w*.025));ry=max(4,round(h*min(.047,(foot[1]-center[1])*.16)))
        px,py=round(x*w),round(y*h)
        x0,x1=max(2,px-rx),min(w-2,px+rx+1);y0,y1=max(2,py-ry),min(h-2,py+ry+1)
        if x0>=x1 or y0>=y1: continue
        cur=movie[k,y0:y1,x0:x1].astype('f4');old=movie[k-2,y0:y1,x0:x1].astype('f4')
        travel=max(1,round((foot[1]-center[1])*h/duration * (ts[k]-ts[k-2]) * 1.34*max(.2,(1-u)**.34)))
        # Look below the current point in the previous exposure, and above it in the next.
        prev=cv2.dilate(movie[k-2],np.ones((3,3),'u1'))
        nxt=cv2.dilate(movie[min(k+2,count-1)],np.ones((3,3),'u1'))
        rows=np.arange(y0,y1)
        evidence=np.minimum(cur,np.minimum(prev[np.clip(rows+travel,0,h-1),x0:x1],
                                           nxt[np.clip(rows-travel,0,h-1),x0:x1])).astype('f4')
        evidence *= np.clip((cur-old+8)/42,0,1)
        gy,gx=np.mgrid[y0:y1,x0:x1]
        evidence*=np.exp(-.8*(((gx-px)/rx)**2+((gy-py)/ry)**2))
        iy,ix=np.unravel_index(evidence.argmax(),evidence.shape)
        if evidence[iy,ix]<max(13.,3*np.median(cur)+5):continue
        fitted[i]=[(x0+ix+.5)/w,(y0+iy+.5)/h]
        good[i]=True
    # A solitary bright pixel is insufficient evidence of a rising head.
    good &= (np.convolve(good.astype(int),np.ones(5,int),'same')>=2)
    deviation=(fitted-predicted)*good[:,None]
    for dim in range(2):fitted[:,dim]=predicted[:,dim]+np.convolve(deviation[:,dim],[.18,.64,.18],'same')
    fitted[0],fitted[-1]=foot,center
    fitted[:,1]=np.minimum.accumulate(np.clip(fitted[:,1],center[1],foot[1]))
    return fitted, int(good.sum())

def tips(packets, time, center, radii, kind, placement=None):
    stamps,off,pts,aspect=packets
    frame=int(abs(stamps-time).argmin())
    points=pts[off[frame]:off[frame+1]]
    xy=points['xy'].astype(float)/65535
    d=(xy-center)/radii
    r=np.linalg.norm(d,axis=1)
    angle=np.arctan2(-d[:,1], d[:,0])
    take=(r>.21)&(r<1.06)
    if placement is not None:take &= points['id']//500000==placement+1
    if kind=='fan': take &= angle>-.02
    if not np.any(take):return []
    points,xy,r,angle=points[take],xy[take],r[take],angle[take]
    phase=(angle+2*math.pi)%(2*math.pi)
    n=29 if kind=='fan' else 34
    end=math.pi if kind=='fan' else 2*math.pi
    sector=np.floor(phase*n/end).astype(int)
    travel=points['move'].astype(float)/65535
    dot=np.sum(travel*(xy-center)*[aspect**2,1],axis=1)
    intensity=points['rgb'].max(1)/255
    result=[]
    for b in range(n):
        inds=np.where(sector==b)[0]
        if not len(inds):continue
        wanted=np.quantile(r[inds],.68)
        quality=intensity[inds]*(.78+.22*(dot[inds]>0))*(.88+.12*points['next'][inds])*np.exp(-2*abs(r[inds]-wanted))
        p=inds[int(quality.argmax())]
        dt=stamps[min(len(stamps)-1,frame+1)]-stamps[frame]
        velocity=travel[p]/dt if points['next'][p] and dt>0 else np.zeros(2)
        at_handoff=xy[p]+velocity*(time-stamps[frame])
        result.append([*np.round(at_handoff,5).tolist(),*map(int,points[p]['rgb']),*np.round(velocity,5).tolist()])
    return result

def make_event(stamp, center, measured, kind, radii, knots, support, lead, name, start):
    duration=.48 if kind=='fan' else .52
    return dict(label=name, kind=kind, start=round(start,4), open=round(stamp,4),
                finish=round(stamp+duration,4), observed=round(measured,4), support=support,
                center=np.round(center,5).tolist(), radii=np.round(radii,5).tolist(),
                path=np.round(knots,5).tolist(), tips=lead)

def read_show(video_folder, clip, source):
    name=clip['key']; movie,ts=clip_frames(clip,video_folder); packed=track_packets(name,source)
    events=[]; chapter=clip['play'][0]; aspect=packed[-1]
    for block,(rough,kind,x1,x2,y,n) in enumerate(WINDOWS[name]):
        for i,lane in enumerate(np.linspace(x1,x2,n)):
            dx=(x2-x1)/(n-1) if n>1 else .45
            cy=y-(lane-.5)*.15 if name=='procession' else y
            measured,center=locate(movie,ts,rough,lane,cy,dx,kind)
            early=block==0
            # The recording begins mid-pattern. Make room on the existing clock for its missing beginning.
            stamp=max(measured,chapter+.79+.13*abs(i-(n-1)/2)) if early else measured
            if not early and block==1 and name=='rings':stamp=max(stamp,1.28+.09*abs(i-(n-1)/2))
            if kind!='fan':
                center=center_from_flow(packed,stamp,center,lane,cy,dx)
            radx=.47 if kind=='fan' else min(.15,max(.048,dx*.69))
            rady=.43 if kind=='fan' else min(.27,radx*aspect*(.88 if kind=='row' else 1.07))
            radii=np.array([radx,rady]);distance=max(.045,.988-center[1])
            duration=min(1.46,max(.46,.37+1.29*distance))
            start=max(chapter,stamp-duration)
            foot=np.array([np.clip(center[0]+(.5-center[0])*(.26 if kind=='crown' else .14),.07,.93),.989])
            knots,support=lift_knots(movie,ts,measured,center,foot,duration)
            handoff=stamp+(.48 if kind=='fan' else .52)
            lead=tips(packed,handoff,center,radii,kind)
            if len(lead)<3:lead=tips(packed,handoff,center,radii*1.18,kind)
            if len(lead)<3:continue
            events.append(make_event(stamp,center,measured,kind,radii,knots,support,lead,
                                     f'{name}-{block+1}.{i+1}',start))
    return sorted(events,key=lambda e:e['open'])

def finale_events(clips, sets, packets):
    score=json.loads((ROOT/'analysis/终章动作谱.json').read_text(encoding='utf8'))
    sizes={c['key']:np.array(c['sourceDimensions'])*[1,c['shore']] for c in clips}
    packed=track_packets('finale',packets)
    events=[]
    for idx,p in enumerate(score['placements']):
        key,lo,_,cx,cy,rx,ry=score['motifs'][p['motif']]
        source=min(sets[key],key=lambda e:abs(e['observed']-lo)+1.25*abs(e['center'][0]-cx))
        ratio=sizes[key][1]/sizes[key][0]
        theta=math.radians(p['turn']);cs,sn=math.cos(theta),math.sin(theta)
        def project(pt):
            x=(pt[0]-cx)*p['r']/rx*(-1 if p['flip'] else 1)
            y=(pt[1]-cy)*ratio*p['r']/rx
            return np.array([p['x']+cs*x-sn*y,p['y']+(sn*x+cs*y)*1024/560])
        # The montage crops material at different ages. Anchor the bridge to the photographed patch being placed.
        home=np.array([p['x'],p['y']]); cap=np.array([p['r']*.42,p['r']*.68])
        center=home+np.clip(project(source['center'])-home,-cap,cap)
        kind='fan' if p['motif'] in ('silverFan','jadeFan','paleStars') else ('row' if p['motif']=='risingBand' else 'crown')
        if kind=='fan':center[1]=min(.92,p['y']+.23*p['r'])
        center=np.clip(center,[.025,.12],[.975,.945])
        rad=np.array([p['r']*1.04,min(.5,p['r']*1.68)])
        stamp=p['start']+.16
        if p['start']<.01:stamp=.81
        if p['start']<1 and p['start']>.01:stamp=max(stamp,1.05)
        foot=np.array([np.clip(center[0]+(.5-center[0])*.38,.13,.87),.989])
        path=np.array(source['path']);base=path[0];delta=path[-1]-base
        frac=(path[:,1]-base[1])/min(-.005,delta[1])
        shifted=foot+(center-foot)*frac[:,None]
        shifted[:,0]+=(path[:,0]-base[0]-delta[0]*frac)*(.50 if p['flip'] else -.50)
        shifted[0],shifted[-1]=foot,center
        dur=.47+1.22*(.99-center[1])
        handoff=stamp+(.48 if kind=='fan' else .52)
        lead=tips(packed,handoff,center,rad,kind,idx)
        if len(lead)<4:
            expanded=tips(packed,handoff,center,rad*1.30,kind,idx)
            if len(expanded)>len(lead):lead=expanded
        if len(lead)<3:
            lead=[[*np.round(project(t[:2]),5).tolist(),*t[2:5],
                   *np.round(project(np.array(t[:2])+t[5:7])-project(t[:2]),5).tolist()] for t in source['tips']]
        e=make_event(stamp,center,source['observed'],kind,rad,shifted,source['support'],lead,
                     'finale-'+str(idx+1),max(0,stamp-dur))
        e['source']=source['label'];e['placement']=idx
        events.append(e)
    return events

def complete_lifts(sets):
    # Transplant measured normalized travel only where the edit hides most of a stem.
    donors=[e for rows in sets.values() for e in rows if e['support']>=4 and .989-e['center'][1]>.10]
    for rows in sets.values():
        for e in rows:
            if e['support']>=3 or not donors:continue
            donor=min(donors,key=lambda d: abs(e['center'][1]-d['center'][1])+
                      .12*(e['kind']!=d['kind'])+.04*abs(e['center'][0]-d['center'][0]))
            a=np.array(e['path']); b=np.array(donor['path'])
            u=(b[:,1]-b[0,1])/(b[-1,1]-b[0,1])
            travel=a[0]+(a[-1]-a[0])*u[:,None]
            travel[:,0]+=.54*(b[:,0]-b[0,0]-(b[-1,0]-b[0,0])*u)
            e['path']=np.round(.75*travel+.25*a,5).tolist()
            e['liftReference']=donor['label']

def time_openings(sets, packets):
    phrases=json.loads((ROOT/'src/descent-phrases.json').read_text(encoding='utf8'))
    for key,events in sets.items():
        packed=track_packets(key,packets)
        for i,e in enumerate(events):
            crest=e['open']; kind=e['kind']; cy=e['center'][1]
            sample=phrases['brightening'][(i+1)%3]
            variation=.5+.5*math.sin(i*1.92+e['center'][0]*23)
            # The coast belongs to the single still-moving ember. The next interval is the opening itself.
            dwell=np.clip(.15+.24*sample+.10*variation+.16*(1-cy)+(.07 if kind=='crown' else 0),.20,.48)
            expand=np.clip(.55+.50*sample+.13*variation+.20*(1-cy)+(.09 if kind=='crown' else 0),.69,1.07)
            if e['label']=='peacock-4.1':dwell,expand=.22,.73
            e['crest']=crest;e['open']=round(crest+float(dwell),4);e['finish']=round(e['open']+float(expand),4)
            center=np.array(e['center']);radii=np.array(e['radii'])
            lead=tips(packed,e['finish'],center,radii,kind,e.get('placement'))
            if len(lead)<5:lead=tips(packed,e['finish'],center,radii*1.18,kind,e.get('placement'))
            if len(lead)>=3:e['tips']=lead
            else:e['tipReference']='preceding photographed exposure'

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('video_folder',type=Path)
    parser.add_argument('--base',type=Path,default=ASSETS,help='Newly extracted motion directory or original unretouched project ZIP')
    args=parser.parse_args()
    if args.base.is_file():
        with ZipFile(args.base) as archive:
            retouched=any(p.endswith('/dist/assets/hanabi/origin-fit.json') for p in archive.namelist())
    else:
        retouched=(args.base/'origin-fit.json').is_file()
    if retouched:
        parser.error('Use fresh motion packets or pass --base pointing to the original unretouched project ZIP.')
    cv2.setNumThreads(2)
    clips=json.loads((ASSETS/'score.json').read_text(encoding='utf8'))['clips']
    result={c['key']:read_show(args.video_folder,c,args.base) for c in clips}
    complete_lifts(result)
    result['finale']=finale_events(clips,result,args.base)
    time_openings(result,args.base)
    (ROOT/'src/origins.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    for name,events in result.items():
        print(name,len(events),'groups;',sum(len(e['tips']) for e in events),'sampled tips;',
              sum(e['support']>=3 for e in events),'groups with at least three supported rising positions')

