import { diagnostic } from "../pixel-prototype/diagnostics.js";

export function renderDiagnostics(run){
  const width=274,height=456,gap=10,top=44;
  const canvas=document.createElement("canvas");
  canvas.width=width*4+gap*3;canvas.height=height+top;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#091318";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#ddf1fa";ctx.font="14px system-ui";
  ctx.fillText("Square scale",4,18);
  ctx.fillText("Density · procedural field",width+gap+4,18);
  ctx.fillText("Filament particles and deposits",2*(width+gap)+4,18);
  ctx.font="11px system-ui";
  ctx.fillText("Marks shown at their rendered positions",2*(width+gap)+4,34);

  ctx.fillStyle="#ddf1fa";ctx.font="14px system-ui";
  ctx.fillText("Shared velocity field",3*(width+gap)+4,18);
  ctx.drawImage(diagnostic(run.field,"flow",undefined,width,height),3*(width+gap),top);
  const {instances,roles}=run.population.inspect();
  const palette=["#86c5d0","#4d9bf3","#58d4c3","#f4c782"];
  ["Micro","Small","Medium","Anchor"].forEach((label,index)=>{
    ctx.fillStyle=palette[index];
    ctx.fillText(label,4+index*53,34);
  });
  for(let i=0;i<instances.length;i+=6){
    const [x,y,side,opacity]=[instances[i],instances[i+1],instances[i+2],instances[i+4]];
    const scale=side<1.7?0:side<4?1:side<10?2:3;
    const pixel=Math.max(.63,side*width/900);
    ctx.globalAlpha=Math.min(.87,.16+opacity*.60);
    ctx.fillStyle=palette[scale];
    ctx.fillRect(x*width-pixel/2,top+(1-y)*height-pixel/2,pixel,pixel);
  }
  ctx.globalAlpha=1;
  ctx.drawImage(diagnostic(run.field,"density",undefined,width,height),width+gap,top);
  const x0=2*(width+gap);
  ctx.drawImage(diagnostic(run.field,"density",undefined,width,height),x0,top);
  ctx.fillStyle="#050a0be0";ctx.fillRect(x0,top,width,height);
  ctx.save();ctx.beginPath();ctx.rect(x0,top,width,height);ctx.clip();
  ctx.fillStyle="#96e4ee";
  for(let j=0;j<roles.length;j++){
    if(roles[j]!==3) continue;
    const i=j*6,size=Math.max(.72,instances[i+2]*width/900);
    ctx.globalAlpha=Math.min(.82,.13+instances[i+4]*.64);
    ctx.fillRect(x0+instances[i]*width-size/2,top+(1-instances[i+1])*height-size/2,size,size);
  }
  ctx.restore();
  return canvas;
}
