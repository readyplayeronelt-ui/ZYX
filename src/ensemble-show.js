import score from './ensemble-score.json';
import {bankAt,clamp,makeWorkshop,position,project,velocity} from './ensemble-motion.js';
import {makeGrainBuckets} from './ensemble-grains.js';

export const ensembleScore=score;
const cache=new Map();
function fallingTips(nodes,howMany,age){
  const candidates=nodes.map((node,index)=>{
    let t=node.birth+age+.30*((index*.61803)%1);
    while(t<node.birth+node.life-.18&&velocity(node,t)[1]<8)t+=.12;
    const at=project(position(node,t));
    return {node,t,at,vy:velocity(node,t)[1]};
  }).filter(q=>q.vy>=8 && q.t<q.node.birth+q.node.life-.08 && q.at[0]>11&&q.at[0]<379&&q.at[1]>61&&q.at[1]<470)
    .sort((a,b)=>a.at[0]-b.at[0]);
  const n=Math.min(howMany,candidates.length);
  return Array.from({length:n},(_,i)=>candidates[Math.floor((i+.5)*candidates.length/n)]);
}
function fallingSequence(w,petals,index){
  for(const [i,q] of fallingTips(petals,7,1.56).entries()){
    const drops=w.bloom(q.node,q.t,'vine','violet',28,17,
      {tier:2,life:2.60,gravity:64,drag:1.12,wake:1.18,width:.88,tailShade:'rose'});
    for(const [j,c] of fallingTips(drops,2,1.24).entries()){
      const tips=w.bloom(c.node,c.t,'palm','gold',18,11,
        {tier:1,life:2.0,gravity:57,wake:.74,width:.78,power:.90,sound:i===0&&j===0&&index===0?.36:0});
      for(const bud of fallingTips(tips,1,1.03)){
        w.bloom(bud.node,bud.t,'vine','violet',13,8,
          {tier:0,life:2.52,gravity:62,drag:1.10,wake:.86,width:.76,power:.76});
      }
    }
  }
}

function blueDandelions(w,story){
  const {carrier,bloom,random}=w,blueArcs=[],goldSprays=[],roseSprays=[];
  const nearest=(nodes,x)=>nodes.reduce((a,b)=>Math.abs(a.path(a.life)[0]-x)<Math.abs(b.path(b.life)[0]-x)?a:b);
  for(const [i,x] of story.banks.entries()){
    const lean=4*Math.sin(i*2.4);
    const root=carrier(null,.03+i*.043,[x+lean,488+lean,0],.88,{ground:x,shade:'blue',exit:[lean,-32,0]});
    w.photoStrands(root,root.birth+.075,'wheat',i);
    bloom(root,root.arrive+.08,'wheat','blue',36+random()*11,25,{tier:0,life:2.5,wake:1.12,gravity:34});
    for(const sign of [-1,1]){
      const t=root.birth+.49+(sign+1)*.05;
      const x1=clamp(x+sign*(34+7*Math.sin(i)),8,382);
      const fork=carrier(root,t,[x1,442+8*Math.cos(i+sign),sign*15],1.04,{tier:0,shade:'violet',
        exit:[sign*13,-24,0],wake:.95,width:1.29,coil:sign*(3.5+1.2*Math.cos(i)),weave:sign*4.4});
      const next=carrier(fork,fork.birth+.70,[clamp(x1+sign*11,7,383),405+9*Math.sin(i*2),sign*9],1.12,
        {tier:0,shade:'ice',exit:[sign*7,-10,0],wake:1.02,width:1.18,weave:-sign*3.4});
      blueArcs.push(next);
      bloom(next,next.arrive+.06,'grain','gold',7,9,{tier:0,life:1.35,wake:.54,width:.73,power:.66});
    }
    for(const date of [3.06,4.98,6.86]){
      const late=carrier(null,date+.13*Math.sin(i*1.7)+.08*i,[x-lean,499+lean,3],.66,
        {ground:x,shade:'violet',exit:[lean,-13,0],wake:.51});
      w.photoStrands(late,late.birth+.09,'wheat',i,Math.round(date));
      bloom(late,late.arrive+.13,'wheat','blue',49+random()*12,30,{tier:0,wake:1.14,life:2.7,gravity:33,tailShade:'ice'});
    }
  }
  for(let row=0;row<2;row++)for(let col=0;col<4;col++){
    const x=56+col*92+9*Math.sin(col*1.6+row*2),y=413-row*46+7*Math.sin(col+1.7*row);
    const base=nearest(blueArcs,x),t=base.birth+.79+.14*row+.065*col;
    const stem=carrier(base,t,[x,y,6*Math.cos(col*1.9)],.74+.16*row,
      {tier:1,shade:'gold',exit:[(col-1.5)*3,-6,0],coast:1.10});
    goldSprays.push(stem);
    const petals=bloom(stem,stem.arrive+.19,'orb','gold',23+random()*9,41,
      {tier:1,life:4.76,gravity:15,wake:1.54,width:.85,power:1.11,sound:row===0&&col===1?.43:0});
    w.filmedBloom(stem,stem.arrive+.43,col%2?'rose':'ice','gold',23+random()*8,1.16+.12*random(),35);
    w.photoStrands(stem,stem.arrive+.62,'core',col%2,7+row*4+col,
      {scale:.15,count:30,life:3.41,wake:2.36,rgb:[255,216,151],power:.73});
    // A few late gold tassels keep the rectangular field legible while the upper branches flower.
    for(const tip of fallingTips(petals,2,1.68)){
      bloom(tip.node,tip.t,'palm','gold',13,12,{tier:1,life:2.24,wake:.85,gravity:24});
    }
    // Delayed sparks keep both rows visible beneath the fully open blue canopies.
    for(const tip of fallingTips(petals,1,2.56)){
      w.photoStrands(tip.node,tip.t,'core',col%2,48+row*4+col,
        {scale:.14,count:34,life:2.87,wake:2.0,rgb:[255,216,157],power:1.06});
    }
  }
  for(const [i,x] of [53,118,189,260,332].entries()){
    const base=nearest(goldSprays.slice(4),x),t=base.birth+.71+.10*Math.cos(i*.9);
    const stem=carrier(base,t,[x,307+17*Math.sin(i*1.42+.5),8*Math.cos(i)],1.13+.08*(i%3),
      {tier:2,shade:'blush',exit:[(i-2)*3,-10,0],coast:1.0});
    roseSprays.push(stem);
    const rosy=bloom(stem,stem.arrive+.23,'palm','blush',26+5*Math.sin(i),45,
      {tier:2,life:3.90,gravity:16,wake:1.28,width:.84,tailShade:'rose'});
    w.filmedBloom(stem,stem.arrive+.54,'rose','blush',24+4*Math.sin(i),1.29,41);
    w.photoStrands(stem,stem.arrive+.62,'core',i%2,23+i,
      {scale:.16,count:24,life:2.84,wake:2.06,rgb:[249,162,191],power:.74});
    for(const tip of fallingTips(rosy,1,1.75)){
      w.photoStrands(tip.node,tip.t,'core',i%2,61+i,
        {scale:.13,count:29,life:2.69,wake:1.86,rgb:[247,168,203],power:.90});
    }
  }
  for(const [i,[x,y,,shade,r]] of story.forks.entries()){
    const parent=roseSprays[i?3:1],t=parent.birth+.83+.12*i;
    const stem=carrier(parent,t,[x,y,9-i*21],1.61+.14*i,{tier:3,shade:'gold',
      wake:3.20,width:2.02,power:1.05,coast:1.54,exit:[i?6:-5,-4,0]});
    const open=stem.arrive+.32;
    w.photoStrands(stem,open,'core',i);
    w.photoStrands(stem,open+.31+.09*i,'willow',i);
    bloom(stem,open,'orb','gold',r*.45,78,{tier:3,life:3.23,wake:1.17,gravity:23,width:.98,power:1.17,sound:.74});
    const petals=bloom(stem,open+.30+.09*i,'willow',shade,r,114,{tier:3,life:4.23,wake:2.12,
      gravity:41,drag:.97,tailShade:'ice',width:1.0,power:1.20,scatter:.28});
    petals.push(...w.filmedBloom(stem,open+.37,i?'silver':'ice','ice',r*1.14,1.20,144));
    for(let j=2;j<114;j+=3){
      const p=petals[j];
      bloom(p,p.birth+1.04+random()*.51,'grain','gold',4+random()*4,4,
        {tier:3,life:1.20,wake:.77,width:.68,power:.83});
    }
    fallingSequence(w,petals,i);
  }
}

export function buildStory(index){
  if(cache.has(index))return cache.get(index);
  const story=score.stories[index],w=makeWorkshop(story,193741+index*11111);
  blueDandelions(w,story);
  const act={story,nodes:w.nodes,puffs:w.puffs,sounds:w.sounds};
  cache.set(index,act);
  if(cache.size>3)cache.delete(cache.keys().next().value);
  return act;
}

// Tables store the positions of actual moving tips, including perspective. Rendering
// interpolates the shutter ends at the current display time, independently of table rate.
const HZ=30,CHANNELS=3;
function exposeNode(node){
  const steps=Math.ceil(node.life*HZ),samples=new Float32Array((steps+1)*CHANNELS);
  const knots=node.wave.knots,carrier=node.kind==='carrier';
  for(let i=0;i<=steps;i++){
    const u=i/steps,t=node.life*u,p=project(node.path(t));
    const bin=Math.min(7,Math.floor(u*8)),mix=u*8-bin;
    const flux=knots[bin][2]*(1-mix)+knots[bin+1][2]*mix;
    const ignition=clamp(t/(carrier?.10:.24));
    const fade=clamp((1-u)/(carrier?.26:.49));
    const texture=.83+.12*Math.sin(node.phase+t*12)+.045*Math.sin(3*node.phase+t*31);
    samples[3*i]=p[0];samples[3*i+1]=p[1];
    const observed=node.photometry?node.photometry(t):node.kind==='carrier'?.99:
      ['vine','tuft','rain','grain'].includes(node.kind)?.66:.36;
    samples[3*i+2]=ignition*ignition*fade**.77*texture*(.72+.33*flux)*node.power*observed*clamp(p[2],.73,1.16);
  }
  node.samples=samples;node.steps=steps;
}
function stamp(node,age,base){
  const s=clamp(age/node.life)*node.steps,i=Math.min(node.steps-1,Math.floor(s)),a=s-i;
  return node.samples[i*3+base]*(1-a)+node.samples[(i+1)*3+base]*a;
}
function expose(node,age,fit,strokes){
  if(age<=0||age>=node.life+node.wake)return;
  if(!node.samples)exposeNode(node);
  const lo=Math.max(0,age-node.wake),hi=Math.min(age,node.life);
  if(hi-lo<.001)return;
  const step=node.photo?.078:node.kind==='carrier'?.045:node.wake/8;
  let t=lo,x=stamp(node,t,0),y=stamp(node,t,1);
  let k=stamp(node,t,2)*clamp(1-(age-t)/node.wake)**1.25;
  let slot=Math.floor(t/step)+1;
  while(t<hi){
    const next=Math.min(hi,slot*step);slot++;
    const nx=stamp(node,next,0),ny=stamp(node,next,1);
    const fresh=clamp(1-(age-next)/node.wake);
    const value=stamp(node,next,2)*fresh**(node.photo?.79:1.25);
    if(Math.max(value,k)>.026 && Math.min(y,ny)<bankAt((x+nx)*.5) && Math.max(y,ny)>0){
      const c=node.strandColor?node.strandColor(next):node.rgb,tail=node.strandColor?c:node.tail,w=node.width;
      const x0=(x-fit.left)/fit.width,x1=(nx-fit.left)/fit.width;
      const y0=(y-fit.top)/fit.height,y1=(ny-fit.top)/fit.height;
      strokes.push([x0,y0,x1,y1,w*(.46+.54*fresh),w,
        tail[0]+(c[0]-tail[0])*fresh,tail[1]+(c[1]-tail[1])*fresh,tail[2]+(c[2]-tail[2])*fresh,k,value]);
      if(node.weave){
        const dx=nx-x,dy=ny-y,span=Math.max(.0001,Math.hypot(dx,dy));
        const sideX=-dy/span/fit.width,sideY=dx/span/fit.height;
        for(let strand=-2;strand<=2;strand++){
          if(!strand)continue;
          const separation=at=>node.weave*strand*.69*Math.sin(Math.PI*clamp(at/(node.arrive-node.birth)))*
            (1+.35*Math.sin(at*7+node.phase+strand));
          const a=separation(t),b=separation(next),gain=(.70-.11*Math.abs(strand))*(.78+.22*fresh);
          strokes.push([x0+sideX*a,y0+sideY*a,x1+sideX*b,y1+sideY*b,.55,.68,c[0],c[1],c[2],k*gain,value*gain]);
        }
      }
      // A grain remains on its emitted filament as the leading point moves away.
      if(node.kind!=='carrier'&&(slot+node.id*17)%6===0&&value>.19&&fresh<.95){
        strokes.push([x0+(x1-x0)*.64,y0+(y1-y0)*.64,x1,y1,.65,.72,c[0],c[1],c[2],k*.24,value*.44]);
      }
    }
    x=nx;y=ny;t=next;k=value;
  }
}
function activeStories(t){
  const found=[];
  for(let i=0;i<score.stories.length;i++){
    const age=t-score.stories[i].start;
    if(age>=0&&age<=score.play[1])found.push([buildStory(i),age]);
  }
  return found;
}
function illumination(act,time,light){
  for(const f of act.puffs){
    const age=time-f.birth;
    if(age<0||age>5.4)continue;
    const fade=(1-Math.exp(-age*2.9))*Math.exp(-age/1.44)*f.mass;
    if(fade<.008)continue;
    for(let n=0;n<6;n++){
      const dx=(f.x-(n%3+.5)*130)/149,dy=(f.y-(n<3?154:439))/195;
      const energy=fade*Math.exp(-.63*(dx*dx+dy*dy));
      for(let c=0;c<3;c++)light[n*3+c]+=energy*(f.color[c]/255)*.33;
    }
  }
}
export function ensembleFrame(time,fit){
  const strokes=[],light=new Float32Array(18),sound=[];
  fit.grains=[];
  for(const [act,age] of activeStories(time)){
    act.grainBins??=makeGrainBuckets(act);
    fit.grains.push({bins:act.grainBins,age});
    for(const node of act.nodes)expose(node,age-node.birth,fit,strokes);
    illumination(act,age,light);
    for(const cue of act.sounds)if(Math.abs(cue.time-age)<.65)sound.push({...cue,time:cue.time+act.story.start});
  }
  for(let i=0;i<18;i++){
    const scatter=[.095,.116,.185][i%3]+.96*(1-Math.exp(-light[i]*.94));
    const distance=i<9?[.49,.46,.94]:[.90,.81,1.12];
    light[i]=(.45*scatter+.71*fit.light[i]+.025)*distance[i%3];
  }
  fit.light=light;fit.afterSounds=sound;return strokes;
}
