"""Retouch only the opening exposures of the original motion packets. Input may be a pristine project ZIP."""
import argparse
import gzip
import hashlib
import json
import os
import shutil
import struct
import tempfile
from pathlib import Path
from zipfile import ZipFile

import numpy as np

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'dist/assets/hanabi'
POINT=np.dtype([('xy','<u2',2),('move','<i2',2),('id','<u4'),('rgb','u1',3),('width','u1'),('angle','u1'),
                ('length','u1'),('prev','u1'),('next','u1')])
CURVE=np.dtype([('xy','<u2',(3,2)),('rgb','u1',3),('strength','u1')])
def smooth(value):
    t=np.clip(value,0,1)
    return t*t*(3-2*t)
class Births:
    def __init__(self,events,entry):
        self.entry=entry
        self.first_open=min(e['open'] for e in events)
        self.events=[]
        for event in events:
            center=np.array(event['center']);radii=np.array(event['radii'])
            delta=(np.array(event['tips'])[:,:2]-center)/radii
            angles=np.arctan2(delta[:,1],delta[:,0])
            reach=np.clip(np.linalg.norm(delta,axis=1),.28,1.18)
            order=np.argsort(angles)
            self.events.append((event.get('crest',event['open'])-.23,event['open'],event['finish'],event['observed'],center,radii,
                                event.get('placement',-1),angles[order],reach[order]))
    def active(self,time):
        return time<=self.first_open+.86 or any(start<time<end for start,_,end,*_ in self.events)
    def gain(self,xy,time,first_seen=None,identifiers=None):
        entry=float(smooth((time-self.first_open+.09)/.94))
        transmission=np.ones(len(xy))
        for start,opened,done,observed,center,radii,placement,angles,reach in self.events:
            if time<=start or time>=done:continue
            delta=(xy-center)/radii
            distance=np.linalg.norm(delta,axis=1)
            take=distance<1.13
            if identifiers is not None and placement>=0:
                take &= identifiers//500000==placement+1
            if first_seen is not None:
                # A long-lived star crossing an ignition keeps the tail of its previous flower.
                take &= first_seen>=observed-.24
            if not np.any(take):continue
            radius=distance[take]
            aperture=1-smooth((radius-.65)/.48)
            onset=float(smooth((time-start)/.17))
            phase=float(np.clip((time-opened)/(done-opened),0,1))
            phi=np.arctan2(delta[take,1],delta[take,0])
            frontier=np.interp(phi,angles,reach,period=2*np.pi)
            arrival=.05+.63*np.clip(radius/frontier,0,1.12)
            reveal=smooth((phase-arrival)/.23)
            reveal+=(1-reveal)*float(smooth((phase-.69)/.31))
            transmission[take]=np.minimum(transmission[take],1-aperture*onset*(1-reveal))
        return entry*transmission

def bake_chapter(key,events,begin,read,save):
    raw=read(key+'.hnb.gz')
    _,n,sw,sh=struct.unpack_from('<4sIII',raw)
    stamps=np.frombuffer(raw,'<u4',n,16).astype(float)/1000
    offsets=np.frombuffer(raw,'<u4',n+1,16+4*n)
    pts=np.frombuffer(raw,POINT,offset=20+8*n)
    births=Births(events,begin)
    active=[births.active(t) for t in stamps]
    first=None
    if key!='finale':
        frames=np.repeat(np.arange(n,dtype='u2'),np.diff(offsets).astype(np.intp))
        first=np.full(int(pts['id'].max())+1,n-1,dtype='u2')
        np.minimum.at(first,pts['id'],frames)
    # Where a measured star survives across a new onset, nearby fine grains inherit its age.
    rows,cols=64,112
    age_fields={}
    def cell(xy):
        return np.clip((xy[:,1]*rows).astype(int),0,rows-1)*cols+np.clip((xy[:,0]*cols).astype(int),0,cols-1)
    def get_age(xy,i):
        return age_fields[i][cell(xy)] if i in age_fields else None
    for i,t in enumerate(stamps):
        if not active[i]:continue
        p=pts[offsets[i]:offsets[i+1]];xy=p['xy'].astype(float)/65535
        when=stamps[first[p['id']]] if first is not None else None
        if when is not None:
            grid=np.full(rows*cols,t)
            continuing=(p['prev']!=0)&(p['next']!=0)
            np.minimum.at(grid,cell(xy[continuing]),when[continuing])
            age_fields[i]=grid
        gain=births.gain(xy,t,when,p['id'])
        p['rgb']=np.rint(p['rgb']*gain[:,None])
    save(key+'.hnb.gz',raw)
    del pts,raw
    fine=read(key+'.detail.gz')
    _,_,nw,nh,gw,gh=struct.unpack_from('<4sIIIII',fine)
    ends=np.frombuffer(fine,'<u4',n+1,24)
    start=24+4*(n+1)+n*gh*gw*2
    for i,t in enumerate(stamps):
        if not active[i]:continue
        l,r=map(int,ends[i:i+2])
        grain=np.frombuffer(fine,'u1',8*(r-l),start+8*l).reshape(8,-1)
        xy=np.column_stack((grain[0].astype(float)+256*grain[1].astype(float),
                            grain[2].astype(float)+256*grain[3].astype(float)))/65535
        gain=births.gain(xy,t,get_age(xy,i))
        grain[4:7]=np.rint(grain[4:7]*gain)
    save(key+'.detail.gz',fine)
    del fine,grain
    raw=read(key+'.curves.gz');ends=np.frombuffer(raw,'<u4',n+1,16)
    strokes=np.frombuffer(raw,CURVE,offset=20+4*n)
    for i,t in enumerate(stamps):
        if not active[i]:continue
        patch=strokes[ends[i]:ends[i+1]]
        xy=patch['xy'][:,1,:].astype(float)/(4*np.array([nw,nh]))
        # One exposure per short curve. Preserve all three handles, optical flow and measured velocities.
        patch['rgb']=np.rint(patch['rgb']*births.gain(xy,t,get_age(xy,i))[:,None])
    save(key+'.curves.gz',raw)
    branches=json.loads(read(key+'.branches.gz'));by_time={}
    for _,_,_,arms in branches:
        for child,path in arms:
            for point in path:
                by_time.setdefault(point[0],[]).append((child,point))
    for ms,group in by_time.items():
        time=ms/1000
        if not births.active(time):continue
        ids=np.array([a for a,_ in group]);data=np.array([b for _,b in group])
        seen=stamps[first[ids]] if first is not None else None
        gain=births.gain(data[:,1:3]/65535,time,seen,ids)
        result=np.rint(data[:,3:6]*gain[:,None]).astype(int).tolist()
        for (_,point),rgb in zip(group,result):point[3:6]=rgb
    save(key+'.branches.gz',json.dumps(branches,separators=(',',':')).encode())
    print(key,int(sum(active)),'local opening exposures,',n-sum(active),'full exposures preserved',flush=True)
    return int(sum(active))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('base',type=Path,help='Original dist/assets/hanabi directory or an unmodified project ZIP')
    parser.add_argument('--output',type=Path,default=ASSETS);args=parser.parse_args()
    zip_source=ZipFile(args.base) if args.base.is_file() else None
    if zip_source:
        packed_files={n.rsplit('/',1)[-1]:n for n in zip_source.namelist() if '/dist/assets/hanabi/' in n}
        if 'origin-fit.json' in packed_files:raise ValueError('Choose the original unretouched motion assets.')
        def read(name):return bytearray(gzip.decompress(zip_source.read(packed_files[name])))
    else:
        if (args.base/'origin-fit.json').exists():raise ValueError('Choose the original unretouched motion assets.')
        def read(name):return bytearray(gzip.decompress((args.base/name).read_bytes()))
    score=json.loads((ROOT/'src/origins.json').read_text())
    args.output.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent,prefix='opening-build-') as tmp:
        stage=Path(tmp)
        digests={}
        def save(name,payload):
            if name.endswith('.hnb.gz'):digests[name]=hashlib.sha256(payload).hexdigest()
            with (stage/name).open('wb') as f,gzip.GzipFile(fileobj=f,mode='wb',compresslevel=5,mtime=0) as gz:gz.write(payload)
        tally={key:bake_chapter(key,events,.34 if key=='procession' else 0.,read,save) for key,events in score.items()}
        for key in score:
            name=key+'.light.gz'
            if zip_source: (stage/name).write_bytes(zip_source.read(packed_files[name]))
            else: shutil.copyfile(args.base/name,stage/name)
        (stage/'origin-fit.json').write_text(json.dumps(dict(revision=3,retouchedFrames=tally,motionSHA256=digests),indent=2))
        for f in stage.iterdir():os.replace(f,args.output/f.name)
    if zip_source:zip_source.close()

