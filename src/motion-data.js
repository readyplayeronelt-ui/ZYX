import atmosphere from './ambient.json';
import ensembleAir from './ensemble-air.json';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';

async function asset(name) {
  let compressed;
  const embedded=document.getElementById('winter-motion');
  if (embedded) {
    const part=embedded.content.querySelector('[data-file="'+name+'"]');
    if(!part)throw Error('离线动作包缺少 '+name);
    const value=atob(part.textContent);
    compressed=new Uint8Array(value.length);
    for(let i=0;i<value.length;i++)compressed[i]=value.charCodeAt(i);
  } else {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch('assets/hanabi/' + name);
        if (!response.ok) throw new Error('动作文件载入失败 ' + name);
        compressed = new Uint8Array(await response.arrayBuffer());
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        if (attempt < 2) await new Promise((r) => setTimeout(r, 450 + attempt * 650));
      }
    }
    if (lastErr) throw lastErr;
  }
  if (compressed.length >= 2 && (compressed[0] !== 31 || compressed[1] !== 139)) {
    return compressed;
  }
  if (typeof DecompressionStream==='function') {
    try {
      const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      return gunzipSync(compressed);
    }
  }
  return gunzipSync(compressed);
}

function unpackHPK1(buf) {
  if (buf.byteOffset & 3) buf = buf.slice();
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (dv.getUint32(0, true) !== 0x314b5048) throw Error('动作包格式有误');
  const align4 = (n) => (n + 3) & ~3;
  const frames = dv.getUint32(4, true), sw = dv.getUint32(8, true), sh = dv.getUint32(12, true);
  const numSegs = dv.getUint32(16, true), numPts = dv.getUint32(20, true);
  const lw = dv.getUint32(24, true), lh = dv.getUint32(28, true), aw = dv.getUint32(32, true), ah = dv.getUint32(36, true);
  const nativeW = dv.getUint32(40, true), nativeH = dv.getUint32(44, true), gw = dv.getUint32(48, true), gh = dv.getUint32(52, true);
  const numRibbons = dv.getUint32(56, true), numStrokes = dv.getUint32(60, true);
  let off = 64;
  const times = new Uint32Array(buf.buffer, buf.byteOffset + off, frames); off = align4(off + frames * 4);
  const segStart = new Uint16Array(buf.buffer, buf.byteOffset + off, numSegs); off = align4(off + numSegs * 2);
  const segLen = new Uint16Array(buf.buffer, buf.byteOffset + off, numSegs); off = align4(off + numSegs * 2);
  const dxs = new Int16Array(buf.buffer, buf.byteOffset + off, numPts); off = align4(off + numPts * 2);
  const dys = new Int16Array(buf.buffer, buf.byteOffset + off, numPts); off = align4(off + numPts * 2);
  const vx8 = new Int8Array(buf.buffer, buf.byteOffset + off, numPts); off = align4(off + numPts);
  const vy8 = new Int8Array(buf.buffer, buf.byteOffset + off, numPts); off = align4(off + numPts);
  const cols6 = buf.subarray(off, off + numPts * 6); off = align4(off + numPts * 6);
  const fldLen = frames * lw * lh * 3;
  const fld6 = buf.subarray(off, off + fldLen); off = align4(off + fldLen);
  const airLen = frames * aw * ah * 4;
  const air6 = buf.subarray(off, off + airLen); off = align4(off + airLen);
  const fineCounts = new Uint16Array(buf.buffer, buf.byteOffset + off, frames); off = align4(off + frames * 2);
  const flowLen = frames * gw * gh * 2;
  const flowBytes = buf.subarray(off, off + flowLen); off = align4(off + flowLen);
  const ribbonsBytes = buf.subarray(off, off + numRibbons * 8); off = align4(off + numRibbons * 8);
  const strokeCounts = new Uint16Array(buf.buffer, buf.byteOffset + off, frames); off = align4(off + frames * 2);
  const strokesSoA = buf.subarray(off, off + numStrokes * 16); off = align4(off + numStrokes * 16);
  const branchesLen = dv.getUint32(off, true); off += 4;
  const v = buf.subarray(off, off + branchesLen);

  const fCounts = new Uint32Array(frames);
  for (let seg = 0; seg < numSegs; seg++) {
    const sf = segStart[seg], sl = segLen[seg];
    for (let k = 0; k < sl; k++) fCounts[sf + k]++;
  }
  const s = new Uint8Array(20 + 8 * frames + numPts * 20), sDv = new DataView(s.buffer);
  sDv.setUint32(0, 1213088308, false); sDv.setUint32(4, frames, true); sDv.setUint32(8, sw, true); sDv.setUint32(12, sh, true);
  new Uint32Array(s.buffer, 16, frames).set(times);
  const sOffs = new Uint32Array(s.buffer, 16 + 4 * frames, frames + 1);
  let sum = 0;
  for (let f = 0; f < frames; f++) { sOffs[f] = sum; sum += fCounts[f]; }
  sOffs[frames] = sum;
  const writePos = new Uint32Array(sOffs), ptsBase = 20 + 8 * frames;
  let pIdx = 0;
  for (let seg = 0; seg < numSegs; seg++) {
    const sf = segStart[seg], sl = segLen[seg], trackId = seg + 1;
    let xq = 0, yq = 0;
    for (let k = 0; k < sl; k++) {
      xq += dxs[pIdx]; yq += dys[pIdx];
      const outAt = ptsBase + (writePos[sf + k]++) * 20;
      sDv.setUint16(outAt, Math.min(65535, Math.max(0, xq << 3)), true);
      sDv.setUint16(outAt + 2, Math.min(65535, Math.max(0, yq << 3)), true);
      sDv.setInt16(outAt + 4, vx8[pIdx] * 24, true);
      sDv.setInt16(outAt + 6, vy8[pIdx] * 24, true);
      sDv.setUint32(outAt + 8, trackId, true);
      const rq = cols6[pIdx], gq = cols6[numPts + pIdx], bq = cols6[numPts * 2 + pIdx];
      s[outAt + 12] = (rq << 2) | (rq >> 4);
      s[outAt + 13] = (gq << 2) | (gq >> 4);
      s[outAt + 14] = (bq << 2) | (bq >> 4);
      s[outAt + 15] = cols6[numPts * 3 + pIdx];
      s[outAt + 16] = cols6[numPts * 4 + pIdx];
      s[outAt + 17] = cols6[numPts * 5 + pIdx];
      s[outAt + 18] = k > 0 ? 1 : 0;
      s[outAt + 19] = k + 1 < sl ? 1 : 0;
      pIdx++;
    }
  }

  const l = new Uint8Array(24 + fldLen + airLen), lDv = new DataView(l.buffer);
  lDv.setUint32(0, 1212242482, false); lDv.setUint32(4, frames, true);
  lDv.setUint32(8, lw, true); lDv.setUint32(12, lh, true); lDv.setUint32(16, aw, true); lDv.setUint32(20, ah, true);
  for (let i = 0; i < fldLen; i++) { const q = fld6[i]; l[24 + i] = (q << 2) | (q >> 4); }
  for (let i = 0; i < airLen; i++) { const q = air6[i]; l[24 + fldLen + i] = (q << 2) | (q >> 4); }

  const g = new Uint8Array(24 + (frames + 1) * 4 + flowLen + ribbonsBytes.length), gDv = new DataView(g.buffer);
  gDv.setUint32(0, 1212437553, false); gDv.setUint32(4, frames, true);
  gDv.setUint32(8, nativeW, true); gDv.setUint32(12, nativeH, true); gDv.setUint32(16, gw, true); gDv.setUint32(20, gh, true);
  const gOffs = new Uint32Array(g.buffer, 24, frames + 1);
  let rSum = 0;
  for (let f = 0; f < frames; f++) { gOffs[f] = rSum; rSum += fineCounts[f]; }
  gOffs[frames] = rSum;
  g.set(flowBytes, 24 + (frames + 1) * 4);
  g.set(ribbonsBytes, 24 + (frames + 1) * 4 + flowLen);

  const uStart = 20 + frames * 4, u = new Uint8Array(uStart + numStrokes * 16), uDv = new DataView(u.buffer);
  uDv.setUint32(0, 1129469489, false); uDv.setUint32(4, frames, true);
  uDv.setUint32(8, nativeW, true); uDv.setUint32(12, nativeH, true);
  const uOffs = new Uint32Array(u.buffer, 16, frames + 1);
  let kSum = 0;
  for (let f = 0; f < frames; f++) { uOffs[f] = kSum; kSum += strokeCounts[f]; }
  uOffs[frames] = kSum;
  for (let k = 0; k < numStrokes; k++) {
    const out = uStart + k * 16;
    for (let c = 0; c < 16; c++) u[out + c] = strokesSoA[c * numStrokes + k];
  }
  return [s, l, g, v, u];
}

export async function loadMotion(profile) {
  const key=profile.assetKey??profile.key;
  const packed = await asset(key + '.pack.gz');
  const [raw,light,fine,forks,strokes] = unpackHPK1(packed);
  const branches=JSON.parse(new TextDecoder().decode(forks));
  const lineage=new Map();
  for(const fork of branches){
    const [t,end,parent,arms]=fork,previous=lineage.get(parent);
    const level=previous&&t-previous.end<180?Math.min(3,previous.level):0;
    fork.push(level);
    for(const [child] of arms)if(child!==parent)lineage.set(child,{level:level+1,end});
  }
  const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const field=new DataView(light.buffer,light.byteOffset,light.byteLength);
  const frames=view.getUint32(4,true), sw=view.getUint32(8,true), sh=view.getUint32(12,true);
  const cv=new DataView(strokes.buffer,strokes.byteOffset,strokes.byteLength);
  const strokeOffsets=new Uint32Array(strokes.buffer,strokes.byteOffset+16,frames+1),strokeStart=20+frames*4;
  if(cv.getUint32(0)!==0x43525631||cv.getUint32(4,true)!==frames||strokes.length!==strokeStart+16*strokeOffsets[frames])throw Error('细枝曲线数据不完整');
  const lw=field.getUint32(8,true),lh=field.getUint32(12,true);
  const aw=field.getUint32(16,true),ah=field.getUint32(20,true),airStart=24+frames*lw*lh*3;
  const times=new Uint32Array(raw.buffer,raw.byteOffset+16,frames);
  const offsets=new Uint32Array(raw.buffer,raw.byteOffset+16+4*frames,frames+1);
  const points=raw.subarray(20+8*frames);
  if (view.getUint32(0)!==0x484e4234 || field.getUint32(0)!==0x48415a32 ||
      field.getUint32(4,true)!==frames || points.length!==20*offsets[frames] ||
      light.length!==airStart+frames*aw*ah*4) throw new Error('烟花数据不完整');
  const fd=new DataView(fine.buffer,fine.byteOffset,fine.byteLength);
  if(fd.getUint32(0)!==0x48445431||fd.getUint32(4,true)!==frames)throw Error('微光数据不完整');
  const nativeW=fd.getUint32(8,true),nativeH=fd.getUint32(12,true),gw=fd.getUint32(16,true),gh=fd.getUint32(20,true);
  const fineOffsets=new Uint32Array(fine.buffer,fine.byteOffset+24,frames+1);
  const flowStart=24+(frames+1)*4,packetStart=flowStart+frames*gw*gh*2;
  if(fine.length!==packetStart+fineOffsets[frames]*8)throw Error('微光数据长度有误');
  return {frames,sw,sh,lw,lh,times,offsets,points,light:light.subarray(24,airStart),aw,ah,air:light.subarray(airStart),profile,nativeW,nativeH,gw,gh,fineOffsets,
    flow:fine.subarray(flowStart,packetStart),ribbons:fine.subarray(packetStart),branches,strokeOffsets,
    strokes:new DataView(strokes.buffer,strokes.byteOffset+strokeStart,strokes.length-strokeStart),cache:new Map(),primaryCache:new Map()};
}

// Use the observed filament locations to separate local glow from broad lens scatter.
// Both renderers read the same RGB plate. Three cached frames cover playback and seeking.
export function diffuseFrame(d, frame) {
  const cache = d.diffuseCache ??= new Map();
  if (cache.has(frame)) return cache.get(frame);
  const w = d.lw, h = d.lh, cell = 4;
  const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
  const density = new Float32Array(cols * rows);
  const support = new Float32Array(cols * rows);
  for (let n = d.strokeOffsets[frame]; n < d.strokeOffsets[frame + 1]; n++) {
    const at = n * 16;
    const x = Math.min(cols - 1, Math.floor(d.strokes.getUint16(at + 4, true) * w / (4 * d.nativeW * cell)));
    const y = Math.min(rows - 1, Math.floor(d.strokes.getUint16(at + 6, true) * h / (4 * d.nativeH * cell)));
    const peak = Math.max(d.strokes.getUint8(at + 12), d.strokes.getUint8(at + 13), d.strokes.getUint8(at + 14));
    density[y * cols + x] += peak / 255;
  }
  // Compact, soft-edged support around fine branches. No circular source cutout is visible.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let sum = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const xx = Math.max(0, Math.min(cols - 1, x + k));
      const yy = Math.max(0, Math.min(rows - 1, y + j));
      sum += Math.min(6, density[yy * cols + xx]) * (j ? 1 : 2) * (k ? 1 : 2);
    }
    support[y * cols + x] = sum / (sum + 11);
  }
  const size = w * h * 3, field = d.light.subarray(frame * size, (frame + 1) * size);
  const rgb = new Uint8Array(size), airStart = frame * d.aw * d.ah * 4;
  for (let y = 0; y < h; y++) {
    const gy = Math.max(0, (y + .5) / cell - .5), y0 = Math.floor(gy), y1 = Math.min(rows - 1, y0 + 1);
    const fy = gy - y0, airRow = Math.floor(y * d.ah / h) * d.aw;
    for (let x = 0; x < w; x++) {
      const gx = Math.max(0, (x + .5) / cell - .5), x0 = Math.floor(gx), x1 = Math.min(cols - 1, x0 + 1);
      const fx = gx - x0;
      const near = (1 - fy) * ((1 - fx) * support[y0 * cols + x0] + fx * support[y0 * cols + x1])
                 + fy * ((1 - fx) * support[y1 * cols + x0] + fx * support[y1 * cols + x1]);
      const at = (y * w + x) * 3, peak = Math.max(field[at], field[at + 1], field[at + 2]);
      const broad = d.air[airStart + (airRow + Math.floor(x * d.aw / w)) * 4 + 3];
      const differentiated = Math.max(0, peak - .84 * broad);
      const gain = .035 + .20 * near + differentiated / Math.max(1, peak) * (.18 + .72 * near);
      for (let c = 0; c < 3; c++) rgb[at + c] = Math.round(field[at + c] * gain);
    }
  }
  cache.set(frame, rgb);
  if (cache.size > 3) cache.delete(cache.keys().next().value);
  return rgb;
}

const unit=x=>Math.max(0,Math.min(1,x));
function smokeAt(d,i,x,y){
  const ax=Math.max(0,Math.min(d.aw-1,Math.floor(x*d.aw))),ay=Math.max(0,Math.min(d.ah-1,Math.floor(y*d.ah)));
  return d.air[((i*d.ah+ay)*d.aw+ax)*4]/255;
}
// Fit a monotone cubic on each observed segment. The two endpoints remain exactly measured.
function slope(left,right){
  return left*right<=0?0:2*left*right/(left+right);
}
export function primaryFrame(d,i){
  if(d.primaryCache.has(i))return d.primaryCache.get(i);
  const v=new DataView(d.points.buffer,d.points.byteOffset,d.points.byteLength);
  const idIndex=frame=>{
    const ids=new Map();
    if(frame>=0&&frame<d.frames)for(let k=d.offsets[frame];k<d.offsets[frame+1];k++)ids.set(v.getUint32(k*20+8,true),k*20);
    return ids;
  };
  const before=idIndex(i-1),after=idIndex(i+1),n=d.offsets[i+1]-d.offsets[i],attributes=new Float32Array(n*12);
  const span=Math.max(1,(d.times[Math.min(i+1,d.frames-1)]-d.times[i]));
  const priorSpan=i?Math.max(1,d.times[i]-d.times[i-1]):span;
  const nextSpan=i+2<d.frames?Math.max(1,d.times[i+2]-d.times[i+1]):span;
  for(let k=0;k<n;k++){
    const p=(d.offsets[i]+k)*20,o=k*12,id=v.getUint32(p+8,true),b=before.get(id),a=after.get(id)??p;
    for(let dim=0;dim<2;dim++){
      const pos=4+dim*2,delta=v.getInt16(p+pos,true)/65535;
      attributes[o+dim]=b===undefined?delta:slope(v.getInt16(b+pos,true)/65535*span/priorSpan,delta);
      attributes[o+2+dim]=v.getUint8(a+19)?slope(delta,v.getInt16(a+pos,true)/65535*span/nextSpan):delta;
    }
    for(let c=0;c<3;c++)attributes[o+4+c]=v.getUint8(a+12+c)/255;
    const x=v.getUint16(p,true)/65535,y=v.getUint16(p+2,true)/65535,smoke=smokeAt(d,i,x,y);
    const peak=Math.max(v.getUint8(p+12),v.getUint8(p+13),v.getUint8(p+14))/255;
    const width=v.getUint8(p+15)/16;
    attributes[o+7]=unit(.15+peak*.36+(.78-width/4)*.42-smoke*.26);
    attributes[o+8]=v.getUint8(a+15)/16;attributes[o+9]=v.getUint8(a+16)*Math.PI/255;
    attributes[o+10]=v.getUint8(a+17)/12;attributes[o+11]=smoke;
  }
  if(d.primaryCache.size>=3)d.primaryCache.delete(d.primaryCache.keys().next().value);
  d.primaryCache.set(i,attributes);return attributes;
}

// Expand only the neighboring frame packets. Each ribbon samples the local recorded optical flow.
export function fineFrame(data,i){
  if(data.cache.has(i))return data.cache.get(i);
  const start=data.fineOffsets[i],n=data.fineOffsets[i+1]-start,from=start*8;
  const packed=data.ribbons,expanded=new Uint8Array(n*12),gw=data.gw,gh=data.gh;
  for(let k=0;k<n;k++){
    const p=k*12,s=from+k;
    for(let c=0;c<8;c++)expanded[p+c]=packed[s+c*n];
    const x=(expanded[p]+256*expanded[p+1])/65536,y=(expanded[p+2]+256*expanded[p+3])/65536;
    const at=((i*gh+Math.floor(y*gh))*gw+Math.floor(x*gw))*2;
    expanded[p+8]=data.flow[at];expanded[p+9]=data.flow[at+1];
    const smoke=smokeAt(data,i,x,y),intensity=Math.max(expanded[p+4],expanded[p+5],expanded[p+6])/255;
    const coherence=(expanded[p+7]>>>6)/3;
    expanded[p+10]=Math.round(255*unit(.18+.40*intensity+.24*coherence-.22*smoke));
    expanded[p+11]=Math.round(smoke*255);
  }
  if(data.cache.size>=3)data.cache.delete(data.cache.keys().next().value);
  data.cache.set(i,expanded);return expanded;
}

export function sampleFrame(data, seconds) {
  const t=seconds*1000;
  let lo=0,hi=data.frames;
  while(lo<hi){ const mid=(lo+hi)>>>1; if(data.times[mid]<=t) lo=mid+1; else hi=mid; }
  const i=Math.max(0,lo-1), j=Math.min(data.frames-1,i+1);
  return [i,j,Math.min(1,Math.max(0,(t-data.times[i])/(data.times[j]-data.times[i]||1)))];
}

export const shoreline = new Uint8Array(atmosphere.shoreline);
export const bankTexture = new Uint8Array(atmosphere.bankTexture);

export function ambientColors(data, i, j, fraction) {
  const levels = data.profile.key==='garden'?ensembleAir:atmosphere[data.profile.key], colors = new Float32Array(18);
  const sample = k => (levels[18 * i + k] * (1 - fraction) + levels[18 * j + k] * fraction) / 255;
  for (let k = 0; k < colors.length; k += 3) {
    const red = sample(k), green = sample(k + 1), blue = sample(k + 2);
    // Broad light scattered back towards the camera, fitted to the approved silver fan.
    // Apply the same response to the six measured probes at every time in the score.
    const incident = .27 * red + .51 * green + .22 * blue;
    colors[k] = red + .346 * incident;
    colors[k + 1] = green + .484 * incident;
    colors[k + 2] = blue + .133 * incident;
  }
  return colors;
}

export function stageFit(viewWidth, viewHeight, data) {
  // Logical pixels of the portrait reference. Wide recordings are cropped around the
  // same centerline and shoreline, so a panoramic source cannot pull the camera back.
  const w = 390, h = 844, horizon = 544;
  if(data.profile?.key==='garden')return {w,h,horizon,width:w,height:horizon,scale:w/data.sw,displayScale:Math.min(viewWidth/w,viewHeight/h),left:0,top:0};
  const height = 410.27; // Height of the photographed field in the reference silver-fan frame.
  const scale = height / data.sh;
  const width = data.sw * scale;
  const displayScale = Math.min(viewWidth / w, viewHeight / h);
  return {w, h, horizon, width, height, scale, displayScale, left: (w - width) / 2, top: horizon - height};
}

