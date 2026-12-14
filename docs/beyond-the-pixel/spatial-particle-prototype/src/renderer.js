import { bindTarget, program } from "../../pixel-prototype/gl.js";
import { aspect } from "./camera.js";

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
uniform vec3 eye, side, up, direction;
uniform float focal, height, distance, isolation, dispersion, rings;\nuniform vec3 palette;
uniform int view;
out vec3 ink;
out float opacity;
out float focusBlur;
vec3 colors(float id){
  return .42+.54*cos(6.283*(id*.174+vec3(.02,.31,.62)));
}
void main(){
  vec3 displaced=position;\n  float seedNoise=sin(material.w*12.9898+dot(position,vec3(7.1,19.7,3.3))*4.13);\n  vec3 radial=normalize(position+vec3(.0001));\n  displaced+=radial*seedNoise*dispersion*.34;\n  float ringPhase=sin(length(position.xz)*18.0+material.w*2.0);\n  displaced+=radial*ringPhase*rings*.035;\n  vec3 q=displaced-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/${aspect.toFixed(2)}, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);
  float scale=clamp(distance/max(.14,z),.48,2.9);
  float depth01=clamp(z/max(distance*1.55,.1),0.,1.);
  float front=1.-smoothstep(.12,.52,depth01);
  float back=smoothstep(.48,.96,depth01);
  float depthLight=mix(1.10,.52,depth01);
  float light=.52+.48*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float strength=clamp(material.y*light*depthLight,0.,1.);
  float cool=smoothstep(.22,.90,strength);
  ink=mix(vec3(.12,.23,.39),vec3(.88,.94,1.),cool);\n  float hueMix=.22+.38*(.5+.5*sin(material.w*.07+position.y*2.0));\n  ink=mix(ink,palette,hueMix);
  // A restrained photographic focus plane: foreground and far field soften,
  // while the central volume retains crisp square pixel edges.
  focusBlur=clamp(abs(z-distance*.96)/(distance*.52),0.,1.);
  opacity=material.z*(.54+strength*.68)*mix(1.04,.40,depth01);
  gl_PointSize=clamp(material.x*height/1000.*scale,1.0,19.);
  if(view==1){
    float family=fract(material.w*.173);
    ink=mix(vec3(.20,.36,.59),vec3(.72,.86,1.),smoothstep(.12,.88,family));
    opacity=.72;
    gl_PointSize=max(gl_PointSize,1.5*height/1000.);
  }
  if(view==2){
    ink=mix(vec3(.12,.27,.52),vec3(.82,.93,1.),clamp(.50+(distance-z)*.28,0.,1.));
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
  vec2 pixel=abs(gl_PointCoord-.5)*2.;
  float edge=max(pixel.x,pixel.y);
  float softness=mix(.96,.72,focusBlur);
  if(edge>1.0) discard;
  float core=1.-smoothstep(softness,1.0,edge);
  float halo=(1.-smoothstep(.56,1.0,length(pixel)))*mix(.12,.27,focusBlur);
  float alpha=opacity*(core+halo);
  color=vec4(ink*alpha,alpha);
}`;

export function createRenderer(gl) {
  const shader = program(gl, vertex, fragment);
  const attributes = gl.createVertexArray(), buffer = gl.createBuffer(), depth = gl.createRenderbuffer();
  const uniforms = Object.fromEntries(["eye", "side", "up", "direction", "focal", "height",
    "distance", "isolation", "view", "dispersion", "rings", "palette"].map(name => [name, gl.getUniformLocation(shader, name)]));
  const background = [0, 0, 0, 1];
  let count = 0, camera, view = 0, isolation = -1, depthWidth = 0, depthHeight = 0, dispersion=.18, rings=.35, palette=[.44,.66,.87];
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
    setCamera(next, rendering = 0, index = -1) { camera = next; view = rendering; isolation = index; },\n    setEffects(scatter, ringStrength, color) { dispersion=scatter; rings=ringStrength; const hex=color.replace("#",""); palette=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255); },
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
      gl.uniform1f(uniforms.isolation, isolation);\n      gl.uniform1f(uniforms.dispersion, dispersion); gl.uniform1f(uniforms.rings, rings); gl.uniform3fv(uniforms.palette, palette);
      gl.uniform1i(uniforms.view, view);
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
