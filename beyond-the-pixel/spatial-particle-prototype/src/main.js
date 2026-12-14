import { exportPNG, download, png } from "../../../pixel-prototype/export.js";
import { generateScene } from "./scene.js";
import { cameraFor, pose, pitch } from "./camera.js";
import { createRenderer } from "./renderer.js";

const $ = id => document.getElementById(id);
const art=$("art"), gl=art.getContext("webgl2",{alpha:false,antialias:false,depth:true});
const status=$("status"), sheet=$("sheet"), artboard=$("artboard");
let renderer,scene,currentCamera,drag=null,azimuth=0,elevation=0,busy=false,basePoints=null;
let currentSeed=863,mode="press";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
function hexRgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function cameraReset(){currentCamera=pose(scene,"three-quarter");const d=currentCamera.direction;azimuth=Math.atan2(d[0],d[2]);elevation=Math.asin(d[1]);}
function render(){if(!scene)return;renderer.setCamera(currentCamera,0,-1);renderer.draw(art.width,art.height);}
function styledPoints(){
 const points=new Float32Array(basePoints),sp=Number($("spatial").value)/100,td=Number($("tendrils").value)/100;
 const center=scene.target,patchKinds=scene.patches.map(p=>p.kind);
 for(let i=0;i<points.length;i+=10){
  const id=Math.round(points[i+9]),kind=patchKinds[id]||"primary",k=i/10;
  const x=points[i],y=points[i+1],z=points[i+2];
  const dx=x-center[0],dy=y-center[1],dz=z-center[2],len=Math.hypot(dx,dy,dz)||1;
  const a=hash(k+11)*Math.PI*2,b=(hash(k+91)-.5)*Math.PI;
  const rx=Math.cos(a)*Math.cos(b),ry=Math.sin(b),rz=Math.sin(a)*Math.cos(b);
  const radial=(.025+hash(k+27)*.105)*sp;
  const scatter=(.012+hash(k+49)*.10)*td;
  const tendril=(kind==="secondary"||kind==="fragment")?1:0;
  points[i]+=dx/len*radial*len+rx*scatter*len*tendril;
  points[i+1]+=dy/len*radial*len+ry*scatter*len*tendril;
  points[i+2]+=dz/len*radial*len+rz*scatter*len*tendril;
 }
 renderer.upload(points);
 renderer.setTint(hexRgb($("ink").value));
 render();
}
function load(seed){
 currentSeed=clamp(Math.floor(Number(seed)||0),0,4294967295);
 scene=generateScene(currentSeed,"before");
 basePoints=new Float32Array(scene.points);
 $("seed").value=currentSeed;
 cameraReset();styledPoints();
 status.textContent="SEED "+currentSeed+" · "+scene.points.length/10+" PIXELS · "+scene.patches.length+" STRUCTURES";
}
function setMode(next){
 mode=next;$("pressTab").classList.toggle("active",next==="press");$("sheetTab").classList.toggle("active",next==="sheet");
 artboard.style.display=next==="press"?"block":"none";sheet.style.display=next==="sheet"?"grid":"none";
 $("sheetJpeg").hidden=next!=="sheet";$("downloadJpeg").hidden=next!=="press";$("downloadPng").hidden=next!=="press";
 if(next==="sheet")buildSheet();
}
async function buildSheet(){
 sheet.replaceChildren();status.textContent="GENERATING SEED SHEET…";
 const start=currentSeed,items=12,thumbW=180,thumbH=300;
 for(let i=0;i<items;i++){
  const seed=(start+i)>>>0,card=document.createElement("div"),canvas=document.createElement("canvas"),label=document.createElement("span");
  card.className="sheet-card";canvas.width=thumbW;canvas.height=thumbH;label.textContent="SEED "+seed;
  card.append(canvas,label);sheet.append(card);
  const s=generateScene(seed,"before");const cam=pose(s,"three-quarter");renderer.upload(s.points);renderer.setCamera(cam,0,-1);\n  const shot=await exportPNG(gl,renderer,thumbW,thumbH);\n  const bitmap=await createImageBitmap(shot.blob);const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0,thumbW,thumbH);bitmap.close();
  card.addEventListener("click",()=>{setMode("press");load(seed);});
  if(i%3===2)await new Promise(r=>requestAnimationFrame(r));
 }
 load(currentSeed);status.textContent="SHEET · "+items+" SEEDS · "+start+"—"+(start+items-1);
}
function orbit(dx,dy){azimuth+=dx;elevation=pitch(elevation+dy);currentCamera=cameraFor(scene,azimuth,elevation,"three-quarter");render();}
function setDpi(blob,dpi=300){return blob.arrayBuffer().then(buf=>{const src=new Uint8Array(buf);if(src[0]!==255||src[1]!==216)return blob;let app=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,(dpi>>8)&255,dpi&255,(dpi>>8)&255,dpi&255,0,0]);const out=new Uint8Array(src.length+app.length);out.set(src.slice(0,2),0);out.set(app,2);out.set(src.slice(2),2+app.length);return new Blob([out],{type:"image/jpeg"});});}
async function exportJpeg(){
 status.textContent="RENDERING PRINT MASTER…";
 const shot=await exportPNG(gl,renderer,3600,6000);\n const bitmap=await createImageBitmap(shot.blob),canvas=document.createElement("canvas");canvas.width=3600;canvas.height=6000;
 const ctx=canvas.getContext("2d");ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0);
 const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.98));
 const tagged=await setDpi(jpeg,300);download(tagged,"UNBOUND-seed-"+currentSeed+"-300dpi.jpg");render();status.textContent="EXPORTED · SEED "+currentSeed+" · 3600 × 6000 · 300 DPI";
}
async function exportSheet(){
 const cards=[...sheet.querySelectorAll("canvas")],w=2400,h=Math.ceil(cards.length/4)*2000,c=document.createElement("canvas");c.width=w;c.height=h;
 const ctx=c.getContext("2d");ctx.fillStyle="#1c1b19";ctx.fillRect(0,0,w,h);
 cards.forEach((item,i)=>{const x=(i%4)*600,y=Math.floor(i/4)*2000;ctx.drawImage(item,x+30,y+30,540,900);ctx.fillStyle="#eee";ctx.font="24px monospace";ctx.fillText("SEED "+(currentSeed+i),x+30,y+970);});
 const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.98));download(await setDpi(b,300),"UNBOUND-seed-sheet-300dpi.jpg");
}
try{
 if(!gl)throw new Error("UNBOUND requires WebGL2.");
 renderer=createRenderer(gl);
 $("prev").onclick=()=>{setMode("press");load(Math.max(0,currentSeed-1));};
 $("next").onclick=()=>{setMode("press");load((currentSeed+1)>>>0);};
 $("random").onclick=()=>{setMode("press");load(Math.floor(Math.random()*4294967296));};
 $("seed").addEventListener("change",()=>{setMode("press");load($("seed").value);});
 $("spatial").oninput=()=>{$("spatialOut").value=$("spatial").value;styledPoints();};
 $("tendrils").oninput=()=>{$("tendrilsOut").value=$("tendrils").value;styledPoints();};
 $("ink").oninput=()=>{$("inkValue").textContent=$("ink").value.toUpperCase();styledPoints();};
 $("reset").onclick=()=>{$("spatial").value=0;$("tendrils").value=0;$("spatialOut").value=0;$("tendrilsOut").value=0;$("ink").value="#9ebce8";$("inkValue").textContent="#9EBCE8";styledPoints();};
 $("pressTab").onclick=()=>setMode("press");$("sheetTab").onclick=()=>setMode("sheet");
 $("aboutTab").onclick=()=>alert("UNBOUND\nA generative press for escaped pixels. Each seed is a deterministic spatial organism.");
 $("downloadJpeg").onclick=exportJpeg;
 $("downloadPng").onclick=async()=>{const shot=await exportPNG(gl,renderer,1440,2400);download(shot.blob,"UNBOUND-seed-"+currentSeed+".png");};
 $("sheetJpeg").onclick=exportSheet;
 art.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY};art.setPointerCapture(e.pointerId);});
 art.addEventListener("pointermove",e=>{if(!drag)return;orbit((drag.x-e.clientX)*.008,(e.clientY-drag.y)*.008);drag={x:e.clientX,y:e.clientY};});
 art.addEventListener("lostpointercapture",()=>drag=null);
 load(Number(new URLSearchParams(location.search).get("seed"))||863);
}catch(error){status.textContent=error.message;console.error(error);}
