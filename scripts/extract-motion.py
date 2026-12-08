"""Track luminous features at source frame rate. Outputs motion vectors, not images.
Usage: python scripts/extract-motion.py <folder holding the three MP4s>
Analysis dependencies: numpy, scipy, opencv-python-headless. Site playback needs none.
"""
import argparse
import csv
import hashlib
import json
import math
import struct
from pathlib import Path

import cv2
import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist/assets/hanabi"
ANALYSIS = ROOT / "analysis"
CLIPS = [
    dict(key="procession", file="8a1b19043b9ff13ec432061a758edc55.mp4", end=17.0,
         shore=.831, width=880, name="金穗齐鸣", play=[.34,16.88],
         regions=[("wide", .50,.59,.47,.38),("left",.24,.57,.15,.27),("right",.72,.52,.19,.29)],
         fan=(.50,.99), cornerMask=True),
    dict(key="peacock", file="283754a5028943dd217e1af55e71a504.mp4", end=14.0,
         shore=.493, width=608, name="孔雀之舞", play=[0,14.0],
         regions=[("dome",.50,.78,.43,.24),("upper",.50,.39,.48,.35)],
         fan=(.50,.995), cornerMask=False),
    dict(key="rings", file="e0e1572cba120439fed8f9f84121f8e6.mp4", end=13.0,
         shore=.497, width=608, name="青星重轮", play=[0,13.0],
         regions=[("fan",.50,.77,.44,.24),("left",.27,.53,.27,.37),("right",.72,.48,.28,.42)],
         fan=(.50,.995), cornerMask=False),
]
# Normalized position + displacement to the next matched observation, persistent track ID,
# RGB, optical width, tangent, photographic trail length, previous/next associations.
REC = np.dtype([("x","<u2"),("y","<u2"),("dx","<i2"),("dy","<i2"),("id","<u4"),
                ("r","u1"),("g","u1"),("b","u1"),("size","u1"),("angle","u1"),
                ("length","u1"),("prev","u1"),("next","u1")])
assert REC.itemsize == 20
GAUSS = lambda a, s: cv2.GaussianBlur(a,(0,0),s)

def digest(path):
    with open(path,"rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()

def weighted_q(values, weights, q):
    if not len(values): return 0.
    order=np.argsort(values)
    return float(np.interp(q*np.sum(weights),np.cumsum(weights[order]),values[order]))

def detect(sky, mask):
    # Use local contrast to separate sparks from diffuse smoke, buildings and dark sky.
    val=sky.max(axis=2).astype(np.float32)
    smooth=GAUSS(val,.78)
    band=smooth-GAUSS(smooth,3.4)
    response=(band*.85+smooth*.18)*mask
    peaks=(response>=cv2.dilate(response,np.ones((3,3),np.uint8))-.0001)&(response>7.4)&(band>1.35)&(smooth>17)
    ys,xs=np.nonzero(peaks)
    strength=response[ys,xs]
    if len(xs)>2660:
        # Retain spatially distributed fine stars in a finale, not just its blown-out core.
        rank=strength*(.75+.25*np.abs(np.sin(xs*1.27+ys*2.17)))
        keep=np.argpartition(rank,-2660)[-2660:]; ys,xs=ys[keep],xs[keep]
        strength=strength[keep]
    pos=np.column_stack((xs,ys)).astype(np.float32)
    colors=sky[ys,xs,::-1].copy()
    # Local structure tensor yields the direction and elongation of the filmed streak.
    gx=cv2.Sobel(smooth,cv2.CV_32F,1,0,ksize=3);gy=cv2.Sobel(smooth,cv2.CV_32F,0,1,ksize=3)
    xx,xy,yy=[GAUSS(a,1.65)[ys,xs] for a in [gx*gx,gx*gy,gy*gy]]
    anis=np.sqrt((xx-yy)**2+4*xy**2)/(xx+yy+1)
    theta=(.5*np.arctan2(2*xy,xx-yy)+np.pi/2)%np.pi
    width=np.clip(.52+np.sqrt(smooth[ys,xs]/(np.maximum(1,band[ys,xs])+4))*.48,.65,3.4)
    length=np.clip((anis**2)*width*3.9,0,11)
    return pos,colors,width,theta,length,strength,smooth

def associate(a,b):
    """Follow forward optical flow then assign unique, color-consistent neighbors.
    Reverse-flow disagreement rejects scene cuts and disappearing highlights."""
    if not len(a["pos"]) or not len(b["pos"]): return np.empty(0,int),np.empty(0,int)
    prev,cur=a["small"],b["small"]
    changed=np.mean(cv2.absdiff(prev,cur))
    if changed>39: return np.empty(0,int),np.empty(0,int)
    flow=cv2.calcOpticalFlowFarneback(prev,cur,None,.5,3,13,2,5,1.1,0)
    back=cv2.calcOpticalFlowFarneback(cur,prev,None,.5,3,13,2,5,1.1,0)
    sx,sy=(prev.shape[1]/a["w"],prev.shape[0]/a["h"])
    scale=np.array([sx,sy],np.float32)
    def sample(field,points):
        q=np.rint(points*scale).astype(int);q[:,0]=np.clip(q[:,0],0,prev.shape[1]-1);q[:,1]=np.clip(q[:,1],0,prev.shape[0]-1)
        return field[q[:,1],q[:,0]]/scale
    estimate=a["pos"]+sample(flow,a["pos"])
    k=min(3,len(b["pos"]))
    dist,ind=cKDTree(b["pos"]).query(estimate,k=k,distance_upper_bound=5.4)
    dist=dist.reshape(-1,k);ind=ind.reshape(-1,k)
    ia,slot=np.nonzero(np.isfinite(dist)); ib=ind[ia,slot]
    if not len(ia):return ia,ib
    backpos=b["pos"]+sample(back,b["pos"])
    reverse=np.linalg.norm(backpos[ib]-a["pos"][ia],axis=1)
    colorDist=np.linalg.norm(a["col"][ia].astype(float)-b["col"][ib],axis=1)
    cost=dist[ia,slot]+.5*reverse+.017*colorDist
    good=(reverse<7.25)&(colorDist<146)&(cost<9.)
    ia,ib,cost=ia[good],ib[good],cost[good]
    ua=np.zeros(len(a["pos"]),bool);ub=np.zeros(len(b["pos"]),bool)
    aa=[];bb=[]
    for ix in np.argsort(cost):
        i,j=ia[ix],ib[ix]
        if not ua[i] and not ub[j]:
            ua[i]=ub[j]=True;aa.append(i);bb.append(j)
    return np.array(aa,int),np.array(bb,int)

def frame_measures(f,c):
    p=f["pos"]; w,h=f["w"],f["h"]
    norm=p/np.array([w,h]);power=f["strength"]
    metrics={}
    for name,x,y,rx,ry in c["regions"]:
        sel=(abs(norm[:,0]-x)<rx)&(abs(norm[:,1]-y)<ry)
        if np.sum(sel)<5: metrics[name]=None;continue
        part=p[sel]; weights=power[sel]
        center=np.average(part,axis=0,weights=weights)
        delta=(part-center)/w; radii=np.hypot(delta[:,0],delta[:,1])
        axes=np.sqrt(np.maximum(np.linalg.eigvalsh(np.cov(delta.T,aweights=weights)),0))[::-1]
        metrics[name]=[round(float(center[0]/w),4),round(float(center[1]/h),4),
             round(weighted_q(radii,weights,.50),4),round(weighted_q(radii,weights,.90),4),
             round(float(axes[0]),4),round(float(axes[1]),4)]
    anchor=np.array(c["fan"])*[w,h];rel=p-anchor
    bins=np.clip((np.arctan2(-rel[:,1],rel[:,0])*24/np.pi).astype(int),0,23)
    radial=np.linalg.norm(rel,axis=1)/w
    fan=[round(weighted_q(radial[bins==i],power[bins==i],.88),4) if np.sum(bins==i)>2 else 0 for i in range(24)]
    if len(f["col"]):
        rgb=np.average(f["col"],axis=0,weights=power)
    else:rgb=[0,0,0]
    return {"time":round(f["ms"]/1000,4),"stars":len(p),"power":int(power.sum()),"rgb":[round(v) for v in rgb],
            "forms":metrics,"fanRadii":fan}

def extract(c, folder):
    file=folder/c["file"]
    cap=cv2.VideoCapture(str(file)); fps=cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened():raise RuntimeError(file)
    ow,oh=[int(cap.get(k)) for k in (cv2.CAP_PROP_FRAME_WIDTH,cv2.CAP_PROP_FRAME_HEIGHT)]
    w=c["width"];h=int(round(w/ow*oh*c["shore"]))
    mask=np.ones((h,w),np.float32);mask[:2]=0;mask[-3:]=0;mask[:,:2]=0;mask[:,-2:]=0
    if c["cornerMask"]:
        # Stationary corner labels in the source are outside the performance field.
        mask[:round(h*.15),:round(w*.16)]=0;mask[:round(h*.15),round(w*.82):]=0
    flow_size=(round(w*.44),round(h*.44))
    rows=[]; measures=[]; frame_ms=[]; counts=[0]; tracks={};next_id=0; prev=None;links=0
    peak_observation=0
    while True:
        ok,img=cap.read()
        if not ok:break
        ms=cap.get(cv2.CAP_PROP_POS_MSEC)
        # Some muxers start the video a few ms after the audio.
        if not frame_ms: first_ms=ms
        rel_ms=ms-first_ms
        if rel_ms>c["end"]*1000+.51:break
        sky=cv2.resize(img[:round(oh*c["shore"])],(w,h),interpolation=cv2.INTER_AREA)
        pos,col,width,angle,length,strength,gray=detect(sky,mask)
        small=cv2.resize(np.uint8(np.clip(gray,0,255)),flow_size,interpolation=cv2.INTER_AREA)
        n=len(pos); arr=np.zeros(n,dtype=REC)
        arr["x"]=np.rint(pos[:,0]*65535/(w-1));arr["y"]=np.rint(pos[:,1]*65535/(h-1))
        arr["r"],arr["g"],arr["b"]=col.T;arr["size"]=np.rint(width*16)
        arr["angle"]=np.rint(angle*255/np.pi);arr["length"]=np.rint(length*12)
        f={"pos":pos,"col":col,"strength":strength,"small":small,"rec":arr,"ms":rel_ms,"w":w,"h":h}
        if prev is not None:
            aa,bb=associate(prev,f)
            arr["id"][bb]=prev["rec"]["id"][aa];arr["prev"][bb]=1
            prev["rec"]["next"][aa]=1
            for coord in ["x","y"]:
                delta=arr[coord][bb].astype(int)-prev["rec"][coord][aa]
                prev["rec"]["d"+coord][aa]=np.clip(delta,-32768,32767)
            links+=len(bb)
            if len(bb):
                dp=pos[bb]-prev["pos"][aa]
                speed=np.median(np.linalg.norm(dp,axis=1))/(w*(max(1,rel_ms-prev["ms"])/1000))
                rising=float(np.mean(dp[:,1]<-.4));falling=float(np.mean(dp[:,1]>.4))
            else:speed=rising=falling=0
        else:speed=rising=falling=0
        born=arr["prev"]==0; nnew=int(np.sum(born));arr["id"][born]=np.arange(next_id,next_id+nnew,dtype=np.uint32);next_id+=nnew
        rows.append(arr);counts.append(counts[-1]+n);frame_ms.append(round(rel_ms))
        m=frame_measures(f,c);m.update(linked=int(np.sum(~born)),speedWidthsPerSecond=round(float(speed),4),
                                     rising=round(rising,4),falling=round(falling,4))
        measures.append(m);prev=f
        peak_observation=max(peak_observation,n)
    cap.release()
    packed=np.concatenate(rows)
    lifetime=np.bincount(packed["id"].astype(np.intp),minlength=next_id)
    out=OUT/(c["key"]+".hnb")
    with out.open("wb") as stream:
        stream.write(struct.pack("<4sIII",b"HNB4",len(rows),w,h))
        stream.write(np.asarray(frame_ms,"<u4").tobytes());stream.write(np.asarray(counts,"<u4").tobytes());stream.write(packed.tobytes())
    item={k:c[k] for k in ["key","file","name","end","play","shore","fan"]}
    item.update(sourceDimensions=[ow,oh],sampleDimensions=[w,h],fps=round(fps,5),candidateFrames=len(rows),
        firstPTS=round(first_ms/1000,4),lastTime=frame_ms[-1]/1000,observations=len(packed),associations=links,
        tracks=next_id,tracksAtLeast3=int(np.sum(lifetime>=3)),longestTrackFrames=int(lifetime.max()),
        peakStars=peak_observation,sourceSHA256=digest(file),motionSHA256=digest(out))
    (ANALYSIS/(c["key"]+"-frames.json")).write_text(json.dumps(measures,ensure_ascii=False,separators=(",",":")),encoding="utf8")
    with (ANALYSIS/(c["key"]+"-samples.csv")).open("w",newline="",encoding="utf-8-sig") as csvfile:
        writer=csv.writer(csvfile);writer.writerow(["seconds","observations","links_from_previous","median_speed_width_per_s","rising_fraction","falling_fraction","power"])
        for m in measures:writer.writerow([m[k] for k in ["time","stars","linked","speedWidthsPerSecond","rising","falling","power"]])
    # A few long tracks are exported as readable coordinates for independent inspection.
    ids=set(np.argsort(lifetime)[-12:].tolist())
    with (ANALYSIS/(c["key"]+"-tracks.csv")).open("w",newline="",encoding="utf-8-sig") as csvfile:
        writer=csv.writer(csvfile);writer.writerow(["track_id","seconds","x_normalized","y_sky_normalized","r","g","b"])
        for t,rec in zip(frame_ms,rows):
            for row in rec[np.isin(rec["id"],list(ids))]:
                writer.writerow([row["id"],t/1000,round(row["x"]/65535,5),round(row["y"]/65535,5),row["r"],row["g"],row["b"]])
    print(json.dumps(item,ensure_ascii=True),flush=True)
    return item

if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("folder",type=Path);args=parser.parse_args()
    cv2.setNumThreads(3);OUT.mkdir(parents=True,exist_ok=True);ANALYSIS.mkdir(exist_ok=True)
    clips=[extract(c,args.folder) for c in CLIPS]
    (OUT/"score.json").write_text(json.dumps({"version":4,"clips":clips},indent=2,ensure_ascii=False),encoding="utf8")

