const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const root = path.resolve(__dirname, '..'), outputs = path.join(root, 'validation');
const base = process.env.HANABI_URL || 'http://127.0.0.1:8769/index.html';
const ready = page => page.waitForFunction(() => window.hanabiPlayer?.getState().ready && hanabiPlayer.getState().sourceFrame >= 0, null, {timeout:90000});

async function sample(page, act, time, shot) {
  const stats = await page.evaluate(async ([act, time]) => {
    const canvas = await hanabiPlayer.renderAt(act, time);
    const tile = document.createElement('canvas');
    tile.width = 188; tile.height = 122;
    const g = tile.getContext('2d');
    g.drawImage(canvas, 0, 0, tile.width, tile.height);
    const pix = g.getImageData(0, 0, tile.width, tile.height).data;
    const region = (x0, y0, x1, y1) => {
      const sum=[0,0,0]; let n=0, bright=0;
      for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
        const p=(y*tile.width+x)*4;
        for(let c=0;c<3;c++) sum[c]+=pix[p+c];
        if(Math.max(pix[p],pix[p+1],pix[p+2])>105)bright++;
        n++;
      }
      return {rgb:sum.map(s=>Number((s/n).toFixed(2))),bright};
    };
    let largestWhite=0;
    const marked=new Uint8Array(tile.width*80);
    for(let n=0;n<marked.length;n++) {
      if(marked[n] || Math.min(pix[4*n],pix[4*n+1],pix[4*n+2])<215)continue;
      let count=0;const todo=[n];marked[n]=1;
      while(todo.length) {
        const k=todo.pop();count++;
        for(const m of [k-1,k+1,k-tile.width,k+tile.width]) {
          if(m<0||m>=marked.length||Math.abs(m%tile.width-k%tile.width)>1||marked[m])continue;
          if(Math.min(pix[4*m],pix[4*m+1],pix[4*m+2])>=215){marked[m]=1;todo.push(m);}
        }
      }
      largestWhite=Math.max(largestWhite,count);
    }
    return {act,time,renderer:hanabiPlayer.getState().renderer,quietSky:region(5,16,16,37),lake:region(20,85,168,117),largestWhite};
  },[act,time]);
  if(shot) await page.screenshot({path:path.join(outputs,shot+'.jpg'),type:'jpeg',quality:92});
  return stats;
}

// Compare the same instant with the user's 390 x 844 silver-fan reference.
// Boxes avoid the navigation and sample open sky, filaments and still water.
async function portraitReference(page) {
  const regions = [
    ['upperSky', [35,80,355,110], [22.7,23.3,53.7]],
    ['litSky', [40,336,350,375], [67.1,71.5,97.5]],
    ['fan', [75,420,300,515], [104.9,109.8,133.3]],
    ['reflection', [45,552,340,592], [127.4,132.5,157.9]],
    ['lowerLake', [15,662,375,704], [61.8,66.6,94.1]],
    ['foreground', [75,775,260,819], [27.5,29.9,58.1]]
  ];
  const result = await page.evaluate(async regions => {
    const shot=await hanabiPlayer.renderAt(1,5.95), rect=shot.getBoundingClientRect();
    const tile=document.createElement('canvas');tile.width=390;tile.height=844;
    const ctx=tile.getContext('2d');ctx.drawImage(shot,0,0,390,844);
    const pixels=ctx.getImageData(0,0,390,844).data, measured={};
    for(const [name,[x0,y0,x1,y1]] of regions) {
      const sum=[0,0,0];
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)for(let c=0;c<3;c++)sum[c]+=pixels[(y*390+x)*4+c];
      measured[name]=sum.map(v=>Number((v/((x1-x0)*(y1-y0))).toFixed(2)));
    }
    const columns=[];
    for(let x=0;x<390;x++)for(let y=388;y<534;y++) {
      const n=(y*390+x)*4,r=pixels[n],g=pixels[n+1],b=pixels[n+2];
      if(.2126*r+.7152*g+.0722*b>148 && Math.max(r,g,b)-Math.min(r,g,b)<55)columns.push(x);
    }
    const fanEdges=[.005,.995].map(q=>columns[Math.floor(q*(columns.length-1))]);
    return {measured,fanEdges,width:rect.width,height:rect.height,left:rect.left,viewport:innerWidth};
  },regions);
  assert.ok(Math.abs(result.width/result.height-390/844)<.001);
  assert.ok(Math.abs(result.left-(result.viewport-result.width)*.5)<1);
  for (const [name,,target] of regions)
    assert.ok(result.measured[name].every((v,c)=>Math.abs(v-target[c])<8),name+' differs from reference: '+result.measured[name]);
  assert.ok(Math.abs(result.fanEdges[0]-14)<10 && Math.abs(result.fanEdges[1]-357)<10);
  return result;
}

async function main() {
  fs.mkdirSync(outputs,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage({viewport:{width:1174,height:762},deviceScaleFactor:1});
    const errors=[], requests=[];
    page.on('pageerror',e=>errors.push(String(e))); page.on('request',r=>requests.push(r.url()));
    await page.addInitScript(()=>{
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){if(this instanceof HTMLAudioElement)window.testSoundtrack=this;return play.apply(this,args);};
    });
    await page.goto(base); await page.locator('#envelope').click();
    await page.waitForFunction(()=>document.body.dataset.stage==='castle');
    await ready(page); await page.waitForFunction(()=>{const a=window.testSoundtrack;return a?.readyState>=2&&a.currentSrc.includes('another-day-of-sun');});
    if (await page.evaluate(()=>window.testSoundtrack.paused)) await page.locator('#music-button').click();
    await page.waitForFunction(()=>!window.testSoundtrack.paused);
    const entry=await page.evaluate(()=>({
      title:document.querySelector('#castle-view').getAttribute('aria-label'),
      videos:document.querySelectorAll('video').length,
      transport:document.querySelectorAll('#show-time,#time-display,#live-toggle,#previous-show,#next-show').length,
      visibleSliders:[...document.querySelectorAll('input[type=range]')].filter(e=>e.getClientRects().length).length,
      mediaElements:document.querySelectorAll('audio,video').length,
      music:window.testSoundtrack.currentSrc,
      songDuration:window.testSoundtrack.duration,
      duration:hanabiPlayer.getState().duration
    }));
    assert.equal(entry.title,'湖上花火大会');assert.equal(entry.mediaElements+entry.transport+entry.visibleSliders,0);
    assert.ok(entry.songDuration>220 && entry.songDuration<235 && entry.duration===95.54);
    await page.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    const begin=await page.evaluate(()=>window.testSoundtrack.currentTime);
    const stats=[];
    for(const [act,t,key] of [[0,2.5,'desktop-quiet'],[0,7.8,'desktop-procession'],[1,6.03,'desktop-peacock'],[2,9.95,'desktop-rings'],[3,29.7,'desktop-finale']]) {
      stats.push(await sample(page,act,t,key));
    }
    assert.ok(stats.every(s=>s.renderer==='WebGL'&&s.largestWhite<90),'Large all-white patch or missing GPU');
    assert.ok(stats[1].quietSky.rgb[0]-stats[0].quietSky.rgb[0]>8,'Firework light did not reach open sky');
    assert.ok(stats[1].lake.rgb[0]-stats[0].lake.rgb[0]>5,'Firework light did not reach the lake');
    const desktopPortrait=await portraitReference(page);
    // Verify a true intermediate exposure rather than counting only browser animation ticks.
    const interpolatedChangedPixels=await page.evaluate(async()=>{
      const tile=document.createElement('canvas');tile.width=180;tile.height=112;
      const g=tile.getContext('2d'),images=[];
      for(const t of [6,6+1/60,6+1/30]){g.drawImage(await hanabiPlayer.renderAt(1,t),0,0,180,112);images.push(g.getImageData(0,0,180,112).data);}
      return [0,1].map(i=>{let changed=0;for(let p=0;p<images[i].length;p+=4) if(Math.abs(images[i][p]-images[i+1][p])+Math.abs(images[i][p+1]-images[i+1][p+1])+Math.abs(images[i][p+2]-images[i+1][p+2])>7)changed++;return changed;});
    });
    assert.ok(Math.min(...interpolatedChangedPixels)>50);
    await page.evaluate(async()=>{await hanabiPlayer.renderAt(4,15.96);hanabiPlayer.toggle();});
    await page.waitForFunction(()=>hanabiPlayer.getState().act===0);
    const end=await page.evaluate(()=>({time:window.testSoundtrack.currentTime,src:window.testSoundtrack.currentSrc,paused:window.testSoundtrack.paused}));
    assert.ok(end.time>begin && end.src===entry.music && !end.paused && end.time<63,'Music was replaced or reset by the show');
    await page.locator('#music-button').click();assert.ok(await page.evaluate(()=>window.testSoundtrack.paused));
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    await sample(page,1,5.95,'mobile-peacock');
    const mobilePortrait=await portraitReference(page);
    assert.equal(mobilePortrait.width,390);assert.ok(desktopPortrait.width<360);
    assert.ok(await page.locator('#tree-invitation').isVisible());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.locator('#tree-invitation').click();await page.waitForFunction(()=>document.body.dataset.stage==='gallery');
    assert.ok(!requests.some(u=>/\.mp4(?:[?#]|$)|\/assets\/live\/|\/show-audio\.mp3/.test(u)));
    const fallback=await browser.newPage({viewport:{width:640,height:630}});
    await fallback.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return this.id==='hanabi-screen'&&t==='webgl'?null:orig.call(this,t,...args);};});
    await fallback.goto(base+'?scene=hanabi&act=peacock&t=5.95');
    await ready(fallback);await fallback.evaluate(()=>{if(hanabiPlayer.isPlaying())hanabiPlayer.toggle();});
    const fallbackStats=await sample(fallback,1,5.95,'canvas-peacock');
    assert.equal(fallbackStats.renderer,'Canvas 2D');await fallback.close();
    const offline=await browser.newPage({viewport:{width:740,height:530}}),network=[];
    offline.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});offline.on('pageerror',e=>errors.push(String(e)));
    await offline.goto(pathToFileURL(path.join(root,'双击打开.html')).href+'?scene=hanabi&act=rings&t=9.95');
    await ready(offline);const offlineState=await offline.evaluate(()=>({renderer:hanabiPlayer.getState().renderer,controls:document.querySelectorAll('#show-time,video').length,embeddedSong:WINTER_CONFIG.musicTracks.castle.src.startsWith('data:audio/mpeg;')}));
    assert.equal(offlineState.controls,0);assert.ok(offlineState.embeddedSong);assert.equal(network.length,0);await offline.close();
    assert.deepEqual(errors,[]);
    const report={entry,stats,portrait:{desktop:desktopPortrait,mobile:mobilePortrait},interpolatedChangedPixels,musicClock:{begin,end:end.time,wrapped:true},fallbackStats,offlineState,externalOfflineRequests:network,errors};
    fs.writeFileSync(path.join(outputs,'browser-check.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

