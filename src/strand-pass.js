// Each instance is a fitted quadratic ridge in the exposure, with particles distributed along the same curve.
const vert=`
precision highp float;
attribute vec2 ribbon,begin,control,finish,flow;
attribute vec4 radiance;
uniform vec2 nativeSize;
uniform vec4 fit;
uniform float phase,weight,guide,scale;
varying vec3 tint;
varying float side,energy,sAlong;
void main(){
  vec2 a=begin*.25,b=control*.25,c=finish*.25;
  float t=ribbon.x,back=1.-t;
  vec2 p=back*back*a+2.*back*t*b+t*t*c;
  vec2 tangent=normalize(back*(b-a)+t*(c-b)+vec2(.0001));
  vec2 normal=vec2(-tangent.y,tangent.x);
  float visibility=mix(.40,1.,smoothstep(0.,.22,radiance.a));
  float opticalWidth=max(.50/scale,mix(.62,1.21,radiance.a));
  float taper=.58+.42*sin(t*3.141593);
  p+=normal*ribbon.y*opticalWidth*taper+phase*(flow*255.-128.)/6.;
  vec2 screen=fit.xy+p/nativeSize*fit.zw;
  gl_Position=vec4(screen.x*2.-1.,1.-2.*screen.y,0.,1.);
  float shoulder=smoothstep(0.,.018,min(p.x/nativeSize.x,1.-p.x/nativeSize.x));
  tint=mix(radiance.rgb,vec3(.77,.57,.33),guide);
  float keep=step(.78,fract(sin(dot(floor(a*.14),vec2(.13,2.61)))*4375.19));
  energy=weight*visibility*shoulder*mix(.96,keep*.55,guide);side=ribbon.y;sAlong=t;
}`;
const frag=`
precision mediump float;
varying vec3 tint;
varying float side,energy,sAlong;
void main(){
  float core=1.-smoothstep(.04,1.,abs(side));
  float ends=smoothstep(0.,.10,min(sAlong,1.-sAlong));
  gl_FragColor=vec4(tint*(energy*core*ends),1.);
}`;
export function createStrandPass(gl,compile){
  const inst=gl.getExtension('ANGLE_instanced_arrays');
  if(!inst)return {draw(){},destroy(){}};
  const shader=compile(gl,vert,frag),geometry=gl.createBuffer(),buffers=[gl.createBuffer(),gl.createBuffer()];
  let slots=[-1,-1],clip;
  const base=gl.getAttribLocation(shader.p,'ribbon'),vertices=[];
  for(let i=0;i<=6;i++)vertices.push(i/6,-1,i/6,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,geometry);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  const attrs=[['begin',2,gl.UNSIGNED_SHORT,false,0],['control',2,gl.UNSIGNED_SHORT,false,4],['finish',2,gl.UNSIGNED_SHORT,false,8],
      ['radiance',4,gl.UNSIGNED_BYTE,true,12],['flow',2,gl.UNSIGNED_BYTE,true,16]].map(([name,size,type,norm,offset])=>[gl.getAttribLocation(shader.p,name),size,type,norm,offset]);
  function packet(d,i){
    const n=d.strokeOffsets[i+1]-d.strokeOffsets[i],start=d.strokeOffsets[i]*16,v=d.strokes;
    const from=new Uint8Array(v.buffer,v.byteOffset+start,n*16),out=new Uint8Array(n*18);
    for(let k=0;k<n;k++){
      const s=k*16,p=k*18;
      for(let c=0;c<16;c++)out[p+c]=from[s+c];
      const x=Math.min(d.gw-1,Math.floor(v.getUint16(start+s+4,true)/4/d.nativeW*d.gw));
      const y=Math.min(d.gh-1,Math.floor(v.getUint16(start+s+6,true)/4/d.nativeH*d.gh));
      const q=((i*d.gh+y)*d.gw+x)*2;out[p+16]=d.flow[q];out[p+17]=d.flow[q+1];
    }
    return out;
  }
  function draw(d,[i,j,a],box,scale,guide){
    if(clip!==d){slots=[-1,-1];clip=d;}
    gl.useProgram(shader.p);gl.uniform4fv(shader.u.fit,box);gl.uniform2f(shader.u.nativeSize,d.nativeW,d.nativeH);
    gl.uniform1f(shader.u.scale,scale);gl.uniform1f(shader.u.guide,guide?1:0);
    gl.bindBuffer(gl.ARRAY_BUFFER,geometry);gl.enableVertexAttribArray(base);gl.vertexAttribPointer(base,2,gl.FLOAT,false,0,0);
    for(const [fi,phase,weight] of [[i,a,1-a],[j,a-1,a]]){
      if(weight<.002)continue;
      const n=d.strokeOffsets[fi+1]-d.strokeOffsets[fi];if(!n)continue;
      const slot=fi%2;gl.bindBuffer(gl.ARRAY_BUFFER,buffers[slot]);
      if(slots[slot]!==fi){gl.bufferData(gl.ARRAY_BUFFER,packet(d,fi),gl.DYNAMIC_DRAW);slots[slot]=fi;}
      attrs.forEach(([id,size,type,norm,off])=>{gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,type,norm,18,off);inst.vertexAttribDivisorANGLE(id,1);});
      gl.uniform1f(shader.u.phase,phase);gl.uniform1f(shader.u.weight,weight);
      inst.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP,0,14,n);
    }
    attrs.forEach(([id])=>{inst.vertexAttribDivisorANGLE(id,0);gl.disableVertexAttribArray(id);});
    gl.disableVertexAttribArray(base);
  }
  return {draw,destroy(){gl.deleteProgram(shader.p);[...buffers,geometry].forEach(b=>gl.deleteBuffer(b));}};
}

