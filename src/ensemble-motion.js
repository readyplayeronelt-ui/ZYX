import field from './ensemble-field.json';
import corollas from './lake-corollas.json';
import photo from './twin-photo-strands.json';
import {shoreline} from './motion-data.js';

const TAU=2*Math.PI;
const GOLDEN=Math.PI*(3-Math.sqrt(5));
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const lerp=(a,b,u)=>a+(b-a)*u;
const colors={
  pearl:[255,229,205],ice:[168,215,255],blue:[79,143,255],aqua:[73,230,239],
  gold:[255,191,94],red:[255,86,89],green:[92,236,158],rose:[253,105,181],blush:[248,168,194],violet:[183,112,255]
};

export function bankAt(x){
  const ix=Math.round(clamp(x/390)*(shoreline.length/2-1));
  return 544*(1-.004-.024*shoreline[2*ix]/255)-1;
}
export function project(p){
  const scale=640/(640+p[2]);
  return [195+(p[0]-195)*scale,323+(p[1]-323)*scale,scale];
}
export function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function sampleKnot(knots,u,k){
  const f=clamp(u)*8,i=Math.min(7,Math.floor(f));
  return lerp(knots[i][k],knots[i+1][k],f-i);
}
export function position(node,t){
  return node.path(clamp(t-node.birth,0,node.life));
}
export function velocity(node,t){
  if(t-node.birth<.0002)return node.v0.slice();
  const ta=clamp(t-node.birth-.0002,0,node.life);
  const tb=clamp(t-node.birth+.0002,0,node.life);
  const a=node.path(ta),b=node.path(tb);
  return b.map((x,i)=>(x-a[i])/Math.max(.00001,tb-ta));
}

export function makeWorkshop(story,seed){
  const random=generator(seed),nodes=[],puffs=[],sounds=[];
  const source=field.tracks.filter(track=>track.source===story.source);
  const samples={};
  for(const direction of ['rise','arc','fall']){
    for(let tier=0;tier<3;tier++){
      const footage=story.secondSource&&tier===0?field.tracks.filter(tr=>tr.source===story.secondSource):source;
      let pool=footage.filter(tr=>tr.direction===direction&&tr.tier===tier);
      if(!pool.length)pool=source.filter(tr=>tr.direction===direction);
      if(!pool.length)pool=field.tracks.filter(tr=>tr.direction===direction&&tr.tier===tier);
      samples[direction+tier]=pool;
    }
  }
  const pigment={};
  function color(name){
    if(pigment[name])return pigment[name];
    const base=colors[name],estimate=field.palettes[story.photo]?.[name];
    const tint=estimate?estimate.map(x=>x*250/Math.max(...estimate)):base;
    const mixed=base.map((c,i)=>lerp(c,tint[i],.19));
    const y=mixed[0]*.213+mixed[1]*.715+mixed[2]*.072;
    return pigment[name]=mixed.map(c=>clamp(y+(c-y)*1.12+(y-105)*.025,0,255));
  }
  function pick(direction,tier){
    const pool=samples[direction+clamp(tier,0,2)];
    return pool[Math.floor(random()*pool.length)];
  }
  function add(parent,birth,life,tier,kind,v0,path,ink){
    const node={id:nodes.length,parent:parent?.id??null,birth,life,tier,kind,v0,path,...ink};
    nodes.push(node);
    return node;
  }
  function carrier(parent,birth,target,travel,options={}){
    const {tier=0,ground=195,coil=0,shade='gold',bankDepth=0}=options;
    const origin=parent?position(parent,birth):[ground,bankAt(ground),bankDepth];
    const v0=parent?velocity(parent,birth):[(target[0]-ground)*.29,-Math.max(26,(origin[1]-target[1])/travel*1.53),0];
    const endVelocity=options.exit||[(target[0]-origin[0])*.072,-3.4,(target[2]-origin[2])*.06];
    const wave=pick('rise',tier),side=target[0]<origin[0]?-1:1;
    const life=travel+(options.coast??.63);
    const path=dt=>{
      if(dt>travel){
        const h=dt-travel;
        return [target[0]+endVelocity[0]*h,target[1]+endVelocity[1]*h+6.5*h*h,target[2]+endVelocity[2]*h];
      }
      const u=dt/travel,q=u*u,j=q*u;
      const arc=q*(1-u)*(1-u)*16;
      const sway=arc*clamp(sampleKnot(wave.knots,u,1),-.35,.35)*5.5;
      const phase=TAU*u*1.48;
      return target.map((v,i)=>origin[i]*(2*j-3*q+1)+v*(-2*j+3*q)+
        travel*(v0[i]*(j-2*q+u)+endVelocity[i]*(j-q))+
        (i===0?side*sway+coil*arc*Math.sin(phase):i===2?coil*arc*Math.cos(phase):sway*.22));
    };
    const node=add(parent,birth,life,tier,'carrier',v0,path,{rgb:color(shade),tail:color('gold'),
      wake:options.wake??(.24+random()*.16),width:options.width??(parent?1.13:1.49),power:options.power??(parent?.78:.93),phase:random()*TAU,wave});
    node.arrive=birth+travel;node.weave=options.weave;
    return node;
  }

  // Stars start with the carrier's velocity. Their angular velocity difference grows
  // over the opening interval, so siblings share a short visible stem.
  function star(parent,birth,vector,settings){
    const {tier,kind,radius,shade,tailShade=shade}=settings;
    const origin=position(parent,birth),v0=velocity(parent,birth);
    const falling=kind==='rain'||kind==='grain'||kind==='vine';
    const wave=pick(falling?'fall':vector[1]<-.32?'rise':'arc',tier);
    const drag=settings.drag??(falling?1.28:1.52);
    const gravity=(settings.gravity??(falling?31:24))*(.88+.25*random());
    const release=(falling?.085:.11)+.075*random();
    const life=(settings.life??2.8)*(.90+.19*random())+Math.min(.16,wave.duration*.12);
    const scatter=['ring','counterRing'].includes(kind)?.18:.37;
    const spread=radius*drag/(1-Math.exp(-drag*1.24))*(1+(random()-.5)*scatter);
    const phase=random()*TAU,wind=(random()-.48)*4.8,turn=settings.turn||0;
    const path=dt=>{
      const free=dt-release*(1-Math.exp(-dt/release));
      const flown=-Math.expm1(-drag*free)/drag;
      const inherited=-Math.expm1(-1.38*dt)/1.38;
      const u=dt/life, taper=Math.sin(Math.PI*clamp(u))**2;
      const wobble=taper*(sampleKnot(wave.knots,u,1)*12+Math.sin(phase+dt*3.1)*1.12);
      const empirical=1+taper*.17*clamp(sampleKnot(wave.knots,u,0)-u,-.46,.46);
      const radial=spread*flown*empirical;
      const bend=turn*(1-Math.exp(-free*1.14)),cs=Math.cos(bend),sn=Math.sin(bend);
      return [origin[0]+v0[0]*inherited+(vector[0]*cs-vector[1]*sn)*radial+wobble+wind*free*free*.21,
        origin[1]+v0[1]*inherited+(vector[1]*cs+vector[0]*sn)*radial+gravity*(free-flown)/drag+wobble*.28,
        origin[2]+v0[2]*inherited+vector[2]*radial+wobble*.61];
    };
    return add(parent,birth,life,tier,kind,v0,path,{rgb:color(shade),tail:color(tailShade),wave,phase,
      width:(settings.width??.87)*(.76+.43*random()),power:(settings.power??.94)*(.78+.34*random()),
      wake:(settings.wake??.86)*(.79+.40*random())});
  }

  function direction(shape,i,n,spin){
    const phase=spin+i*GOLDEN+(random()-.5)*.20;
    const depth=1-2*(i+.5)/n,plane=Math.sqrt(1-depth*depth);
    if(shape==='ring'||shape==='counterRing'){
      const v=i/n, a=(shape==='ring'?-.7:.38)+v*5.03+.11*Math.sin(v*12+spin);
      const tilt=shape==='ring'?-.50:.68,x=Math.cos(a),y=(.40+.14*v)*Math.sin(a);
      const breathe=.84+.21*Math.sin(1.4*a+spin)+.07*random();
      return [(x*Math.cos(tilt)-y*Math.sin(tilt))*breathe,(x*Math.sin(tilt)+y*Math.cos(tilt))*breathe,.72*Math.sin(a)];
    }
    if(['fan','wheat','spring'].includes(shape)){
      const s=(i+random()*.78)/n;
      const a=(s-.5)*(shape==='fan'?2.75:shape==='wheat'?2.24:1.57)+.15*Math.sin(spin)+.053*Math.sin(s*18+spin);
      return [Math.sin(a)*(shape==='spring'?.79:1),-Math.cos(a)*(.77+.36*random()),.46*depth];
    }
    if(['tuft','vine','rain','grain'].includes(shape)){
      return [Math.cos(phase)*plane*(shape==='vine'?.53:.80),
        (shape==='rain'?.65:shape==='vine'?.22:-.27)+Math.sin(phase)*plane*.47,depth*.53];
    }
    if(shape==='umbrella'){
      const a=(i+.55*random())*TAU/n+spin;
      return [Math.cos(a)*(.50+.49*plane),-.54+.23*Math.sin(a)+.15*random(),.82*Math.sin(a)];
    }
    if(['palm','crown','willow'].includes(shape)){
      const angle=phase;
      return [Math.cos(angle)*(.32+.68*plane),Math.sin(angle)*(.35+.65*plane)-(shape==='willow'?.34:.15),depth*.87];
    }
    return [Math.cos(phase)*plane,Math.sin(phase)*plane,depth];
  }
  function bloom(parent,birth,shape,shade,radius,count,options={}){
    const tier=options.tier??2,spin=random()*TAU,petals=[];
    const coast=Math.max(0,parent.birth+parent.life-birth-.003);
    for(let i=0;i<count;i++){
      const vec=direction(shape,i,count,spin);
      const angle=Math.atan2(vec[1],vec[0]);
      const lobe=.5+.5*Math.sin(2.3*angle+spin+.55*vec[2]);
      const softening=shape==='grain'||shape==='tuft'?.09:.29;
      const jitter=Math.min(coast,(options.scatter??.17)*random()**1.4+softening*lobe*lobe);
      const size=radius*(.86+.24*lobe+.075*Math.cos(angle*3.1-spin));
      let head=shade, tail=options.tailShade??shade;
      if(shape==='willow'||shape==='moon'){if(i%6===0)head='pearl';if(i%4===0)tail='ice';}
      if(shape==='wheat'&&i%4===0)head='ice';
      if(shape==='crown'&&i%5===0)tail='rose';
      const petal=star(parent,birth+jitter,vec,{...options,tier,kind:shape,radius:size,shade:head,tailShade:tail,
        turn:.20*Math.sin(angle*1.6+spin)+.06*Math.sin(spin)});
      petals.push(petal);
    }
    const center=project(position(parent,birth));
    puffs.push({birth,x:center[0],y:center[1],radius,color:color(shade),mass:Math.min(1.65,count*radius/3000),seed:random()*80,
      parent:parent.id,tier,shape,shade,count});
    if(options.sound)sounds.push({time:birth+.16+(540-center[1])*.00040,x:clamp(center[0]/390),
      kind:shape==='willow'?'willow':shape==='fan'?'fan':'brocade',gain:options.sound});
    return petals;
  }
  function filmedBloom(parent,birth,label,shade,radius,rate,limit){
    const patch=corollas.find(s=>s.shape===label),nodesOut=[];
    const yaw=(random()-.5)*.27,spin=(random()-.5)*.32;
    const ca=Math.cos(spin),sa=Math.sin(spin),pool=patch.tracks;
    const count=Math.min(pool.length,limit);
    for(let k=0;k<count;k++){
      const tr=pool[Math.floor((k+.27+.45*random())*pool.length/count)];
      const dt=Math.min(.28,.21*tr.at+.06*random()),born=Math.min(parent.birth+parent.life-.004,birth+dt);
      const origin=position(parent,born),v0=velocity(parent,born);
      const lead=.14+Math.max(.04,tr.at)*rate,observed=(tr.to-tr.at)*rate;
      const depth=(random()-.5)*.61,stretch=radius*(.92+.16*random());
      const xy=tr.curve.map(([x,y])=>[(ca*x-sa*y)*stretch,(sa*x+ca*y)*stretch,
        stretch*(depth*Math.hypot(x,y)+yaw*x)]);
      const last=xy.length-1,h=observed/last;
      const tangents=xy.map((p,i)=>p.map((_,c)=>clamp((xy[Math.min(last,i+1)][c]-xy[Math.max(0,i-1)][c])/
        (h*(i>0&&i<last?2:1)),-radius*2.7,radius*2.7)));
      const life=lead+observed+.68+random()*.82;
      function path(age){
        const inherited=-Math.expm1(-1.45*age)/1.45;let v;
        if(age<lead){
          const u=age/lead,u2=u*u,u3=u2*u;
          v=xy[0].map((a,c)=>a*(3*u2-2*u3)+tangents[0][c]*lead*(u3-u2));
        }else if(age<=lead+observed){
          const phase=clamp((age-lead)/observed)*last,i=Math.min(last-1,Math.floor(phase)),u=phase-i,u2=u*u,u3=u2*u;
          v=xy[i].map((a,c)=>a*(2*u3-3*u2+1)+xy[i+1][c]*(-2*u3+3*u2)+h*((u3-2*u2+u)*tangents[i][c]+(u3-u2)*tangents[i+1][c]));
        }else{
          const coast=age-lead-observed,drift=-Math.expm1(-1.62*coast)/1.62;
          v=xy[last].map((a,c)=>a+drift*tangents[last][c]+(c===1?19*coast*coast:0));
        }
        return v.map((a,c)=>a+origin[c]+v0[c]*inherited);
      }
      const base=color(shade),peak=Math.max(1,...tr.rgb);
      const rgb=base.map((a,c)=>.71*a+.29*255*tr.rgb[c]/peak);
      const wave=pick('fall',2);
      const node=add(parent,born,life,Math.max(2,parent.tier),'filament',v0,path,{rgb,tail:color(shade==='blue'?'ice':shade),
        width:.72+.34*random(),wake:.31+random()*.56,power:.83+.32*random(),phase:random()*TAU,wave,
        observation:{source:'92c3',window:label,t0:patch.start+tr.at,t1:patch.start+tr.to},photometry(age){
          if(age<lead)return .10+.44*(age/lead)**2;
          const u=clamp((age-lead)/observed)*last,i=Math.min(last-1,Math.floor(u));
          return .38+.78*lerp(tr.curve[i][2],tr.curve[i+1][2],u-i);
        }});
      nodesOut.push(node);
    }
    return nodesOut;
  }
  function photoStrands(parent,birth,family,index,pass=0,style={}){
    const onBank=family==='wheat',outer=family==='willow';
    const curves=onBank?photo.floor[index].wheat:photo.crowns[index][family];
    const noise=generator(175041+index*739+pass*199+(outer?93:0)),result=[];
    const scale=style.scale??(onBank?.47:outer?.405:.36),count=style.count??curves.length;
    for(let strand=0;strand<count;strand++){
      const n=Math.floor((strand+.38)*curves.length/count),curve=curves[n],last=curve.length-1;
      const delay=outer?.38:onBank?.23:.78;
      const born=Math.min(parent.birth+parent.life-.001,birth+noise()*delay);
      const origin=position(parent,born),v0=velocity(parent,born);
      const life=(style.life??(outer?3.45:onBank?1.88:2.60))*(.84+.31*noise());
      const z=(noise()-.5)*(onBank?17:45),spread=scale*(.97+.06*noise());
      const base=style.rgb??(onBank?(n%4?[69,119,250]:[159,204,255]):
        outer?(n%5?[64,114,235]:[140,186,251]):(n%4?[255,216,141]:[255,239,205]));
      const tip=outer?[250,221,151]:onBank?[244,200,219]:[255,237,192];
      const phase=noise()*TAU,soft=.10;
      const progress=t=>clamp((t+soft*Math.expm1(-t/soft))/(life-soft));
      function sample(s,c){
        const f=s*last,i=Math.min(last-1,Math.floor(f)),v=f-i;
        return lerp(curve[i][c],curve[i+1][c],v);
      }
      function path(t){
        const s=progress(t),inherit=-Math.expm1(-1.85*t)/1.85;
        return [origin[0]+v0[0]*inherit+spread*sample(s,0),origin[1]+v0[1]*inherit+spread*sample(s,1),
          origin[2]+v0[2]*inherit+z*Math.sin(Math.PI*s)**2];
      }
      let apex=0;
      for(let i=1;i<=last;i++)if(curve[i][1]<curve[apex][1])apex=i;
      function rim(s){
        const d=(s-apex/last)/(.037+(n%4)*.009);
        return Math.min(1,.75*Math.exp(-d*d)+.39*sample(s,3)/255);
      }
      const node=add(parent,born,life,parent.tier,'photo-'+family,v0,path,{
        rgb:base,tail:base,wave:parent.wave,phase,width:(outer?.81:onBank?.83:.76)*(.82+.35*noise()),
        wake:(style.wake??(outer?2.62:onBank?1.51:2.7))*(.86+.22*noise()),power:(style.power??(outer?.90:onBank?.81:.84))*(.77+.39*noise()),
        photo:{id:'175',family,source:index,strand:n},photometry(t){
          const s=progress(t),measured=sample(s,2)/255;
          return (outer?.47:.55)+.60*measured+(outer?.30:.14)*rim(s);
        },strandColor(t){
          const k=rim(progress(t));
          return [lerp(base[0],tip[0],k),lerp(base[1],tip[1],k),lerp(base[2],tip[2],k)];
        }});
      result.push(node);
    }
    return result;
  }
  return {nodes,puffs,sounds,random,carrier,bloom,filmedBloom,photoStrands};
}
