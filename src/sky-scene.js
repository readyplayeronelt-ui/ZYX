
import {createHanabi} from './hanabi-player.js';
window.createNightSky=function(canvas,options={}){
 const ctx=canvas.getContext('2d'),scene=document.createElement('canvas'),g=scene.getContext('2d');
 let w=1,h=1,mode='seal',t=0,last=0,paused=false,raf,dead=false;
 const live=createHanabi(state=>options.onShowPhase?.(state));
 function resize(){w=innerWidth;h=innerHeight;const ratio=Math.min(devicePixelRatio||1,1.7);canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);scene.width=w;scene.height=h;}
 function rect(x,y,a,b,fill){g.fillStyle=fill;g.fillRect(x,y,a,b);}
 const stars=Array.from({length:150},(_,i)=>({x:Math.abs(Math.sin(i*127.1)*43758.5%1),y:Math.abs(Math.sin(i*78.3)),r:.35+(i%4)*.25}));
 function aurora(){
  g.globalCompositeOperation='screen';
  for(let layer=0;layer<4;layer++){
   let count=Math.min(680,w),step=w/count;
   for(let i=0;i<count;i++){
    let x=i*step,u=i/count;
    let curve=.20+layer*.055+Math.sin(u*5.8+t*.09+layer)*.09+Math.sin(u*12.2-t*.08+layer*2)*.025;
    let ripple=(Math.sin(u*73+Math.sin(u*13+t*.13)*4+layer)+Math.sin(u*29+layer))*.002;
    let bottom=h*(curve+ripple),len=h*(.19+.07*Math.sin(u*7+layer));
    let intensity=(.11+.18*Math.pow(.5+.5*Math.sin(u*431+Math.sin(u*51+t*.18)*6+layer),4))*(.3+.7*Math.pow(Math.sin(u*Math.PI),.5));
    let gr=g.createLinearGradient(x,bottom-len,x,bottom+12);gr.addColorStop(0,'rgba(97,60,179,0)');gr.addColorStop(.38,`rgba(112,72,188,${intensity*.25})`);gr.addColorStop(.82,`rgba(61,205,186,${intensity*.8})`);gr.addColorStop(.97,`rgba(116,244,215,${intensity})`);gr.addColorStop(1,'rgba(45,164,160,0)');rect(x,bottom-len,step+1,len+12,gr);
   }
  }
  g.globalCompositeOperation='source-over';
  for(let layer=0;layer<3;layer++){g.beginPath();g.moveTo(0,h);for(let x=0;x<=w+12;x+=12){let y=h*(.71+layer*.07)-Math.abs(Math.sin(x*.005+layer*7))*h*.065-Math.abs(Math.sin(x*.017+layer))*h*.014;g.lineTo(x,y);}g.lineTo(w,h);g.closePath();g.fillStyle=['#17293d','#101f32','#091729'][layer];g.fill();}
  let glow=g.createRadialGradient(w*.5,h*.85,0,w*.5,h*.85,w*.5);glow.addColorStop(0,'#498b9f20');glow.addColorStop(1,'#00000000');rect(0,h*.68,w,h*.32,glow);
 }

 function render(now){if(dead)return;raf=requestAnimationFrame(render);const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(paused||document.hidden)return;t+=dt;
 if(mode==='castle'){live.frame(ctx,w,h,dt);return;}
 const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#020918');bg.addColorStop(.65,'#102840');bg.addColorStop(1,'#030b19');rect(0,0,w,h,bg);
 for(const s of stars){g.globalAlpha=.3+.35*Math.sin(t*.5+s.y*15)**2;rect(s.x*w,s.y*h*.67,s.r,s.r,'#d2e8ff');}g.globalAlpha=1;
 if(mode==='aurora'||mode==='forming')aurora();ctx.drawImage(scene,0,0,w,h);}
 resize();addEventListener('resize',resize);raf=requestAnimationFrame(render);
 return {setMode(v){mode=v;live.setActive(v==='castle');},player:live,setPaused(v){paused=v;},resize,getState(){return{mode,width:w,height:h,live:live.getState()};},destroy(){dead=true;cancelAnimationFrame(raf);removeEventListener('resize',resize);live.destroy();}};
};
