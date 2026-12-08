"""Infer visible forks from nearby births that subsequently separate on screen."""
import gzip
import json
import math
import struct
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'dist/assets/hanabi'
DT=np.dtype([('xy','<u2',(2,)),('d','<i2',(2,)),('id','<u4'),('rgb','u1',(3,)),('optic','u1',(3,)),('prev','u1'),('next','u1')])
def analyze(c):
    motion=DEST/(c['key']+'.hnb')
    raw=motion.read_bytes() if motion.exists() else gzip.decompress(motion.with_suffix('.hnb.gz').read_bytes())
    _,n,w,h=struct.unpack_from('<4sIII',raw)
    times=np.frombuffer(raw,'<u4',n,16);off=np.frombuffer(raw,'<u4',n+1,16+n*4)
    records=np.frombuffer(raw,DT,-1,20+n*8)
    frames=[records[off[i]:off[i+1]] for i in range(n)]
    sorted_frames=[arr[np.argsort(arr['id'])] for arr in frames]
    life=np.bincount(records['id'].astype(int));scale=np.array([w,h])/65535.
    def get(frame,ids):
        arr=sorted_frames[frame];ids=np.atleast_1d(ids)
        indices=np.searchsorted(arr['id'],ids);valid=indices<len(arr)
        if len(arr):valid[valid]&=arr['id'][indices[valid]]==ids[valid]
        return arr[indices[valid]],valid
    events=[];cooldown={}
    for i in range(2,n-5):
        if times[i]<=times[i-1] or times[i+4]-times[i]>200:continue
        a,b=frames[i-1],frames[i]
        parent=a[(a['prev']>0)&(life[a['id']]>=5)&(a['rgb'].max(axis=1)>58)]
        child=b[(b['prev']==0)&(life[b['id']]>=5)&(b['rgb'].max(axis=1)>54)]
        if len(parent)<2 or len(child)<1:continue
        ids_ok,_=get(i+4,child['id'])
        child=child[np.isin(child['id'],ids_ok['id'])]
        if not len(child):continue
        # Maximum screen separation is expressed in analysis pixels.
        xy=parent['xy']*scale;target=child['xy']*scale
        dist,ix=cKDTree(xy).query(target,k=2)
        kept=(dist[:,0]<5.6)&(dist[:,0]>.35)&(dist[:,0]<dist[:,1]*.85)
        diff=np.linalg.norm(parent['rgb'][ix[:,0]].astype(int)-child['rgb'].astype(int),axis=1)
        kept&=diff<68
        groups={}
        for ci in np.flatnonzero(kept):groups.setdefault(int(ix[ci,0]),[]).append(int(ci))
        for pi,indices in groups.items():
            source=parent[pi];pid=int(source['id'])
            if i-cooldown.get(pid,-100)<9:continue
            candidates=sorted(indices,key=lambda k:dist[k,0])[:3]
            tracks=list(child['id'][candidates])
            if source['next']:tracks.insert(0,np.uint32(pid))
            if len(tracks)<2:continue
            now,_=get(i,tracks);later,_=get(i+4,tracks)
            shared=sorted(set(now['id'].tolist())&set(later['id'].tolist()))
            if len(shared)<2:continue
            now,_=get(i,shared);later,_=get(i+4,shared)
            A=now['xy']*scale;B=later['xy']*scale;vel=B-A
            qualifying=set()
            for u in range(len(shared)):
                for v in range(u):
                    r=np.linalg.norm(B[u]-B[v]);r0=np.linalg.norm(A[u]-A[v])
                    speed=np.linalg.norm(vel[[u,v]],axis=1)
                    if r-r0<1.45 or r<3 or max(speed)<2.3: continue
                    if np.all(speed>1) and np.dot(vel[u],vel[v])/(speed.prod()+1e-6)>.91: continue
                    qualifying.update((shared[u],shared[v]))
            if len(qualifying)<2:continue
            paths=[]
            root=[int(times[i-1]),*map(int,source['xy']),*map(int,source['rgb'])]
            for cid in sorted(qualifying):
                trail=[root]
                for j in range(i,min(n,i+17)):
                    point,valid=get(j,[cid])
                    if not valid[0]:break
                    trail.append([int(times[j]),*map(int,point[0]['xy']),*map(int,point[0]['rgb'])])
                paths.append([cid,trail])
            events.append([root[0],max(trail[-1][0] for _,trail in paths),pid,paths])
            cooldown[pid]=i
    (DEST/(c['key']+'.branches.gz')).write_bytes(gzip.compress(json.dumps(events,separators=(',',':')).encode(),compresslevel=7,mtime=0))
    children=sum(len(e[3]) for e in events)
    print(c['key'],len(events),children,flush=True)
    return dict(key=c['key'],inferredForks=len(events),visibleArms=children)
if __name__=='__main__':
    clips=json.loads((DEST/'score.json').read_text(encoding='utf8'))['clips']
    stats=[analyze(c) for c in clips]
    (ROOT/'analysis/branches.json').write_text(json.dumps(stats,indent=2),encoding='utf8')

