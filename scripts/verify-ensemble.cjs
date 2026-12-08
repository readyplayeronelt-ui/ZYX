const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const root = path.resolve(__dirname, '..');
const base = process.env.HANABI_URL || 'http://127.0.0.1:8769/index.html';
const output = path.join(root, 'validation');
const camera = {width:390,height:844};
const score = require('../src/ensemble-score.json');
const samples = [['岸边起束',.47],['紫线交织',1.42],['蓝弧金梢',2.56],['两行金簇',3.94],
  ['五簇浅玫红',5.46],['左右金芯',6.63],['蓝柳成冠',8.36],['垂枝紫穗',9.85],['低处余火',12.58]];
async function openShow(page,url){
  await page.bringToFront();
  await page.goto(url,{timeout:120000,waitUntil:'domcontentloaded'});
  await page.bringToFront();
  await page.waitForFunction(()=>window.hanabiPlayer?.getState().ready,null,{timeout:90000});
  await page.evaluate(async()=>{const state=hanabiPlayer.getState();await hanabiPlayer.renderAt(state.act,state.time);});
  await page.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
}
async function nativeSample(page,t){
  return page.evaluate(async time=>{
    const c=await hanabiPlayer.renderAt(4,time);
    const tile=document.createElement('canvas');tile.width=390;tile.height=844;
    const g=tile.getContext('2d');g.drawImage(c,0,0,390,844);
    const bytes=g.getImageData(0,0,390,844).data;
    function region(y0,y1){
      const totals=[0,0,0];let bright=0,chroma=0,white=0;
      for(let y=y0;y<y1;y++)for(let x=0;x<390;x++){
        const p=4*(390*y+x),r=bytes[p],g=bytes[p+1],b=bytes[p+2],peak=Math.max(r,g,b),span=peak-Math.min(r,g,b);
        totals[0]+=r;totals[1]+=g;totals[2]+=b;
        if(peak>128){bright++;chroma+=span;}
        if(Math.min(r,g,b)>243)white++;
      }
      return {bright,white,meanPeakChroma:Math.round(chroma/Math.max(bright,1)),rgb:totals.map(v=>Math.round(v/(390*(y1-y0))))};
    }
    const state=hanabiPlayer.getState();
    return {t:time,frame:state.sourceFrame,renderer:state.renderer,sky:region(55,534),low:region(374,534),
      water:region(552,819),width:c.clientWidth,height:c.clientHeight,
      transport:[...document.querySelectorAll('#castle-view [role=slider],#castle-view input[type=range],#show-time,video,progress')].filter(el=>el.getClientRects().length).length};
  },t);
}
async function contact(page,name,captions,width){
  const data=await page.evaluate(async ({captions,width})=>{
    const height=Math.round(844*width/390),margin=14,gap=9;
    const sheet=document.createElement('canvas');
    sheet.width=margin*2+width*captions.length+gap*(captions.length-1);
    sheet.height=margin*2+height+49;
    const g=sheet.getContext('2d');g.fillStyle='#0d1020';g.fillRect(0,0,sheet.width,sheet.height);
    g.imageSmoothingQuality='high';
    for(const [i,[label,t]] of captions.entries()){
      const x=margin+i*(width+gap),c=await hanabiPlayer.renderAt(4,t);
      g.drawImage(c,x,margin,width,height);
      g.fillStyle='#f3e6ca';g.font='17px "Microsoft YaHei", sans-serif';g.fillText(label,x+3,margin+height+25);
      g.fillStyle='#adb4c9';g.font='12px "Microsoft YaHei", sans-serif';g.fillText(t.toFixed(2)+' 秒',x+3,margin+height+44);
    }
    return sheet.toDataURL('image/jpeg',.95).split(',')[1];
  },{captions,width});
  fs.writeFileSync(path.join(output,name),Buffer.from(data,'base64'));
}
async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:camera,reducedMotion:'reduce'});
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));
    await openShow(page,base+'?scene=hanabi&act=garden&t=0.1');
    const firstRequests=requests.filter(u=>/garden-.*\.gz/.test(u));
    assert.equal(firstRequests.length,5);
    assert(firstRequests.every(u=>u.includes('garden-twins.')));
    const dusk=await nativeSample(page,.01),measured=[];
    for(const [name,t] of samples){
      const frame=await nativeSample(page,t);
      assert.equal(frame.renderer,'WebGL');
      assert.equal(frame.transport,0);assert.deepEqual([frame.width,frame.height],[390,844]);
      assert(Math.abs(frame.frame-t*30)<1.1);
      measured.push({name,...frame});
    }
    const peak=measured[6];
    assert(peak.sky.bright>2300&&peak.sky.meanPeakChroma>20,'Twin crowns');
    assert(peak.water.bright>100&&peak.water.rgb[2]>dusk.water.rgb[2]+9,'Crown reflections');
    const still=await page.evaluate(async t=>{
      const c=await hanabiPlayer.renderAt(4,t);
      return c.toDataURL('image/jpeg',.97).split(',')[1];
    },peak.t);
    fs.writeFileSync(path.join(output,'蓝麦双冠-网页实帧.jpg'),Buffer.from(still,'base64'));
    await contact(page,'双冠-由下到上.jpg',[samples[0],samples[1],samples[3],samples[4],samples[6],samples[7],samples[8]],216);
    await page.close();
    const fallback=await browser.newPage({viewport:camera,reducedMotion:'reduce'});
    await fallback.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){if(this.id==='hanabi-screen'&&type==='webgl')return null;return get.call(this,type,...args);};});
    await openShow(fallback,base+'?scene=hanabi&act=garden&t=7.7');
    const alternate=await nativeSample(fallback,8.36);
    assert.equal(alternate.renderer,'Canvas 2D');assert(alternate.sky.bright>900&&alternate.water.bright>90);
    await fallback.close();
    const standalone=await browser.newPage({viewport:camera,reducedMotion:'reduce'}),network=[];
    standalone.on('pageerror',e=>errors.push(String(e)));standalone.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
    await openShow(standalone,pathToFileURL(path.join(root,'双击打开.html')).href+'?scene=hanabi&act=garden&solo=twins&t=8.36');
    const offline=await nativeSample(standalone,8.36);
    assert.deepEqual(offline.sky,peak.sky);assert.deepEqual(offline.water,peak.water);
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);assert(!requests.some(u=>u.includes('.mp4')));
    await standalone.evaluate(async()=>{await hanabiPlayer.renderAt(4,15.91);if(!hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    await standalone.waitForFunction(()=>hanabiPlayer.getState().act===4&&hanabiPlayer.getState().time<1.6);
    const solo=await standalone.evaluate(()=>hanabiPlayer.getState());
    assert.equal(solo.duration,16);
    const report={firstPackets:firstRequests.length,dusk,measured,singleLoop:solo,alternate,offline,offlineRequests:network.length,errors};
    fs.writeFileSync(path.join(output,'ensemble-check.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify({stages:measured.length,singleLoop:solo.duration,firstPackets:firstRequests.length,
      sky:measured.map(s=>s.sky.bright),water:measured.map(s=>s.water.bright),offline:offline.renderer,fallback:alternate.renderer}));
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
