import { reviewSeeds } from "./composition.js";
import { diagnostic } from "./diagnostics.js";
import { png } from "./export.js";

function makeCanvas(width,height){
  const canvas=document.createElement("canvas");
  canvas.width=width;canvas.height=height;
  return canvas;
}

async function save(name,body){
  const response=await fetch("/save/"+name,{method:"POST",body});
  if(!response.ok) throw new Error("Review files need the local server started with --proofs.");
}

function sheet(title,w,h){
  const tile={w,h,gap:14, caption:26};
  const canvas=makeCanvas(3*(w+tile.gap)+tile.gap,2*(h+tile.gap+tile.caption)+69);
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font="600 23px system-ui";ctx.fillStyle="#e0f0f2";ctx.fillText(title,14,35);
  return { canvas, add(image,index,label){
    const x=tile.gap+(index%3)*(w+tile.gap);
    const y=54+Math.floor(index/3)*(h+tile.gap+tile.caption);
    ctx.drawImage(image,x,y,w,h);
    ctx.font="14px system-ui";ctx.fillStyle="#c4e3e8";ctx.fillText(label,x,y+h+19);
  }};
}

function fieldPair(field){
  const out=makeCanvas(558,482);
  const ctx=out.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,out.width,out.height);
  ctx.fillStyle="#d9ecf0";ctx.font="14px system-ui";
  ctx.fillText("Density",1,16);ctx.fillText("Flow",282,16);
  ctx.drawImage(diagnostic(field,"density",undefined,270,450),0,25);
  ctx.drawImage(diagnostic(field,"flow",undefined,270,450),282,25);
  return out;
}

function cropProof(art,field){
  let best=-1, selectedX=field.width/2, selectedY=field.height/2;
  for(let y=25;y<field.height-25;y++) for(let x=18;x<field.width-18;x++){
    const index=(y*field.width+x)*4+1;
    const d=field.density;
    const energy=d[index]+.25*(d[index-20]+d[index+20]+d[index-20*field.width]+d[index+20*field.width]);
    if(energy>best){best=energy;selectedX=x;selectedY=y;}
  }
  const out=makeCanvas(440,440), side=220;
  const ctx=out.getContext("2d");
  ctx.imageSmoothingEnabled=false;
  const x=Math.max(0,Math.min(art.width-side,Math.round(selectedX/field.width*art.width-side/2)));
  const y=Math.max(0,Math.min(art.height-side,Math.round((1-selectedY/field.height)*art.height-side/2)));
  ctx.drawImage(art,x,y,side,side,0,0,out.width,out.height);
  return out;
}

async function digest(blob){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()));
  return Array.from(bytes,v=>v.toString(16).padStart(2,"0")).join("");
}

export async function makeReview(generate,makePNG,progress){
  const artwork=sheet("Beyond the Pixel · Six seeded formations",306,510);
  const details=sheet("Square construction · 2× nearest-neighbour crops",306,306);
  const diagnostics=sheet("Field diagnostics · Density and velocity",372,321);
  const measurements=[];
  for(const [i,seed] of reviewSeeds.entries()){
    const settings={seed,particles:24000,resolution:320,ticks:126};
    const run=await generate(settings);
    const result=await makePNG();
    const crop=cropProof(result.canvas,run.field);
    const fields=fieldPair(run.field);
    const hash=await digest(result.blob);
    const label=seed+" · "+run.plan.name;
    artwork.add(result.canvas,i,label);details.add(crop,i,label);diagnostics.add(fields,i,label);
    await Promise.all([
      save("seed-"+seed+".png",result.blob),
      save("seed-"+seed+"-detail.png",await png(crop)),
      save("seed-"+seed+"-fields.png",await png(fields))
    ]);
    await generate(settings);
    const replicate=await makePNG();
    const repeatMatches=hash===await digest(replicate.blob);
    measurements.push({seed,arrangement:run.plan.name,...run.metrics,exportMs:result.exportMs,sha256:hash,repeatMatches});
    progress("Saved "+(i+1)+" of "+reviewSeeds.length+" seed proofs.");
  }
  await Promise.all([
    save("contact-sheet.png",await png(artwork.canvas)),
    save("detail-sheet.png",await png(details.canvas)),
    save("field-sheet.png",await png(diagnostics.canvas)),
    save("metrics.json",JSON.stringify({particles:24000,ticks:126,field:[192,320],preview:[720,1200],
      png:[1440,2400], browser:navigator.userAgent, samples:measurements},null,2)+"\n")
  ]);
  progress("Six seeds saved · "+measurements.filter(item=>item.repeatMatches).length+" exact PNG repeats.");
}
