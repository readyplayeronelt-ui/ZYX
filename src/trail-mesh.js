// Camera-exposure trails and fork arms are drawn from timed observations in source coordinates.
export function trailMesh(data,i,alpha,seconds,guide=false) {
  const out=[],w=data.nativeW,h=data.nativeH,now=seconds*1000;
  function edge(ax,ay,bx,by,rgb0,rgb1,k0,k1,width){
    const dx=(bx-ax)*w,dy=(by-ay)*h,len=Math.hypot(dx,dy);
    if(len<.18||Math.max(k0,k1)<.012)return;
    const nx=-dy/len*width/w,ny=dx/len*width/h;
    function vertex(x,y,k,col){out.push(x,y,col[0]*k/255,col[1]*k/255,col[2]*k/255);}
    vertex(ax-nx*.54,ay-ny*.54,k0,rgb0);vertex(ax+nx*.54,ay+ny*.54,k0,rgb0);vertex(bx-nx,by-ny,k1,rgb1);
    vertex(bx-nx,by-ny,k1,rgb1);vertex(ax+nx*.54,ay+ny*.54,k0,rgb0);vertex(bx+nx,by+ny,k1,rgb1);
  }
  const v=new DataView(data.points.buffer,data.points.byteOffset,data.points.byteLength);
  for(let fi=Math.max(0,i-(guide?7:2));fi<=i;fi++){
    const partial=fi===i?alpha:1,age=i-fi;
    for(let k=data.offsets[fi];k<data.offsets[fi+1];k++){
      const p=k*20;if(!v.getUint8(p+19)||v.getUint8(p+17)<20)continue;
      const dx=v.getInt16(p+4,true)/65535,dy=v.getInt16(p+6,true)/65535;
      const vx=dx*w,vy=dy*h,speed=Math.hypot(vx,vy);
      if(speed<(guide?.5:1.2)||speed>32)continue;
      const angle=v.getUint8(p+16)*Math.PI/255;
      if(Math.abs((vx*Math.cos(angle)+vy*Math.sin(angle))/speed)<.72)continue;
      const x=v.getUint16(p,true)/65535,y=v.getUint16(p+2,true)/65535;
      if(data.profile.key==='procession'&&y<.19&&(x<.17||x>.82))continue;
      const color=[v.getUint8(p+12),v.getUint8(p+13),v.getUint8(p+14)];
      const power=(guide?.92:(.065+.13*Math.min(1,speed/8)))*Math.exp(-age*(guide?.39:.84));
      const tone=guide?[218,168,100]:color;
      edge(x,y,x+dx*partial,y+dy*partial,tone,tone,.32*power,power,guide?.98:.55);
    }
  }
  const events=data.branches;
  let lo=0,hi=events.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(events[mid][0]<now-1000)lo=mid+1;else hi=mid;}
  for(let f=lo;f<events.length&&events[f][0]<=now;f++){
    const [,end,parent,arms,generation]=events[f];if(now>end+230)continue;
    for(const [child,path] of arms){
      const branchTone=child===parent?[242,181,95]:generation?[222,217,255]:[91,212,226];
      for(let s=1;s<path.length;s++){
        const a=path[s-1],b=path[s];
        const lifetime=guide?225:163;
        if(a[0]>=now||b[0]<now-lifetime)continue;
        const portion=Math.min(1,(now-a[0])/Math.max(1,b[0]-a[0]));
        const t1=a[0]+portion*(b[0]-a[0]);
        const bright=m=>Math.max(0,1-(now-m)/lifetime)**1.48*(guide?1.45:.64);
        const tint0=guide?branchTone:a.slice(3),tint1=guide?branchTone:b.slice(3);
        const before=path[Math.max(0,s-2)],after=path[Math.min(path.length-1,s+1)];
        const curve=(dim,u)=>{
          const p=a[dim],q=b[dim],delta=q-p,span=Math.max(1,b[0]-a[0]);
          const slope=(v0,t0,v1,t2)=>Math.sign(delta)*Math.min(2*Math.abs(delta),Math.max(0,Math.sign(delta)*(v1-v0)*span/Math.max(1,t2-t0)));
          const m0=slope(before[dim],before[0],q,b[0]),m1=slope(p,a[0],after[dim],after[0]);
          const u2=u*u,u3=u2*u;
          return (p+(3*u2-2*u3)*delta+(u3-2*u2+u)*m0+(u3-u2)*m1)/65535;
        };
        let x0=a[1]/65535,y0=a[2]/65535,k0=bright(a[0]);
        const steps=Math.max(1,Math.min(6,Math.ceil(Math.hypot((b[1]-a[1])*w,(b[2]-a[2])*h)/65535/1.75)));
        const thickness=(guide?1.22:.69)/(1+.16*generation);
        for(let m=1;m<=steps;m++){
          const u=portion*m/steps,x1=curve(1,u),y1=curve(2,u),k1=bright(a[0]+(t1-a[0])*m/steps);
          edge(x0,y0,x1,y1,tint0,tint1,k0,k1,thickness);
          // Ember light sits on this child's curve at a stable arclength location.
          // Further verified generations inherit the junction and narrower tip.
          if((child*19+s*17+m*31)%7===0&&k1>.12){
            const ax=x0*.32+x1*.68,ay=y0*.32+y1*.68;
            edge(ax,ay,x1,y1,tint1,tint1,k1*.64,k1*(guide?1.12:.92),thickness*1.42);
          }
          x0=x1;y0=y1;k0=k1;
        }
      }
    }
  }
  return new Float32Array(out);
}

