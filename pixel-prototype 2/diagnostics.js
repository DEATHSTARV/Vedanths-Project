export function diagnostic(field, kind, out = document.createElement("canvas"), width=360, height=600){
  out.width=width; out.height=height;
  const ctx=out.getContext("2d");
  if(kind==="density"){
    const grid=document.createElement("canvas");
    grid.width=field.width; grid.height=field.height;
    const raw=grid.getContext("2d");
    const image=raw.createImageData(grid.width,grid.height);
    for(let y=0;y<grid.height;y++) for(let x=0;x<grid.width;x++){
      const to=(y*grid.width+x)*4;
      const from=((grid.height-1-y)*grid.width+x)*4;
      const v=field.density[from], knot=field.density[from+1];
      image.data[to]=5+90*knot;
      image.data[to+1]=10+v*195;
      image.data[to+2]=15+v*225;
      image.data[to+3]=255;
    }
    raw.putImageData(image,0,0);
    ctx.drawImage(grid,0,0,width,height);
  }else{
    ctx.fillStyle="#071115";ctx.fillRect(0,0,width,height);
    const spacing=Math.max(10,Math.round(width/26));
    for(let y=spacing/2;y<height;y+=spacing) for(let x=spacing/2;x<width;x+=spacing){
      const index=(Math.min(field.height-1,Math.floor((1-y/height)*field.height))*field.width+
        Math.floor(x/width*field.width))*4;
      const vx=field.velocity[index],vy=-field.velocity[index+1];
      const len=Math.hypot(vx,vy)||1, angle=Math.atan2(vy,vx);
      const step=Math.min(spacing*.79,len*spacing*.85);
      ctx.strokeStyle="hsl("+((angle*180/Math.PI+383)%360)+" 55% "+(31+Math.min(22,len*23))+"%)";
      const tx=x+vx/len*step, ty=y+vy/len*step;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);
      ctx.lineTo(tx-Math.cos(angle+.58)*3,ty-Math.sin(angle+.58)*3);
      ctx.moveTo(tx,ty);ctx.lineTo(tx-Math.cos(angle-.58)*3,ty-Math.sin(angle-.58)*3);
      ctx.stroke();
    }
  }
  return out;
}
