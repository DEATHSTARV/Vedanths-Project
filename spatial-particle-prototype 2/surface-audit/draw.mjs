import { writeFileSync } from "node:fs";
import { add, dot, mix, mul, sub, unit, cross, length } from "../src/math.js";
import { cameraFor, pose, project } from "../src/camera.js";
import { category } from "./measure.mjs";

const colors={flat:[40,63,92],bend:[42,174,198],crease:[255,154,67]};
const ink=[221,234,247], light=[157,188,209], paper=[15,24,36], panelInk=[9,15,23];
const n=x=>x.toFixed(2);
const rgb=c=>c.map(x=>n(x/255)).join(" ");

function pdf(width,height,path,render) {
  const ops=[`1 0 0 -1 0 ${height} cm`];
  const painter={
    rect(x,y,w,h,fill) { ops.push(`${rgb(fill)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`); },
    text(x,y,text,size=15,fill=ink,bold=false) {
      const label=Buffer.from(text.replaceAll("°","\xb0"),"latin1").toString("hex");
      ops.push(`${rgb(fill)} rg BT /${bold?"F2":"F1"} ${size} Tf 1 0 0 -1 ${n(x)} ${n(y)} Tm <${label}> Tj ET`);
    },
    poly(points,fill,stroke,width=.65) {
      if(points.length<2)return;
      const lines=points.map(([x,y],i)=>`${n(x)} ${n(y)} ${i?"l":"m"}`).join(" ");
      ops.push(`${fill?rgb(fill)+" rg ":""}${stroke?rgb(stroke)+" RG "+width+" w ":""}${lines} ${fill?"h "+(stroke?"B":"f"):"S"}`);
    },
    start(x,y,w,h) { ops.push(`q 1 0 0 1 ${x} ${y} cm 0 0 ${w} ${h} re W n`); },
    end() { ops.push("Q"); }
  };
  painter.rect(0,0,width,height,paper);
  render(painter);
  const stream=ops.join("\n");
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
  ];
  let content="%PDF-1.4\n";
  const positions=[];
  for(const [i,obj] of objects.entries()){
    positions.push(Buffer.byteLength(content)); content+=`${i+1} 0 obj\n${obj}\nendobj\n`;
  }
  const xref=Buffer.byteLength(content);
  content+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  for(const offset of positions)content+=`${String(offset).padStart(10,"0")} 00000 n \n`;
  content+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  writeFileSync(path,content);
}

function meshPanel(draw,records,camera,x,y,w,h,mode,label,highlight){
  draw.text(x,y-10,label,16,ink,true);
  draw.start(x,y,w,h);
  draw.rect(0,0,w,h,panelInk);
  const projector=p=>project(p,camera,w,h);
  const items=records.flatMap(item=>item.mesh.faces.map(face=>({
    item,face,p:projector(face.center),vertices:face.vertices.map(v=>projector(v.p))
  }))).filter(row=>row.p&&row.vertices.every(Boolean)).sort((a,b)=>b.p[2]-a.p[2]);
  for(const {item,face,vertices} of items){
    const tilt=.56+.44*Math.abs(dot(face.normal,camera.direction));
    const color=mode==="normals" ? face.normal.map(v=>114+103*v) :
      colors[category(item.measure.get(face).rate)].map(v=>v*tilt);
    draw.poly(vertices,color,color,.4);
  }
  for(const item of records) if (highlight.includes(item.mesh.patch.id)){
    for(const edge of item.mesh.boundaries){
      const points=edge.map(projector);
      if(points.every(Boolean))draw.poly(points,null,item.mesh.patch.id===highlight[0]?[133,185,225]:[222,227,181],.55);
    }
  }
  draw.end();
}

function areaLegend(draw,x,y){
  for(const [i,[name,label]] of [["flat","Flat <0.8"],["bend","Broad bend 0.8-4.5"],["crease","Tight crease >=4.5"]].entries()){
    draw.rect(x+i*195,y-10,22,11,colors[name]);
    draw.text(x+30+i*195,y,label,14,light);
  }
  draw.text(x+587,y,"Normal rotation per model unit (rad/unit)",14,light);
}

const close=(scene,target,yaw,distance,elevation)=>{
  const camera=cameraFor({...scene,plan:{...scene.plan,focus:target}},yaw,elevation,"detail");
  return {...camera,distance,eye:add(target,mul(camera.direction,distance))};
};

function weightedCenter(mesh){
  const area=mesh.faces.reduce((sum,f)=>sum+f.area,0);
  return mul(mesh.faces.reduce((sum,f)=>add(sum,mul(f.center,f.area)),[0,0,0]),1/area);
}

const pct=value=>(100*value).toFixed(1)+"%";
export function drawScene(scene,records,pair,depth,version,path,common=scene){
  const full=["front","side","three-quarter","rear"];
  const closePair=pair.map(id=>records[id]), target=mix(weightedCenter(closePair[0].mesh),weightedCenter(closePair[1].mesh),.58);
  const profileDistance=scene.joint?3.9:Math.max(2.15,length(sub(scene.high,scene.low))*.65);
  pdf(1250,1168,path,draw=>{
    draw.text(22,38,"Seed "+scene.plan.seed+" | "+version+" | normal and curvature audit",25,ink,true);
    areaLegend(draw,22,69);
    draw.text(22,94,"Full mesh in four views. Pair outlines mark the reference parent and related upper or secondary surface.",15,light);
    for(const [i,view] of full.entries()){
      const x=22+i*303;
      meshPanel(draw,records,pose(common,view),x,130,286,442,"curve",view,pair);
      const d=depth[view];
      draw.text(x,591,"Pair overlap "+pct(d.extensionOverlap)+" of child projection",13,light);
      draw.text(x,610,d.sharedPixels?"Child in front "+pct(d.extensionNearerInOverlap)+" of shared pixels":"No shared projected pixels",13,light);
    }
    draw.text(22,643,"Surface pair close views | Parent "+(pair[0]+1)+" / related surface "+(pair[1]+1),17,ink,true);
    const focus=scene.joint?mix(scene.joint.center,scene.joint.tip,.35):target;
    const views=[
      [Math.PI/2,.07,"curve","Side profile"],
      [scene.plan.azimuth+.56,.14,"curve","Three-quarter profile"],
      [-1.16,.34,"normals","Normals (XYZ mapped to RGB)"],
      [Math.PI,.09,"curve","Rear profile"]
    ];
    for(const [i,[yaw,elev,mode,label]] of views.entries())meshPanel(draw,closePair,
      close(scene,focus,yaw,profileDistance,elev),22+i*303,682,286,440,mode,label,pair);
    draw.text(22,1150,"Curvature is measured within each surface. The pale outlines show boundaries and apertures.",14,light);
  });
}

const depthU=v=>v.key.startsWith("extension:")?v.uv[0]:null;
const depthT=v=>v.key.startsWith("extension:")?v.uv[1]:0;

export function drawProfiles(before,after,oldRecord,newRecord,path){
  const shape=record=>{
    const values=new Map();
    for(const face of record.mesh.faces)for(const v of face.vertices){
      if(!v.key.startsWith("extension:"))continue;
      const [,row,column]=v.key.split(":").map(Number);
      if(!values.has(column))values.set(column,new Map());
      values.get(column).set(row,v.p);
    }
    return values;
  };
  const a=shape(oldRecord), b=shape(newRecord);
  const frameX=unit(sub(b.get(5).get(16),b.get(5).get(2)));
  const side=unit(sub(b.get(8).get(9),b.get(2).get(9)));
  const frameY=unit(cross(frameX,side));
  const origin=after.joint.center;
  const coordinate=p=>[dot(sub(p,origin),frameX),dot(sub(p,origin),frameY)];
  const range=[...a.values(),...b.values()].flatMap(col=>[...col.values()].map(coordinate));
  const limits=[0,1].map(axis=>[Math.min(...range.map(p=>p[axis])),Math.max(...range.map(p=>p[axis]))]);
  const laneColors=[[99,205,255],[255,172,96],[209,240,147]];
  pdf(1250,905,path,draw=>{
    draw.text(22,37,"Seed 863 | Where the fold propagates",25,ink,true);
    areaLegend(draw,22,67);
    draw.text(22,95,"Surface-coordinate maps include hidden faces. Profiles are matched projections of actual mesh vertices.",15,light);
    for(const [i,[record,model]] of [[oldRecord,a],[newRecord,b]].entries()){
      const y=145+i*357,w=578,h=287;
      const label=i?"After":"Before";
      draw.text(22,y-13,label+" | Extension curvature in material coordinates",17,ink,true);
      draw.start(22,y,w,h);
      draw.rect(0,0,w,h,panelInk);
      const plot=(vertex,face)=>{
        let u=depthU(vertex);
        if(u===null){
          const j=face.vertices.find(v=>depthU(v)!==null);
          u=j?.key.endsWith(":0")?-1:(j?.uv[0]??0);
          const neighbor=face.vertices.find(v=>depthU(v)!==null&&v!==j);
          if(neighbor)u=(u+neighbor.uv[0])*.5;
        }
        return [29+(u+1)*.5*(w-58), h-30-depthT(vertex)*(h-52)];
      };
      for(const face of record.mesh.faces){
        if(face.vertices.some(v=>depthU(v)===null))continue;
        const color=colors[category(record.measure.get(face).rate)];
        draw.poly(face.vertices.map(v=>plot(v,face)),color,color,.35);
      }
      draw.poly([[29,h-30],[w-29,h-30]],null,[158,193,216],1.1);
      draw.text(33,h-9,"Weld",13,light); draw.text(33,18,"Free edge",13,light);
      for(let quarter=1;quarter<4;quarter++){
        const yy=h-30-quarter/4*(h-52);
        draw.poly([[28,yy],[w-28,yy]],null,[102,130,148],.6);
        draw.text(w-26,yy+4,quarter*25+"%",11,light);
      }
      draw.end();
      draw.text(632,y-13,label+" | Longitudinal profiles, matching scale",17,ink,true);
      draw.start(632,y,w,h); draw.rect(0,0,w,h,panelInk);
      const pr=p=>{ const [x,y]=coordinate(p);
        const scale=Math.min((w-82)/(limits[0][1]-limits[0][0]),(h-62)/(limits[1][1]-limits[1][0]));
        return [40+(x-limits[0][0])*scale,h-32-(y-limits[1][0])*scale];
      };
      for(const [k,column] of [2,5,7].entries()){
        const points=[...model.get(column).entries()].sort((a,b)=>a[0]-b[0]);
        draw.poly(points.map(([,p])=>pr(p)),null,laneColors[k],2.3);
        for(const [row,p] of points) if([1,7,14,21,28].includes(row)){
          const [x,y]=pr(p); draw.rect(x-1.6,y-1.6,3.2,3.2,laneColors[k]);
        }
      }
      draw.text(15,h-10,"Dots mark the first row, quarter points, and the free edge.",13,light);
      draw.end();
    }
    draw.text(22,875,"The tiny strip directly on the welded edge is omitted from the UV map. Shared-edge normals are reported separately.",14,light);
  });
}

export function drawSurfaceAtlas(parent,extension,path){
  pdf(1250,785,path,draw=>{
    draw.text(22,38,"Seed 863 | Whole-surface atlas",25,ink,true);
    areaLegend(draw,22,70);
    draw.text(22,94,"Material-space views show each triangle, including regions hidden by overlapping surfaces in the camera views.",15,light);
    const columns=[
      [parent,"curvature","Parent curvature"],
      [parent,"normals","Parent normal directions"],
      [extension,"curvature","Extension curvature"],
      [extension,"normals","Extension normal directions"]
    ];
    const w=289,h=506;
    for(const [i,[record,mode,label]] of columns.entries()){
      const x=22+i*303,y=143;
      draw.text(x,y-12,label,16,ink,true);
      draw.start(x,y,w,h);
      draw.rect(0,0,w,h,panelInk);
      const parentPatch=record===parent;
      const plot=(u,v)=>parentPatch ? [(u+1.25)/2.5*w,(1.30-v)/2.60*h] :
        [22+(u+1)*.5*(w-44),h-32-v*(h-60)];
      for(const face of record.mesh.faces){
        if(!parentPatch&&face.vertices.some(v=>depthU(v)===null))continue;
        const color=mode==="normals"?face.normal.map(v=>114+103*v):colors[category(record.measure.get(face).rate)];
        draw.poly(face.vertices.map(v=>plot(...v.uv)),color,color,.35);
      }
      if(!parentPatch){
        draw.poly([[22,h-32],[w-22,h-32]],null,[149,177,191],1);
        draw.text(22,h-11,"Weld",12,light);
        draw.text(22,19,"Free edge",12,light);
      }
      draw.end();
    }
    draw.text(22,697,"Normal colour encodes X, Y and Z as red, green and blue. Hue changes indicate how the surface turns in space.",15,light);
    draw.text(22,725,"The parent is identical before and after. Its openings remain unmeshed.",15,light);
    draw.text(22,754,"The first extension row uses inherited parent coordinates and is omitted from these material-space panels.",15,light);
  });
}
