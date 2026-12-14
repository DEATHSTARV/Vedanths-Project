import { rng, noise2D } from "../../press/pen.js";

const clamp = (n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const smooth = (a,b,n)=>{
  const t=clamp((n-a)/(b-a));
  return t*t*(3-2*t);
};

export function compose(seed,aspect){
  const chance=rng("phase5:current:"+seed);
  const pose=rng("phase5:page-flow:"+seed);
  const lean=chance.range(-.89,.89);
  const phase=chance.range(-Math.PI,Math.PI);
  const amplitude=chance.range(.036,.246), frequency=chance.range(2.35,7.6);
  const phaseTwo=chance.range(-Math.PI,Math.PI);
  const offset=chance.range(-.11,.11);
  const turnAt=chance.range(.26,.78), change=chance.range(-.16,.16);
  const axis=s=>aspect*clamp(.5+offset+lean*(s-.5)+
    amplitude*Math.sin(s*frequency+phase)+change*(smooth(turnAt-.23,turnAt+.23,s)-.5)+
    .056*Math.sin(s*11.2+phaseTwo),.15,.85);
  const widthAt=s=>chanceWidth*(.90+.32*Math.sin(s*9.3+phaseTwo)+
    .24*Math.sin(s*15.1+phase));
  const chanceWidth=chance.range(.097,.168);
  const sign=chance.pick([-1,1]);
  const ports=[{s:.045,q:0,radius:widthAt(.045)*.90,amount:1}];
  const split=chance.random();
  if(split>.24) ports.push({s:chance.range(.04,.23),q:sign*chance.range(.070,.165),
    radius:chance.range(.027,.072),amount:chance.range(.43,.76)});
  if(split<.21||split>.65) ports.push({s:chance.range(.35,.62),q:-sign*chance.range(.095,.178),
    radius:chance.range(.027,.065),amount:chance.range(.39,.66)});
  const voids=[];
  const count=chance.int(1,3);
  for(let i=0;i<count;i++){
    const y=.23+i*.19+chance.range(-.044,.065);
    const x=axis(y)+sign*(i%2===0?1:-1)*chance.range(.044,.094);
    if(x>.055&&x<aspect-.055&&y>.075&&y<.945){
      voids.push({x,y,radius:chance.range(.025,.066),shape:chance.range(.75,1.26)});
    }
  }
  const pockets=Array.from({length:chance.int(3,6)},()=>{
    const y=chance.range(.09,.94),x=axis(y)+chance.range(-.082,.082);
    return {x,y,radius:chance.range(.030,.077),energy:chance.range(.42,.91)};
  });
  const releases=Array.from({length:chance.int(2,4)},()=>({
    at:chance.range(.22,.77),side:chance.pick([-1,1]),duration:chance.range(.046,.102),
    force:chance.range(.29,.75)
  }));
  return {seed,aspect,name:"Seed "+seed,axis,widthAt,ports,voids,pockets,releases,
    angle:pose.range(-.64,.64),reach:pose.range(.85,1.14),lift:pose.range(-.045,.043),
    topFade:pose.range(.02,.105),bottomFade:pose.range(.016,.095)};
}

function remap(plan,density,velocity,w,h){
  const output=new Float32Array(density.length),flow=new Float32Array(velocity.length);
  const {aspect,angle,reach,lift,topFade,bottomFade}=plan;
  const c=Math.cos(angle),s=Math.sin(angle);
  const blend=(data,at,dx,dy,u,v,k)=>
    (data[at+k]*(1-u)+data[at+dx+k]*u)*(1-v)+
    (data[at+dy+k]*(1-u)+data[at+dx+dy+k]*u)*v;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const px=((x+.5)/w-.5)*aspect,py=(y+.5)/h-.5-lift;
    const a=(c*px+s*py)/aspect+.5,b=(-s*px+c*py)/reach+.5;
    const target=(y*w+x)*4;
    if(a<=0||a>=1||b<=0||b>=1){output[target+3]=1;continue;}
    const gx=clamp(a*w-.5,0,w-1),gy=clamp(b*h-.5,0,h-1);
    const gx0=Math.floor(gx),gy0=Math.floor(gy);
    const at=(gy0*w+gx0)*4,dx=gx0+1<w?4:0,dy=gy0+1<h?w*4:0;
    const u=gx-gx0,v=gy-gy0;
    const end=smooth(.0,bottomFade,b)*(1-smooth(1-topFade,1,b));
    for(let k=0;k<4;k++)output[target+k]=blend(density,at,dx,dy,u,v,k)*(k===3?1:end);
    const ox=blend(velocity,at,dx,dy,u,v,0)*aspect;
    const oy=blend(velocity,at,dx,dy,u,v,1)*reach;
    flow[target]=(c*ox-s*oy)/aspect;
    flow[target+1]=s*ox+c*oy;
  }
  return {width:w,height:h,density:output,velocity:flow};
}

export function createFields(){
  return function bake(plan,resolution){
    const h=resolution,w=Math.round(resolution*plan.aspect),n=w*h;
    const {aspect,axis,widthAt,ports,pockets,voids,releases}=plan;
    const noise=noise2D("phase5:material:"+plan.seed);
    const velocity=new Float32Array(n*4),density=new Float32Array(n*4);
    const vx=new Float32Array(n),vy=new Float32Array(n);
    const mask=new Float32Array(n),source=new Float32Array(n),grain=new Float32Array(n),focus=new Float32Array(n);
    const residence=new Float32Array(n);
    const memory=new Float32Array(n);
    const carried=new Float32Array(n);
    let front=new Float32Array(w), next=new Float32Array(w);
    const metricX=aspect/w,metricY=1/h;
    for(let row=0;row<h;row++) for(let col=0;col<w;col++){
      const i=row*w+col,a=(col+.5)*metricX,b=(row+.5)*metricY;
      const center=axis(b),cross=a-center;
      const derivative=(axis(b+.003)-axis(b-.003))/.006;
      const swelling=(widthAt(b+.004)-widthAt(b-.004))/.008/widthAt(b);
      const gate=Math.sin(b*10.1+plan.seed*.31);
      const potentialX=a*5.8+37.11,potentialY=b*5.8+15.71;
      const curlX=noise(potentialX,potentialY+.14)-noise(potentialX,potentialY-.14);
      const curlY=noise(potentialX-.14,potentialY)-noise(potentialX+.14,potentialY);
      const v=.71+.18*gate+curlY*.54;
      let downstream=v;
      let u=derivative*v+cross*clamp(swelling*.76-1.52,-4.1,2.4)+curlX*.63;
      for(const release of releases){
        const along=(b-release.at)/release.duration;
        const across=(cross*release.side-widthAt(b)*.58)/.064;
        const strength=release.force*Math.exp(-along*along-across*across);
        u+=release.side*strength;
        downstream-=strength*.19;
      }
      u+=(1-smooth(.018,.071,a))*.86-smooth(aspect-.071,aspect-.018,a)*.86;
      let clearance=1;
      const warp=noise(a*18+21,b*19+44)-.5;
      for(const void_ of voids){
        const ox=a-void_.x,oy=(b-void_.y)*void_.shape;
        const r=Math.hypot(ox,oy)+.0001;
        clearance*=smooth(void_.radius*.31,void_.radius*.85,r+warp*.021);
        const repel=(1-smooth(void_.radius*.37,void_.radius*1.20,r))*.39;
        u+=ox/r*repel;downstream+=oy/r*repel;
      }
      vx[i]=u;vy[i]=Math.max(.37,downstream);mask[i]=clearance;
      residence[i]=Math.exp(-Math.pow(cross/(widthAt(b)*1.27+.014),2));
      let feed=0;
      for(const port of ports){
        const p=(b-port.s)/.053,q=(cross-port.q)/port.radius;
        feed=Math.max(feed,port.amount*Math.exp(-p*p-q*q*1.09));
      }
      source[i]=feed*clearance;
      const bent=b+curlX*.14;
      const n0=noise(a*14.7+74,bent*18.2+29);
      const n1=noise(a*41+14,b*43+71);
      grain[i]=clamp(n0*.68+n1*.32);
      let light=0;
      for(const pocket of pockets){
        const r=Math.hypot(a-pocket.x,b-pocket.y)/pocket.radius;
        light=Math.max(light,pocket.energy*Math.exp(-r*r));
      }
      focus[i]=light;
    }
    // Advance the material front downstream one grid row at a time. A
    // forward split conserves the material on bends; passing shoulders
    // deposit slower memory and pull later arriving material sideways.
    for(let row=0;row<h;row++){
      const offset=row*w;
      next.fill(0);
      if(row>0){
        for(let col=0;col<w;col++){
          const i=offset-w+col;
          const left=Math.max(offset-w,i-2), right=Math.min(offset-1,i+2);
          const pull=clamp((memory[right]-memory[left])*1.7,-.18,.18);
          const step=(vx[i]+pull)/vy[i]*metricY/metricX;
          const destination=clamp(col+clamp(step,-3.0,3.0),0,w-1.001);
          const k=Math.floor(destination),f=destination-k;
          next[k]+=front[col]*(1-f);
          next[k+1]+=front[col]*f;
        }
      }
      for(let col=0;col<w;col++){
        const i=offset+col;
        const l=Math.max(0,col-1),r=Math.min(w-1,col+1);
        const ll=Math.max(0,col-2),rr=Math.min(w-1,col+2);
        const mixWeight=.09+.09*grain[i];
        const local=(next[l]+next[r])*mixWeight+(next[ll]+next[rr])*.095+
          next[col]*(.81-2*mixWeight);
        const feed=source[i]*(row===0?.55:.042);
        const densityLoss=.992-.010*(1-residence[i]);
        const permitted=.89+.11*mask[i];
        carried[i]=Math.min(1.45,(local*densityLoss+feed)*permitted);
      }
      // Pass a broader shoulder around pinches without creating material
      // in empty regions. Lost material is replenished only where flow arrived.
      let total=0;
      for(let col=0;col<w;col++) total+=carried[offset+col];
      const desired=widthAt((row+.5)/h)/metricX*1.19;
      const compensation=clamp(desired/Math.max(total,1),.88,1.16);
      for(let col=0;col<w;col++){
        const i=offset+col;
        const below=row>0?memory[i-w]:0;
        const arrived=carried[i];
        front[col]=Math.min(1.39,arrived*compensation);
        memory[i]=(.38*below+.62*clamp(arrived))*mask[i];
      }
    }
    for(let i=0;i<n;i++){
      const accumulated=clamp(memory[i]*.70+carried[i]*.74);
      const patch=.23+.98*smooth(.23,.77,grain[i]);
      const continuity=smooth(.043,.38,accumulated);
      const body=clamp(accumulated*patch*(.61+.39*continuity)+
        focus[i]*.22*smooth(.074,.29,accumulated))*mask[i];
      const entry=i*4;
      density[entry]=body;
      density[entry+1]=clamp(body*(.43+.40*grain[i])+.43*focus[i]*smooth(.20,.62,body));
      density[entry+2]=smooth(.040,.26,body)*(1-smooth(.30,.66,body))*mask[i];
      density[entry+3]=mask[i];
      velocity[entry]=vx[i]/aspect;
      velocity[entry+1]=vy[i];
    }
    return remap(plan,density,velocity,w,h);
  };
}
