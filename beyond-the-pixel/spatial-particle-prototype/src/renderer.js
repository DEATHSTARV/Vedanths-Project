import { bindTarget, program } from "../../pixel-prototype/gl.js";
import { aspect } from "./camera.js";

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
uniform vec3 eye, side, up, direction, paletteA, paletteB;
uniform float focal, height, distance, isolation;
out float focusBlur;
uniform int view;
out vec3 ink;
out float opacity;
vec3 colors(float id){
  return .42+.54*cos(6.283*(id*.174+vec3(.02,.31,.62)));
}
void main(){
  vec3 q=position-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/${aspect.toFixed(2)}, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);
  float scale=clamp(distance/max(.14,z),.48,2.9);
  float depth01=clamp(z/max(distance*1.55,.1),0.,1.);
  float depthLight=mix(1.10,.52,depth01);
  float forward=clamp(1.10+(distance-z)*.20,.63,1.31);
  float light=.52+.48*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float strength=clamp(material.y*light*forward*depthLight,0.,1.);
  focusBlur=clamp(abs(z-distance*.96)/(distance*.52),0.,1.);
  float cool=smoothstep(.22,.90,strength);
  ink=mix(paletteA,paletteB,cool);
  opacity=material.z*(.54+strength*.68)*mix(1.04,.40,depth01);
  gl_PointSize=clamp(material.x*height/1000.*scale,1.05,15.);
  if(view==1){
    float family=fract(material.w*.173);
    ink=mix(paletteA,paletteB,smoothstep(.12,.88,family));
    opacity=.72;
    gl_PointSize=max(gl_PointSize,1.5*height/1000.);
  }
  if(view==2){
    ink=mix(paletteA,paletteB,clamp(.50+(distance-z)*.28,0.,1.));
    opacity=.86;
  }
  if(isolation>=0. && isolation!=material.w) gl_Position=vec4(2.,2.,2.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 ink;
in float opacity;
in float focusBlur;
out vec4 color;
void main(){
  // Pixel-first marks: crisp square fragments with a restrained luminous fringe.
  vec2 pixel=abs(gl_PointCoord-.5)*2.;
  float edge=max(pixel.x,pixel.y);
  if(edge>.94) discard;
  float core=1.-smoothstep(.82,.94,edge);
  float fringe=(1.-smoothstep(.72,1.0,edge))*.10;
  float alpha=opacity*(core+fringe);
  color=vec4(ink*alpha,alpha);
}`;

export function createRenderer(gl) {
  const shader = program(gl, vertex, fragment);
  const attributes = gl.createVertexArray(), buffer = gl.createBuffer(), depth = gl.createRenderbuffer();
  const uniforms = Object.fromEntries(["eye", "side", "up", "direction", "focal", "height",
    "distance", "isolation", "view", "paletteA", "paletteB"].map(name => [name, gl.getUniformLocation(shader, name)]));
  const background = [0, 0, 0, 1];
  let count = 0, camera, view = 0, isolation = -1, depthWidth = 0, depthHeight = 0;\n  let paletteA = [0.16, 0.29, 0.49], paletteB = [0.86, 0.94, 1.0];
  gl.bindVertexArray(attributes);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [[3, 0], [3, 12], [4, 24]].forEach(([size, offset], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, offset);
  });
  gl.bindVertexArray(null);
  return {
    upload(points) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      count = points.length / 10;
    },
    setCamera(next, rendering = 0, index = -1) { camera = next; view = rendering; isolation = index; },\n    setPalette(a, b) { paletteA = a; paletteB = b; },
    draw(width, height, destination = null) {
      bindTarget(gl, destination);
      if (destination) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        if (depthWidth !== width || depthHeight !== height) {
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
          depthWidth = width; depthHeight = height;
        }
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      }
      gl.clearColor(...background);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(shader);
      for (const name of ["eye", "side", "up", "direction"]) gl.uniform3fv(uniforms[name], camera[name]);
      gl.uniform1f(uniforms.focal, camera.lens);
      gl.uniform1f(uniforms.height, height);
      gl.uniform1f(uniforms.distance, camera.distance);
      gl.uniform1f(uniforms.isolation, isolation);
      gl.uniform1i(uniforms.view, view);\n      gl.uniform3fv(uniforms.paletteA, paletteA);\n      gl.uniform3fv(uniforms.paletteB, paletteB);
      gl.bindVertexArray(attributes);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      if (destination) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    }
  };
}
