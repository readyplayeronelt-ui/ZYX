import {bankTexture,diffuseFrame,fineFrame,primaryFrame,shoreline} from './motion-data.js';
import {trailMesh} from './trail-mesh.js';
import {launchMesh} from './launch-strokes.js';
import {createStrandPass} from './strand-pass.js';
import {createGrainPass} from './ensemble-grains.js';
// A single offscreen sky supplies the direct view and the moving, attenuated lake reflection.
const quadVertex=`
attribute vec2 corner;
varying vec2 uv;
void main(){uv=vec2(corner.x*.5+.5,.5-corner.y*.5);gl_Position=vec4(corner,0.,1.);}`;
const hazeFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D field0,field1,air0,air1,bank,bankDetail;
uniform vec3 envLight[6];
uniform vec4 fit;
uniform vec2 airSize,lightTexel;
uniform float blend,panorama;
void main(){
  vec2 p=(uv-fit.xy)/fit.zw;
  vec4 fog0=texture2D(air0,p),fog1=texture2D(air1,p);
  vec2 drift=(fog0.gb*255.-128.)/(14.*airSize);
  vec2 p0=p-drift*blend,p1=p+drift*(1.-blend);
  vec3 color=mix(texture2D(field0,p0).rgb,texture2D(field1,p1).rgb,blend);
  vec3 broad=.25*(texture2D(field0,p0+lightTexel).rgb+texture2D(field0,p0-lightTexel).rgb+
    texture2D(field1,p1+vec2(lightTexel.x,-lightTexel.y)).rgb+texture2D(field1,p1+vec2(-lightTexel.x,lightTexel.y)).rgb);
  vec4 fog=mix(fog0,fog1,blend);
  color+=clamp(color-broad,-.055,.055)*.18*(1.-fog.r);
  color=mix(color,broad,clamp(fog.r*fog.a*.07,0.,.05));
  vec2 beyond=max(vec2(0.),max(-p,p-1.));
  float edge=mix(smoothstep(0.,.035,min(p.x,1.-p.x)),exp(-dot(beyond*beyond,vec2(59.,23.))),panorama);
  edge*=smoothstep(0.,.020,p.y)*exp(-beyond.y*beyond.y*30.);
  float intensity=max(color.r,max(color.g,color.b));
  float shoulder=min(intensity,.245)+.079*(1.-exp(-max(0.,intensity-.245)/.079));
  float smokeExposure=mix(.64,.85,smoothstep(.035,.58,intensity));
  vec3 localSmoke=max(color-vec3(.007),vec3(0.))*(shoulder/max(intensity,.001))*smokeExposure*edge;
  float x=clamp(p.x,0.,1.), left=smoothstep(.10,.56,x), right=smoothstep(.46,.94,x);
  vec3 high=mix(mix(envLight[0],envLight[1],left),envLight[2],right);
  vec3 low=mix(mix(envLight[3],envLight[4],left),envLight[5],right);
  float elevation=smoothstep(.0,1.,uv.y);
  vec3 scatter=mix(high,low,elevation);
  vec3 night=mix(vec3(.031,.037,.106),vec3(.077,.105,.177),elevation);
  vec3 airlight=scatter*(.205+.070*elevation)*(.95+.13*smoothstep(.012,.15,intensity)*edge);
  // Diffuse smoke can modulate atmosphere, but cannot create an isolated flash.
  vec3 light=night+airlight+min(localSmoke*.44,vec3(.033));
  vec4 coast=texture2D(bank,vec2(uv.x,.5));
  float depth=.004+.024*coast.r;
  float top=1.-depth;
  float land=smoothstep(top-.002,top+.0007,uv.y);
  float albedo=texture2D(bankDetail,vec2(uv.x,clamp((uv.y-top)/depth,0.,1.))).r;
  vec3 bankLight=vec3(.047,.058,.082)+low*(.071+.29*albedo)+albedo*vec3(.008,.012,.013);
  light=mix(light,bankLight,land);
  float grain=fract(dot(gl_FragCoord.xy,vec2(.75487767,.56984029)))-.5;
  gl_FragColor=vec4(light+grain/255.,1.);
}`;
const starVertex=`
precision highp float;
attribute vec2 position,travel;
attribute vec3 color;
attribute vec4 optics;
attribute float hasNext;
attribute vec4 slopes,nextTint,targetOptic;
uniform vec4 fit;
uniform float blend,scale,passGain,maskCorners;
varying vec3 tint;
varying vec2 axis;
varying float radius,lengthPx,diameter,energy,focus,mist;
void main(){
  float t2=blend*blend,t3=t2*blend;
  vec2 step=(3.*t2-2.*t3)*travel*.500008+(t3-2.*t2+blend)*slopes.xy+(t3-t2)*slopes.zw;
  vec2 p=fit.xy+(position+step)*fit.zw;
  gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
  float theta=optics.y*3.141593;
  float turn=mod(targetOptic.y-theta+1.5707963,3.141593)-1.5707963;
  theta+=blend*turn;axis=vec2(cos(theta),sin(theta));
  vec3 exposure=mix(color,nextTint.rgb,blend);
  float intensity=max(max(exposure.r,exposure.g),exposure.b);
  focus=nextTint.a;mist=targetOptic.w;
  float perspective=mix(.80,1.14,focus);
  radius=max(.34,mix(optics.x*15.9375,targetOptic.x,blend)*scale*.37*perspective);
  lengthPx=mix(optics.z*21.25,targetOptic.z,blend)*scale*.34;
  diameter=clamp(2.*(lengthPx+radius*(4.1+2.*mist)),2.,76.);
  gl_PointSize=diameter;
  tint=pow(exposure,vec3(1.06));
  float birth=mix(.22+.78*blend,1.,optics.w*255.);
  float death=mix(1.-.75*blend,1.,hasNext*255.);
  energy=passGain*birth*death*smoothstep(.04,.50,intensity)*exp(-1.45*mist*(1.-focus));
  float persists=max(optics.w,hasNext)*255.;
  energy*=mix(.12+.88*smoothstep(.30,.66,intensity),1.,persists);
  energy*=smoothstep(0.,.022,min(position.x,1.-position.x));
  if(maskCorners>.5 && position.y<.19 && (position.x<.17 || position.x>.82))energy=0.;
}`;
const starFragment=`
precision mediump float;
varying vec3 tint;
varying vec2 axis;
varying float radius,lengthPx,diameter,energy,focus,mist;
void main(){
  vec2 q=(gl_PointCoord-.5)*diameter;
  float x=dot(q,axis),y=dot(q,vec2(-axis.y,axis.x));
  float u=x/max(.4,radius+lengthPx*.62),v=y/max(radius,.4);
  float rr=u*u+v*v;
  float core=exp(-mix(1.42,2.15,focus)*rr);
  float k=core*energy;
  gl_FragColor=vec4(tint*k,k);
}`;
const ribbonVertex=`
precision highp float;
attribute vec2 position,velocity;
attribute vec3 color;
attribute float shape;
attribute vec2 layer;
uniform vec4 fit;
uniform vec2 nativeSize;
uniform float subframe,scale,gain;
varying vec3 tint;
varying vec2 axis;
varying float radius,stretch,diameter,energy,focus;
void main(){
  vec2 flow=(velocity*255.-128.)/6.;
  vec2 p=fit.xy+(position+flow/nativeSize*subframe)*fit.zw;
  gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
  float code=floor(shape*255.+.5),theta=mod(code,64.)*3.141593/63.;
  axis=vec2(cos(theta),sin(theta));
  float coherence=floor(code/64.)/3.;
  focus=layer.x;
  radius=max(.33,.62*scale*mix(.82,1.10,focus));
  stretch=scale*(.30+1.20*coherence*coherence);
  diameter=clamp((radius*3.7+stretch)*2.,2.,40.);
  float detailConfidence=mix(smoothstep(.045,.22,max(color.r,max(color.g,color.b))),1.,coherence*.75);
  gl_PointSize=diameter;tint=color;energy=gain*detailConfidence*smoothstep(0.,.022,min(position.x,1.-position.x))*exp(-layer.y*(1.-focus)*1.03);
}`;
const ribbonFragment=`
precision mediump float;
varying vec3 tint;
varying vec2 axis;
varying float radius,stretch,diameter,energy,focus;
void main(){
  vec2 q=(gl_PointCoord-.5)*diameter;
  float x=dot(q,axis)/(radius+stretch),y=dot(q,vec2(-axis.y,axis.x))/radius;
  float r=x*x+y*y;
  float k=exp(-mix(1.12,1.66,focus)*r)*energy;
  gl_FragColor=vec4(tint*k,k);
}`;
// Prefilter the lit sky for the water only. Sparse sparks keep their color
// when reduced to soft clusters. The direct view never samples this texture.
const reflectionFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D sky;
uniform vec2 delta;
void main(){
  vec2 tc=vec2(uv.x,1.-uv.y);
  vec3 mean=vec3(0.), peak=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 c=texture2D(sky,tc+vec2(float(x),float(y))*delta).rgb;
    mean+=c/9.;peak=max(peak,c);
  }
  gl_FragColor=vec4(mean+.54*(peak-mean),1.);
}`;
const lakeFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D sky,glints,reflection;
uniform float horizon,engineGain;
uniform vec2 blurStep;
void main(){
  vec2 direct=vec2(uv.x,uv.y/horizon);
  if(uv.y<horizon){
    vec4 accent=texture2D(glints,direct);
    vec3 lit=texture2D(sky,vec2(direct.x,1.-direct.y)).rgb+accent.rgb*accent.a*engineGain;
    float peak=max(lit.r,max(lit.g,lit.b));
    if(peak>.87)lit*=(.87+.14*(1.-exp(-(peak-.87)/.14)))/peak;
    gl_FragColor=vec4(lit,1.);
  }else{
    float depth=(uv.y-horizon)/(1.-horizon);
    // Inverted sky about the same shoreline. Geometry stays fixed as the light changes.
    vec2 tc=vec2(uv.x,depth*.98),d=blurStep*(.73+1.15*depth);
    vec3 mirror=texture2D(reflection,tc).rgb*.24;
    mirror+=(texture2D(reflection,tc+vec2(d.x,0.)).rgb+texture2D(reflection,tc-vec2(d.x,0.)).rgb)*.15;
    mirror+=(texture2D(reflection,tc+vec2(0.,d.y)).rgb+texture2D(reflection,tc-vec2(0.,d.y)).rgb)*.13;
    mirror+=(texture2D(reflection,tc+d).rgb+texture2D(reflection,tc-d).rgb+
              texture2D(reflection,tc+vec2(d.x,-d.y)).rgb+texture2D(reflection,tc+vec2(-d.x,d.y)).rgb)*.05;
    vec3 water=mix(vec3(.014,.025,.037),vec3(.011,.022,.036),depth);
    gl_FragColor=vec4(water+pow(max(mirror,vec3(0.)),vec3(.86))*(.91-.25*depth),1.);
  }
}`;

function program(gl,vs,fs){
  function compile(type,code){
    const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const p=gl.createProgram(),vert=compile(gl.VERTEX_SHADER,vs),frag=compile(gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,vert);gl.attachShader(p,frag);gl.linkProgram(p);
  gl.deleteShader(vert);gl.deleteShader(frag);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const uniforms={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const n=gl.getActiveUniform(p,i).name;uniforms[n]=gl.getUniformLocation(p,n);
  }
  return {p,u:uniforms};
}
export function createTraceGL(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL unavailable');
  const haze=program(gl,quadVertex,hazeFragment),sparks=program(gl,starVertex,starFragment),lake=program(gl,quadVertex,lakeFragment);
  const waterPass=program(gl,quadVertex,reflectionFragment),waterFB=gl.createFramebuffer(),curveBuffers=[gl.createBuffer(),gl.createBuffer()];
  const strandPass=createStrandPass(gl,program);
  let grainPass;
  const lines=program(gl,'attribute vec2 point;attribute vec3 emission;uniform vec4 fit;varying vec3 ink;void main(){vec2 p=fit.xy+point*fit.zw;gl_Position=vec4(2.*p.x-1.,1.-2.*p.y,0.,1.);ink=emission;}',
    'precision mediump float;varying vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}');
  const lineBuffer=gl.createBuffer(),linePos=gl.getAttribLocation(lines.p,'point'),lineColor=gl.getAttribLocation(lines.p,'emission');
  const curveSlots=['slopes','nextTint','targetOptic'].map(name=>gl.getAttribLocation(sparks.p,name));
  const ribbon=program(gl,ribbonVertex,ribbonFragment),micro=[gl.createBuffer(),gl.createBuffer()];
  const fineSlots=[['position',2,gl.UNSIGNED_SHORT,0],['color',3,gl.UNSIGNED_BYTE,4],['shape',1,gl.UNSIGNED_BYTE,7],['velocity',2,gl.UNSIGNED_BYTE,8],['layer',2,gl.UNSIGNED_BYTE,10]]
    .map(([name,size,type,offset])=>({slot:gl.getAttribLocation(ribbon.p,name),size,type,offset}));
  let fineIndex=[-1,-1],curveIndex=[-1,-1];
  const corners=gl.createBuffer(),features=gl.createBuffer(),fb=gl.createFramebuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,corners);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  const allTextures=[];
  function texture(){
    const tex=gl.createTexture();allTextures.push(tex);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const flag of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,flag,gl.LINEAR);
    for(const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE);
    return tex;
  }
  const sky=texture(),field=[texture(),texture()],air=[texture(),texture()],reflection=texture(),comp=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  const bank=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE_ALPHA,shoreline.length/2,1,0,gl.LUMINANCE_ALPHA,gl.UNSIGNED_BYTE,shoreline);
  const bankDetail=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,shoreline.length/2,24,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,bankTexture);
  function useTexture(unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);}
  function quad(pr){
    const k=gl.getAttribLocation(pr.p,'corner');gl.bindBuffer(gl.ARRAY_BUFFER,corners);
    gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(k);
  }
  const attrs=[['position',2,gl.UNSIGNED_SHORT,0],['travel',2,gl.SHORT,4],['color',3,gl.UNSIGNED_BYTE,12],
    ['optics',4,gl.UNSIGNED_BYTE,15],['hasNext',1,gl.UNSIGNED_BYTE,19]]
    .map(([name,size,type,offset])=>({slot:gl.getAttribLocation(sparks.p,name),size,type,offset}));
  // prev/next are stored as 0 or 1; a normalized byte would make both virtually zero.
  let lastClip,lastFrame=-1,bw=0,bh=0;
  function draw(data,sample,fit,time,engine,guide=false) {
    const [i,j,a]=sample, ratio=Math.min(2,Math.max(1,fit.displayScale*(devicePixelRatio||1)));
    const W=Math.max(2,Math.round(fit.w*ratio)),H=Math.max(2,Math.round(fit.h*ratio)),S=Math.max(2,Math.round(fit.horizon*ratio));
    if(W!==bw||H!==bh){
      canvas.width=W;canvas.height=H;bw=W;bh=H;useTexture(0,sky);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,S,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sky,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('天空画布不可用');
      useTexture(0,reflection);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,Math.ceil(W/4),Math.ceil(S/4),0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,waterFB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,reflection,0);
    }
    if(lastClip!==data){lastFrame=-1;fineIndex=[-1,-1];curveIndex=[-1,-1];lastClip=data;gl.bindBuffer(gl.ARRAY_BUFFER,features);gl.bufferData(gl.ARRAY_BUFFER,data.points,gl.STATIC_DRAW);}
    if(lastFrame!==i){
      for(let k=0;k<2;k++){useTexture(k,field[k]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,data.lw,data.lh,0,gl.RGB,gl.UNSIGNED_BYTE,diffuseFrame(data,k?j:i));}
      const na=data.aw*data.ah*4;
      for(let k=0;k<2;k++){let at=(k?j:i)*na;useTexture(2+k,air[k]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,data.aw,data.ah,0,gl.RGBA,gl.UNSIGNED_BYTE,data.air.subarray(at,at+na));}
      lastFrame=i;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,W,S);gl.disable(gl.BLEND);gl.useProgram(haze.p);
    const box=[fit.left/fit.w,fit.top/fit.horizon,fit.width/fit.w,fit.height/fit.horizon];
    useTexture(4,bank);gl.uniform1i(haze.u.bank,4);useTexture(5,bankDetail);gl.uniform1i(haze.u.bankDetail,5);gl.uniform3fv(haze.u['envLight[0]'],fit.light);
    gl.uniform4fv(haze.u.fit,box);gl.uniform1f(haze.u.blend,a);gl.uniform1f(haze.u.panorama,data.profile.key==='procession'?1:0);useTexture(0,field[0]);useTexture(1,field[1]);
    useTexture(2,air[0]);useTexture(3,air[1]);gl.uniform2f(haze.u.airSize,data.aw,data.ah);gl.uniform2f(haze.u.lightTexel,1./data.lw,1./data.lh);
    gl.uniform1i(haze.u.air0,2);gl.uniform1i(haze.u.air1,3);gl.uniform1i(haze.u.field0,0);gl.uniform1i(haze.u.field1,1);quad(haze);
    if(guide){gl.clearColor(.006,.014,.023,1);gl.clear(gl.COLOR_BUFFER_BIT);}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(sparks.p);gl.bindBuffer(gl.ARRAY_BUFFER,features);
    gl.uniform4fv(sparks.u.fit,box);gl.uniform1f(sparks.u.scale,fit.scale*ratio);
    gl.uniform1f(sparks.u.maskCorners,data.profile.key==='procession'?1:0);
    function points(frame,blend,gain){
      const n=data.offsets[frame+1]-data.offsets[frame];if(!n||guide)return;
      gl.bindBuffer(gl.ARRAY_BUFFER,features);
      for(const attr of attrs){gl.enableVertexAttribArray(attr.slot);gl.vertexAttribPointer(attr.slot,attr.size,attr.type,true,20,data.offsets[frame]*20+attr.offset);}
      const slot=frame%2;gl.bindBuffer(gl.ARRAY_BUFFER,curveBuffers[slot]);
      if(curveIndex[slot]!==frame){gl.bufferData(gl.ARRAY_BUFFER,primaryFrame(data,frame),gl.DYNAMIC_DRAW);curveIndex[slot]=frame;}
      curveSlots.forEach((s,k)=>{gl.enableVertexAttribArray(s);gl.vertexAttribPointer(s,4,gl.FLOAT,false,48,k*16);});
      gl.uniform1f(sparks.u.blend,blend);gl.uniform1f(sparks.u.passGain,gain);
      gl.drawArrays(gl.POINTS,0,n);
    }
    if(i>0)points(i-1,.70,.105);
    points(i,a,.68);
    for(const attr of attrs)gl.disableVertexAttribArray(attr.slot);
    for(const s of curveSlots)gl.disableVertexAttribArray(s);
    gl.useProgram(ribbon.p);gl.uniform4fv(ribbon.u.fit,box);gl.uniform2f(ribbon.u.nativeSize,data.nativeW,data.nativeH);
    gl.uniform1f(ribbon.u.scale,fit.width*ratio/data.nativeW);
    for(const [fi,phase,weight] of [[i,a,1-a],[j,a-1,a]]){
      if(weight<.002||guide)continue;
      const slot=fi%2;gl.bindBuffer(gl.ARRAY_BUFFER,micro[slot]);
      if(fineIndex[slot]!==fi){gl.bufferData(gl.ARRAY_BUFFER,fineFrame(data,fi),gl.DYNAMIC_DRAW);fineIndex[slot]=fi;}
      for(const attr of fineSlots){gl.enableVertexAttribArray(attr.slot);gl.vertexAttribPointer(attr.slot,attr.size,attr.type,true,12,attr.offset);}
      gl.uniform1f(ribbon.u.subframe,phase);gl.uniform1f(ribbon.u.gain,weight*.96);
      gl.drawArrays(gl.POINTS,0,data.fineOffsets[fi+1]-data.fineOffsets[fi]);
    }
    for(const attr of fineSlots)gl.disableVertexAttribArray(attr.slot);
    strandPass.draw(data,sample,box,fit.width*ratio/data.nativeW,guide);
    const strokes=trailMesh(data,i,a,time,guide), lifts=launchMesh(fit.launch,fit);
    if(strokes.length||lifts.length){
      gl.useProgram(lines.p);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuffer);
      gl.uniform4fv(lines.u.fit,box);gl.enableVertexAttribArray(linePos);gl.enableVertexAttribArray(lineColor);
      gl.vertexAttribPointer(linePos,2,gl.FLOAT,false,20,0);gl.vertexAttribPointer(lineColor,3,gl.FLOAT,false,20,8);
      for(const vertices of [strokes,lifts]){
        if(!vertices.length)continue;
        gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/5);
      }
      gl.disableVertexAttribArray(linePos);gl.disableVertexAttribArray(lineColor);
    }
    if(fit.grains&&!guide){
      grainPass??=createGrainPass(gl,program);
      grainPass.draw(fit.grains,fit,ratio);
    }
    gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,waterFB);gl.viewport(0,0,Math.ceil(W/4),Math.ceil(S/4));
    gl.useProgram(waterPass.p);useTexture(0,sky);gl.uniform1i(waterPass.u.sky,0);
    gl.uniform2f(waterPass.u.delta,1.65*ratio/W,1.65*ratio/S);quad(waterPass);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
    gl.useProgram(lake.p);useTexture(0,sky);useTexture(1,comp);
    if(engine)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,engine);
    useTexture(2,reflection);gl.uniform1i(lake.u.reflection,2);gl.uniform1i(lake.u.sky,0);gl.uniform1i(lake.u.glints,1);
    gl.uniform1f(lake.u.engineGain,engine&&!guide?.12:0);gl.uniform1f(lake.u.horizon,S/H);
    gl.uniform2f(lake.u.blurStep,4.5*ratio/W,3.2*ratio/S);
    quad(lake);
  }
  return {draw,kind:'WebGL',destroy(){gl.deleteFramebuffer(fb);gl.deleteBuffer(features);gl.deleteBuffer(corners);
    grainPass?.destroy();strandPass.destroy();gl.deleteFramebuffer(waterFB);[...micro,...curveBuffers,lineBuffer].forEach(b=>gl.deleteBuffer(b));allTextures.forEach(t=>gl.deleteTexture(t));[haze,sparks,ribbon,waterPass,lake,lines].forEach(p=>gl.deleteProgram(p.p));}};
}

