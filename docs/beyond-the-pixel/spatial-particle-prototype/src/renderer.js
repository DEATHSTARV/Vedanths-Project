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
out float focusBlur;
void main(){
  vec3 q=position-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/${aspect.toFixed(2)}, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);

  float scale=clamp(distance/max(.14,z),.48,2.9);
  float depth01=clamp(z/max(distance*1.55,.1),0.,1.);
  float light=.52+.48*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float strength=clamp(material.y*light,0.,1.);

  // A brighter silver / ice-blue response, with a very sparse mint signal.
  vec3 shadow=vec3(.22,.31,.46);
  vec3 ice=vec3(.57,.72,.91);
  vec3 white=vec3(1.0,.99,.97);
  vec3 tone=mix(shadow,ice,smoothstep(.06,.58,strength));
  tone=mix(tone,white,smoothstep(.46,.96,strength));
  float accent=step(.997,fract(sin(float(gl_VertexID)*12.9898+material.w*78.233)*43758.5453));
  ink=mix(tone,vec3(.39,.94,.68),accent*.62);

  // The focal plane stays crisp; foreground and background acquire optical depth.
  focusBlur=clamp(abs(z-distance*.96)/(distance*.44),0.,1.);
  float depthLight=mix(1.16,.76,depth01);
  float forward=clamp(1.10+(distance-z)*.18,.62,1.34);
  opacity=clamp(material.z*(.70+strength*.76)*depthLight*forward,0.,.98);
  gl_PointSize=clamp(material.x*height/1000.*scale*(1.+focusBlur*.30),1.0,19.);

  if(view==1){
    float family=fract(material.w*.173);
    ink=mix(vec3(.36,.52,.76),vec3(.98,.99,1.),smoothstep(.12,.88,family));
    opacity=.82;
    gl_PointSize=max(gl_PointSize,1.5*height/1000.);
  }
  if(view==2){
    ink=mix(vec3(.25,.40,.66),vec3(.99,.99,1.),clamp(.50+(distance-z)*.30,0.,1.));
    opacity=.90;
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
  float radius=length(pixel);

  // Keep the square pixel identity at the focal plane; soften only the depth layers.
  float crispCore=1.-smoothstep(.84,.99,edge);
  float softCore=1.-smoothstep(.54,.99,edge);
  float core=mix(crispCore,softCore,focusBlur*.78);
  float halo=exp(-radius*radius*1.9)*mix(.13,.38,focusBlur);
  float alpha=clamp(opacity*(core*1.16+halo),0.,.98);
  if(alpha<.012) discard;
  color=vec4(ink*alpha,alpha);
}`;

export function createRenderer(gl) {
  const shader = program(gl, vertex, fragment);
  const attributes = gl.createVertexArray(), buffer = gl.createBuffer(), depth = gl.createRenderbuffer();
  const uniforms = Object.fromEntries(["eye", "side", "up", "direction", "focal", "height",
    "distance", "isolation", "view"].map(name => [name, gl.getUniformLocation(shader, name)]));
  const background = [0, 0, 0, 1];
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
      gl.depthMask(false);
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
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      if (destination) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    }
  };
}
