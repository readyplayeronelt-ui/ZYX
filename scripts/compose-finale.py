"""Compose a 36-second score from tracked motifs. All coordinates and times are visual, in camera space."""
import gzip
import hashlib
import json
import math
import struct
from pathlib import Path

import cv2
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'dist/assets/hanabi'
W,H,FPS,SECONDS=1024,560,30,36
N=FPS*SECONDS+1
LW,LH,AW,AH,GW,GH=144,78,48,26,40,22
POINT=np.dtype([('xy','<u2',(2,)),('move','<i2',(2,)),('id','<u4'),('rgb','u1',(3,)),('width','u1'),('angle','u1'),('length','u1'),('prev','u1'),('next','u1')])
STROKE=np.dtype([('xy','<u2',(3,2)),('rgb','u1',(3,)),('power','u1')])
# Source interval and elliptical aperture in normalized sky coordinates.
MOTIFS={
    'silverFan':('peacock',4.64,7.66,.50,.78,.44,.30),
    'bluePearls':('rings',8.56,11.19,.51,.43,.47,.39),
    'jadeFan':('rings',.025,1.87,.51,.72,.42,.33),
    'rosePeony':('procession',5.72,9.05,.66,.49,.185,.28),
    'goldBrocatelle':('procession',9.25,13.55,.30,.46,.225,.30),
    'fallingGold':('procession',11.93,16.65,.69,.42,.21,.32),
    'coralCloud':('peacock',10.20,13.63,.47,.53,.41,.43),
    'paleStars':('rings',2.56,5.61,.49,.75,.38,.33),
    'purpleRing':('peacock',.17,3.70,.68,.46,.25,.37),
    'risingBand':('procession',.56,5.92,.49,.62,.45,.28),
}
# target x, y and radius use fractions of the stage. A mirror changes the full trajectory tree.
placements=[]
def place(start,motif,x,y,r,turn=0,flip=False,exposure=1):
    placements.append(dict(start=start,motif=motif,x=x,y=y,r=r,turn=turn,flip=flip,exposure=exposure))
def mirror(start,motif,span,y,r,tilt=0,offset=.15):
    for k,sign in enumerate((-1,1)):place(start+k*offset,motif,.5+sign*span,y,r,sign*tilt,k==1,.93)
def volley(start,motif,centers,y,r,spacing):
    for k,x in enumerate(centers):place(start+k*spacing,motif,x,y-.045*math.sin(k*1.8),r,4*math.sin(k),k%2==1,.84+.10*(k%2))
place(.0,'risingBand',.48,.72,.36)
mirror(.62,'jadeFan',.245,.75,.14,4,.46)
volley(2.45,'purpleRing',[.20,.39,.60,.80],.42,.102,.56)
place(5.20,'silverFan',.50,.74,.235)
mirror(6.26,'rosePeony',.31,.47,.132,8,.54)
volley(8.35,'goldBrocatelle',[.27,.50,.73],.41,.158,.86)
place(11.70,'bluePearls',.45,.48,.282,4)
mirror(13.32,'paleStars',.225,.71,.18,6,.53)
place(15.47,'fallingGold',.53,.37,.243,-3)
volley(16.55,'rosePeony',[.84,.66,.46,.26,.12],.55,.104,.49)
mirror(19.72,'purpleRing',.30,.40,.14,9,.31)
place(21.13,'coralCloud',.50,.59,.255)
mirror(23.09,'jadeFan',.21,.76,.185,3,.19)
place(24.28,'bluePearls',.52,.35,.225,-4)
volley(26.21,'paleStars',[.15,.34,.58,.78],.74,.132,.44)
mirror(27.79,'goldBrocatelle',.28,.49,.175,3,.35)
place(29.27,'silverFan',.52,.76,.27)
place(30.05,'goldBrocatelle',.52,.42,.225,2)
mirror(31.14,'fallingGold',.215,.38,.209,8,.40)

def read_asset(key,suffix):
    return gzip.decompress((ASSETS/(key+suffix+'.gz')).read_bytes())
def write_asset(suffix,parts):
    with (ASSETS/('finale'+suffix+'.gz')).open('wb') as output,gzip.GzipFile(fileobj=output,mode='wb',compresslevel=5,mtime=0) as gz:
        for part in parts:gz.write(part)
def source(key):
    m=read_asset(key,'.hnb');_,n,sw,sh=struct.unpack_from('<4sIII',m);u4=lambda b,offset,count:np.frombuffer(b,'<u4',count,offset)
    f=read_asset(key,'.detail');_,_,nw,nh,gw,gh=struct.unpack_from('<4sIIIII',f);fo=u4(f,24,n+1)
    start=24+(n+1)*4;edge=start+n*gw*gh*2
    curve=read_asset(key,'.curves');co=u4(curve,16,n+1)
    light=read_asset(key,'.light');_,_,lw,lh,aw,ah=struct.unpack_from('<4sIIIII',light)
    return dict(times=u4(m,16,n)/1000,po=u4(m,16+n*4,n+1),p=np.frombuffer(m,POINT,offset=20+n*8),nw=nw,nh=nh,sw=sw,sh=sh,
        fo=fo,rawFine=np.frombuffer(f,'u1',offset=edge),flow=np.frombuffer(f,'u1',n*gw*gh*2,start).reshape(n,gh,gw,2),
        co=co,c=np.frombuffer(curve,STROKE,offset=20+n*4),light=np.frombuffer(light,'u1',n*lw*lh*3,24).reshape(n,lh,lw,3),
        forks=json.loads(read_asset(key,'.branches')))
def norm(a):return np.clip(np.rint(a*65535),0,65535).astype('<u2')
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def aperture(p,center,radii):return smooth((1-np.sqrt(np.sum(((p-center)/radii)**2,axis=-1)))/.20)
def setup(spec,i,sources):
    key,lo,hi,cx,cy,rx,ry=MOTIFS[spec['motif']];s=sources[key];center=np.array([cx,cy]);radii=np.array([rx,ry])
    angle=math.radians(spec['turn']);rot=np.array([[math.cos(angle),-math.sin(angle)],[math.sin(angle),math.cos(angle)]])
    zoom=spec['r']*W/(rx*s['nw']);reflection=-1 if spec['flip'] else 1
    physical=zoom*rot@np.diag([reflection,1]);mat=np.diag([1/W,1/H])@physical@np.diag([s['nw'],s['nh']])
    offset=np.array([spec['x'],spec['y']])-mat@center
    def field_warp(srcsize,dstsize):
        a=np.diag(dstsize)@mat@np.diag(1/np.array(srcsize))
        return np.column_stack((a,np.array(dstsize)*offset)).astype('f4')
    lh,lw=s['light'].shape[1:3];gh,gw=s['flow'].shape[1:3]
    def mask_for(w,h):
        yy,xx=np.mgrid[:h,:w]
        return aperture(np.stack(((xx+.5)/w,(yy+.5)/h),axis=-1),center,radii).astype('f4')[:,:,None]
    return {**spec,'s':s,'lo':lo,'hi':hi,'center':center,'radii':radii,'matrix':mat,'offset':offset,'physical':physical,'zoom':zoom,
        'idOffset':(i+1)*500000,'mLight':mask_for(lw,lh),'mFlow':mask_for(gw,gh),'wLight':field_warp([lw,lh],[LW,LH]),
        'wFlow':field_warp([gw,gh],[GW,GH]),'angle':angle}
def project(p,e):return p@e['matrix'].T+e['offset']
def style_angles(byte,steps,e):
    rad=byte*np.pi/steps
    out=np.arctan2(np.sin(rad),(-1 if e['flip'] else 1)*np.cos(rad))+e['angle']
    return np.rint((out%np.pi)*steps/np.pi).astype('u1')
def visible(p,e,fade):
    q=project(p,e);gain=aperture(p,e['center'],e['radii'])*fade*e['exposure']
    return q,gain,(gain>.035)&np.all((q>=0)&(q<=1),axis=-1)
def record(e,t,points,fine,curves,light,flow,flow_weight):
    elapsed=t-e['start'];s=e['s'];span=e['hi']-e['lo']
    if elapsed<0 or elapsed>span:return
    fade=smooth(elapsed/.20)*smooth((span-elapsed)/.46)
    if fade<.015:return
    f=int(np.abs(s['times']-(e['lo']+elapsed)).argmin())
    po=s['po'];base=s['p'][po[f]:po[f+1]]
    q,gain,take=visible(base['xy']/65535,e,fade)
    # Consistent across frames and all instances of a path. Subpixel glints and
    # the full curved filaments below retain the other visible texture.
    take&=((base['id']*np.uint32(2654435761))>>np.uint32(28))<6
    arr=base[take].copy()
    arr['xy']=norm(q[take]);arr['id']+=e['idOffset'];arr['rgb']=np.clip(arr['rgb']*gain[take,None],0,255)
    arr['angle']=style_angles(arr['angle'],255,e);arr['width']=np.clip(arr['width']*e['zoom'],4,255);arr['length']=np.clip(arr['length']*e['zoom'],4,255)
    arr['move']=0;arr['prev']=0;arr['next']=0;points.append(arr)
    left,right=map(int,s['fo'][f:f+2]);p=s['rawFine'][left*8:right*8].reshape(8,-1).T
    xy=(p[:,[0,2]].astype(float)+256*p[:,[1,3]].astype(float))/65535
    q,gain,take=visible(xy,e,fade);p=p[take].copy();b=norm(q[take]).view('u1').reshape(-1,4)
    p[:,:4]=b;p[:,4:7]=np.clip(p[:,4:7]*gain[take,None],0,255);p[:,7]=(p[:,7]&192)|style_angles(p[:,7]&63,63,e);fine.append(p)
    co=s['co'];st=s['c'][co[f]:co[f+1]];xy=st['xy']/np.array([4*s['nw'],4*s['nh']])
    _,gain,take=visible(xy[:,1],e,fade);st=st[take].copy()
    st['xy']=np.clip(np.rint(project(xy[take],e)*np.array([W*4,H*4])),0,[W*4,H*4])
    st['rgb']=np.clip(st['rgb']*gain[take,None],0,255);curves.append(st)
    light+=cv2.warpAffine(s['light'][f]*e['mLight'],e['wLight'],(LW,LH))*fade*e['exposure']
    weight=cv2.warpAffine(e['mFlow'][:,:,0],e['wFlow'],(GW,GH))*fade
    local=(s['flow'][f].astype('f4')-128)@e['physical'].T
    flow+=cv2.warpAffine(local.astype('f4'),e['wFlow'],(GW,GH))*weight[:,:,None];flow_weight+=weight
def forks_for(e):
    ans=[]
    for begin,end,parent,children in e['s']['forks']:
        rel=begin/1000-e['lo']
        if rel<.09 or rel>e['hi']-e['lo']-.25:continue
        root=np.array(children[0][1][0][1:3])/65535
        if aperture(root,e['center'],e['radii'])<.60:continue
        tracks=[]
        for cid,path in children:
            seq=np.asarray(path,dtype=float);pos=project(seq[:,1:3]/65535,e)
            if not np.all((pos>=0)&(pos<=1)):continue
            seq[:,:1]+=(e['start']-e['lo'])*1000;seq[:,1:3]=norm(pos);seq[:,3:]*=e['exposure']
            tracks.append([cid+e['idOffset'],np.rint(seq).astype(int).tolist()])
        if len(tracks)>1:ans.append([round((e['start']-e['lo'])*1000+begin),max(p[-1][0] for _,p in tracks),parent+e['idOffset'],tracks])
    return ans
def resolve_glints(points):
    if not len(points):return points
    xy=points[:,:4].copy().view('<u2').reshape(-1,2).astype('f4')/65535
    screen=xy*np.array([W,H])
    cell=np.floor(screen/2.35).astype('i4')
    index=cell[:,1]*(W+1)+cell[:,0]
    power=points[:,4:7].max(axis=1).astype('i4')*3+(points[:,7]>>6).astype('i4')*10
    order=np.lexsort((-power,index));bins=index[order]
    keep=order[np.r_[True,bins[1:]!=bins[:-1]]]
    if len(keep)>4650:
        rank=power[keep]+(index[keep]*31%53)
        keep=keep[np.sort(np.argpartition(rank,-4650)[-4650:])]
    packed=points[keep].copy()
    packed[:,:4]=norm(np.rint(screen[keep]*4)/(4*np.array([W,H]))).view('u1').reshape(-1,4)
    packed[:,4:7]&=252
    return packed
def combine():
    cv2.setNumThreads(2)
    sources={key:source(key) for key in ('procession','peacock','rings')}
    events=[setup(e,i,sources) for i,e in enumerate(placements)];stamp=np.rint(np.arange(N)*1000/FPS).astype('<u4')
    pts=[];mic=[];strokes=[];lights=[];haze=[];flows=[];co=[0];fo=[0];po=[0]
    for i,t in enumerate(stamp/1000):
        P=[];F=[];C=[];L=np.zeros((LH,LW,3),'f4');flow=np.zeros((GH,GW,2),'f4');weights=np.zeros((GH,GW),'f4')
        for event in events:record(event,t,P,F,C,L,flow,weights)
        points=np.concatenate(P) if P else np.empty(0,POINT);fine=resolve_glints(np.concatenate(F)) if F else np.empty((0,8),'u1')
        c=np.concatenate(C) if C else np.empty(0,STROKE)
        if i and len(pts[-1]) and len(points):
            _,a,b=np.intersect1d(pts[-1]['id'],points['id'],assume_unique=True,return_indices=True)
            delta=points['xy'][b].astype('i4')-pts[-1]['xy'][a].astype('i4')
            valid=np.max(np.abs(delta),axis=1)<4800;a,b,delta=a[valid],b[valid],delta[valid]
            pts[-1]['next'][a]=1;pts[-1]['move'][a]=delta;points['prev'][b]=1
        pts.append(points);mic.append(fine.T.copy().tobytes());strokes.append(c.tobytes());co.append(co[-1]+len(c));fo.append(fo[-1]+len(fine));po.append(po[-1]+len(points))
        light=np.clip(L,0,255).astype('u1');lights.append(light.tobytes())
        air=np.zeros((AH,AW,4),'u1');air[:,:,1:3]=128;mist=cv2.resize(light.max(axis=2),(AW,AH),interpolation=cv2.INTER_AREA)
        air[:,:,0]=cv2.GaussianBlur(mist,(5,5),1);air[:,:,3]=mist;haze.append(air.tobytes())
        flows.append(np.rint(np.clip(flow/np.maximum(1,weights[:,:,None])+128,0,255)).astype('u1').tobytes())
    u4=lambda values:np.asarray(values,'<u4').tobytes()
    write_asset('.hnb',[struct.pack('<4sIII',b'HNB4',N,W,H),stamp,u4(po),*(p.tobytes() for p in pts)])
    write_asset('.detail',[struct.pack('<4sIIIII',b'HDT1',N,W,H,GW,GH),u4(fo),*flows,*mic])
    write_asset('.curves',[struct.pack('<4sIII',b'CRV1',N,W,H),u4(co),*strokes])
    write_asset('.light',[struct.pack('<4sIIIII',b'HAZ2',N,LW,LH,AW,AH),*lights,*haze])
    forks=sorted((f for e in events for f in forks_for(e)),key=lambda f:f[0]);write_asset('.branches',[json.dumps(forks,separators=(',',':')).encode()])
    # These cues run the upstream shell engine on top of the measured curves.
    family={'risingBand':'volley','rosePeony':'peony','goldBrocatelle':'brocade','fallingGold':'willow','purpleRing':'ring','bluePearls':'ring','paleStars':'mirror','silverFan':'peony','jadeFan':'mirror','coralCloud':'brocade'}
    colors={'risingBand':[231,201,165],'goldBrocatelle':[240,187,98],'fallingGold':[226,148,77],'purpleRing':[123,113,211],'bluePearls':[98,135,218],'paleStars':[212,204,219],'silverFan':[208,208,230],'jadeFan':[93,191,163],'rosePeony':[223,136,166],'coralCloud':[204,106,115]}
    cues=[dict(kind=family[e['motif']],on=e['start']+.12,peak=e['start']+.9,end=e['start']+1.9,x=e['x'],y=e['y'],r90=e['r'],r50=e['r']*.62,rgb=colors[e['motif']]) for e in placements]
    profile=dict(key='finale',name='锦冠长夜',play=[0,SECONDS],dimensions=[W,H],fan=[.5,.99],cues=cues,kinetics=[])
    (ROOT/'src/finale.json').write_text(json.dumps(profile,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    catalog=dict(seconds=SECONDS,fps=FPS,frames=N,markers=len(placements),motifs=MOTIFS,placements=placements,observations=po[-1],fineSamples=fo[-1],curves=co[-1],transformedForks=len(forks))
    (ROOT/'analysis/终章动作谱.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2),encoding='utf8');print({k:v for k,v in catalog.items() if k not in ('placements','motifs')})
    marker=ASSETS/'origin-fit.json'
    if marker.exists():
        # After a full re-extraction, the four packets can receive a fresh opening pass.
        clips=json.loads((ASSETS/'score.json').read_text(encoding='utf8'))['clips']
        def is_original(clip):
            with gzip.open(ASSETS/(clip['key']+'.hnb.gz'),'rb') as track:
                return hashlib.file_digest(track,'sha256').hexdigest()==clip['motionSHA256']
        if all(is_original(clip) for clip in clips):marker.unlink()
if __name__=='__main__':combine()

