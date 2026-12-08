import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';

const bundle=await build({stdin:{contents:[
  "export {ensembleScore,buildStory} from './src/ensemble-show.js';",
  "export {position,velocity,project,bankAt} from './src/ensemble-motion.js';"
].join('\n'),resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
const {ensembleScore,buildStory,position,velocity,project,bankAt}=await import('data:text/javascript;base64,'+
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const round=v=>Math.round(v*1000)/1000;
const entries=[],library=[];
for(const [i,story] of ensembleScore.stories.entries()){
  const act=buildStory(i),result=[],groups=[],history=new Map();
  let maxJoin=0,maxTangent=0,observations=0,fallingGenerations=0;
  for(const node of act.nodes){
    const p0=node.path(0),parent=act.nodes[node.parent];
    if(parent){
      assert(node.birth>=parent.birth&&node.birth<=parent.birth+parent.life+.0001,story.name+' child time');
      maxJoin=Math.max(maxJoin,Math.hypot(...position(parent,node.birth).map((n,k)=>n-p0[k])));
      const dt=.00002,after=node.path(dt),inherited=velocity(parent,node.birth);
      maxTangent=Math.max(maxTangent,Math.hypot(...after.map((v,k)=>(v-p0[k])/dt-inherited[k])));
      if(velocity(parent,node.birth)[1]>3&&node.tier<parent.tier)fallingGenerations++;
    }else{
      assert.equal(node.kind,'carrier');
      assert(Math.abs(project(p0)[1]-bankAt(p0[0]))<.01&&node.v0[1]<0);
    }
    if(node.observation)observations++;
    history.set(node.id,parent?history.get(parent.id)+1:0);
    const knots=[];
    for(let m=0;m<=8;m++)knots.push(node.path(node.life*m/8).map(round));
    result.push([node.id,node.parent,node.kind,node.tier,round(node.birth),round(node.life),node.rgb.map(Math.round),knots,node.observation||null,node.photo||null]);
  }
  for(const g of act.puffs){
    groups.push({t:round(g.birth),parent:g.parent,layer:g.tier,form:g.shape,color:g.shade,
      principalStreaks:g.count,center: [round(g.x),round(g.y)],visualRadius:g.radius});
  }
  const tiers=story.id==='twins'?[0,1,2,3]:[0,1,2];
  const firstByLayer=tiers.map(tier=>round(Math.min(...groups.filter(a=>a.layer===tier).map(a=>a.t))));
  assert(firstByLayer.every((t,i)=>Number.isFinite(t)&&(!i||firstByLayer[i-1]<t)));
  if(story.id==='twins'){
    assert.equal(groups.filter(g=>g.layer===1&&g.color==='gold'&&g.principalStreaks===41).length,8);
    assert.equal(groups.filter(g=>g.layer===2&&g.color==='blush'&&g.principalStreaks===45).length,5);
    const crowns=groups.filter(g=>g.layer===3&&g.principalStreaks>=78);
    assert.equal(new Set(crowns.map(g=>g.parent)).size,2);
    assert.equal(crowns.filter(g=>g.color==='blue').length,2);
    assert(crowns.every(g=>g.center[0]<125||g.center[0]>267));
    assert.equal(act.nodes.filter(n=>n.kind==='carrier'&&n.tier===3).length,2);
  }
  assert(fallingGenerations>0&&maxJoin<.0002&&maxTangent<.40,JSON.stringify({story:story.id,fallingGenerations,maxJoin,maxTangent}));
  assert(Math.max(...[...history.values()])>=5);
  const summary={id:story.id,name:story.name,startsAt:story.start,
    endsAt:ensembleScore.stories[i+1]?.start??ensembleScore.play[1],reference:story.source,secondaryReference:story.secondSource||null,
    photo:story.photo,bankPositions:story.banks,upperBranches:story.forks.length,firstOpeningByLayer:firstByLayer,
    roots:act.nodes.filter(n=>n.parent===null).length,paths:result.length,groups:groups.length,
    maxGeneration:Math.max(...history.values()),trackedCorollaFilaments:observations,descendingTierChanges:fallingGenerations,
    maxJoinErrorPx:round(maxJoin),maxTangentErrorPxPerSecond:round(maxTangent),photoStrands:act.nodes.filter(n=>n.photo).length};
  entries.push({...summary,openingGroups:groups});library.push({id:story.id,paths:result});
  console.log(JSON.stringify(summary));
}
const doc={clock:'seconds relative to each story; x rightward, y down, z farther away; roots at the bank',
  fields:['id','parentId','kind','choreographyTier','birth','duration','RGB','nine equally timed XYZ samples','sourceWindow','referencePhotoStrand'],
  camera:{width:390,height:844,horizon:544,perspective:640},stories:library};
await writeFile('analysis/蓝麦双冠轨迹库.json.gz',gzipSync(JSON.stringify(doc),{level:8}));
await writeFile('analysis/蓝麦双冠动作谱.json',JSON.stringify({duration:ensembleScore.play[1],stories:entries},null,2)+'\n');
