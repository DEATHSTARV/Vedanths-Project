import { rng, noise2D } from "../../press/pen.js";

const clamp = (value,low,high) => Math.max(low,Math.min(high,value));

export function compose(seed,aspect){
  const random=rng("phase3:composition:"+seed);
  const noise=noise2D("phase3:currents:"+seed);
  const lean=random.range(-.85,.85), fold=random.range(.4,1.3);
  const bearing=random.range(-Math.PI,Math.PI);
  const drift=[Math.cos(bearing)*.19,Math.sin(bearing)*.19];
  const offset=[random.range(8,150),random.range(8,150)];
  const founderCount=random.int(4,6), founders=[];
  const colonies=[];
  const current=(x,y)=>{
    const angle=6.6*(noise(x*2.6+offset[0],y*2.8+offset[1])-.5)+bearing*.55;
    return [Math.cos(angle),Math.sin(angle)];
  };

  // Founder locations are sampled through a seeded field. Distance discourages
  // identical clusters, while uneven field values leave some regions empty.
  for(let i=0;i<founderCount;i++){
    let best, score=-Infinity;
    for(let j=0;j<27;j++){
      const x=random.range(.05,.95), y=random.range(.045,.955);
      const spacing=founders.reduce((nearest,f)=>Math.min(nearest,Math.hypot((x-f.x)*aspect,y-f.y)),1);
      const field=noise(x*2.3+offset[0],y*2.3+offset[1]);
      const rank=Math.min(spacing,.31)*random.range(.75,1.25)+field*.14;
      if(rank>score){score=rank;best={x,y};}
    }
    const [u,v]=current(best.x,best.y);
    const angle=Math.atan2(v+lean*.45,u);
    const region={...best,length:random.range(.115,.245),radius:random.range(.054,.128),
      angle,weight:random.range(.58,1.2),spin:random.range(.58,1.85)*random.pick([-1,1])};
    founders.push(region);
    colonies.push(region);
  }
  // Budding populations grow between neighbours or travel into nearby space.
  // No connections are drawn. Their overlapping concentrations make the joins.
  const total=random.int(9,12);
  while(colonies.length<total){
    const parent=random.pick(colonies);
    const neighbour=founders.filter(region=>region!==parent).sort((a,b)=>
      Math.hypot((a.x-parent.x)*aspect,a.y-parent.y)-Math.hypot((b.x-parent.x)*aspect,b.y-parent.y))[0];
    const [u,v]=current(parent.x,parent.y);
    const join=random.random()<fold*.54, side=random.pick([-1,1]);
    const reach=random.range(.055,.165);
    const dx=join ? (neighbour.x-parent.x)*random.range(.31,.66) : u*reach/aspect;
    const dy=join ? (neighbour.y-parent.y)*random.range(.31,.66) : v*reach;
    const x=clamp(parent.x+dx-v*side*reach*.39/aspect,.015,.985);
    const y=clamp(parent.y+dy+u*side*reach*.39,.015,.985);
    colonies.push({x,y,length:random.range(.095,.21),radius:random.range(.036,.093),
      angle:Math.atan2(dy,dx*aspect)+random.range(-.74,.74),
      weight:random.range(.35,.88),spin:parent.spin*random.range(-1.02,.84)});
  }
  const regions=colonies.slice();
  while(regions.length<12) regions.push({x:.5,y:.5,length:.1,radius:.05,angle:0,weight:0,spin:0});
  const voids=[];
  for(let i=0;i<3;i++){
    let candidate, score=-Infinity;
    for(let j=0;j<25;j++){
      const x=random.range(.10,.90), y=random.range(.09,.91);
      const closest=colonies.reduce((d,f)=>Math.min(d,Math.hypot((x-f.x)*aspect,y-f.y)),1);
      const spacing=voids.reduce((d,v)=>Math.min(d,Math.hypot((x-v[0])*aspect,y-v[1])),1);
      const edgeFit=1-Math.min(1,Math.abs(closest-.100)/.12);
      const rank=edgeFit+Math.min(spacing,.27)*2.1+random.random()*.27;
      if(rank>score){score=rank;candidate=[x,y,random.range(.052,.124)];}
    }
    voids.push(candidate);
  }
  return {name:"Seed "+seed,regions,voids,aspect,drift,offset};
}
