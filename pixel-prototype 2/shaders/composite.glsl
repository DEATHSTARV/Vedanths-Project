#version 300 es
precision highp float;
in vec2 uv;
out vec4 colour;
uniform sampler2D scene;
void main(){
  vec3 light=texture(scene,uv).rgb;
  vec3 background=vec3(.014,.023,.029);
  // A small tonal lift makes weak deposits readable. No spatial filter.
  colour=vec4(background + pow(light,vec3(.86))*(1.-background),1.);
}
