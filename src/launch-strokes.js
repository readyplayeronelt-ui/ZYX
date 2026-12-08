import shows from './origins.json';
import { shoreline } from './motion-data.js';
import { appendReprises, motifFor } from './descent-effects.js';

const clamp = x => Math.max(0, Math.min(1, x));
const mix = (a, b, t) => a + (b - a) * t;
const lerpPoint = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const average = (items, dim) => items.reduce((sum, item) => sum + item[dim], 0) / items.length;
const ember = [248, 179, 104];
const trees = new Map();
const byCue = new WeakMap();

// The photographed tips determine the direction, color and reach of each family.
// Every child begins at the final point and instant of its own parent.
function buildTree(event) {
  const { center, radii, open, finish } = event;
  const angle = tip => Math.atan2((center[1] - tip[1]) / radii[1], (tip[0] - center[0]) / radii[0]);
  const tips = [...event.tips].sort((a,b) => angle(a) - angle(b));
  const familyCount = Math.min(6, Math.max(2, Math.round(tips.length / 5)));
  const branches = [];
  const at = fraction => mix(open, finish, fraction);
  const centroid = (points, fraction) => lerpPoint(center, [average(points,0), average(points,1)], fraction);
  function twig(from, to, birth, end, depth, rgb, index, velocity) {
    const s = Math.sin(index * 4.71 + center[0] * 31 + center[1] * 23);
    const dx = to[0] - from[0], dy = to[1] - from[1];
    // Small bends follow the local direction and vanish at both junctions.
    const bend = [dy * radii[0] / radii[1] * .095 * s, -dx * radii[1] / radii[0] * .095 * s];
    let exit;
    if (velocity && (velocity[0] || velocity[1])) {
      const scale = Math.min(end-birth, 1.45*Math.hypot(dx/radii[0],dy/radii[1]) /
        Math.max(.001,Math.hypot(velocity[0]/radii[0],velocity[1]/radii[1])));
      exit = [velocity[0]*scale,velocity[1]*scale];
    }
    branches.push({from, to, birth, end, depth, rgb, bend, exit, width: [1.24, .91, .60][depth] * (1 + .14*s)});
  }
  for (let g = 0; g < familyCount; g++) {
    const children = tips.slice(Math.floor(g*tips.length/familyCount), Math.floor((g+1)*tips.length/familyCount));
    if (!children.length) continue;
    const firstSplit = centroid(children, .26 + .035*Math.sin(g*2.1));
    const t1 = at(.27 + .055*Math.sin(g*3.2 + center[0]*11));
    const parentColor = ember.map((value,c) => mix(value, average(children,c+2), .49));
    twig(center, firstSplit, open, t1, 0, parentColor, g);
    const pairs = Math.min(children.length, children.length < 6 ? 2 : 3);
    for (let j = 0; j < pairs; j++) {
      const leaves = children.slice(Math.floor(j*children.length/pairs), Math.floor((j+1)*children.length/pairs));
      const secondSplit = centroid(leaves, .58 + .045*Math.sin(g*1.9+j));
      const t2 = at(.59 + .06*Math.sin(g*3.4+j*2.5));
      twig(firstSplit, secondSplit, t1, t2, 1, [2,3,4].map(c => average(leaves,c)), g*9+j);
      for (const [k, tip] of leaves.entries()) {
        twig(secondSplit, tip, t2, finish, 2, tip.slice(2,5), g*17+j*5+k, tip.slice(5,7));
      }
    }
  }
  return {...event, branches};
}

export function launchGroups(profileKey) {
  if (!trees.has(profileKey)) trees.set(profileKey, shows[profileKey].map(buildTree));
  return trees.get(profileKey);
}

export function rootForCue(profile, cue) {
  if (byCue.has(cue)) return byCue.get(cue);
  const events = launchGroups(profile.key);
  const distance = e => Math.abs(e.open-cue.on) + 1.65*Math.abs(e.center[0]-cue.x) +
    .45*Math.abs(e.center[1]-cue.y) + (['fan','twins'].includes(cue.kind) && e.kind!=='fan' ? 2 : 0);
  const result = profile.key === 'finale'
    ? events.find(e => e.placement === profile.cues.indexOf(cue))
    : events.reduce((best,e) => distance(e) < distance(best) ? e : best);
  byCue.set(cue, result);
  return result;
}

function slope(a,b) { return a*b > 0 ? 2*a*b/(a+b) : 0; }
function orbit(path, u) {
  const last = path.length-1, s = clamp(u)*last, i = Math.min(last-1, Math.floor(s)), a = s-i;
  const a2=a*a, a3=a2*a, before=path[Math.max(0,i-1)], m=path[i], n=path[i+1], after=path[Math.min(last,i+2)];
  return [0,1].map(c => {
    const d=n[c]-m[c], v=i?slope(m[c]-before[c],d):d, w=i+1<last?slope(d,after[c]-n[c]):d;
    return m[c]+d*(3*a2-2*a3)+v*(a3-2*a2+a)+w*(a3-a2);
  });
}

export function launchHead(event, fit, t) {
  const u = clamp((t-event.start)/(event.crest-event.start));
  const p = orbit(event.path,u);
  const x = (fit.left + event.path[0][0]*fit.width) / fit.w;
  const column = Math.round(clamp(x)*(shoreline.length/2-1));
  const bank = (fit.horizon*(1-.004-.024*shoreline[2*column]/255)-1-fit.top)/fit.height;
  p[1] += (bank-event.path[0][1])*(1-u)**3;
  // The last ember carries past the lift, rounds the crest and drifts into the first fork.
  const delay=event.open-event.crest;
  const coast=clamp((t-event.crest)/delay),approach=clamp((u-.67)/.33);
  const rounding=approach*approach*(3-2*approach)*(1-coast*coast);
  const lean=Math.sin(event.center[0]*27+event.crest)*2.1;
  p[0]+=lean*rounding/fit.width;
  p[1]-=(2.3+delay*4.4)*rounding/fit.height;
  if(motifFor(event.label)==='spiral' && u>0 && u<1){
    const radius=12.5*Math.sin(Math.PI*u)**.84, angle=(2.12*u+.08*u*u)*Math.PI*2;
    p[0]+=Math.sin(angle)*radius/fit.width;
    p[1]+=(Math.cos(angle)-.3)*radius*.22/fit.height;
  }
  return p;
}

function positionOnBranch(branch, t) {
  const u = clamp((t-branch.birth)/(branch.end-branch.birth));
  const travel = u * (1.19 - .19*u);
  const p = lerpPoint(branch.from, branch.to, travel);
  const arch = 4*travel*(1-travel);
  if (branch.exit) {
    // Match the terminal tangent to the tracked star in the handoff exposure.
    const correction = u*u*(u-1);
    for (let c=0;c<2;c++) {
      const tangent = .81*(branch.to[c]-branch.from[c]-4*branch.bend[c]);
      p[c] += correction*(branch.exit[c]-tangent);
    }
  }
  return [p[0]+branch.bend[0]*arch, p[1]+branch.bend[1]*arch];
}

// A shutter samples only the short-lived wake immediately behind each moving tip.
function expose(output, now, birth, end, lifetime, position, width, rgb, power, isLift) {
  const from = Math.max(birth, now-lifetime), to = Math.min(now,end);
  if (to <= from) return;
  const step = isLift ? .014 : .018;
  let prev = position(from), previousAt = from;
  function gain(at) {
    const age = clamp(1-(now-at)/lifetime);
    const ignition = isLift ? clamp((at-birth)/.028) : 1;
    return power*age*age*ignition;
  }
  const ink = k => width*(.42+.58*Math.sqrt(k));
  let k0=gain(from);
  // Use the same sampling instants on successive display frames so the grains stay on the trail.
  let lattice = Math.floor((from-birth)/step)+1;
  while (previousAt < to) {
    const t = Math.min(to, birth+lattice*step), p = position(t), k1=gain(t);
    if (k1+k0>.016) output.push([prev[0],prev[1],p[0],p[1],ink(k0),ink(k1),...rgb,k0,k1]);
    prev=p;previousAt=t;k0=k1;lattice++;
  }
}

export function launchStrokes(profileKey, time, fit) {
  const strokes = [];
  for (const event of launchGroups(profileKey)) {
    if (time <= event.start || time > event.finish+.15) continue;
    const lift = t => launchHead(event,fit,t);
    const span = event.open-event.start;
    const lifetime = Math.min(.29,span*.39);
    expose(strokes,time,event.start,event.open,lifetime,lift,1.83,ember,.94,true);
    if(time>=event.crest-.032 && time<event.open){
      const p=lift(time),u=clamp((time-event.crest)/(event.open-event.crest));
      const k=.68+.16*Math.cos(u*5.1);
      strokes.push([p[0]-.51/fit.width,p[1]-.52/fit.height,p[0]+.49/fit.width,p[1]+.58/fit.height,
        1.38,1.04,250,191,116,k,.82*k]);
    }
    if (time > event.start && time < event.open+.11) {
      // A few cooler grains peel off the moving shaft. Only the leading point carries its full brightness.
      const ix0 = Math.max(1,Math.floor((time-event.start-.22)/.036));
      const ix1 = Math.min(Math.floor(span/.036),Math.floor((time-event.start)/.036));
      for (let n=ix0; n<=ix1; n++) {
        const emitted=event.start+n*.036, age=time-emitted, fade=clamp(1-age/.22);
        const hint=Math.sin(n*73.53+event.center[0]*91);
        if (hint<-.32 || age<.019 || !fade) continue;
        const p=lift(emitted), x=p[0]+hint*(.33+age*4)/fit.width, y=p[1]+age*3.4/fit.height;
        strokes.push([x,y,x+.33/fit.width,y+.56/fit.height,.65,.48,233,144,69,.49*fade,.25*fade]);
      }
    }
    if (time < event.open) continue;
    for (const branch of event.branches) {
      const tail = [.207,.174,.137][branch.depth];
      if (time <= branch.birth || time >= branch.end+tail) continue;
      const handoff = branch.depth===2 ? clamp((event.finish+.07-time)/.13) : 1;
      expose(strokes,time,branch.birth,branch.end,tail,t => positionOnBranch(branch,t),
        branch.width,branch.rgb,[.75,.68,.54][branch.depth]*handoff,false);
    }
  }
  appendReprises(launchGroups(profileKey),time,fit,strokes,launchHead);
  return strokes;
}

// Soft transverse edges keep fine moving strands visible at subpixel positions.
let meshBuffer=new Float32Array(0);
export function launchMesh(strokes, fit) {
  const needed=strokes.length*60;
  if(needed>meshBuffer.length)meshBuffer=new Float32Array(2**Math.ceil(Math.log2(needed)));
  let used=0;
  for (const [x0,y0,x1,y1,w0,w1,r,g,b,k0,k1] of strokes) {
    const dx=(x1-x0)*fit.width, dy=(y1-y0)*fit.height, length=Math.hypot(dx,dy);
    if (length<.002) continue;
    const nx=-dy/length/fit.width, ny=dx/length/fit.height;
    const vertex=(tip, side, level) => {
      const offset=side*(Math.max(.48,(tip?w1:w0)/2)+.52), gain=(tip?k1:k0)*level/255;
      meshBuffer[used++]=(tip?x1:x0)+nx*offset;
      meshBuffer[used++]=(tip?y1:y0)+ny*offset;
      meshBuffer[used++]=r*gain;meshBuffer[used++]=g*gain;meshBuffer[used++]=b*gain;
    };
    for (const side of [-1,1]) {
      vertex(0,0,1);vertex(1,0,1);vertex(1,side,0);
      vertex(0,0,1);vertex(1,side,0);vertex(0,side,0);
    }
  }
  return meshBuffer.subarray(0,used);
}

export function paintLaunch(ctx, strokes, fit) {
  ctx.lineCap='round';
  for (const [x0,y0,x1,y1,w0,w1,r,g,b,k0,k1] of strokes) {
    ctx.strokeStyle='rgba('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+','+(k0+k1)/2+')';
    ctx.lineWidth=(w0+w1)/2;
    ctx.beginPath();
    ctx.moveTo(fit.left+x0*fit.width,fit.top+y0*fit.height);
    ctx.lineTo(fit.left+x1*fit.width,fit.top+y1*fit.height);
    ctx.stroke();
  }
}
