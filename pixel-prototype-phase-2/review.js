import { reviewSeeds } from "../pixel-prototype/composition.js";
import { png } from "../pixel-prototype/export.js";

const baseline = "../pixel-prototype/proofs/";
const settings = seed => ({ seed, particles:24000, resolution:320, ticks:126 });

function canvas(width,height){
  const out=document.createElement("canvas");
  out.width=width;out.height=height;
  return out;
}

async function save(name,body){
  const response=await fetch("/save/"+name,{method:"POST",body});
  if(!response.ok) throw new Error("Run the Phase 2 server with --proofs to write review files.");
}

async function bitmap(url){
  const response=await fetch(url);
  if(!response.ok) throw new Error("Missing proof "+url);
  return createImageBitmap(await response.blob());
}

function sheet(title,width,height,paired=false,rows=2){
  const gap=14, caption=26, tileWidth=paired?width*2+6:width;
  const columns=rows===6?1:3;
  const out=canvas(columns*(tileWidth+gap)+gap,rows*(height+gap+caption)+63);
  const ctx=out.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,out.width,out.height);
  ctx.font="600 23px system-ui";ctx.fillStyle="#e0f0f2";ctx.fillText(title,14,35);
  return { canvas:out, add(first,index,label,second){
    const x=gap+(index%columns)*(tileWidth+gap);
    const y=54+Math.floor(index/columns)*(height+gap+caption);
    ctx.drawImage(first,x,y,width,height);
    if(second) ctx.drawImage(second,x+width+6,y,width,height);
    ctx.font="14px system-ui";ctx.fillStyle="#c4e3e8";ctx.fillText(label,x,y+height+19);
  }};
}

function cropRegion(art,field){
  let best=-Infinity, selectedX=field.width/2, selectedY=field.height/2;
  for(let y=26;y<field.height-26;y++) for(let x=19;x<field.width-19;x++){
    const i=(y*field.width+x)*4;
    const values=field.density, base=values[i+1], clearance=values[i+3];
    if(base<.15 || base>.42 || clearance<.84) continue;
    const score=(values[i]-base)*2.1+values[i+2]*.105;
    if(score>best){best=score;selectedX=x;selectedY=y;}
  }
  const side=224;
  return {side,
    x:Math.max(0,Math.min(art.width-side,Math.round(selectedX/field.width*art.width-side/2))),
    y:Math.max(0,Math.min(art.height-side,Math.round((1-selectedY/field.height)*art.height-side/2)))};
}

function crop(art,{x,y,side}){
  const out=canvas(side*2,side*2), ctx=out.getContext("2d");
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(art,x,y,side,side,0,0,out.width,out.height);
  return out;
}

function pairFull(before,after,label){
  const out=canvas(before.width*2+12,before.height+59);
  const ctx=out.getContext("2d");
  ctx.fillStyle="#0a1319";ctx.fillRect(0,0,out.width,out.height);
  ctx.fillStyle="#e0f0f2";ctx.font="600 24px system-ui";
  ctx.fillText(label+" · Phase 1",16,36);
  ctx.fillText(label+" · Phase 2",before.width+28,36);
  ctx.drawImage(before,0,59);ctx.drawImage(after,before.width+12,59);
  return out;
}

async function digest(blob){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()));
  return Array.from(bytes,v=>v.toString(16).padStart(2,"0")).join("");
}

export async function makeReview(generate,makePNG,progress){
  const artwork=sheet("Beyond the Pixel · Phase 2",360,600);
  const compare=sheet("Six compositions · Phase 1 left / Phase 2 right",274,456,true);
  const details=sheet("Matched transition crops · Phase 1 left / Phase 2 right",270,270,true);
  for(const [i,seed] of reviewSeeds.entries()){
    const run=await generate(settings(seed));
    const art=await makePNG();
    const before=await bitmap(baseline+"seed-"+seed+".png");
    const label=seed+" · "+run.plan.name;
    const region=cropRegion(art.canvas,run.field);
    const afterCrop=crop(art.canvas,region);
    artwork.add(art.canvas,i,label);
    compare.add(before,i,label,art.canvas);
    details.add(crop(before,region),i,label,afterCrop);
    await Promise.all([
      save("seed-"+seed+".png",art.blob),
      save("seed-"+seed+"-detail.png",await png(afterCrop)),
      save("seed-"+seed+"-comparison.png",await png(pairFull(before,art.canvas,label)))
    ]);
    before.close();
    progress("Saved "+(i+1)+" of "+reviewSeeds.length+" Phase 2 proofs.");
  }
  await Promise.all([
    save("contact-sheet.png",await png(artwork.canvas)),
    save("comparison.png",await png(compare.canvas)),
    save("comparison-details.png",await png(details.canvas))
  ]);
  progress("Six Phase 2 proofs and comparisons saved.");
}

export async function verifyReview(generate,makePNG,progress){
  const measure=async (seed,phase)=>{
    const run=await generate(settings(seed),phase);
    const result=await makePNG();
    return {...run.metrics,exportMs:result.exportMs,sha256:await digest(result.blob)};
  };
  const samples=[];
  for(const [i,seed] of reviewSeeds.entries()){
    const proof=await fetch("proofs/seed-"+seed+".png");
    if(!proof.ok) throw new Error("Generate the Phase 2 review set before verification.");
    const expected=await digest(await proof.blob());
    const baselineResponse=await fetch(baseline+"seed-"+seed+".png");
    const baselineExpected=await digest(await baselineResponse.blob());
    const firstPhase=i%2===0?1:2;
    const first=await measure(seed,firstPhase);
    const second=await measure(seed,3-firstPhase);
    const [phase1,phase2]=firstPhase===1?[first,second]:[second,first];
    const repeat=await measure(seed,2);
    samples.push({seed,phase1,phase2,baselineMatches:phase1.sha256===baselineExpected,
      phase2Matches:phase2.sha256===expected && repeat.sha256===expected});
    progress("Verified "+(i+1)+" of "+reviewSeeds.length+" comparisons.");
  }
  await save("metrics.json",JSON.stringify({settings:settings(null),png:[1440,2400],
    preview:[720,1200],classes:["<3.7","3.7 to <7.1","≥7.1"],
    coverage:"Sum of square area times instance opacity before blending, in design pixels.",
    browser:navigator.userAgent,samples},null,2)+"\n");
  progress("Verified "+samples.filter(s=>s.phase2Matches).length+" of six Phase 2 PNGs and "+
    samples.filter(s=>s.baselineMatches).length+" Phase 1 baselines.");
}
