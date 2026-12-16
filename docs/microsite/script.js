const meter=document.getElementById("scrollMeter");
const update=()=>{const max=document.documentElement.scrollHeight-innerHeight;meter.style.width=(max>0?scrollY/max*100:0)+"%"};
addEventListener("scroll",update,{passive:true});update();
// Quiet, seeded particle field: scroll moves the camera through a fixed galaxy of points.
// This is an editorial atmosphere only; it never modifies the generator or its artwork.
const canvas=document.getElementById("cosmos"),ctx=canvas.getContext("2d");
let width=0,height=0,dpr=1,particles=[];
let state=863;const random=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296};
function resize(){dpr=Math.min(devicePixelRatio||1,2);width=innerWidth;height=innerHeight;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);particles=Array.from({length:Math.min(850,Math.round(width*height/1900))},()=>({x:random()*width,y:random()*height,z:.15+random()*.85,r:.35+random()*1.05,phase:random()*6.28}));draw()}
function draw(){ctx.clearRect(0,0,width,height);const scroll=document.documentElement.scrollHeight>height?scrollY/(document.documentElement.scrollHeight-height):0;for(const p of particles){const drift=scroll*(height*.72)*p.z;let y=(p.y-drift)%(height+30);if(y< -15)y+=height+30;const pulse=.55+.25*Math.sin(p.phase+scroll*7);ctx.beginPath();ctx.arc(p.x,y,p.r,0,Math.PI*2);ctx.fillStyle="rgba(220,230,245,"+(pulse*p.z*.42)+")";ctx.fill()}}
addEventListener("scroll",draw,{passive:true});addEventListener("resize",resize);resize();
// Each stage image opens at full resolution instead of being trapped in a thumbnail.
document.querySelectorAll(".stage-row figure img,.final-art img").forEach(img=>{img.tabIndex=0;img.setAttribute("role","button");img.setAttribute("aria-label","Open image at full size");img.addEventListener("click",()=>openImage(img));img.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openImage(img)}})});
function openImage(img){let box=document.querySelector(".lightbox");if(!box){box=document.createElement("div");box.className="lightbox";box.innerHTML='<button class="lightbox-close" aria-label="Close">CLOSE ×</button><img alt="">';document.body.append(box);box.addEventListener("click",()=>box.classList.remove("open"));box.querySelector("img").addEventListener("click",e=>e.stopPropagation());box.querySelector("button").addEventListener("click",()=>box.classList.remove("open"));addEventListener("keydown",e=>{if(e.key==="Escape")box.classList.remove("open")})}const full=box.querySelector("img");full.src=img.src;full.alt=img.alt;box.classList.add("open")}
