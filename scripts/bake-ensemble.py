"""Re-score the approved camera-space particles, ribbons and bezier strokes at the new branch junctions."""
import gzip
import importlib.util
import json
import math
import struct
from pathlib import Path

import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("original_score",ROOT/"scripts/compose-finale.py")
old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
ASSETS=old.ASSETS
W,H,FPS=585,816,30
LW,LH,AW,AH,GW,GH=84,116,18,26,24,34
PALETTE={"blue":[83,145,255],"aqua":[74,231,226],"pearl":[247,225,229],"ice":[173,213,255],
         "gold":[255,196,105],"green":[91,234,147],"rose":[251,104,171],"blush":[248,168,194],
         "red":[255,88,92],"violet":[177,111,249]}


def choose(story,groups):
    result=[]
    def put(g,motif,r,kind,rate=1,strength=.75,anchor=None):
        result.append(dict(motif=motif,r=r,kind=kind,rate=rate,strength=strength,t=g["t"],
          parent=g["parent"],color=g["color"],center=anchor or g["center"]))
    base=[g for g in groups if g["layer"]==0 and g["form"]=="wheat" and g["principalStreaks"]>=20]
    for time in (1.2,3.75,5.85):
        for x in (80,287):
            g=min(base,key=lambda g:abs(g["t"]-time)*60+abs(g["center"][0]-x))
            put(g,"silverFan",80,"fan",.88,.57)
    mid=[g for g in groups if g["layer"]==1 and g["principalStreaks"]==41]
    for j,g in enumerate(mid):
        put(g,"rosePeony" if j%2 else "goldBrocatelle",max(25,g["visualRadius"]*.98),"middle",.87+.067*(j%4),.57)
    for g in groups:
        if g["layer"]==2 and g["principalStreaks"]==45:
            put(g,"rosePeony",g["visualRadius"]*1.17,"middle",1.03,.75)
        elif g["layer"]==3 and g["principalStreaks"]==78:
            put(g,"goldBrocatelle",g["visualRadius"],"crown",1.13,.74)
        elif g["layer"]==3 and g["principalStreaks"]==114:
            put(g,"fallingGold",g["visualRadius"]*1.17,"crown",.94,.57)
    # Add irregular small-coloured clusters descending through the gaps, attached to actual falling tips.
    falls=[g for g in groups if 7.0<g["t"]<11.5 and g["layer"]<=1 and g["principalStreaks"]<=18]
    for j,g in enumerate(falls[::max(1,len(falls)//9)][:10]):
        put(g,"fallingGold" if j%2 else "rosePeony",24+g["visualRadius"]*.42,"fall",1.15,.65)
    return result


def dye(rgb,hue,k,weight=.43):
    # Retain measured luminance, colour variations and silver cores of the original exposure.
    a=rgb.astype("f4")
    peak=a.max(axis=1,keepdims=True)
    neutral=np.maximum(0,(peak-204)/64)*.70
    tint=peak*(hue[None,:]/255)
    mix=(1-neutral)*weight
    c=a*(1-mix)+tint*mix
    lum=c@np.array([.213,.715,.072],dtype="f4")
    c=lum[:,None]+1.115*(c-lum[:,None])+(.028*(lum-96))[:,None]
    return np.clip(c*k[:,None],0,255).astype("u1")


def main():
    cv2.setNumThreads(2)
    score=json.loads((ROOT/"analysis/蓝麦双冠动作谱.json").read_text(encoding="utf8"))
    sources={k:old.source(k) for k in ("peacock","rings","procession")}
    ambient=json.loads((ROOT/"src/ambient.json").read_text(encoding="utf8"))
    events=[];counter=0
    for story in score["stories"]:
        for event in choose(story,story["openingGroups"]):
            counter+=1
            key,lo,hi,cx,cy,rx,ry=old.MOTIFS[event["motif"]]
            s=sources[key];angle=math.radians(6*math.sin(counter*1.73))
            x,y=event["center"];radius=event["r"]
            event.update(src=key,source=s,lo=lo,hi=hi,rx=rx,ry=ry,cx=cx,cy=cy,x=x,y=y,
                start=story["startsAt"]+event["t"],duration=(hi-lo)/event["rate"],
                index=counter,hue=np.array(PALETTE[event["color"]]),angle=angle)
            # Fan emitters sit at the bottom of the sampled camera aperture; crowns grow about the heart.
            origin=np.array([cx,cy+ry*.76 if event["kind"]=="fan" else cy])
            zoom=radius/(rx*s["nw"])
            mirror=-1 if counter%3==1 else 1
            event["mat"]=zoom*np.array([[math.cos(angle)*mirror,-math.sin(angle)],[math.sin(angle)*mirror,math.cos(angle)]])@np.diag([s["nw"],s["nh"]])
            event["origin"]=origin
            events.append(event)
    events.sort(key=lambda e:e["start"])
    cache={}
    def motif_frame(e,f):
        k=(e["motif"],f)
        if k in cache:return cache[k]
        s=e["source"];center=[e["cx"],e["cy"]];radii=[e["rx"],e["ry"]]
        a,b=s["po"][f:f+2];p=s["p"][a:b];xy=p["xy"].astype("f4")/65535
        alpha=old.aperture(xy,center,radii);mask=(alpha>.055)&(((p["id"]*np.uint32(2654435761))>>np.uint32(28))<10)
        points=(p[mask],xy[mask],alpha[mask])
        a,b=map(int,s["fo"][f:f+2]);raw=s["rawFine"][a*8:b*8].reshape(8,-1).T
        xy=(raw[:,[0,2]].astype("f4")+256*raw[:,[1,3]].astype("f4"))/65535
        alpha=old.aperture(xy,center,radii);mask=alpha>.050
        fine=(raw[mask],xy[mask],alpha[mask])
        a,b=s["co"][f:f+2];raw=s["c"][a:b];xy=raw["xy"].astype("f4")/np.array([4*s["nw"],4*s["nh"]])
        alpha=old.aperture(xy[:,1],center,radii);mask=alpha>.045
        strokes=(raw[mask],xy[mask],alpha[mask])
        lh,lw=s["light"].shape[1:3];gy,gx=np.mgrid[:lh,:lw]
        field=old.aperture(np.stack(((gx+.5)/lw,(gy+.5)/lh),axis=-1),center,radii)[:,:,None]*s["light"][f]
        gh,gw=s["flow"].shape[1:3];gy,gx=np.mgrid[:gh,:gw]
        maskflow=old.aperture(np.stack(((gx+.5)/gw,(gy+.5)/gh),axis=-1),center,radii).astype("f4")
        cache[k]=(points,fine,strokes,field.astype("f4"),maskflow)
        return cache[k]
    def cap_by_cell(arr,xy,power,cell,limit):
        if len(arr)<=limit:return arr
        q=np.floor(xy/cell).astype("i4");key=q[:,0]+1024*q[:,1]
        order=np.lexsort((-power,key));keys=key[order]
        ids=order[np.r_[True,keys[1:]!=keys[:-1]]]
        if len(ids)>limit:ids=ids[np.argpartition(power[ids]+key[ids]%33,-limit)[-limit:]]
        return arr[ids]
    def join(rows,dtype,shape=None):
        return np.concatenate(rows) if rows else np.empty(shape or 0,dtype=dtype)
    stamps=np.rint(np.arange(round(score["duration"]*FPS)+1)*1000/FPS).astype("<u4")
    points=[];curves=[];glints=[];lights=[];airs=[];flows=[];probes=[]
    po=[0];co=[0];fo=[0];active=[]
    for frame,t in enumerate(stamps/1000):
        active=[e for e in events if e["start"]<=t<=e["start"]+e["duration"]]
        P=[];F=[];C=[];L=np.zeros((LH,LW,3),"f4");flow=np.zeros((GH,GW,2),"f4");weights=np.zeros((GH,GW),"f4");probe=np.zeros((6,3))
        for e in active:
            s=e["source"];age=t-e["start"];remain=e["duration"]-age
            fade=float(old.smooth(age/.37)*old.smooth(remain/.69))*e["strength"]
            if fade<.018:continue
            f=min(len(s["times"])-1,int(np.searchsorted(s["times"],e["lo"]+age*e["rate"])))
            p,fi,st,field,maskflow=motif_frame(e,f)
            # Small onset at the branch tip. Clear, close photographed dimensions follow as the crown establishes.
            spread=.10+.90*float(old.smooth(min(1,age/(.67 if e["kind"]=="fan" else .88))))
            m=e["mat"]*spread;offset=np.array([e["x"],e["y"]])-m@e["origin"]
            if e["kind"]=="fall":offset[1]+=9*age
            def screen(q):return q@m.T+offset
            def inside(q):return (q[:,0]>0)&(q[:,0]<390)&(q[:,1]>0)&(q[:,1]<541)
            def tint(raw,alpha):
                blend=.82 if e["color"] in ("blue","blush") else .37 if e["color"] in ("ice","pearl") else .68
                return dye(raw,e["hue"],alpha*fade,blend)
            raw,xy,alpha=p;q=screen(xy);ok=inside(q);v=raw[ok].copy()
            v["xy"]=old.norm(q[ok]/[390,544]);v["rgb"]=tint(v["rgb"],alpha[ok]);v["id"]+=e["index"]*500000
            v["move"]=0;v["prev"]=0;v["next"]=0
            z=e["r"]*1.5/(e["rx"]*s["nw"])*spread
            v["width"]=np.clip(v["width"]*z,4,120);v["length"]=np.clip(v["length"]*z,3,180)
            theta=raw["angle"][ok]*math.pi/255
            v["angle"]=np.rint((np.arctan2(np.sin(theta),np.cos(theta)*(-1 if e["index"]%3==1 else 1))+e["angle"])%math.pi*255/math.pi)
            P.append(v)
            raw,xy,alpha=fi;q=screen(xy);ok=inside(q);v=raw[ok].copy()
            v[:,:4]=old.norm(q[ok]/[390,544]).view("u1").reshape(-1,4);v[:,4:7]=tint(v[:,4:7],alpha[ok]);F.append(v)
            raw,xy,alpha=st;q=screen(xy);ok=inside(q[:,1]);v=raw[ok].copy()
            v["xy"]=np.rint(np.clip(q[ok]*6,[0,0],[4*W,4*H])).astype("<u2");v["rgb"]=tint(v["rgb"],alpha[ok]);C.append(v)
            def warp(arr,ww,hh):
                mat=np.diag([ww/390,hh/544])@m@np.diag([1/arr.shape[1],1/arr.shape[0]])
                off=offset*[ww/390,hh/544]
                return cv2.warpAffine(arr,np.column_stack((mat,off)),(ww,hh))
            L+=warp(field,LW,LH)*fade
            local=(s["flow"][f].astype("f4")-128)@(m@np.diag([1/s["nw"],1/s["nh"]])).T*1.5
            weight=warp(maskflow,GW,GH)*fade;flow+=warp(local,GW,GH)*weight[:,:,None];weights+=weight
            local_probes=np.asarray(ambient[e["src"]][18*f:18*f+18]).reshape(6,3)
            tint_env=local_probes.mean(axis=0)*.70+e["hue"]*(local_probes.mean()/255)*.30
            for n in range(6):
                dx=(e["x"]-(.5+n%3)*130)/155;dy=(e["y"]-(160 if n<3 else 437))/210
                probe[n]+=tint_env*fade*math.exp(-.50*(dx*dx+dy*dy))*min(1,e["r"]/90)
        p=join(P,old.POINT);s=join(C,old.STROKE);f=join(F,"u1",(0,8))
        if len(p)>1860:
            p=cap_by_cell(p,p["xy"].astype("f4")*[390/65535,544/65535],p["rgb"].max(axis=1).astype(float),1.7,1860)
        if len(s)>2600:
            s=cap_by_cell(s,s["xy"][:,1]/6,s["rgb"].max(axis=1).astype(float),1.55,2600)
        if len(f)>2750:
            q=f[:,:4].copy().view("<u2").reshape(-1,2).astype("f4")*[390/65535,544/65535]
            f=cap_by_cell(f,q,(f[:,4:7].max(axis=1)*.85+9*(f[:,7]>>6)),1.44,2750)
        if points and len(p) and len(points[-1]):
            last=points[-1];_,l,r=np.intersect1d(last["id"],p["id"],assume_unique=True,return_indices=True)
            dv=p["xy"][r].astype("i4")-last["xy"][l].astype("i4");valid=np.abs(dv).max(axis=1)<5300
            last["next"][l[valid]]=1;last["move"][l[valid]]=dv[valid];p["prev"][r[valid]]=1
        points.append(p);curves.append(s.tobytes());glints.append(f.T.copy().tobytes())
        po.append(po[-1]+len(p));co.append(co[-1]+len(s));fo.append(fo[-1]+len(f))
        lit=np.clip(L,0,255).astype("u1");lights.append(lit.tobytes())
        air=np.zeros((AH,AW,4),"u1");air[:,:,1:3]=128;mist=cv2.resize(lit.max(axis=2),(AW,AH),interpolation=cv2.INTER_AREA)
        air[:,:,0]=cv2.GaussianBlur(mist,(5,5),1);air[:,:,3]=mist;airs.append(air.tobytes())
        flows.append(np.rint(np.clip(flow/np.maximum(1,weights[:,:,None])+128,0,255)).astype("u1").tobytes())
        probes.extend(np.rint(160*(1-np.exp(-probe/160))).astype(int).ravel().tolist())
        if frame%450==0:print("frame",frame,"of",len(stamps),flush=True)
    def u4(arr):return np.asarray(arr,"<u4").tobytes()
    def save(story,suffix,parts):
        target=ASSETS/("garden-"+story+"."+suffix+".gz")
        partial=target.with_suffix(".tmp")
        with partial.open("wb") as handle,gzip.GzipFile(filename="",fileobj=handle,mode="wb",compresslevel=4,mtime=0) as z:
            for part in parts:z.write(part)
        partial.replace(target)
    n=len(stamps)
    for story in score["stories"]:
        first,last=round(story["startsAt"]*FPS),round(story["endsAt"]*FPS)
        frames=last-first+1
        portion=slice(first,last+1)
        def offsets(values):return u4(np.asarray(values[first:last+2])-values[first])
        key=story["id"]
        save(key,"hnb",[struct.pack("<4sIII",b"HNB4",frames,W,H),stamps[portion],offsets(po),*(p.tobytes() for p in points[portion])])
        save(key,"curves",[struct.pack("<4sIII",b"CRV1",frames,W,H),offsets(co),*curves[portion]])
        save(key,"detail",[struct.pack("<4sIIIII",b"HDT1",frames,W,H,GW,GH),offsets(fo),*flows[portion],*glints[portion]])
        save(key,"light",[struct.pack("<4sIIIII",b"HAZ2",frames,LW,LH,AW,AH),*lights[portion],*airs[portion]])
        # Junctions of these placements are the moving parent IDs in the live ensemble graph.
        save(key,"branches",[b"[]"])
    (ROOT/"src/ensemble-air.json").write_text(json.dumps(probes,separators=(",",":")),encoding="utf8")
    records=[{k:e[k] for k in ["motif","index","src","lo","hi","start","duration","r","parent","center","kind","color"]} for e in events]
    (ROOT/"analysis/蓝麦双冠原版花枝.json").write_text(json.dumps(dict(events=records,frames=n,points=po[-1],filaments=co[-1],grains=fo[-1]),ensure_ascii=False,separators=(",",":")),encoding="utf8")
    print("placements",len(events),"points",po[-1],"curves",co[-1],"glints",fo[-1],flush=True)


if __name__=="__main__":main()
