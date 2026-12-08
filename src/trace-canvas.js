import {bankTexture,diffuseFrame,fineFrame,primaryFrame,shoreline} from './motion-data.js';
import {trailMesh} from './trail-mesh.js';
import {paintLaunch} from './launch-strokes.js';
import {createGrainCanvas} from './ensemble-grains.js';
export function createTraceCanvas(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false}),sky=document.createElement('canvas'),g=sky.getContext('2d');
  const haze=document.createElement('canvas'),fog=haze.getContext('2d');
  const micro=document.createElement('canvas'),mg=micro.getContext('2d');
  const atmosphere=document.createElement('canvas'), airBrush=atmosphere.getContext('2d');
  atmosphere.width=3;atmosphere.height=2;
  const airGrid=airBrush.createImageData(3,2);
  const reflection=document.createElement('canvas'),waterBrush=reflection.getContext('2d');
  const coast=document.createElement('canvas');coast.width=shoreline.length/2;coast.height=24;
  const coastBrush=coast.getContext('2d'),coastPixels=coastBrush.createImageData(coast.width,coast.height);
  let grains,paintGrains;
  let fieldImage,w=0,h=0;
  function draw(data,[i,j,a],fit,time,engine,guide=false) {
    if(fit.w!==w||fit.h!==h){w=fit.w;h=fit.h;canvas.width=w;canvas.height=h;sky.width=w;sky.height=fit.horizon;}
    if(haze.width!==data.lw||haze.height!==data.lh){haze.width=data.lw;haze.height=data.lh;fieldImage=fog.createImageData(data.lw,data.lh);}
    const pixels=fieldImage.data, left=diffuseFrame(data,i), right=diffuseFrame(data,j), size=left.length;
    for(let p=0,k=0;p<size;p+=3,k+=4){
      for(let c=0;c<3;c++)pixels[k+c]=(1-a)*left[p+c]+a*right[p+c];
      const local=Math.max(pixels[k],pixels[k+1],pixels[k+2])/255;
      const shoulder=Math.min(local,.245)+.079*(1-Math.exp(-Math.max(0,local-.245)/.079));
      const level=Math.max(0,Math.min(1,(local-.035)/.545));
      const exposure=(.64+.21*level*level*(3-2*level))*shoulder/Math.max(local,.001);
      for(let c=0;c<3;c++)pixels[k+c]=Math.max(0,pixels[k+c]-1.8)*exposure;
      pixels[k+3]=255;
    }
    const mood=fit.light;
    for(let n=0;n<6;n++){
      const bottom=n>2,base=bottom?[20,27,45]:[8,9,27];
      for(let c=0;c<3;c++)airGrid.data[n*4+c]=base[c]+mood[n*3+c]*(bottom?69:52);
      airGrid.data[n*4+3]=255;
    }
    airBrush.putImageData(airGrid,0,0);g.globalCompositeOperation='source-over';
    g.drawImage(atmosphere,0,0,w,fit.horizon);
    fog.putImageData(fieldImage,0,0);g.globalCompositeOperation='lighter';g.globalAlpha=.40;
    g.drawImage(haze,fit.left,fit.top,fit.width,fit.height);g.globalAlpha=1;
    g.globalCompositeOperation='source-over';
    for(let x=0;x<coast.width;x++){
      const height=(.004+.024*shoreline[2*x]/255)/.028,region=Math.min(2,Math.floor(x/coast.width*3));
      for(let y=0;y<24;y++){
        const v=((y+.5)/24-(1-height))/height,p=(y*coast.width+x)*4;
        const albedo=bankTexture[Math.min(23,Math.max(0,Math.floor(v*24)))*coast.width+x]/255;
        for(let c=0;c<3;c++)coastPixels.data[p+c]=[12,15,21][c]+(18+74*albedo)*mood[9+region*3+c];
        coastPixels.data[p+3]=Math.min(255,Math.max(0,v*24*255));
      }
    }
    coastBrush.putImageData(coastPixels,0,0);
    g.drawImage(coast,0,fit.horizon*.972,w,fit.horizon*.028);
    const v=new DataView(data.points.buffer,data.points.byteOffset,data.points.byteLength);
    const curve=primaryFrame(data,i),a2=a*a,a3=a2*a;
    g.globalCompositeOperation='lighter';g.lineCap='round';
    for(let n=data.offsets[i];n<data.offsets[i+1];n++){
      let p=n*20,o=(n-data.offsets[i])*12;
      const pos=dim=>(v.getUint16(p+2*dim,true)+(3*a2-2*a3)*v.getInt16(p+4+2*dim,true))/65535+(a3-2*a2+a)*curve[o+dim]+(a3-a2)*curve[o+2+dim];
      const x=fit.left+fit.width*pos(0),y=fit.top+fit.height*pos(1);
      const ang=v.getUint8(p+16)*Math.PI/255,half=v.getUint8(p+17)/12*fit.scale*.43;
      const peak=Math.max(v.getUint8(p+12),v.getUint8(p+13),v.getUint8(p+14))/255;
      const confidence=(v.getUint8(p+18)||v.getUint8(p+19))?1:.12+.88*Math.max(0,Math.min(1,(peak-.30)/.36));
      const alpha=confidence*(v.getUint8(p+18)?1:.24+.76*a)*(v.getUint8(p+19)?1:1-.75*a)*Math.exp(-curve[o+11]*(1-curve[o+7]));
      g.strokeStyle='rgba('+v.getUint8(p+12)+','+v.getUint8(p+13)+','+v.getUint8(p+14)+','+(.60*alpha)+')';
      g.lineWidth=Math.max(.52,v.getUint8(p+15)/16*fit.scale*.66);
      const dx=Math.cos(ang)*Math.max(.2,half),dy=Math.sin(ang)*Math.max(.2,half);
      g.beginPath();g.moveTo(x-dx,y-dy);g.lineTo(x+dx,y+dy);g.stroke();
    }
    const mw=Math.min(1024,data.nativeW),mh=Math.round(mw*data.nativeH/data.nativeW);
    if(micro.width!==mw||micro.height!==mh){micro.width=mw;micro.height=mh;grains=mg.createImageData(mw,mh);}
    const grain=grains.data;grain.fill(0);
    for(const [fi,phase,weight] of [[i,a,1-a],[j,a-1,a]]){
      if(weight<.002)continue;
      const pack=fineFrame(data,fi);
      for(let p=0;p<pack.length;p+=12){
        const fx=(pack[p]+256*pack[p+1])*(mw-1)/65535+phase*(pack[p+8]-128)*mw/(6*data.nativeW);
        const fy=(pack[p+2]+256*pack[p+3])*(mh-1)/65535+phase*(pack[p+9]-128)*mh/(6*data.nativeH);
        const x=Math.floor(fx),y=Math.floor(fy);if(x<0||x>=mw-1||y<0||y>=mh-1)continue;
        const ux=fx-x,uy=fy-y,peak=Math.max(pack[p+4],pack[p+5],pack[p+6])/255;
        const contrast=Math.max(0,Math.min(1,(peak-.045)/.175)),confidence=contrast+(1-contrast)*(pack[p+7]>>>6)/4;
        for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
          const at=((y+dy)*mw+x+dx)*4,k=weight*confidence*(dx?ux:1-ux)*(dy?uy:1-uy)*2;
          grain[at]+=pack[p+4]*k;grain[at+1]+=pack[p+5]*k;grain[at+2]+=pack[p+6]*k;grain[at+3]=255;
        }
      }
    }
    mg.putImageData(grains,0,0);g.drawImage(micro,fit.left,fit.top,fit.width,fit.height);
    if(guide){g.globalCompositeOperation='source-over';g.fillStyle='#02060c';g.fillRect(0,0,w,fit.horizon);g.globalCompositeOperation='lighter';}
    const curves=data.strokes,f=fit.width/(4*data.nativeW);
    for(const [fi,weight] of [[i,1-a],[j,a]]){
      if(weight<.01)continue;
      for(let n=data.strokeOffsets[fi];n<data.strokeOffsets[fi+1];n+=guide?5:1){
        const p=n*16;
        g.strokeStyle=guide?'rgba(194,145,82,'+(.30*weight)+')':'rgba('+curves.getUint8(p+12)+','+curves.getUint8(p+13)+','+curves.getUint8(p+14)+','+(.55*weight)+')';
        g.lineWidth=Math.max(.45,fit.width/data.nativeW*.83);g.beginPath();
        g.moveTo(fit.left+curves.getUint16(p,true)*f,fit.top+curves.getUint16(p+2,true)*f);
        g.quadraticCurveTo(fit.left+curves.getUint16(p+4,true)*f,fit.top+curves.getUint16(p+6,true)*f,fit.left+curves.getUint16(p+8,true)*f,fit.top+curves.getUint16(p+10,true)*f);
        g.stroke();
      }
    }
    const mesh=trailMesh(data,i,a,time,guide);
    for(let k=0;k<mesh.length;k+=30){
      g.strokeStyle='rgb('+Math.min(255,Math.round(mesh[k+12]*255))+','+Math.min(255,Math.round(mesh[k+13]*255))+','+Math.min(255,Math.round(mesh[k+14]*255))+')';
      g.lineWidth=guide?1:.65;g.beginPath();g.moveTo(fit.left+mesh[k]*fit.width,fit.top+mesh[k+1]*fit.height);
      g.lineTo(fit.left+mesh[k+10]*fit.width,fit.top+mesh[k+11]*fit.height);g.stroke();
    }
    paintLaunch(g,fit.launch,fit);
    if(fit.grains&&!guide){paintGrains??=createGrainCanvas();paintGrains(g,fit.grains,fit);}
    if(engine&&!guide){g.globalAlpha=.14;g.drawImage(engine,0,0,w,fit.horizon);g.globalAlpha=1;}
    g.globalCompositeOperation='source-over';ctx.fillStyle='#08121c';ctx.fillRect(0,0,w,h);
    ctx.drawImage(sky,0,0);
    const water=h-fit.horizon, rw=Math.max(1,Math.round(w/4)),rh=Math.max(1,Math.round(fit.horizon/4));
    if(reflection.width!==rw||reflection.height!==rh){reflection.width=rw;reflection.height=rh;}
    waterBrush.clearRect(0,0,rw,rh);waterBrush.imageSmoothingQuality='high';
    waterBrush.filter='blur(.9px) brightness(1.36)';waterBrush.drawImage(sky,0,0,rw,rh);waterBrush.filter='none';
    ctx.save();ctx.translate(0,fit.horizon+water);ctx.scale(1,-1);
    ctx.globalAlpha=.88;ctx.drawImage(reflection,0,0,w,water);ctx.restore();
    const depth=ctx.createLinearGradient(0,fit.horizon,0,h);
    depth.addColorStop(0,'rgba(7,16,26,.035)');depth.addColorStop(1,'rgba(7,16,26,.25)');
    ctx.fillStyle=depth;ctx.fillRect(0,fit.horizon,w,water);
  }
  return {kind:'Canvas 2D',draw,destroy(){}};
}

