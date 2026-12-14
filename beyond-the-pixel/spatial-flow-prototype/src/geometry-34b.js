import {rng} from "../../../press/pen.js";
import {add,cross,dot,length,mix,mul,sub,unit} from "../../spatial-particle-prototype/src/math.js";
import {project} from "../../spatial-particle-prototype/src/camera.js";
import {rowsOf} from "../../spatial-particle-prototype/src/interwoven-audit.js";
import {reviewCamera} from "./review.js";
import {auditPath,locate,route,spline} from "./trajectories.js";
import {openingCap} from "./spatial.js";
import {clearRay} from "./density-34a.js";

const views=["front","side","three-quarter"];
const distance=(a,b)=>length(sub(a,b));
const inFrame=([x,y])=>x>26&&x<874&&y>38&&y<1462;

function samples(path,from,to,interval){
  const n=Math.ceil((to-from)/interval);
  return Array.from({length:n+1},(_,i)=>locate(path,from+(to-from)*i/n));
}

export function arcToRevised(path,d){
  if(!path.change)return d;
  const {cut,oldTotal}=path.change;
  return d<=cut?d:cut+(path.total-cut)*(d-cut)/(oldTotal-cut);
}

function emergenceStats(path,scene,index){
  const crossAt=path.audit.openings[0].distance;
  const cameras=views.map(v=>reviewCamera(scene,v));
  return cameras.map(camera=>{
    const stations=[];
    let hidden=false,longest=0,streak=0,first=null;
    for(let d=crossAt+.21;d<=path.total;d+=.023){
      const p=locate(path,d), visible=clearRay(index,camera,p);
      if(!visible){streak=0;hidden=true;}
      else if(hidden&&inFrame(project(p,camera,900,1500))){
        first??={s:d,p,mark:project(p,camera,900,1500).slice(0,2)};
        stations.push(p);
        longest=Math.max(longest,++streak);
      }
    }
    return {first,visibleArc:stations.length*.023,longest:longest*.023,
      end:project(path.points.at(-1),camera,900,1500).slice(0,2)};
  });
}

function quickClear(points,index){
  for(let i=0;i+4<points.length;i+=4){
    if(index.hits(points[i],points[i+4]).length || index.clearance(points[i],.04)<.006)return false;
  }
  return true;
}

// The copied prefix includes the verified opening and neighbouring hidden run.
function exitSearch(old,area,scene,index,cap,chosen,dots){
  const [center,tailCenter,alternate,otherTip]=area,crossing=old.audit.openings[0].distance;
  const side=reviewCamera(scene,"side"),front=reviewCamera(scene,"front"),quarter=reviewCamera(scene,"three-quarter");
  const chance=rng("34b-exit:"+old.id), good=[];
  for(let attempt=0;attempt<760&&good.length<22;attempt++){
    const start=crossing+chance.range(.38,1.11);
    const endIndex=old.distances.findIndex(d=>d>=start);
    const cut=old.distances[endIndex], prefix=old.points.slice(0,endIndex+1), p=prefix.at(-1);
    const tangent=unit(sub(p,locate(old,cut-.033)));
    const lead=add(p,mul(tangent,chance.range(.055,.135)));
    const centerJitter=add(attempt%3===0?alternate:center,[chance.range(-.18,.20),chance.range(-.16,.16),chance.range(-.21,.20)]);
    const tail=add(attempt%3===0?otherTip:tailCenter,[chance.range(-.24,.24),chance.range(-.22,.22),chance.range(-.18,.18)]);
    const steering=add(mix(lead,centerJitter,chance.range(.36,.56)),
      [chance.range(-.17,.19),chance.range(-.18,.23),chance.range(-.15,.27)]);
    const knobs=[lead,steering,centerJitter,tail];
    if(![side,front,quarter].every(c=>inFrame(project(tail,c,900,1500))))continue;
    if(!clearRay(index,side,centerJitter)||!clearRay(index,side,tail))continue;
    const suffix=spline([p,...knobs]);
    if(!quickClear(suffix,index))continue;
    const path={...old,...route(old.id,old.family,[...prefix,...suffix.slice(1)],0,old.gain,old.speed)};
    const audit=auditPath(path,index,cap);
    if(audit.collisions.length||audit.lowerClearance<.009||audit.openings.length!==1||
      distance(audit.openings[0].p,old.audit.openings[0].p)>1e-8)continue;
    const change={kind:"exit",cut,oldTotal:old.total,preservedVertices:prefix.length,
      tangentAgreement:dot(tangent,unit(sub(suffix[1],p)))};
    const stats=emergenceStats({...path,audit},scene,index);
    const oldEnd=old.points.at(-1);
    if(stats[1].longest<.28||stats[0].visibleArc<.61||stats[2].visibleArc<.25)continue;
    const overlap=chosen.some(c=>distance(c.visibility[1].end,stats[1].end)<54||
      distance(c.visibility[1].first.mark,stats[1].first.mark)<17);
    if(overlap)continue;
    const mapped={...path,change};
    const clarity=dots.reduce((sum,d)=>{
      const p=locate(mapped,arcToRevised(mapped,d.s));
      return sum+(inFrame(project(p,side,900,1500)) && clearRay(index,side,p) ? d.alpha : 0);
    },0);
    const score=1.1*Math.min(.9,stats[1].longest)+.42*stats[0].visibleArc+.46*stats[2].visibleArc
      -.23*distance(tail,oldEnd)-.12*Math.abs(path.total-old.total)+clarity*.15;
    good.push({...path,audit,change,visibility:stats,score});
  }
  return good.sort((a,b)=>b.score-a.score)[0];
}

function vertexFrame(rows,row,column,sign,offset){
  const p=rows.get(row)[column],t=unit(sub(rows.get(row+1)[column],rows.get(row-1)[column]));
  const across=unit(sub(rows.get(row)[column+1],rows.get(row)[column-1]));
  const normal=mul(unit(cross(t,across)),sign);
  return {p:add(p,mul(normal,offset)),normal,t,anchor:p,row,column};
}

function shoulderSearch(old,anchors,scene,index,rows){
  const chance=rng("34b-attachment:"+old.id), good=[];
  const [rr,cc,er,ec]=anchors, cameras=views.map(v=>reviewCamera(scene,v));
  const shape=[.25,.43,.61,.77].map(t=>locate(old,t*old.total));
  for(let attempt=0;attempt<230 && good.length<18;attempt++){
    const r=rr+chance.int(-2,2), c=cc+chance.int(-1,1);
    const e=er+chance.int(-2,2), f=ec+chance.int(-1,1);
    const sign=attempt%2===0?1:-1, offset=chance.range(.019,.056);
    const root=vertexFrame(rows,r,c,sign,offset), end=vertexFrame(rows,e,f,sign,offset);
    const depart=mul(root.t,attempt%3===0?-1:1);
    const arrive=mul(end.t,attempt%4===0?1:-1);
    const reach=chance.range(.085,.17);
    const a=add(add(root.p,mul(depart,reach)),mul(root.normal,reach*.19));
    const z=add(add(end.p,mul(arrive,-reach)),mul(end.normal,reach*.19));
    const nearRoot=add(root.p,mul(depart,.034)),nearEnd=add(end.p,mul(arrive,-.034));
    const loft=shape.map((p,i)=>add(mix(p,i<2?a:z,i===0||i===3?.24:.10),
      [chance.range(-.12,.04),chance.range(-.12,.03),chance.range(-.12,.08)]));
    if(attempt%5===0)loft.splice(1,1);
    const points=spline([root.p,nearRoot,a,...loft,z,nearEnd,end.p]);
    if(!quickClear(points,index))continue;
    const path={...old,...route(old.id,old.family,points,0,old.gain,old.speed)};
    const audit=auditPath(path,index,null);
    if(audit.collisions.length || audit.lowerClearance<.009)continue;
    const startClear=index.clearance(root.p),returnClear=index.clearance(end.p);
    const startTangent=dot(unit(sub(points[1],points[0])),root.normal);
    const returnTangent=dot(unit(sub(points.at(-1),points.at(-2))),end.normal);
    if(startClear>.064||returnClear>.064||Math.abs(startTangent)>.10||Math.abs(returnTangent)>.10)continue;
    const near=samples(path,0,path.total,.018).map(p=>({p,clear:index.clearance(p)})).filter(p=>p.clear<.20);
    const visible=cameras.map(cam=>near.filter(({p})=>clearRay(index,cam,p)).length);
    if(visible[0]<8||visible[2]<6||visible[1]<4)continue;
    const score=visible[0]*.35+visible[1]*.25+visible[2]*.40-.9*Math.abs(path.total-old.total);
    const change={kind:"shoulder",cut:0,oldTotal:old.total,root,end,startClear,returnClear,startTangent,returnTangent,
      nearSurfaceStationsVisible:visible};
    good.push({...path,audit,change,score});
  }
  return good.sort((a,b)=>b.score-a.score)[0];
}

export function geometryTest(scene,baseline,flow,agents,dots){
  const index=baseline.index,cap=openingCap(scene), rows=rowsOf(scene.meshes[scene.joint.extensionId]);
  const original=id=>flow.paths.find(p=>p.id===id);
  const plan=[
    ["passage-3",[[-.50,-.23,1.94],[-.82,.08,2.12],[-.24,.01,1.87],[-.76,.25,2.05]]],
    ["passage-6",[[-.36,-.90,1.92],[-.83,-1.12,2.04],[-.29,-1.20,1.88],[-.71,-1.47,2.04]]]
  ];
  const exits=[];
  for(const [id,area] of plan){
    const weights=agents.flatMap((a,i)=>a.path.id===id&&a.s*a.path.total>a.path.audit.openings[0].distance+.19?
      [{s:a.s*a.path.total,alpha:dots[i*10+8]}]:[]);
    const path=exitSearch(original(id),area,scene,index,cap,exits,weights);
    if(!path)throw new Error("No clear side-emergence route for "+id);
    exits.push(path);
  }
  const returns=[["return-1",[11,4,17,2]],["return-4",[15,4,22,3]],["return-6",[19,5,26,3]]]
    .map(([id,anchors])=>{
      const path=shoulderSearch(original(id),anchors,scene,index,rows);
      if(!path)throw new Error("No clear near-surface return for "+id);
      return path;
    });
  const newById=new Map([...exits,...returns].map(p=>[p.id,p]));
  return {exits,returns,newById,paths:flow.paths.map(p=>newById.get(p.id)??p)};
}

export function relocateDots(agents,source,revised){
  const revisedPoints=new Float32Array(source);
  agents.forEach((a,i)=>{
    const p=revised.newById.get(a.path.id);
    if(p)revisedPoints.set(locate(p,arcToRevised(p,a.s*a.path.total)),10*i);
  });
  return revisedPoints;
}
