import '../vendor/GrandFireworks.js';
import {rootForCue} from './launch-strokes.js';

// The arc sampler follows Troy's createParticleArc. A fixed phase keeps feathers stable when paused or scrubbed.
function arc(count,draw){
  const step=Math.PI/count;
  for(let k=0;k<count;k++){
    const jitter=.25*Math.sin((k+1)*19.31);
    draw((k+.5+jitter)*step,k);
  }
}
const colors=rgb=>'#'+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const shellTypes={peony:'grand_peony',mirror:'imperial_chrysanthemum',volley:'majestic_comet',brocade:'golden_brocade',willow:'weeping_willow',ring:'diamond_ring'};

function timedEffects(profile){
  const events=[],seen=new Set();
  for(const cue of profile.cues){
    if(!shellTypes[cue.kind])continue;
    const root=rootForCue(profile,cue);
    if(!root||seen.has(root))continue;
    seen.add(root);
    const arms=root.branches.filter(branch=>branch.depth===0);
    const branch=arms.reduce((best,b)=>Math.abs(b.to[0]-cue.x)<Math.abs(best.to[0]-cue.x)?b:best);
    events.push({cue,x:branch.to[0],y:branch.to[1],t:branch.end,
      r:cue.kind==='willow'?.51:cue.kind==='volley'?.10:cue.kind==='mirror'?.28:.37});
  }
  return events.sort((u,v)=>u.t-v.t);
}
export function createAccentEngine(host){
  const output=document.createElement('canvas'),ctx=output.getContext('2d');
  let engine,events=[],profile,last=-10,index=0,until=-10;
  function resize(f){
    // The accent layer is deliberately softer than the measured star layer.
    const w=Math.max(2,Math.round(f.w*.66)),h=Math.max(2,Math.round(f.horizon*.66));
    if(w===output.width&&h===output.height&&engine)return;
    host.style.width=w+'px';host.style.height=h+'px';output.width=w;output.height=h;
    if(!engine)engine=new window.GrandFireworks({container:host,mode:'contained',autoStart:false,background:false,
      renderer:{preferred:'canvas2d'},performance:{adaptive:false,dprCap:1,pauseWhenOffscreen:false,pauseWhenHidden:false},
      show:{openingSalvo:0,maxParticles:680},sound:{enabled:false},visuals:{trails:true,trailFade:.29,explosionFlashes:false,flashBangChance:0,bloom:.38},
      transition:{fadeIn:0,fadeOut:0}});
    engine.setRenderPass(()=>{});engine.resizePending=true;last=-10;
  }
  function advance(t,dt,f){
    while(index<events.length&&events[index].t<=t){
      const {cue,x,y,r}=events[index++];until=t+2.25;
      const k=output.width/f.w, rgb=cue.rgb;
      engine.placeburst({x:(f.left+x*f.width)*k,y:(f.top+f.height*y)*k,
        radius:Math.max(4,cue.r90*f.width*k*r),type:shellTypes[cue.kind],colors:[colors(rgb),colors(rgb.map(v=>v*.8+32))],
        density:cue.kind==='volley'?.14:.36,reachTime:Math.max(170,Math.min(720,(cue.peak-cue.on)*600)),lifeScale:cue.kind==='willow'?1.15:.65,
        gravityScale:cue.kind==='willow'?.85:.35,sound:false});
    }
    if(t<=until)engine.renderFrame(dt*1000);
  }
  function drawFans(now,f){
    const cue=profile.cues.find(c=>(c.kind==='fan'||c.kind==='twins')&&now>=Math.max(c.on,rootForCue(profile,c).open+.20)&&now<c.end+.48);
    if(!cue)return false;
    const root=rootForCue(profile,cue),u=Math.max(0,Math.min(1,(now-root.open-.20)/(root.finish-root.open-.20)));
    const handoff=u*u*(3-2*u);
    const samples=profile.kinetics;
    let a=0,b=samples.length;
    while(a<b){const mid=(a+b)>>>1;if(samples[mid][0]<=now)a=mid+1;else b=mid;}
    const i=Math.max(0,a-1),left=samples[i],right=samples[Math.min(i+1,samples.length-1)];
    const mix=Math.max(0,Math.min(1,(now-left[0])/(right[0]-left[0]||1)));
    const growth=Math.min(1,(now-cue.on)/Math.max(.35,cue.peak-cue.on)), alpha=Math.min(1,(now-cue.on)*3)*Math.min(1,(cue.end+.48-now)*1.9);
    const origin=root.center.map((v,c)=>v+(profile.fan[c]-v)*handoff);
    const k=output.width/f.w,ox=(f.left+origin[0]*f.width)*k,oy=(f.top+origin[1]*f.height)*k;
    ctx.fillStyle=colors(cue.rgb.map(v=>v*.72+65));
    arc(132,(theta,n)=>{
      const bin=Math.min(23,Math.floor(theta/Math.PI*24));
      const measured=(left[5][bin]*(1-mix)+right[5][bin]*mix);
      if(measured<.055)return;
      const reach=Math.min(cue.r90*1.04,measured)*f.width*k*(.47+.53*growth)*handoff;
      for(let m=0;m<3;m++){
        const fraction=.48+.49*(.5+.5*Math.sin(n*31.4+m*14.1));
        const r=reach*fraction;
        ctx.globalAlpha=alpha*handoff*(.26+.64*Math.sin(n*7.2+m+now*4.1)**2);
        ctx.fillRect(ox+Math.cos(theta)*r,oy-Math.sin(theta)*r,.9,.9);
      }
    });
    ctx.globalAlpha=1;return true;
  }
  return {frame(data,t,f){
    resize(f);
    if(profile!==data.profile){profile=data.profile;events=timedEffects(profile);last=-10;}
    if(t<last||t-last>.18){
      engine.clear();const start=Math.max(profile.play[0],t-1.45);
      index=events.findIndex(e=>e.t>=start);if(index<0)index=events.length;until=-10;
      for(let s=start;s<t-1/30;s+=1/30)advance(s,1/30,f);
      advance(t,1/30,f);
    }else advance(t,Math.max(0,t-last),f);
    last=t;ctx.clearRect(0,0,output.width,output.height);
    // Use the upstream motion and depth, then draw its moving cores directly.
    // Painting full radial sprites from dozens of co-located stars produces a disk before separation.
    if(t<=until){
      for(const spark of engine.particles){
        if(spark.alpha<.035)continue;
        ctx.globalAlpha=Math.min(.88,spark.alpha);
        ctx.strokeStyle='rgb('+Math.round(255*spark.r)+','+Math.round(255*spark.g)+','+Math.round(255*spark.b)+')';
        ctx.lineWidth=Math.max(.48,Math.min(.94,(spark.dof||1)*.70));
        const vx=spark.vx||0,vy=spark.vy||0,extent=Math.min(.78,2.1/Math.max(.1,Math.hypot(vx,vy)));
        ctx.beginPath();ctx.moveTo(spark.x-vx*extent,spark.y-vy*extent);ctx.lineTo(spark.x+.18,spark.y+.12);ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    const fan=drawFans(t,f);
    return t<=until||fan?output:null;
  },clear(){last=-10;engine?.clear();},destroy(){engine?.destroy();}};
}

