import { length, mix, sub } from "../../spatial-particle-prototype/src/math.js";

const step=.041, origin=[-.42,-.73,.50], shape=[39,29,22];
const [nx,ny,nz]=shape;
const dist=(a,b)=>length(sub(a,b));
const number=(x,y,z)=>x+nx*(y+ny*z);
const grid=id=>[id%nx,Math.floor(id/nx)%ny,Math.floor(id/(nx*ny))];
const xyz=id=>grid(id).map((n,i)=>origin[i]+n*step);
const moves=[];
for(let z=-1;z<=1;z++)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
  if(x||y||z)moves.push([x,y,z,step*Math.hypot(x,y,z)]);
}
const within=(x,y,z)=>x>=0&&x<nx&&y>=0&&y<ny&&z>=0&&z<nz;

function queue(){
  const heap=[];
  return {
    insert(key,priority){
      let i=heap.length;
      heap.push([key,priority]);
      while(i>0){
        const p=(i-1)>>1;
        if(heap[p][1]<=priority)break;
        heap[i]=heap[p];i=p;
      }
      heap[i]=[key,priority];
    },
    take(){
      const [key]=heap[0], last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1<heap.length){
          let next=i*2+1;
          if(next+1<heap.length&&heap[next+1][1]<heap[next][1])next++;
          if(last[1]<=heap[next][1])break;
          heap[i]=heap[next];i=next;
        }
        heap[i]=last;
      }
      return key;
    },
    get size(){return heap.length;}
  };
}

export function corridorRouter(index, cap){
  const nodeCount=nx*ny*nz, clearance=new Float32Array(nodeCount);clearance.fill(-1);
  const at=id=>{
    if(clearance[id]<0)clearance[id]=index.clearance(xyz(id),.10);
    return clearance[id];
  };
  const check=(a,b,margin=.012)=>{
    const n=Math.ceil(dist(a,b)/.018);
    for(let i=0;i<=n;i++)if(index.clearance(mix(a,b,i/n),.13)<margin)return false;
    return !index.hits(a,b).length && !cap(a,b).length;
  };
  const neighbors=(p)=>{
    const [x,y,z]=p.map((v,i)=>Math.round((v-origin[i])/step)), options=[];
    for(let dz=-2;dz<=2;dz++)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      if(!within(x+dx,y+dy,z+dz))continue;
      const id=number(x+dx,y+dy,z+dz), q=xyz(id);
      if(at(id)>.020&&dist(q,p)<.107&&check(p,q,.008))options.push(id);
    }
    return options;
  };
  return (start,end)=>{
    if(check(start,end))return [start,end];
    const startIds=neighbors(start), exits=new Set(neighbors(end));
    if(!startIds.length||!exits.size)return null;
    const heap=queue(), score=new Float32Array(nodeCount), parent=new Int32Array(nodeCount);
    const done=new Uint8Array(nodeCount);
    score.fill(Infinity);parent.fill(-1);
    for(const id of startIds){
      score[id]=dist(start,xyz(id));heap.insert(id,score[id]+dist(xyz(id),end));
    }
    let visited=0;
    while(heap.size&&visited++<4500){
      const id=heap.take();
      if(done[id])continue;
      done[id]=1;
      if(exits.has(id)){
        const knots=[end];
        for(let k=id;k>=0;k=parent[k])knots.push(xyz(k));
        knots.push(start);knots.reverse();
        const simple=[start];
        for(let i=0;i<knots.length-1;){
          let next=knots.length-1;
          while(next>i+1&&!check(knots[i],knots[next],.020))next--;
          simple.push(knots[next]);i=next;
        }
        return simple;
      }
      const [x,y,z]=grid(id), point=xyz(id);
      for(const [dx,dy,dz,m] of moves){
        if(!within(x+dx,y+dy,z+dz))continue;
        const next=number(x+dx,y+dy,z+dz);
        if(done[next]||at(next)<.018)continue;
        const cost=score[id]+m*(1+.5*Math.max(0,.055-at(next))/.055);
        if(cost>=score[next])continue;
        const p=xyz(next);
        if((Math.min(at(id),at(next))<m*.5+.012&&!check(point,p)) || cap(point,p).length)continue;
        parent[next]=id;score[next]=cost;heap.insert(next,cost+dist(p,end));
      }
    }
    return null;
  };
}
