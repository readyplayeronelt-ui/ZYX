import {readFile,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';

const clips=JSON.parse(await readFile('dist/assets/hanabi/score.json','utf8')).clips;
clips.push(JSON.parse(await readFile('src/finale.json','utf8')));
const duration=clips.reduce((n,c)=>n+c.play[1]-c.play[0],0);
assert(Math.abs(duration-79.54)<.001);
const ensemble=JSON.parse(await readFile('src/ensemble-score.json','utf8'));
assert.equal(ensemble.stories.length,1);
assert.equal(Math.round((duration+ensemble.play[1])*100),9554);
const page=await readFile('dist/index.html','utf8');
assert(page.includes('湖上花火大会')&&page.includes('去看极光'));
assert(!/(assets\/live\/|live-photo|<(?:video|audio|progress)\b|id="(?:show-time|time-display|live-toggle|previous-show|next-show)")/i.test(page));
const scene=page.match(/<section id="castle-view"[\s\S]*?<\/section>/)[0];
assert(!/type="range"|role="slider"|\bcontrols\b/i.test(scene));
assert((await stat('dist/assets/another-day-of-sun.mp3')).size>5000000);
const offline=await readFile('dist/standalone.html');
const bundle=await readFile('dist/sky.js','utf8');
const observations=JSON.parse(await readFile('src/ensemble-field.json','utf8'));
assert(new Set(observations.tracks.map(t=>t.source)).size===4 && observations.tracks.length>=300);
for(const s of ensemble.stories)assert(bundle.includes(s.id),s.id);
assert(offline.includes(Buffer.from(bundle.replace(/<\/script/gi,'<\\/script'))),'Offline player differs from web player');
const origins=JSON.parse(await readFile('src/origins.json','utf8'));
const descent=JSON.parse(await readFile('src/descent-phrases.json','utf8'));
assert.equal(descent.windows.length,8);
assert(descent.tracks.length>=50 && descent.tracks.some(tr=>tr.rotated));
assert(bundle.includes('last violet') && bundle.includes('falling heart'));
const exposures=JSON.parse(await readFile('dist/assets/hanabi/origin-fit.json','utf8'));
assert.equal(exposures.revision,3);
for(const c of clips){
  assert(origins[c.key].length>0&&exposures.retouchedFrames[c.key]>0);
  assert(origins[c.key].every(e=>e.crest>e.start && e.open>e.crest && e.finish>e.open));
  assert(bundle.includes(origins[c.key][0].label),'Missing launch score '+c.key);
  for(const suffix of ['.hnb.gz','.branches.gz','.detail.gz','.curves.gz','.light.gz']){
    const name=c.key+suffix;
    assert((await stat('dist/assets/hanabi/'+name)).size>300,name);
    assert(offline.includes(Buffer.from('data-file="'+name+'"')),name);
  }
}
const stages=JSON.parse(await readFile('analysis/蓝麦双冠动作谱.json','utf8'));
const archive=JSON.parse(await readFile('analysis/蓝麦双冠原版花枝.json','utf8'));
assert.equal(stages.stories.length,1);
assert(stages.stories.every(s=>s.maxJoinErrorPx<.001&&s.descendingTierChanges>0));
assert.equal(stages.stories[0].firstOpeningByLayer.length,4);
assert.equal(stages.stories[0].upperBranches,2);
assert(archive.events.length>=25&&archive.filaments>250000&&archive.frames===481);
const recordedCorollas=JSON.parse(await readFile('src/lake-corollas.json','utf8'));
assert.equal(recordedCorollas.reduce((n,entry)=>n+entry.tracks.length,0),1171);
for(const segment of [ensemble]){
  const frames=Math.round((segment.play[1]-segment.play[0])*ensemble.fps)+1;
  for(const [part,magic] of Object.entries({hnb:'HNB4',light:'HAZ2',detail:'HDT1',curves:'CRV1',branches:'[]'})){
    const name=segment.assetKey+'.'+part+'.gz',raw=gunzipSync(await readFile('dist/assets/hanabi/'+name));
    assert.equal(raw.toString('ascii',0,magic.length),magic,name);
    if(part!=='branches')assert.equal(raw.readUInt32LE(4),frames,name);
    if(part==='hnb'){
      assert.equal(raw.readUInt32LE(16),Math.round(segment.play[0]*1000));
      assert.equal(raw.readUInt32LE(16+4*(frames-1)),Math.round(segment.play[1]*1000));
    }
    assert(offline.includes(Buffer.from('data-file="'+name+'"')),name);
  }
}
console.log('Verified the original four chapters, the single 16-second twin-willow score, 95.54 seconds, and all 25 embedded motion assets.');

