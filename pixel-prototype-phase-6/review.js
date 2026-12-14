import { reviewSeeds } from "../pixel-prototype/composition.js";
import { png } from "../pixel-prototype/export.js";
import { renderDiagnostics } from "./diagnostics.js";

const originals=["../pixel-prototype-phase-5/proofs/"];
const settings=seed=>({seed,particles:24000,ticks:126});

function canvas(width,height){
  const out=document.createElement("canvas");
  out.width=width;out.height=height;
  return out;
}

async function save(name,body){
  const response=await fetch("/save/"+name,{method:"POST",body});
  if(!response.ok) throw new Error("Run the Phase 6 server with --proofs to write review files.");
}

async function bitmap(url){
  const response=await fetch(url);
  if(!response.ok) throw new Error("Missing proof "+url);
  return createImageBitmap(await response.blob());
}

function sheet(title,width,height,phases=3){
  const columns=3,gap=14,inner=5,label=26;
  const groupWidth=phases*width+(phases-1)*inner;
  const out=canvas(columns*(groupWidth+gap)+gap,Math.ceil(6/columns)*(height+label+gap)+55);
  const ctx=out.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,out.width,out.height);
  ctx.font="600 22px system-ui";ctx.fillStyle="#e0f0f2";ctx.fillText(title,14,32);
  return {canvas:out,add(images,index,seed){
    const x=gap+(index%columns)*(groupWidth+gap);
    const y=48+Math.floor(index/columns)*(height+label+gap);
    for(let i=0;i<images.length;i++){
      ctx.drawImage(images[i],x+i*(width+inner),y,width,height);
      ctx.fillStyle="#c4e3e8";ctx.font="13px system-ui";
      ctx.fillText(phases>1?"Phase "+(i+5)+(i===0?" · seed "+seed:""):"Seed "+seed,
        x+i*(width+inner),y+height+18);
    }
  }};
}

function chooseCenter(images){
  const width = 72, height = 120;
  const maps = images.map(image => {
    const ctx = canvas(width,height).getContext("2d", {willReadFrequently:true});
    ctx.drawImage(image,0,0,width,height);
    return ctx.getImageData(0,0,width,height).data;
  });
  let score = -1, point = [.5,.5];
  for (let y=16; y<height-16; y+=2) for (let x=13; x<width-13; x+=2) {
    const lights = maps.map(data => {
      let sum = 0;
      for (let v=y-5; v<=y+5; v++) for (let u=x-5; u<=x+5; u++) {
        sum += Math.max(0,data[(v*width+u)*4+1]-6);
      }
      return sum/121;
    });
    const value = Math.min(...lights)*1.45+lights[1]*.48;
    if(value>score){score=value;point=[x/width,y/height];}
  }
  return point;
}

function crop(image,center,w,h,scale=1){
  const out=canvas(w*scale,h*scale),ctx=out.getContext("2d");
  ctx.imageSmoothingEnabled=false;
  const x=Math.max(0,Math.min(image.width-w,Math.round(image.width*center[0]-w/2)));
  const y=Math.max(0,Math.min(image.height-h,Math.round(image.height*center[1]-h/2)));
  ctx.drawImage(image,x,y,w,h,0,0,out.width,out.height);
  return out;
}

function fullPair(images,seed){
  const {width,height}=images[0];
  const out=canvas(images.length*width+(images.length-1)*12,height+68),ctx=out.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,out.width,out.height);
  ctx.fillStyle="#e0f0f2";ctx.font="600 28px system-ui";
  images.forEach((image,i)=>{
    const x=i*(width+12);
    ctx.fillText("Seed "+seed+" · Phase "+(i+5),x+17,44);
    ctx.drawImage(image,x,68);
  });
  return out;
}

async function digest(blob){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()));
  return Array.from(bytes,v=>v.toString(16).padStart(2,"0")).join("");
}

export async function makeFirst(generate, makePNG, progress) {
  const run = await generate(settings(216));
  const output = await makePNG();
  await save("seed-216.png", output.blob);
  await save("seed-216-diagnostics.png", await png(renderDiagnostics(run)));
  progress("Seed 216 saved for full-composition review.");
}

export async function makeReview(generate,makePNG,progress){
  const first = await fetch("proofs/seed-216.png");
  if (!first.ok) throw new Error("Save and review the full composition for seed 216 first.");
  const art=sheet("Beyond the Pixel · Phase 6",340,566,1);
  const full=sheet("Full compositions · Phases 5–6",238,396,2);
  const middle=sheet("Medium zoom · matched across phases",232,318,2);
  const detail=sheet("Close-ups · matched across phases",232,232,2);
  const diagnostics=sheet("Diagnostics · growth stages, contacts, density and size",440,162,1);
  for(const [index,seed] of reviewSeeds.entries()){
    const run=await generate(settings(seed));
    const output=await makePNG();
    const prior=await Promise.all(originals.map(path=>bitmap(path+"seed-"+seed+".png")));
    const images=[...prior,output.canvas];
    const site=chooseCenter(images);
    const middleCrop=images.map(image=>crop(image,site,650,890));
    const closeCrop=images.map(image=>crop(image,site,228,228,2));
    art.add([output.canvas],index,seed);full.add(images,index,seed);
    middle.add(middleCrop,index,seed);detail.add(closeCrop,index,seed);
    const diagnostic=renderDiagnostics(run);
    diagnostics.add([diagnostic],index,seed);
    await Promise.all([
      save("seed-"+seed+".png",output.blob),
      save("seed-"+seed+"-detail.png",await png(closeCrop[1])),
      save("seed-"+seed+"-medium.png",await png(middleCrop[1])),
      save("seed-"+seed+"-diagnostics.png",await png(diagnostic)),
      save("seed-"+seed+"-comparison.png",await png(fullPair(images,seed)))
    ]);
    prior.forEach(image=>image.close());
    progress("Saved "+(index+1)+" of six Phase 6 proofs.");
  }
  await Promise.all([
    save("contact-sheet.png",await png(art.canvas)),
    save("comparison-full.png",await png(full.canvas)),
    save("comparison-medium.png",await png(middle.canvas)),
    save("comparison-close.png",await png(detail.canvas)),
    save("diagnostics.png",await png(diagnostics.canvas))
  ]);
  progress("Six Phase 6 proofs and three comparison scales saved.");
}

export async function verifyReview(generate,makePNG,progress){
  const measurements=[];
  for(const [index,seed] of reviewSeeds.entries()){
    const proof=await fetch("proofs/seed-"+seed+".png");
    if(!proof.ok) throw new Error("Generate the review set before verifying it.");
    const saved=await digest(await proof.blob());
    const run=await generate(settings(seed));
    const result=await makePNG();
    const sha256=await digest(result.blob);
    measurements.push({seed,...run.metrics,exportMs:result.exportMs,sha256,repeatMatches:sha256===saved});
    progress("Verified "+(index+1)+" of six Phase 6 proofs.");
  }
  await save("metrics.json",JSON.stringify({particles:24000,ticks:126,
    preview:[720,1200],png:[1440,2400],designPixelSides:["<1.7","1.7–<4","4–<10","≥10"],
    browser:navigator.userAgent,samples:measurements},null,2)+"\n");
  progress("Phase 6 PNG repeatability · "+measurements.filter(x=>x.repeatMatches).length+" of six exact repeats.");
}
