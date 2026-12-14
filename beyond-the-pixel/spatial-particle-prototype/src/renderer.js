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
out float defocus;
out float pointShape;
vec3 palette(float strength, float family){
  vec3 shadow = vec3(.20,.32,.50);
  vec3 mid = vec3(.48,.65,.84);
  vec3 highlight = vec3(.94,.98,1.0);
  vec3 base = mix(shadow, mid, smoothstep(.08,.55,strength));
  base = mix(base, highlight, smoothstep(.48,.98,strength));
  float accent = step(.965, fract(sin(family*127.1)*43758.5453));
  return mix(base, vec3(.36,.96,.68), accent*.72);
}
void main(){
  vec3 q=position-eye;
  float z=-dot(q,direction);
  float near=.12, far=70.;
  gl_Position=vec4(dot(q,side)*focal/${aspect.toFixed(2)}, dot(q,up)*focal,
    (far+near)/(far-near)*z-2.*far*near/(far-near),z);

  float scale=clamp(distance/max(.14,z),.44,2.4);
  float depthDelta=abs(z-distance*.91);
  defocus=smoothstep(.85,4.2,depthDelta);
  float light=.56+.44*abs(dot(normal,normalize(vec3(-.49,.68,.50))));
  float forward=clamp(1.12+(distance-z)*.22,.58,1.38);
  float strength=clamp(material.y*light*forward,0.,1.);
  ink=palette(strength,material.w);
  opacity=clamp(material.z*(.68+strength*.70)*clamp(forward,.52,1.22),0.,1.);
  pointShape=1.-defocus;
  gl_PointSize=clamp(material.x*height/1000.*scale*(1.+defocus*.72),1.05,19.);

  if(view==1){
    float family=fract(material.w*.173);
    ink=mix(vec3(.30,.48,.69),vec3(.88,.96,1.),smoothstep(.12,.88,family));
    opacity=.82;
    gl_PointSize=max(gl_PointSize,1.5*height/1000.);
  }
  if(view==2){
    ink=mix(vec3(.18,.34,.57),vec3(.90,.97,1.),clamp(.52+(distance-z)*.30,0.,1.));
    opacity=.90;
  }
  if(isolation>=0. && isolation!=material.w) gl_Position=vec4(2.,2.,2.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec3 ink;
in float opacity;
in float defocus;
in float pointShape;
out vec4 color;
void main(){
  vec2 p=abs(gl_PointCoord-.5)*2.;
  float radius=length(p);
  float squareEdge=max(p.x,p.y);

  // In-focus fragments retain a crisp pixel centre; defocused fragments
  // turn into soft photographic bokeh rather than hard square points.
  float squareCore=1.-smoothstep(.78,.97,squareEdge);
  float roundCore=1.-smoothstep(.56,.96,radius);
  float core=mix(roundCore,squareCore,pointShape);
  float halo=exp(-radius*radius*4.6)*(.12+.30*defocus);
  float alpha=clamp(opacity*(core*1.18+halo),0.,.98);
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
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      if (destination) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
    }
  };
}
