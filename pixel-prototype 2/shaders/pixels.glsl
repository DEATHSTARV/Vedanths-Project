#version 300 es
precision highp float;
layout(location=0) in vec3 mark; // x, y, side in art pixels
layout(location=1) in vec3 light; // energy, opacity, local density
uniform vec2 resolution;
out vec3 values;
void main(){
  vec2 corner=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));
  float side=max(1.,round(mark.z*resolution.x/900.));
  vec2 center=floor(mark.xy*resolution-side*.5+.5);
  vec2 pos=center+corner*side;
  gl_Position=vec4(pos/resolution*2.-1.,0.,1.);
  values=light;
}
