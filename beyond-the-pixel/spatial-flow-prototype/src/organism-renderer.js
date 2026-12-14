import { bindTarget, program } from "../../pixel-prototype/gl.js";

// Monochrome organism renderer: the existing XYZ geometry and trajectories remain unchanged.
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
float hash(float n){ return fract(sin(n*127.1+311.7)*43758.5453123); }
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
  float white=mix(.38,1.0,smoothstep(.08,.94,signal));
  float accent=step(.9986,hash(float(gl_VertexID)+material.w*19.17));
  vec3 silver=vec3(white*(.82-.18*depth));
  vec3 mint=vec3(.35,.92,.57)*(.62+.38*signal);
  ink=mix(silver,mint,accent);
  float forward=clamp(1.12+(distance-z)*.16,.62,1.28);
  opacity=material.z*(.58+.52*signal)*forward*(1.0-.34*depth);
  softness=smoothstep(.08,.94,depth);
  gl_PointSize=clamp(material.x*height/1000.0*scale*(1.0+.82*depth),.62,11.5);
  if(view==1){ ink=vec3(.54+.42*signal); opacity=.72; gl_PointSize=max(gl_PointSize,1.15*height/1000.0); }
  if(view==2){ ink=vec3(.48+.48*clamp((distance-z)*.25,0.0,1.0)); opacity=.82; }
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
  float core=1.0-smoothstep(.30,.88,r);
  float haze=exp(-r*r*4.2)*(.04+.24*softness);
  float alpha=opacity*(core+haze);
  if(alpha<.009) discard;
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
