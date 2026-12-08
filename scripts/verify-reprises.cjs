const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {buildSync}=require('esbuild');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const root=path.resolve(__dirname,'..');
const base=process.env.HANABI_URL||'http://127.0.0.1:8769/index.html';
const mean=a=>a.reduce((sum,n)=>sum+n,0)/a.length;
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];

function sample(node,age){
  const s=Math.max(0,Math.min(1,age/node.life))*(node.knots.length-1);
  const i=Math.min(node.knots.length-2,Math.floor(s));
  return node.knots[i].map((a,k)=>a+(node.knots[i+1][k]-a)*(s-i));
}
async function main(){
  const built=buildSync({stdin:{contents:[
    "export {launchHead,launchGroups} from './src/launch-strokes.js';",
    "export {stageFit} from './src/motion-data.js';",
    "export {repriseFor} from './src/descent-effects.js';"].join('\n'),resolveDir:root},
    bundle:true,format:'esm',write:false});
  const moduleURL='data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64');
  const {launchHead,launchGroups,stageFit,repriseFor}=await import(moduleURL);
  const score=JSON.parse(await fs.readFile(path.join(root,'dist/assets/hanabi/score.json'),'utf8'));
  const acts=[...score.clips.map(c=>[c.key,...c.sampleDimensions]),['finale',1024,560]];
  let flagship,fit,program,joints=0;
  const shapeShots=[];
  const motifs={},dwell=[],opening=[],fallTiers=new Set(['first violet','lower gold','last violet','satellites','falling heart','falling plumes']);
  for(const [key,sw,sh] of acts){
    const stage=stageFit(390,844,{sw,sh});
    for(const e of launchGroups(key)){
      const delay=e.open-e.crest,span=e.finish-e.open;
      assert.ok(delay>=.19 && span>=.68 && e.start<e.crest,e.label);
      dwell.push(delay);opening.push(span);
      const show=repriseFor(e,stage,launchHead);
      if(!show)continue;
      motifs[show.motif]=(motifs[show.motif]||0)+1;
      const end=key==='finale'?36:score.clips.find(c=>c.key===key).play[1];
      assert.ok(show.end<end,e.label+' still lit after chapter end');
      for(const n of show.nodes){
        if(n.source==='ascending head'){
          const p=launchHead(e,stage,n.birth);
          assert.ok(n.birth<e.crest && Math.hypot((p[0]-e.center[0])*stage.width-n.knots[0][0],
            (p[1]-e.center[1])*stage.height-n.knots[0][1])<.001);
        }
        if(n.parent===undefined)continue;
        const parent=show.nodes[n.parent],age=n.birth-parent.birth;
        assert.ok(age>0 && age<parent.life,n.tier);
        const from=sample(parent,age);
        assert.ok(Math.hypot(...[0,1,2].map(i=>from[i]-n.knots[0][i]))<.0005,n.tier);
        if(fallTiers.has(n.tier))assert.ok(from[1]>sample(parent,age-.03)[1],e.label+'/'+n.tier);
        joints++;
      }
      if(e.label==='finale-12'){flagship=e;fit=stage;program=show;}
      if(e.label==='rings-2.3'){
        shapeShots.push({act:2,t:e.start+(e.crest-e.start)*.50,label:'螺旋上升'},
          {act:2,t:e.start+(e.crest-e.start)*.82,label:'上升途中侧放'});
      }
      if(e.label==='finale-17')shapeShots.push({act:3,t:e.open+1.11,label:'凤尾分羽'});
      if(e.label==='finale-28')shapeShots.push({act:3,t:show.nodes.find(n=>n.tier==='falling heart').birth+.94,label:'下坠点开出心形'});
    }
  }
  assert.equal(Object.keys(motifs).length,6);
  const stages=[['gold canopy','金穗展开',.71],['first violet','第一层紫藤',.72],
    ['lower gold','低处金簇复燃',.52],['last violet','第二层紫藤',.81]];
  const groups=stages.map(([tier,label,offset])=>{
    const members=program.nodes.filter(n=>n.tier===tier);
    const birth=median(members.map(n=>n.birth)),y=median(members.map(n=>n.knots[0][1]));
    return {tier,label,t:birth+offset,birth,y,members:members.length};
  });
  for(let i=1;i<groups.length;i++)assert.ok(groups[i].birth-groups[i-1].birth>.57);
  assert.ok(groups[2].y>groups[1].y+18 && groups[3].y>groups[2].y+7,JSON.stringify(groups));
  const shots=[{label:'顶点余火',t:flagship.crest+.16},{label:'主束分枝',t:flagship.open+.13},...groups.map(g=>({...g}))];
  for(const s of shots){
    s.probes=[];
    if(!s.tier)continue;
    for(const n of program.nodes.filter(n=>n.tier===s.tier)){
      const age=s.t-n.birth;
      if(age<.14||age>n.life-.10)continue;
      const p=sample(n,age-.04),k=530/(530+p[2]);
      const x=fit.left+fit.width*flagship.center[0]+p[0]*k;
      const y=fit.top+fit.height*flagship.center[1]+p[1]*k;
      if(x>6&&x<384&&y>6&&y<fit.horizon-16)s.probes.push([Math.round(x),Math.round(y)]);
    }
  }
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
    await page.goto(base+'?scene=hanabi&act=finale&t=8');
    await page.waitForFunction(()=>window.hanabiPlayer?.getState().sourceFrame>=0,null,{timeout:90000});
    await page.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    const captured=await page.evaluate(async shots=>{
      const w=246,h=373,gap=6, margin=14, sheet=document.createElement('canvas');
      sheet.width=margin*2+3*w+2*gap;sheet.height=margin*2+2*(h+51)+gap;
      const g=sheet.getContext('2d');g.fillStyle='#111522';g.fillRect(0,0,sheet.width,sheet.height);
      const result=[];
      for(const [i,s] of shots.entries()){
        const frame=await hanabiPlayer.renderAt(3,s.t),canvas=document.createElement('canvas');
        canvas.width=390;canvas.height=844;
        const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(frame,0,0,390,844);
        const rgb=c.getImageData(0,0,390,844).data;
        const deltas=s.probes.map(([x,y])=>{
          let max=-255;
          for(let cy=y-2;cy<=y+2;cy++)for(let cx=x-2;cx<=x+2;cx++){
            const n=4*(390*cy+cx),r=rgb[n],g=rgb[n+1],b=rgb[n+2];
            const v=s.tier.includes('violet') ? .7*b+.3*r-g : .68*r+.32*g-b;
            max=Math.max(max,v);
          }
          return max;
        }).sort((a,b)=>a-b);
        const x=margin+(i%3)*(w+gap),y=margin+Math.floor(i/3)*(h+51+gap);
        // Same camera and crop in each exposure, including the entire shore and upper lake.
        g.drawImage(canvas,0,132,390,592,x,y,w,h);
        g.font='16px "Microsoft YaHei",sans-serif';g.fillStyle='#f5efe5';g.fillText(s.label,x+3,y+h+23);
        g.font='12px Consolas,monospace';g.fillStyle='#aaaebb';g.fillText(s.t.toFixed(2)+' s',x+3,y+h+41);
        result.push({stage:s.label,probes:deltas.length,medianColorContrast:deltas.length?deltas[Math.floor(deltas.length/2)]:null});
      }
      return {result,image:sheet.toDataURL('image/jpeg',.94).split(',')[1]};
    },shots);
    const out=path.join(root,'validation');
    await fs.writeFile(path.join(out,'金穗与紫藤复燃.jpg'),Buffer.from(captured.image,'base64'));
    const shapes=await page.evaluate(async frames=>{
      const c=document.createElement('canvas');c.width=1010;c.height=379;
      const g=c.getContext('2d');g.fillStyle='#111522';g.fillRect(0,0,c.width,c.height);
      for(const [i,s] of frames.entries()){
        const frame=await hanabiPlayer.renderAt(s.act,s.t),ratio=frame.width/390,x=9+250*i;
        g.drawImage(frame,0,138*ratio,390*ratio,535*ratio,x,8,242,332);
        g.font='15px "Microsoft YaHei",sans-serif';g.fillStyle='#f1ede7';g.fillText(s.label,x,366);
      }
      return c.toDataURL('image/jpeg',.94).split(',')[1];
    },shapeShots);
    await fs.writeFile(path.join(out,'升空侧放与下落花型.jpg'),Buffer.from(shapes,'base64'));
    const fallback=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
    await fallback.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return this.id==='hanabi-screen' && type==='webgl' ? null : get.call(this,type,...args);
      };
    });
    await fallback.goto(base+'?scene=hanabi&act=finale&t=14');
    await fallback.waitForFunction(()=>window.hanabiPlayer?.getState().sourceFrame>=0,null,{timeout:90000});
    const fallbackViolet=await fallback.evaluate(async ({t,probes})=>{
      if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();
      const frame=await hanabiPlayer.renderAt(3,t),c=document.createElement('canvas');
      c.width=390;c.height=844;const g=c.getContext('2d');g.drawImage(frame,0,0,390,844);
      const rgb=g.getImageData(0,0,390,844).data;
      const deltas=probes.map(([x,y])=>{
        let best=-255;
        for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++){
          const n=4*(390*j+i);best=Math.max(best,.7*rgb[n+2]+.3*rgb[n]-rgb[n+1]);
        }
        return best;
      }).sort((a,b)=>a-b);
      return {renderer:hanabiPlayer.getState().renderer,medianColorContrast:deltas[Math.floor(deltas.length/2)]};
    },shots.at(-1));
    await fallback.close();
    assert.equal(fallbackViolet.renderer,'Canvas 2D');
    assert.ok(fallbackViolet.medianColorContrast>18,JSON.stringify(fallbackViolet));
    const report={motifs,joints,primaryGroups:dwell.length,meanDelay:mean(dwell),meanOpening:mean(opening),
      groups,rendered:captured.result,fallbackViolet};
    await fs.writeFile(path.join(out,'reprise-check.json'),JSON.stringify(report,null,2));
    for(const s of captured.result.slice(2))assert.ok(s.probes>=10 && s.medianColorContrast>18,JSON.stringify(s));
    console.log(JSON.stringify(report));
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
