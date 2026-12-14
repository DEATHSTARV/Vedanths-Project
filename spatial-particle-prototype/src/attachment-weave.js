import { add, clamp, cross, dot, length, mix, mul, smooth, sub, unit } from "./math.js";

const fixedRows = 6;

// 863-specific route through the large opening of the frozen parent. The
// authored locations are world-space waypoints within this one composition.
const passage = [
  { t:.09, p:[1.014,.464,1.102], width:.38, side:[.12,.46,-.88] },
  { t:.19, p:[1.215,.445,1.097], width:.42, side:[.12,.40,-.91] },
  { t:.27, p:[1.272,.216,.961], width:.39, side:[.20,.47,-.86] },
  { t:.40, p:[1.058,-.185,.787], width:.31, side:[.18,.53,-.81] },
  { t:.50, p:[.743,-.385,.748], width:.20, side:[.11,.93,-.34] },
  { t:.59, p:[.538,-.397,.817], width:.109, side:[.1,.98,-.17] },
  { t:.65, p:[.437,-.342,.910], width:.076, side:[.20,.96,-.13] },
  { t:.71, p:[.369,-.191,.800], width:.046, side:[-.69,.35,-.59] },
  { t:.79, p:[.250,-.096,.805], width:.106, side:[-.18,.84,-.51] },
  { t:.87, p:[.054,-.137,.830], width:.218, side:[-.21,.80,-.58] },
  { t:.94, p:[-.179,-.230,.913], width:.263, side:[-.32,.71,-.63] },
  { t:1, p:[-.300,-.386,1.056], width:.215, side:[-.33,.70,-.64] }
];

function value(knots,t,key){
  const slot=knots.findIndex(k=>k.t>=t), i=slot<1?0:slot-1;
  const a=knots[i],b=knots[i+1];
  const w=clamp((t-a.t)/(b.t-a.t));
  if(key!=="p")return key==="width"?a.width+(b.width-a.width)*smooth(0,1,w):mix(a.side,b.side,w);
  const prev=knots[Math.max(0,i-1)], next=knots[Math.min(knots.length-1,i+2)];
  const velocityA=mul(sub(b.p,prev.p),(b.t-a.t)/(b.t-prev.t));
  const velocityB=mul(sub(next.p,a.p),(b.t-a.t)/(next.t-a.t));
  return add(mix(a.p,b.p,smooth(0,1,w)),add(
    mul(velocityA,w*(1-w)*(1-w)),mul(velocityB,-w*w*(1-w))));
}

export function weaveExtension(grid){
  const rows=66, first=grid[fixedRows], pre=grid[fixedRows-1], mid=Math.floor(first.length/2);
  const center=first[mid].p, tangent=unit(sub(center,pre[mid].p));
  const seamSpan=sub(first.at(-1).p,first[0].p);
  const orientation=unit(seamSpan);
  const knots=[{t:0,p:center,width:length(seamSpan)*.5,side:orientation},...passage];
  const result=grid.slice(0,fixedRows+1);

  for(let row=fixedRows+1;row<=rows;row++){
    const t=(row-fixedRows)/(rows-fixedRows);
    result.push(first.map((seedVertex,column)=>{
      const u=column/(first.length-1)*2-1;
      // The shoulders lead at different times. Their offsets also bend in
      // different directions before entering, and fan away after exiting.
      const inThroat=smooth(.44,.62,t)*(1-smooth(.75,.84,t));
      const lag=(.075*u+.044*Math.sin(u*2.55+.27))*
        Math.sin(Math.PI*t)*(1-.91*inThroat);
      const at=clamp(t+lag);
      const point=value(knots,at,"p");
      const flow=at<.12 ? unit(mix(tangent,unit(sub(value(knots,at+.002,"p"),value(knots,Math.max(0,at-.002),"p"))),
        smooth(0,.11,at))) : unit(sub(value(knots,Math.min(1,at+.002),"p"),value(knots,at-.002,"p")));
      const guide=value(knots,at,"side");
      const side=unit(sub(guide,mul(flow,dot(guide,flow))));
      const normal=unit(cross(flow,side));
      const width=value(knots,at,"width")*(1 - .43 * Math.max(0,-u)**1.3 * smooth(.86,.97,t));
      const initial=smooth(.0,.105,t);
      const front=smooth(.04,.19,t)*(1-smooth(.38,.57,t));
      const exit=smooth(.80,.99,t);
      const lobe=.092*Math.sin(u*2.85+.38)*front + exit*(.054*u+.081*Math.sin(u*2.4+.33));
      const seat=add(point,add(mul(side,u*width),mul(normal,lobe)));
      const continuation=add(seedVertex.p,mul(sub(seedVertex.p,pre[column].p),t*12));
      return { ...seedVertex,p:mix(continuation,seat,initial),key:"weave:"+row+":"+column,uv:[u,t] };
    }));
  }
  return result;
}
