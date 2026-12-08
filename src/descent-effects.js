import field from './descent-phrases.json';
import recordings from './choreography.json';
import finale from './finale.json';

// Surround the recorded displays with selected, timed encores. All distances here
// are portrait-stage pixels. Positive y is towards the photographed shoreline.
const motifs = {
  'procession-2.4':'scatter', 'procession-4.3':'spiral', 'procession-7.3':'wisteria',
  'peacock-1.3':'steps', 'peacock-7.3':'plume', 'peacock-7.4':'spiral',
  'rings-2.3':'spiral', 'rings-5.3':'plume', 'rings-6.2':'scatter',
  'finale-5':'spiral', 'finale-10':'scatter', 'finale-12':'wisteria',
  'finale-17':'plume', 'finale-19':'wisteria', 'finale-20':'steps', 'finale-28':'heart', 'finale-36':'scatter'
};
export const motifFor = label => motifs[label];
const palette = {
  gold:[[255,197,95],[255,222,152],[251,173,78],[255,211,120]],
  violet:[[171,96,254],[206,133,255],[143,104,255],[226,162,248],[187,117,250]],
  rose:[[255,151,187],[248,122,165],[255,201,217]],
  pearl:[[195,217,255],[226,229,253],[179,185,255]]
};
const TAU=2*Math.PI, focal=530, knotStep=.055;
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const cached=new WeakMap();
const ends=new Map([...recordings,finale].map(act=>[act.key,act.play[1]]));
const sourceTracks=new Map();
for(const tr of field.tracks){
  if(!sourceTracks.has(tr.source))sourceTracks.set(tr.source,[]);
  sourceTracks.get(tr.source).push(tr);
}

function seeded(label){
  let seed=17;
  for(const c of label)seed=Math.imul(seed,31)+c.charCodeAt(0)|0;
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function frameAt(node,age){
  const s=clamp(age/node.life)*(node.knots.length-1);
  const i=Math.min(Math.floor(s),node.knots.length-2), f=s-i;
  const a=node.knots[i],b=node.knots[i+1];
  return [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f),mix(a[3],b[3],f)];
}
function velocity(node,age){
  const h=.012, a=frameAt(node,age-h),b=frameAt(node,age+h);
  const dt=Math.min(node.life,age+h)-Math.max(0,age-h);
  return [0,1,2].map(i=>(b[i]-a[i])/Math.max(.001,dt));
}
function projected(event,fit,p){
  const k=focal/(focal+p[2]);
  return [event.center[0]+k*p[0]/fit.width,event.center[1]+k*p[1]/fit.height,k];
}
function measured(curve,u){
  const s=clamp(u)*(curve.length-1),i=Math.min(curve.length-2,Math.floor(s)),a=curve[i],b=curve[i+1];
  return [0,1,2].map(k=>mix(a[k],b[k],s-i));
}

export function repriseFor(event,fit,head){
  const motif=motifs[event.label];
  if(!motif)return null;
  const old=cached.get(event);
  if(old?.width===fit.width)return old;
  const rand=seeded(event.label),range=(a,b)=>mix(a,b,rand());
  const tracks=sourceTracks.get((event.source||event.label).split('-')[0])||field.tracks;
  const nodes=[],accents=[],beats=new Map(),primary=event.branches.filter(b=>b.depth===0);
  const midpoint=field.pulseIntervals[1],end=ends.get(event.label.split('-')[0]);
  function anchor(point,time,type){
    return {p:[(point[0]-event.center[0])*fit.width,(point[1]-event.center[1])*fit.height,0],v:[0,0,0],time,type};
  }
  function first(i){
    const b=primary[i%primary.length];
    return anchor(b.to,b.end,'recorded fork');
  }
  function birth(parent,age){
    const time=parent.birth+age,p=frameAt(parent,age);
    return {p:p.slice(0,3),v:velocity(parent,age),time,parent:parent.id,type:'moving tip'};
  }
  function falling(parent,preferred){
    // Find the first point past the turn, leaving a distinct falling carrier visible.
    let age=Math.min(preferred,parent.life-.07);
    while(age<parent.life-.07&&velocity(parent,age)[1]<12)age+=.025;
    return birth(parent,Math.min(age,parent.life-.035));
  }
  function strand(origin,v,color,tier,life,g,drag=.84){
    life=Math.min(life,end-origin.time-.31);
    const track=tracks[Math.floor(rand()*tracks.length)],rgb=palette[color][Math.floor(rand()*palette[color].length)];
    const waterfall=tier==='first violet'||tier==='last violet';
    const knots=[],count=Math.ceil(life/knotStep),phase=range(0,TAU),wind=range(-5,7),sway=range(4,13);
    const inherited=origin.parent===undefined ? 0 : (waterfall ? .66 : tier==='drifting embers' ? .78 : .27);
    const speed=v.map((s,i)=>s+origin.v[i]*inherited);
    for(let i=0;i<=count;i++){
      const u=i/count,t=u*life,flight=drag*(-Math.expm1(-t/drag)),tr=measured(track.curve,u);
      const grain=tr[1]*sway, drift=(tr[0]-u)*Math.min(13,life*5);
      const crosswind=waterfall?(5+5*Math.sin(origin.p[0]*.018+origin.p[2]*.012))*Math.max(0,t-.23)**1.7:0;
      knots.push([origin.p[0]+speed[0]*flight+wind*t*t*.35+grain+crosswind,
        origin.p[1]+speed[1]*flight+.5*g*t*t+drift,
        origin.p[2]+speed[2]*flight+grain*.4,
        (.47+.53*tr[2])*(.91+.09*Math.sin(phase+t*13))]);
    }
    const weak=rand();
    const node={id:nodes.length,parent:origin.parent,source:origin.type,birth:origin.time,life,knots,color,rgb,tier,
      phase,waterfall,wake:(waterfall?range(.69,1.06):range(.26,.50)),width:range(.76,1.53),
      power:(weak<.20?range(.49,.8):range(.92,1.41))*(tier==='lower gold'?1.25:1),track:track.t0};
    node.wake=Math.min(node.wake,end-origin.time-life-.025);
    nodes.push(node);
    const group=beats.get(tier)||{count:0,begin:Infinity,sum:0,color};
    group.begin=Math.min(group.begin,node.birth);group.sum+=node.birth;group.count++;beats.set(tier,group);
    return node;
  }
  function bouquet(at,count,color,tier,spread,lifetime=1.04){
    const spin=range(0,TAU),made=[];
    for(let j=0;j<count;j++){
      const a=spin+TAU*(j+range(-.24,.24))/count,z=range(-.76,.76);
      const reach=spread*range(.68,1.21)*Math.sqrt(1-z*z);
      made.push(strand(at,[reach*Math.cos(a),reach*Math.sin(a)-spread*.27,spread*z],
        color,tier,lifetime*range(.85,1.17),range(33,48),.72));
    }
    return made;
  }
  function canopy(count,color,tier){
    const stars=[];
    for(let i=0;i<count;i++){
      const side=-1+2*(i+rand()*.75)/count,az=TAU*(i*.618034+range(-.04,.04));
      const spread=range(152,212),rise=Math.sqrt(Math.max(.04,1-side*side));
      stars.push(strand(first(i),[side*spread,-rise*range(84,150)+range(-8,13),Math.sin(az)*range(26,94)],
        color,tier,range(2.0,2.39),range(43,59),range(.75,.98)));
    }
    return stars;
  }
  function curtains(at,count,tier){
    const rows=[];
    // Neighbouring droplets inherit one direction. Only a few peel away;
    // there is no ring of equally spaced, upward-moving umbrella spokes.
    const breeze=range(-7,8)+at.v[0]*.18,spread=range(10,31),slope=range(4,22);
    const carrier=nodes[at.parent],age=at.time-carrier.birth;
    for(let j=0;j<count;j++){
      const peelAt=j===0?at:birth(carrier,Math.min(carrier.life-.045,age+range(.018,.52)));
      const outward=range(-1,1),peeling=j%5===0;
      const n=strand(peelAt,[breeze+outward*spread*(peeling?1.55:1),slope+range(-19,25),range(-24,32)],
        'violet',tier,range(1.36,1.87),range(47,68),range(.68,.95));
      rows.push(n);
      if(j%4===1){
        const shed=birth(n,Math.min(n.life-.035,range(.38,.88)));
        for(let fleck=0;fleck<2;fleck++){
          const fine=strand(shed,[range(-11,12),range(3,12),range(-8,8)],'violet','drifting embers',
            range(.42,.77),range(37,51));
          fine.width*=.67;fine.power*=.51;
        }
      }
    }
    return rows;
  }
  function wisteria(){
    const crown=canopy(77,'gold','gold canopy');
    for(let i=1;i<crown.length;i+=3){
      const fall=falling(crown[i],midpoint*range(.92,1.24));
      const grapes=curtains(fall,8+Math.floor(range(0,6)),'first violet');
      if(i%2===0)continue;
      const lower=falling(grapes[i%grapes.length],range(1.10,1.34));
      const gilded=bouquet(lower,16,'gold','lower gold',range(42,67),1.48);
      // Select descending tips across each new bouquet for the last violet drop.
      for(const j of [2,7]){
        const again=falling(gilded[j],range(.82,1.06));
        curtains(again,8+Math.floor(range(0,4)),'last violet');
      }
    }
  }
  function ascent(){
    const fractions=motif==='spiral'?[.38,.70]:[.30,.53,.78];
    fractions.forEach((f,i)=>{
      const t=mix(event.start,event.crest,f),at=anchor(head(event,fit,t),t,'ascending head');
      const side=(i%2?1:-1),paletteName=i===1?'rose':'gold';
      for(let j=0;j<23;j++){
        const s=j/22,angle=range(-.14,.14)+(-1.28+s*1.44);
        strand(at,[side*Math.cos(angle)*range(30,63),Math.sin(angle)*range(28,57)-16,range(-28,29)],
          paletteName,'rising '+i,range(.61,.98),range(31,46));
      }
    });
  }
  function scatter(){
    const crowns=canopy(43,'pearl','scattering crown');
    for(let i=2;i<crowns.length;i+=6){
      const at=falling(crowns[i],midpoint*range(.78,1.26));
      bouquet(at,19,i%3===0?'gold':i%3===1?'rose':'violet','satellites',range(31,58),range(.87,1.13));
    }
  }
  function plume(){
    // Bent quills, with pairs of barbs budding along each moving quill.
    for(let i=0;i<17;i++){
      const s=i/16,x=135*Math.cos(.27+s*2.18),y=-96-82*Math.sin(.33+s*2.18);
      const quill=strand(first(i),[x,y,range(-59,73)],'gold','quills',2.13,56,.76);
      for(let k=0;k<4;k++){
        const bud=birth(quill,.20+k*.17+s*.12);
        for(const side of [-1,1])for(let h=0;h<3;h++)
          strand(bud,[side*range(21,60)+x*.09,-range(17,54),side*range(12,41)],
            k<2?'rose':'gold','barbs',range(.65,.98),46,.69);
      }
      if(i%4===1)bouquet(falling(quill,1.44),14,'violet','falling plumes',37);
    }
  }
  function heart(){
    const cradle=first(0),carrier=strand(cradle,[9,-66,-17],'gold','carrier',2.12,57,.83);
    const at=falling(carrier,1.14),spin=range(-.07,.07);
    for(let j=0;j<138;j++){
      const a=TAU*(j+range(-.27,.27))/138;
      const x=16*Math.sin(a)**3, y=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));
      const front=j%4!==0,scale=(front?7.5:6.55)*range(.97,1.04);
      strand(at,[(x+spin*y)*scale,(y-spin*x)*scale-18,(front?-1:1)*range(21,46)+x*1.6],
        front?'rose':'violet','falling heart',range(1.33,1.82),range(31,42),.83);
    }
    bouquet(at,20,'gold','heart embers',29,.89);
  }
  if(motif==='wisteria')wisteria();
  if(motif==='plume')plume();
  if(motif==='heart')heart();
  if(motif==='spiral'||motif==='steps')ascent();
  if(motif==='scatter'||motif==='spiral')scatter();
  for(const [tier,group] of beats){
    if(!['first violet','lower gold','last violet','satellites','falling plumes','falling heart'].includes(tier))continue;
    accents.push({time:group.begin*.45+.55*group.sum/group.count+.14,x:event.center[0],
      kind:tier.includes('violet')?'willow':'peony',gain:tier==='lower gold'?.42:.25});
  }
  const result={motif,width:fit.width,nodes,accents,start:Math.min(...nodes.map(n=>n.birth)),
    end:Math.max(...nodes.map(n=>n.birth+n.life+n.wake))};
  cached.set(event,result);
  return result;
}

// The sky pass is reflected by the same lake pass as the original action library.
// Energy is gathered from live filaments, so bank and water follow the successive colors.
export function appendReprises(events,time,fit,strokes,head){
  const sounds=[];
  for(const event of events){
    if(!motifs[event.label]||time<event.start||time>event.open+10)continue;
    const show=repriseFor(event,fit,head);
    sounds.push(...show.accents);
    if(time<show.start||time>show.end)continue;
    const energy=[0,0,0];
    for(const n of show.nodes){
      const age=time-n.birth;
      if(age<=0||age>=n.life+n.wake)continue;
      const from=Math.max(0,age-n.wake),to=Math.min(n.life,age);
      const pigment=n.rgb, fraction=clamp(age/n.life);
      const dim=.96-.54*fraction**2;
      const step=n.waterfall ? .046 : .087;
      const samples=Math.max(2,Math.ceil((to-from)/step));
      let previous,previousGain;
      for(let i=0;i<=samples;i++){
        const t=mix(from,to,i/samples),p=frameAt(n,t),q=projected(event,fit,p);
        const shutter=clamp(1-(age-t)/n.wake);
        const shore=clamp((fit.horizon-9-fit.top-q[1]*fit.height)/12);
        const sparkle=n.waterfall ? .32+.68*Math.abs(Math.sin(n.phase+48*t)*Math.cos(.63*n.phase+17*t))**.48 :
          .79+.21*Math.sin(n.phase+t*24)**2;
        const gain=n.power*dim*shutter**1.35*shore*p[3]*sparkle*
          (.25+.75*clamp(t/.082))*(.2+.8*clamp((n.life-t)/.25));
        if(previous&&gain+previousGain>.035)
          strokes.push([previous[0],previous[1],q[0],q[1],n.width*q[2]*(.55+.45*shutter),n.width*q[2],
            pigment[0],pigment[1],pigment[2],previousGain,gain]);
        previous=q;previousGain=gain;
        if(i===samples){
          const x=fit.left+q[0]*fit.width;
          const flux=n.tier==='lower gold'?1.53:1;
          if(x>-20&&x<fit.w+20)for(let c=0;c<3;c++)energy[c]+=gain*flux*(pigment[c]/255)**2.7;
        }
      }
    }
    if(!fit.light)continue;
    const cx=clamp((fit.left+event.center[0]*fit.width)/fit.w);
    for(let i=0;i<6;i++){
      const d=(i%3)/2-cx,weight=(i<3?.86:.72)*Math.exp(-d*d/.44);
      for(let c=0;c<3;c++)fit.light[i*3+c]+=weight*.69*(1-Math.exp(-energy[c]/118));
    }
  }
  fit.afterSounds=sounds;
}
