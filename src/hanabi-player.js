import { createFireworkSound } from './firework-sound.js';
import references from './choreography.json';
import finale from './finale.json';
import { ambientColors, loadMotion, sampleFrame, stageFit } from './motion-data.js';
import { createTraceGL } from './trace-gl.js';
import { createTraceCanvas } from './trace-canvas.js';
import { createAccentEngine } from './choreography.js';
import { launchStrokes } from './launch-strokes.js';

import {ensembleScore,ensembleFrame} from './ensemble-show.js';

const score=[...references,finale,ensembleScore];
const starts=[];
let duration=0;
for(const act of score){starts.push(duration);duration=Math.round((duration+act.play[1]-act.play[0])*1000)/1000;}

export function createHanabi(onUpdate){
  const sound=createFireworkSound();
  let canvas=document.getElementById('hanabi-screen');
  const host=document.getElementById('hanabi-engine');
  const params=new URLSearchParams(location.search);
  let guides=params.get('view')==='tracks';
  let act=Math.max(0,score.findIndex(p=>p.key===params.get('act')));
  const single=score[act]===ensembleScore&&params.get('solo')==='twins';
  const nextAct=()=>single?act:(act+1)%score.length;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing=!reduced,active=false,time=score[act].play[0],clock=0,dirty=true,lastW=0,lastH=0,lastUpdate=-1,error='';
  let renderer,accents,canvasOnly=false,dead=false,lastSample=-1;
  let surroundSample = '', afterSounds=[];
  if(params.has('t')&&Number.isFinite(Number(params.get('t'))))time=bounded(Number(params.get('t')));
  else if(reduced)time=[8.1,5.95,9.95,27.6,8.4][act];
  const loaded=new Map(),requests=new Map();
  function bounded(t){const [a,b]=score[act].play;return Math.min(b,Math.max(a,t));}
  function state(){return {act,key:score[act].key,name:score[act].name,time,range:score[act].play,playing,
    showTime:single?time:starts[act]+time-score[act].play[0],duration:single?ensembleScore.play[1]:duration,
    ready:loaded.has(act),error,guides,renderer:renderer?.kind||'',sourceFrame:lastSample};}
  function notify(force=false){
    const n=Math.floor(time*10);if(force||n!==lastUpdate){lastUpdate=n;onUpdate?.(state());}
  }
  function trimLoaded(){
    const next=nextAct();
    for(const index of loaded.keys())if(index!==act&&index!==next){loaded.delete(index);requests.delete(index);}
  }
  function prepare(n){
    if(!requests.has(n))requests.set(n,loadMotion(score[n]).then(data=>{
      if(dead)return;loaded.set(n,data);trimLoaded();if(n===act){dirty=true;clock=0;error='';notify(true);}
    }).catch(()=>{
      requests.delete(n);if(n===act){error='动作文件载入失败，点击播放键重试';notify(true);}
    }));
    return requests.get(n);
  }
  function choose(n,seconds){
    act=((n%score.length)+score.length)%score.length;
    time=bounded(seconds??score[act].play[0]);lastSample=-1;dirty=true;clock=0;error='';
    accents?.clear();trimLoaded();prepare(act);notify(true);
  }
  function seek(t){if(Number.isFinite(t)){time=bounded(t);dirty=true;clock=0;notify(true);}}
  function seekShow(seconds){
    if(!Number.isFinite(seconds))return;
    if(single){seek(seconds);return;}
    const target=Math.min(duration,Math.max(0,seconds));
    let index=score.length-1;
    while(index>0&&starts[index]>target)index--;
    const local=score[index].play[0]+target-starts[index];
    if(index===act)seek(local);else choose(index,local);
  }
  function toggle(){
    if(error){error='';prepare(act);notify(true);return playing;}
    playing=!playing;dirty=true;clock=0;notify(true);return playing;
  }
  function fallback(){
    renderer?.destroy();
    const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;
    renderer=createTraceCanvas(canvas);canvasOnly=true;dirty=true;return renderer;
  }
  function initialise(){
    if(renderer)return;
    try{
      renderer=createTraceGL(canvas);
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();},{once:true});
    }catch{fallback();}
    accents=createAccentEngine(host);
  }
  function paint(w,h){
    const data=loaded.get(act);if(!data||!w||!h)return;
    initialise();
    const fit=stageFit(w,h,data), sample=sampleFrame(data,time);
    fit.light = ambientColors(data, ...sample);
    const twins=score[act]===ensembleScore;
    fit.launch=twins?ensembleFrame(time,fit):launchStrokes(score[act].key,time,fit);
    afterSounds=fit.afterSounds;
    const key = act + '/' + Math.floor(time * 10);
    if (key !== surroundSample && (w > fit.w * fit.displayScale + 2 || h > fit.h * fit.displayScale + 2)) {
      const rgb = [0, 1, 2].map(c => {
        const light = fit.light;
        const upper = (light[c] + light[c + 3] + light[c + 6]) / 3;
        const lower = (light[c + 9] + light[c + 12] + light[c + 15]) / 3;
        return Math.round([16, 21, 32][c] + 9 * upper + 31 * lower);
      });
      document.getElementById('world').style.setProperty('--hanabi-surround', rgb.join(' '));
      surroundSample = key;
    }
    const layer=guides||twins?null:accents.frame(data,time,fit);
    try{renderer.draw(data,sample,fit,time,layer,guides);}
    catch(e){if(canvasOnly)throw e;fallback().draw(data,sample,fit,time,layer,guides);}
    lastW=w;lastH=h;lastSample=sample[0];dirty=false;notify();
  }
  function frame(_ctx,w,h,_dt){
    if(!active||dead)return;
    const now=performance.now(),dt=clock?(now-clock)/1000:0;
    clock=now;
    if(!loaded.has(act))return;
    if(playing){
      time+=dt;
      if(time>score[act].play[1]){
        const extra=time-score[act].play[1],n=nextAct();
        choose(n,score[n].play[0]+Math.min(.1,extra));return;
      }
    }
    if(!dirty&&w===lastW&&h===lastH&&!playing)return;
    paint(w,h);
    if(playing&&!guides)sound.tick(score[act],time,afterSounds);
    if(playing&&time>score[act].play[0]+3.2&&!requests.has(nextAct()))prepare(nextAct());
  }
  function setActive(v){active=v;clock=0;if(v){dirty=true;prepare(act);notify(true);}}
  const resetClock=()=>{clock=0;};
  document.addEventListener('visibilitychange',resetClock);
  return {frame,setActive,warmup(){prepare(act);},armSound:sound.arm,setSoundLevel:sound.setLevel,next(direction=1){choose(act+direction);},toggle,seek,seekShow,getState:state,select:choose,isPlaying:()=>playing,
    setGuides(value){guides=Boolean(value);dirty=true;notify(true);},
    async renderAt(n,t){
      if(n!==act)choose(n,t);
      await prepare(act);
      if(!loaded.has(act))throw Error(error);
      seek(t);paint(innerWidth,innerHeight);
      return canvas;
    },
    destroy(){dead=true;document.removeEventListener('visibilitychange',resetClock);renderer?.destroy();accents?.destroy();sound.destroy();loaded.clear();requests.clear();}};
}

