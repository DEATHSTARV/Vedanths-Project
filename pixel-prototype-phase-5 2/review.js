import { reviewSeeds } from "../pixel-prototype/composition.js";
import { png } from "../pixel-prototype/export.js";
import { renderDiagnostics } from "./diagnostics.js";

const originals=["../pixel-prototype-phase-4/proofs/refinement/"];
const settings=seed=>({seed,particles:24000,resolution:320,ticks:126});

function canvas(width,height){
  const out=document.createElement("canvas");
  out.width=width;out.height=height;
  return out;
}

async function save(name,body){
  const response=await fetch("/save/"+name,{method:"POST",body});
  if(!response.ok) throw new Error("Run the Phase 5 server with --proofs to write review files.");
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
      ctx.fillText(phases>1?"Phase "+(i+4)+(i===0?" · seed "+seed:""):"Seed "+seed,
        x+i*(width+inner),y+height+18);
    }
  }};
}

function chooseCenter(field,images){
  // Choose a shared site with enough visible material to compare all three
  // versions. The separate layouts can still place openings in the same crop.
  const width=72,height=120;
  const maps=images.map(image=>{
    const ctx=canvas(width,height).getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0,width,height);
    return ctx.getImageData(0,0,width,height).data;
  });
  const localLight=(data,x,y)=>{
    let total=0;
    for(let row=y-4;row<=y+4;row++) for(let col=x-4;col<=x+4;col++){
      total+=Math.max(0,data[(row*width+col)*4+1]-6)/249;
    }
    return total/81;
  };
  let score=-Infinity, point=[.5,.5];
  for(let y=39;y<field.height-39;y+=2) for(let x=38;x<field.width-38;x+=2){
    const i=(y*field.width+x)*4,data=field.density;
    const mass=data[i],core=data[i+1],edge=data[i+2];
    if(mass<.20||data[i+3]<.80) continue;
    let adjacent=0;
    for(const offset of [-48,48,-48*field.width,48*field.width]){
      adjacent=Math.max(adjacent,data[i+offset+1]);
    }
    const u=Math.floor(x/field.width*width),v=Math.floor((1-y/field.height)*height);
    const lights=maps.map(map=>localLight(map,u,v));
    const shared=Math.min(...lights);
    const value=.28*(1-Math.abs(mass-.41))+.22*adjacent+.16*edge+.08*core+
      1.25*Math.sqrt(shared)+.21*Math.sqrt(lights.at(-1));
    if(value>score){score=value;point=[x/field.width,1-y/field.height];}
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
    ctx.fillText("Seed "+seed+" · Phase "+(i+4),x+17,44);
    ctx.drawImage(image,x,68);
  });
  return out;
}

async function digest(blob){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()));
  return Array.from(bytes,v=>v.toString(16).padStart(2,"0")).join("");
}

export async function makeReview(generate,makePNG,progress){
  const art=sheet("Beyond the Pixel · Phase 5",340,566,1);
  const full=sheet("Full compositions · Phases 4–5",238,396,2);
  const middle=sheet("Medium zoom · matched across phases",232,318,2);
  const detail=sheet("Close-ups · matched across phases",232,232,2);
  const diagnostics=sheet("Diagnostics · square scale, density, and shared filament paths",420,241,1);
  for(const [index,seed] of reviewSeeds.entries()){
    const run=await generate(settings(seed));
    const output=await makePNG();
    const prior=await Promise.all(originals.map(path=>bitmap(path+"seed-"+seed+".png")));
    const images=[...prior,output.canvas];
    const site=chooseCenter(run.field,images);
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
    progress("Saved "+(index+1)+" of six Phase 5 proofs.");
  }
  await Promise.all([
    save("contact-sheet.png",await png(art.canvas)),
    save("comparison-full.png",await png(full.canvas)),
    save("comparison-medium.png",await png(middle.canvas)),
    save("comparison-close.png",await png(detail.canvas)),
    save("diagnostics.png",await png(diagnostics.canvas))
  ]);
  progress("Six Phase 5 proofs and three comparison scales saved.");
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
    progress("Verified "+(index+1)+" of six Phase 5 proofs.");
  }
  await save("metrics.json",JSON.stringify({particles:24000,ticks:126,field:[192,320],
    preview:[720,1200],png:[1440,2400],designPixelSides:["<1.7","1.7–<4","4–<10","≥10"],
    browser:navigator.userAgent,samples:measurements},null,2)+"\n");
  progress("Phase 5 PNG repeatability · "+measurements.filter(x=>x.repeatMatches).length+" of six exact repeats.");
}
