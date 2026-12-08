const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {buildSync} = require('esbuild');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '..');
const base = process.env.HANABI_URL || 'http://127.0.0.1:8769/index.html';
const output = path.join(root, 'validation');
const near = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]) < .00002;

async function main() {
  const built = buildSync({stdin:{contents:"export {launchHead,launchGroups} from './src/launch-strokes.js'; export {stageFit} from './src/motion-data.js';",resolveDir:root},bundle:true,format:'esm',write:false});
  const {launchHead,launchGroups,stageFit} = await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
  const clips = JSON.parse(await fs.readFile(path.join(root,'dist/assets/hanabi/score.json'),'utf8')).clips;
  const acts = [...clips.map(c => [c.key, ...c.sampleDimensions]),['finale',1024,560]];
  const groups = {}, fits = {}, junctions = {};
  for (const [key,sw,sh] of acts) {
    const all = launchGroups(key), fit=stageFit(390,844,{sw,sh});
    groups[key]=all;fits[key]=fit;junctions[key]=0;
    for (const event of all) {
      const ground=launchHead(event,fit,event.start),apex=launchHead(event,fit,event.open);
      assert.ok(fit.top+ground[1]*fit.height>fit.horizon-19 && fit.top+ground[1]*fit.height<fit.horizon);
      assert.ok(near(apex,event.center) && event.open-event.start>.25,event.label);
      const sameParent=(child,parent)=>parent.depth===child.depth-1&&Math.abs(child.birth-parent.end)<.000001&&near(child.from,parent.to);
      for (const branch of event.branches) {
        assert.ok(branch.end>branch.birth);
        assert.ok(branch.depth===0 ? near(branch.from,apex)&&branch.birth===event.open : event.branches.some(p=>sameParent(branch,p)),event.label);
        if(branch.depth===2)assert.ok(event.tips.some(t=>near(branch.to,t)));
        junctions[key]++;
      }
    }
  }
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
    await page.goto(base+'?scene=hanabi&act=procession');
    await page.waitForFunction(()=>window.hanabiPlayer?.getState().ready && hanabiPlayer.getState().sourceFrame>=0,null,{timeout:90000});
    await page.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    const screenProbes=[], sheetRows=[];
    for(const [act,label,title] of [[0,'procession-2.4','金穗齐鸣'],[2,'rings-2.3','青星重轮']]){
      const key=acts[act][0],event=groups[key].find(e=>e.label===label),fit=fits[key],span=event.open-event.start;
      const times=[event.start+.052,event.start+.47*span,event.start+.90*span,event.open+.105,event.open+.32,event.open+.74];
      const px=(p)=>[fit.left+p[0]*fit.width,fit.top+p[1]*fit.height];
      const probes=Array.from({length:8},(_,i)=>{
        const t=event.start+span*(.12+.10*i); return {t,xy:px(launchHead(event,fit,t-.018))};
      });
      const samples=await page.evaluate(async ({act,probes})=>{
        const tile=document.createElement('canvas');tile.width=390;tile.height=844;
        const g=tile.getContext('2d',{willReadFrequently:true}),samples=[];
        for (const {t,xy} of probes) {
          const scene=await hanabiPlayer.renderAt(act,t);g.drawImage(scene,0,0,390,844);
          const x=Math.round(xy[0]), y=Math.round(xy[1]), patch=g.getImageData(x-12,y-4,25,9).data;
          const cores=[], sides=[];
          for (let j=0;j<9;j++)for(let i=0;i<25;i++) {
            const p=4*(25*j+i),light=.6*patch[p]+.32*patch[p+1]+.08*patch[p+2];
            if(Math.abs(i-12)<3 && Math.abs(j-4)<3)cores.push(light);
            if(Math.abs(i-12)>6)sides.push(light);
          }
          sides.sort((a,b)=>a-b);samples.push({y,contrast:Math.round(Math.max(...cores)-sides[Math.floor(sides.length/2)])});
        }
        return samples;
      },{act,probes});
      assert.ok(samples[0].y-samples.at(-1).y>60,label);
      assert.ok(samples.filter(s=>s.contrast>=30).length>=7,'Missing visible moving head '+label+' '+JSON.stringify(samples));
      screenProbes.push({label,samples});
      const cx=px(event.center)[0],sy=Math.max(0,px(event.center)[1]-72),height=Math.ceil(547-sy);
      sheetRows.push({act,title,times,lo:event.start,crop:[Math.max(0,Math.min(390-224,cx-112)),sy,224,height]});
    }
    const contact=await page.evaluate(async rows=>{
      const tile=document.createElement('canvas');tile.width=1432;tile.height=685;
      const g=tile.getContext('2d');g.fillStyle='#101420';g.fillRect(0,0,tile.width,tile.height);
      const labels=['岸边初亮','上升','接近顶点','主束分开','细枝展开','花冠'];
      for(const [r,row] of rows.entries()){
        const y=12+r*334;
        g.fillStyle='#f1ede4';g.font='18px "Microsoft YaHei",sans-serif';g.fillText(row.title,16,y+19);
        const [x0,y0,w,h]=row.crop;
        for(const [i,t] of row.times.entries()){
          const scene=await hanabiPlayer.renderAt(row.act,t);
          const d=scene.width/390, x=15+235*i, available=260,scale=Math.min(224/w,available/h);
          g.drawImage(scene,d*x0,d*y0,d*w,d*h,x+(224-w*scale)/2,y+35+(available-h*scale),w*scale,h*scale);
          g.fillStyle='#dbdcdf';g.font='15px "Microsoft YaHei",sans-serif';g.fillText(labels[i],x,y+318);
          g.fillStyle='#b6b6bd';g.font='13px Consolas,monospace';g.fillText('+'+(t-row.lo).toFixed(2)+' s',x+128,y+318);
        }
      }
      return tile.toDataURL('image/jpeg',.94).split(',')[1];
    },sheetRows);
    await fs.writeFile(path.join(output,'升空到开花.jpg'),Buffer.from(contact,'base64'));
    const report={groups:Object.fromEntries(Object.entries(groups).map(([k,rows])=>[k,rows.length])),junctions,screenProbes};
    await fs.writeFile(path.join(output,'origin-check.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
