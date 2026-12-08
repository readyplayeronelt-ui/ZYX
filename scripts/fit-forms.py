"""Fit a coarse RGB light field and per-frame choreography profiles to each interval."""
import argparse
import csv
import gzip
import json
import struct
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dist/assets/hanabi"
ANALYSIS = ROOT / "analysis"
# Artist-labelled windows and formations; position, time, palette and size come from the samples.
CUES = {
    "procession": [(1.5,3.7,"wide","volley","金穗齐升"),(6.0,7.1,"left","peony","粉紫花簇"),(7.4,8.5,"right","mirror","并排花冠"),(9.2,10.5,"wide","brocade","金锦铺开"),(11.4,13.2,"wide","willow","金雨垂落")],
    "peacock": [(.12,1.2,"dome","ring","群青花冠"),(1.45,2.75,"upper","peony","蓝紫花潮"),(4.85,6.55,"dome","fan","银白孔雀"),(9.0,10.7,"upper","mirror","双侧复明"),(10.85,12.3,"dome","brocade","绯红花幕")],
    "rings": [(.1,.95,"fan","twins","青绿双扇"),(3.15,4.48,"fan","fan","白羽开屏"),(5.4,6.65,"right","peony","彩色散花"),(9.25,10.48,"fan","ring","群青重轮"),(10.85,12.1,"left","brocade","玫红余霞")]
}

def compact(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(",",":"))

def make_fields(clip, folder):
    key = clip["key"]
    metrics = json.loads((ANALYSIS/(key+"-frames.json")).read_text(encoding="utf8"))
    sw, sh = clip["sampleDimensions"]
    fw = 212 if key == "procession" else 160
    fh = round(fw * sh / sw)
    cap = cv2.VideoCapture(str(folder/clip["file"]))
    field,air=[],[]
    aw=max(28,fw//2);ah=max(16,fh//2)
    kernel_width=max(7,2*round(clip["sourceDimensions"][0]/220)+1)
    smoke_kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(kernel_width,kernel_width))
    previous=None
    previous_smoke=None
    for _ in metrics:
        ok, frame = cap.read()
        if not ok: raise ValueError("Missing source frames")
        sky = frame[:round(frame.shape[0]*clip["shore"])]
        # Separate diffuse smoke from the thin bright ridges reconstructed as individual curves.
        opened=cv2.morphologyEx(sky,cv2.MORPH_OPEN,smoke_kernel)
        # Exclude bright filaments from the diffuse layer while retaining small variations in smoke.
        shoulder=np.minimum(cv2.subtract(sky,opened),20)
        atmosphere=cv2.addWeighted(opened,1.,shoulder,.22,0)
        reduced = cv2.resize(atmosphere,(fw,fh),interpolation=cv2.INTER_AREA)
        fine=cv2.resize(cv2.subtract(sky,opened).max(axis=2),(fw,fh),interpolation=cv2.INTER_AREA)
        strength=cv2.GaussianBlur(fine.astype('f4'),(3,3),.65)
        # Locally cap diffuse light according to filament contrast. Bright defocused disks
        # otherwise expand into large, opaque blobs when the smoke texture is enlarged.
        ceiling=21.+6.2*np.sqrt(strength)
        gain=np.minimum(1.,ceiling/np.maximum(1,reduced.max(axis=2)))
        reduced=np.rint(reduced*gain[:,:,None]).astype('u1')
        median=cv2.medianBlur(reduced,3)
        reduced=np.where(np.abs(reduced.astype('i2')-median)<7,median,reduced).astype('u1')
        if previous_smoke is not None:
            stable=np.max(np.abs(reduced.astype('i2')-previous_smoke),axis=2)<8
            reduced[stable]=np.rint(.77*reduced[stable]+.23*previous_smoke[stable]).astype('u1')
        previous_smoke=reduced.copy()
        if key == "procession":
            # Infer broad smoke from neighboring cells outside stationary corner labels.
            mask=np.zeros((fh,fw),np.uint8)
            mask[:round(fh*.19),:round(fw*.17)]=255
            mask[:round(fh*.19),round(fw*.82):]=255
            reduced=cv2.inpaint(reduced,mask,3,cv2.INPAINT_NS)
        field.append(reduced[:,:,::-1].tobytes())
        down=cv2.resize(reduced,(aw,ah),interpolation=cv2.INTER_AREA)
        luma=down.max(axis=2)
        # Slowly varying, spatially continuous light survives a morphological opening.
        # Isolated spark cores are excluded from the estimate of illuminated smoke.
        floor=cv2.morphologyEx(luma,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
        floor=cv2.GaussianBlur(floor,(0,0),1.4)
        haze=np.zeros((ah,aw,4),np.uint8)
        haze[:,:,0]=np.clip(floor.astype(np.float32)*1.75,0,235).astype(np.uint8)
        haze[:,:,1:3]=128
        haze[:,:,3]=cv2.GaussianBlur(luma,(0,0),2.7)
        gray=cv2.GaussianBlur(luma,(0,0),.85)
        if previous is not None:
            drift=cv2.calcOpticalFlowFarneback(previous,gray,None,.5,2,11,3,5,1.1,0)
            air[-1][:,:,1:3]=np.uint8(np.clip(drift*14+128,0,255))
        previous=gray;air.append(haze)
    cap.release()
    output=struct.pack("<4sIIIII",b"HAZ2",len(metrics),fw,fh,aw,ah)+b"".join(field)+b"".join(a.tobytes() for a in air)
    (ASSETS/(key+".light.gz")).write_bytes(gzip.compress(output,compresslevel=6,mtime=0))
    motion=ASSETS/(key+".hnb")
    raw=motion.read_bytes() if motion.exists() else gzip.decompress(motion.with_suffix('.hnb.gz').read_bytes())
    (ASSETS/(key+".hnb.gz")).write_bytes(gzip.compress(raw,compresslevel=6,mtime=0))
    profiles=[]
    for lo,hi,region,kind,label in CUES[key]:
        interval=[m for m in metrics if lo<=m["time"]<=hi and m["forms"].get(region)]
        if not interval: continue
        peak=max(interval,key=lambda m:m["power"])
        power=np.array([m["power"] for m in interval])
        gate=np.quantile(power,.35)
        attack=next(m for m in interval if m["power"]>=gate)
        x,y,r50,r90,major,minor=peak["forms"][region]
        palette=peak["rgb"]
        profiles.append(dict(kind=kind,label=label,on=attack["time"],peak=peak["time"],end=hi,
                             x=x,y=y,r50=r50,r90=r90,major=major,minor=minor,rgb=palette,
                             anchors=clip["fan"],envelope=peak["fanRadii"],speed=peak["speedWidthsPerSecond"]))
    # Light and shape samples use source timestamps; the renderer linearly samples these below 30 Hz.
    kinetics=[[m["time"],m["stars"],m["speedWidthsPerSecond"],m["rising"],m["falling"],m["fanRadii"]]
              for m in metrics[::3]]
    return dict(key=key,name=clip["name"],play=clip["play"],dimensions=[sw,sh],fan=clip["fan"],cues=profiles,kinetics=kinetics)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("folder",type=Path);args=p.parse_args()
    cv2.setNumThreads(2)
    score=json.loads((ASSETS/"score.json").read_text(encoding="utf8"))
    cast=[make_fields(c,args.folder) for c in score["clips"]]
    (ROOT/"src/choreography.json").write_text(compact(cast),encoding="utf8")
    print([(c["key"],len(c["cues"]),len(c["kinetics"])) for c in cast])

