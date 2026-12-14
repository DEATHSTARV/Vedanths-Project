import { bindTarget, program } from "../../pixel-prototype/gl.js";
import { aspect } from "./camera.js";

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
vec3 colors(float id){
  return .42+.54*cos(6.283*(id*.174+vec3(.02,.31,.62)));
}
void main(){
  vec3 q=position-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/${aspect.toFixed(2)}, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);
  float scale=clamp(distance/max(.14,z),.44,2.4);
  float forward=clamp(1.10+(distance-z)*.20,.63,1.31);
  float light=.52+.48*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float strength=clamp(material.y*light*forward,0.,1.);
  float cool=smoothstep(.22,.90,strength);
  ink=mix(vec3(.38,.51,.72),vec3(.94,.97,1.),cool);
  opacity=material.z*(.50+strength*.63)*clamp(forward,.45,1.16);
  gl_PointSize=clamp(material.x*height/1000.*scale,.90,13.);
  if(view==1){
    ink=colors(material.w)*.82+.18;
    opacity=.62;
    gl_PointSize=max(gl_PointSize,1.35*height/1000.);
  }
  if(view==2){
    ink=mix(vec3(.24,.32,.88),vec3(1.,.78,.30),clamp(.50+(distance-z)*.28,0.,1.));
    opacity=.82;
  }
  if(isolation>=0. && isolation!=material.w) gl_Position=vec4(2.,2.,2.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 ink;
in float opacity;
out vec4 color;
void main(){
  // Pixel identity: retain a square footprint, with only a tiny optical
  // feather at the edge. The reference reads as luminous discrete pixels,
  // not round bokeh particles.
  vec2 cell = abs(gl_PointCoord - .5) * 2.;
  float edge = max(cell.x, cell.y);
  if(edge > .985) discard;
  float alpha = opacity * (1. - smoothstep(.88, .985, edge));
  color = vec4(ink * alpha, alpha);
}`;

export function createRenderer(gl) {
  const shader = program(gl, vertex, fragment);
  const attributes = gl.createVertexArray(), buffer = gl.createBuffer(), depth = gl.createRenderbuffer();
  const uniforms = Object.fromEntries(["eye", "side", "up", "direction", "focal", "height",
    "distance", "isolation", "view"].map(name => [name, gl.getUniformLocation(shader, name)]));
  const background = [.012, .015, .022, 1];
  let count = 0, camera, view = 0, isolation = -1, depthWidth = 0, depthHeight = 0;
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
    setCamera(next, rendering = 0, index = -1) { camera = next; view = rendering; isolation = index; },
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
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(shader);
      for (const name of ["eye", "side", "up", "direction"]) gl.uniform3fv(uniforms[name], camera[name]);
      gl.uniform1f(uniforms.focal, camera.lens);
      gl.uniform1f(uniforms.height, height);
      gl.uniform1f(uniforms.distance, camera.distance);
      gl.uniform1f(uniforms.isolation, isolation);
      gl.uniform1i(uniforms.view, view);
      gl.bindVertexArray(attributes);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      if (destination) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    }
  };
}
