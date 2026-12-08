import {bankAt,clamp,generator,project} from './ensemble-motion.js';

// A time bucket contains embers emitted on moving filaments. Each record is one
// optical point with its own inheritance, colour, cooling interval and fall.
const STRIDE=12,WINDOW=1;
export function makeGrainBuckets(act){
  const bins=new Map(),random=generator(71353+Math.round(act.story.start*119));
  for(const n of act.nodes){
    const carry=n.kind==='carrier', willow=['willow','crown','moon','vine'].includes(n.kind);
    const major=carry||willow||['fan','wheat','spring','orb','ring','counterRing'].includes(n.kind);
    const strength=carry?.91:['vine','tuft','grain','rain'].includes(n.kind)?.62:.46;
    const step=major?.041:n.kind==='filament'?.063:.10,phase=random()*step;
    for(let t=phase+.045;t<n.life*.95;t+=step*(.67+.79*random())){
      const u=t/n.life,from=project(n.path(t)),to=project(n.path(t+.014));
      if(from[1]>bankAt(from[0])||from[1]<2||from[0]<-18||from[0]>408)continue;
      const inherited=.13+.56*random(),vx=(to[0]-from[0])*inherited/.014;
      const vy=(to[1]-from[1])*inherited/.014;
      const birth=n.birth+t,bin=Math.floor(birth/WINDOW);
      const list=bins.get(bin)||[];if(!bins.has(bin))bins.set(bin,list);
      const b=clamp(u)*8,idx=Math.min(7,Math.floor(b)),current=n.wave.knots[idx],next=n.wave.knots[idx+1];
      const level=current[2]+(next[2]-current[2])*(b-idx);
      const sparkle=.60+.47*random(),hot=random()<(willow?.17:.06)?.30+random()*.22:0;
      const life=(willow?1.95:carry?.45:1.18)*(.59+.68*random());
      const ignition=clamp(t/(carry?.12:.31));
      const gain=(major?.88:.64)*sparkle*ignition**1.65*clamp((1-u)/.35)*(.64+.55*level)*(n.photometry?n.photometry(t):strength);
      const tint=.13+.76*u;
      const rgb=n.rgb.map((a,c)=>((1-hot)*(a+(n.tail[c]-a)*tint)+hot*[255,236,204][c])/255);
      list.push(from[0],from[1],vx+(random()-.5)*6.2,vy+(random()-.5)*3.4,birth,life,
        (willow?17:carry?11:14)*(1+.62*random()),gain,...rgb,Math.floor(bankAt(from[0]))+random()*.99);
    }
  }
  return Array.from(bins,([bin,values])=>({bin,t0:bin*WINDOW,t1:bin*WINDOW+3.55,data:new Float32Array(values)}));
}

const vertex=`
precision highp float;
attribute vec4 motion,clockData,tint;
uniform vec2 size;
uniform float time,ratio;
varying vec3 color;
varying vec2 direction;
varying float aspect;
void main(){
  float age=time-clockData.x;
  if(age<=0.||age>=clockData.y){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;color=vec3(0.);direction=vec2(1.,0.);aspect=1.;return;}
  float u=age/clockData.y,trail=(1.-exp(-1.45*age))/1.45;
  vec2 p=motion.xy+motion.zw*trail+vec2(0.,clockData.z*age*age*.5);
  if(p.y>floor(tint.w))p.y=999.;
  gl_Position=vec4(2.*p.x/size.x-1.,1.-2.*p.y/size.y,0.,1.);
  vec2 v=motion.zw*exp(-1.45*age)+vec2(0.,clockData.z*age);
  float speed=length(v);direction=v/max(speed,.01);aspect=1.+min(.85,speed*.013);
  gl_PointSize=(2.05+min(1.,speed*.015))*ratio;
  float phase=fract(tint.w)*13.;
  float shimmer=.79+.21*sin(phase*9.7+age*(9.+phase));
  color=tint.rgb*(clockData.w*shimmer*(1.-u)*(1.-u)*min(1.,age/.036));
}`;
const fragment=`
precision mediump float;
varying vec3 color;varying vec2 direction;varying float aspect;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float along=dot(q,direction),across=q.x*direction.y-q.y*direction.x;
  float r=along*along+across*across*aspect*aspect;
  gl_FragColor=vec4(color*max(0.,exp(-2.80*r)-.060),1.);
}`;
export function createGrainPass(gl,program){
  const shader=program(gl,vertex,fragment),resident=new Map();
  const slots=['motion','clockData','tint'].map(k=>gl.getAttribLocation(shader.p,k));
  function draw(groups,fit,ratio){
    gl.useProgram(shader.p);
    gl.uniform2f(shader.u.size,fit.w,fit.horizon);gl.uniform1f(shader.u.ratio,ratio);
    for(const slot of slots)gl.enableVertexAttribArray(slot);
    const active=new Set();
    for(const {bins,age} of groups){
      gl.uniform1f(shader.u.time,age);
      for(const bin of bins){
        if(age<bin.t0||age>bin.t1)continue;
        active.add(bin);
        let buffer=resident.get(bin);
        if(!buffer){
          buffer=gl.createBuffer();resident.set(bin,buffer);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ARRAY_BUFFER,bin.data,gl.STATIC_DRAW);
        }else gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        slots.forEach((slot,i)=>gl.vertexAttribPointer(slot,4,gl.FLOAT,false,STRIDE*4,i*16));
        gl.drawArrays(gl.POINTS,0,bin.data.length/STRIDE);
      }
    }
    for(const slot of slots)gl.disableVertexAttribArray(slot);
    for(const [bin,buffer] of resident)if(!active.has(bin)){gl.deleteBuffer(buffer);resident.delete(bin);}
  }
  return {draw,destroy(){for(const buffer of resident.values())gl.deleteBuffer(buffer);gl.deleteProgram(shader.p);}};
}
export function createGrainCanvas(){
  const texture=document.createElement('canvas'),brush=texture.getContext('2d');
  let picture;
  return function draw(ctx,groups,fit){
    if(!picture){texture.width=fit.w;texture.height=fit.horizon;picture=brush.createImageData(fit.w,fit.horizon);}
    const rgba=picture.data,w=texture.width;rgba.fill(0);
    for(const {bins,age:now} of groups)for(const bin of bins){
      if(now<bin.t0||now>bin.t1)continue;
      const a=bin.data;
      for(let i=0;i<a.length;i+=STRIDE){
        const age=now-a[i+4],life=a[i+5];
        if(age<=0||age>=life)continue;
        const drift=-Math.expm1(-1.45*age)/1.45,x=a[i]+a[i+2]*drift;
        const y=a[i+1]+a[i+3]*drift+.5*a[i+6]*age*age;
        if(x<0||x>=w-1||y<0||y>=bankAt(x)-1)continue;
        const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
        const phase=(a[i+11]%1)*13;
        const gain=255*a[i+7]*(1-age/life)**2*clamp(age/.036)*(.79+.21*Math.sin(phase*9.7+age*(9+phase)));
        for(let dy=0;dy<=1;dy++)for(let dx=0;dx<=1;dx++){
          const at=((iy+dy)*w+ix+dx)*4,k=gain*(dx?fx:1-fx)*(dy?fy:1-fy)*1.24;
          rgba[at]+=k*a[i+8];rgba[at+1]+=k*a[i+9];rgba[at+2]+=k*a[i+10];rgba[at+3]=255;
        }
      }
    }
    brush.putImageData(picture,0,0);ctx.drawImage(texture,0,0);
  };
}
