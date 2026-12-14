import { bindTarget, freeTarget, program, target } from "../../pixel-prototype/gl.js";

export const depthBias = .0012;
const lensCode = `
uniform vec3 eye,side,up,direction;
uniform float focal;
const float near=.12, far=70.;
vec4 projection(vec3 p) {
  vec3 q=p-eye;
  float z=-dot(q,direction);
  return vec4(dot(q,side)*focal/.6,dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);
}`;
const meshVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
${lensCode}
void main(){gl_Position=projection(position);}
`;
const meshFragment=`#version 300 es
precision highp float;
void main(){}
`;
const dotVertex=`#version 300 es
precision highp float;
precision highp sampler2D;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
${lensCode}
uniform float height,distance,bias;
uniform sampler2D meshDepth;
uniform bool useMesh, inspect;
out vec3 ink;
out float opacity;
flat out float flag;
void main(){
  vec4 clip=projection(position);
  vec2 uv=clip.xy/clip.w*.5+.5;
  bool inFrame=clip.w>near && all(greaterThanEqual(uv,vec2(0.))) && all(lessThan(uv,vec2(1.)));
  bool hidden=false;
  if(useMesh && material.w>=24. && inFrame){
    float sampled=texture(meshDepth,uv).r;
    float meshZ=2.*far*near/(far+near-(2.*sampled-1.)*(far-near));
    hidden=clip.w>meshZ+bias;
  }
  if(inspect){
    int row=gl_VertexID/128, column=gl_VertexID-row*128;
    gl_Position=vec4((float(column)+.5)/64.-1.,(float(row)+.5)/64.-1.,0.,1.);
    gl_PointSize=1.;
    flag=inFrame ? (hidden ? 1. : .5) : 0.;
    return;
  }
  gl_Position=hidden || material.z<=0. ? vec4(2.,2.,2.,1.) : clip;
  float scale=clamp(distance/max(.14,clip.w),.44,2.4);
  float forward=clamp(1.10+(distance-clip.w)*.20,.63,1.31);
  float light=.52+.48*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float strength=clamp(material.y*light*forward,0.,1.);
  ink=mix(vec3(.38,.51,.72),vec3(.94,.97,1.),smoothstep(.22,.90,strength));
  opacity=material.z*(.50+strength*.63)*clamp(forward,.45,1.16);
  gl_PointSize=clamp(material.x*height/1000.*scale,.90,13.);
}`;
const dotFragment=`#version 300 es
precision highp float;
in vec3 ink;
in float opacity;
flat in float flag;
uniform bool inspect;
out vec4 color;
void main(){
  if(inspect){color=vec4(flag,0.,0.,1.);return;}
  float radial=length(gl_PointCoord-.5)*2.;
  if(radial>.94) discard;
  float alpha=opacity*(1.-smoothstep(.59,.94,radial));
  color=vec4(ink*alpha,alpha);
}`;

export function createMeshDepthRenderer(gl,scene){
  const mesh=program(gl,meshVertex,meshFragment), dots=program(gl,dotVertex,dotFragment);
  const uniforms=(shader,names)=>Object.fromEntries(names.map(name=>[name,gl.getUniformLocation(shader,name)]));
  const cameraNames=["eye","side","up","direction"];
  const uMesh=uniforms(mesh,[...cameraNames,"focal"]);
  const uDots=uniforms(dots,[...cameraNames,"focal","height","distance","bias","meshDepth","useMesh","inspect"]);
  const meshVao=gl.createVertexArray(), dotVao=gl.createVertexArray(), pointBuffer=gl.createBuffer();
  const meshBuffer=gl.createBuffer(), meshDepth=gl.createTexture(), meshFbo=gl.createFramebuffer();
  const drawDepth=gl.createRenderbuffer();
  const triangles=new Float32Array(scene.faces.flatMap(face=>face.vertices.flatMap(v=>v.p)));
  const probe=target(gl,128,128);
  gl.bindVertexArray(meshVao);
  gl.bindBuffer(gl.ARRAY_BUFFER,meshBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindVertexArray(dotVao);
  gl.bindBuffer(gl.ARRAY_BUFFER,pointBuffer);
  [[3,0],[3,12],[4,24]].forEach(([size,offset],i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,offset);
  });
  gl.bindVertexArray(null);
  let camera,count=0,meshWidth=0,meshHeight=0,drawWidth=0,drawHeight=0,occlusion=false;

  function uniformsForCamera(u) {
    for(const name of cameraNames) gl.uniform3fv(u[name],camera[name]);
    gl.uniform1f(u.focal,camera.lens);
  }
  function depthPass(w,h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,meshFbo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,meshDepth);
    if(meshWidth!==w || meshHeight!==h){
      meshWidth=w; meshHeight=h;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,meshDepth,0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("Mesh depth framebuffer is incomplete.");
    }
    gl.viewport(0,0,w,h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.clearDepth(1);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(mesh);
    uniformsForCamera(uMesh);
    gl.bindVertexArray(meshVao);
    gl.drawArrays(gl.TRIANGLES,0,triangles.length/3);
  }
  function drawPoints(h,depth,inspection,bias=depthBias){
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,meshDepth);
    gl.useProgram(dots);
    uniformsForCamera(uDots);
    gl.uniform1f(uDots.height,h);
    gl.uniform1f(uDots.distance,camera.distance);
    gl.uniform1f(uDots.bias,bias);
    gl.uniform1i(uDots.useMesh,Number(depth));
    gl.uniform1i(uDots.inspect,Number(inspection));
    gl.uniform1i(uDots.meshDepth,0);
    gl.bindVertexArray(dotVao);
    gl.drawArrays(gl.POINTS,0,count);
    gl.bindVertexArray(null);
  }
  return {
    upload(points){
      gl.bindBuffer(gl.ARRAY_BUFFER,pointBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);
      count=points.length/10;
    },
    setCamera(next, useMesh=false){camera=next;occlusion=useMesh;},
    draw(w,h,destination=null){
      if(occlusion)depthPass(w,h);
      bindTarget(gl,destination);
      if(destination){
        gl.bindRenderbuffer(gl.RENDERBUFFER,drawDepth);
        if(drawWidth!==w || drawHeight!==h){
          gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
          drawWidth=w;drawHeight=h;
        }
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,drawDepth);
      }
      gl.clearColor(.012,.015,.022,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      drawPoints(h,occlusion,false);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      if(destination)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,null);
    },
    // The audit uses the exact vertex shader depth classification but packs
    // the result per input particle, independent of point overlap and ink.
    inspect(points,next,w,h,bias=depthBias){
      if(points.length/10>128*128)throw new Error("Too many visibility probes.");
      camera=next;
      this.upload(points);
      depthPass(w,h);
      bindTarget(gl,probe);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      drawPoints(h,true,true,bias);
      const data=new Uint8Array(128*128*4);
      gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return Uint8Array.from({length:count},(_,i)=>data[i*4]===255?2:data[i*4]>0?1:0);
    },
    dispose(){freeTarget(gl,probe);}
  };
}
