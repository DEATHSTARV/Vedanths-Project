import { bindTarget, program } from "../../pixel-prototype/gl.js";

// High-contrast monochrome particle renderer. The spatial-flow coordinates,
// mesh, seeds and camera model are unchanged.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
uniform vec3 eye, side, up, direction;
uniform float focal, height, distance, isolation;
uniform int view;
out vec3 ink;
out float opacity;
out float softness;
void main(){
  vec3 q=position-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/.56, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);
  float scale=clamp(distance/max(.14,z),.42,2.55);
  float depth=clamp((z-.35)/8.0,0.0,1.0);
  float facing=.72+.28*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float signal=clamp(material.y*facing,0.0,1.0);
  vec3 iceBlue=vec3(.48,.66,.94);
  vec3 coldWhite=vec3(.96,.98,1.0);
  ink=mix(iceBlue,coldWhite,smoothstep(.24,.78,signal));
  float forward=clamp(1.12+(distance-z)*.16,.62,1.28);
  opacity=material.z*(.76+.52*signal)*forward*(1.0-.24*depth);
  softness=smoothstep(.10,.92,depth);
  // Increase the visible footprint without turning the points into solid ribbons.
  gl_PointSize=clamp((.78+material.x*1.34)*height/1000.0*scale*(1.0+.48*depth),.82,12.0);
  if(view==1){ ink=mix(vec3(.40,.55,.78),vec3(.98,.99,1.),signal); opacity=.86; gl_PointSize=max(gl_PointSize,1.25*height/1000.0); }
  if(view==2){ ink=mix(vec3(.24,.39,.72),vec3(.96,.98,1.),clamp((distance-z)*.28+.4,0.,1.)); opacity=.90; }
  if(isolation>=0.0 && isolation!=material.w) gl_Position=vec4(2.,2.,2.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 ink;
in float opacity;
in float softness;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord-.5;
  float r=length(p)*2.0;
  float core=1.0-smoothstep(.34,.88,r);
  float halo=exp(-r*r*4.0)*(.055+.22*softness);
  float alpha=opacity*(core+halo);
  if(alpha<.012) discard;
  color=vec4(ink*alpha,alpha);
}`;
export function createRenderer(gl){
  const shader=program(gl,vertex,fragment),vao=gl.createVertexArray(),buffer=gl.createBuffer(),depth=gl.createRenderbuffer();
  const uniforms=Object.fromEntries(["eye","side","up","direction","focal","height","distance","isolation","view"].map(n=>[n,gl.getUniformLocation(shader,n)]));
  let count=0,camera,view=0,isolation=-1,dw=0,dh=0;
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  [[3,0],[3,12],[4,24]].forEach(([size,offset],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,offset);});
  gl.bindVertexArray(null);
  return {
    upload(points){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);count=points.length/10;},
    setCamera(next,rendering=0,index=-1){camera=next;view=rendering;isolation=index;},
    draw(width,height,destination=null){
      bindTarget(gl,destination);
      if(destination){
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
        if(dw!==width||dh!==height){gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);dw=width;dh=height;}
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      }
      gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(shader);
      for(const n of ["eye","side","up","direction"]) gl.uniform3fv(uniforms[n],camera[n]);
      gl.uniform1f(uniforms.focal,camera.lens); gl.uniform1f(uniforms.height,height);
      gl.uniform1f(uniforms.distance,camera.distance); gl.uniform1f(uniforms.isolation,isolation); gl.uniform1i(uniforms.view,view);
      gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS,0,count); gl.bindVertexArray(null);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      if(destination) gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,null);
    }
  };
}
