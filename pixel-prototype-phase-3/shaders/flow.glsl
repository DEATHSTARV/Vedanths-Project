#version 300 es
precision highp float;
precision highp sampler2D;
/*
 * Semi-Lagrangian advection, curl and confinement adapted from yulcat/flow,
 * revision c81a6be06ea1aa4ff90d931a0cc8e4b685015c8d, js/shaders.js.
 * Copyright (c) yulcat. Upstream README declares MIT.
 * https://github.com/yulcat/flow/blob/c81a6be06ea1aa4ff90d931a0cc8e4b685015c8d/README.md#license
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
in vec2 uv;
out vec4 value;
uniform sampler2D source;
uniform sampler2D curls;
uniform sampler2D density;
uniform vec2 texel;
uniform vec2 drift;
uniform vec4 forms[12];
uniform vec3 traits[12];
uniform vec3 voids[3];
uniform float aspect;
uniform int pass;

vec2 sampleVelocity(vec2 coord) {
  vec2 cell = coord / texel - .5;
  ivec2 i = ivec2(floor(cell));
  vec2 t = fract(cell);
  ivec2 maxCell = textureSize(source, 0) - 1;
  vec2 a=texelFetch(source,clamp(i,ivec2(0),maxCell),0).xy;
  vec2 b=texelFetch(source,clamp(i+ivec2(1,0),ivec2(0),maxCell),0).xy;
  vec2 c=texelFetch(source,clamp(i+ivec2(0,1),ivec2(0),maxCell),0).xy;
  vec2 d=texelFetch(source,clamp(i+ivec2(1,1),ivec2(0),maxCell),0).xy;
  return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
}

void main() {
  vec2 dx=vec2(texel.x,0.), dy=vec2(0.,texel.y);
  if(pass==0){
    vec2 metric=vec2(aspect,1.);
    vec2 velocity=drift;
    for(int i=0;i<12;i++){
      vec2 d=(uv-forms[i].xy)*metric;
      vec2 tangent=vec2(cos(traits[i].x),sin(traits[i].x));
      float r=length(d);
      float influence=exp(-r*r/(forms[i].z*forms[i].z*.65));
      velocity+=influence*traits[i].y*(traits[i].z*vec2(-d.y,d.x)/(r+.068) + tangent*.23);
    }
    for(int i=0;i<3;i++){
      vec2 d=(uv-voids[i].xy)*metric;
      float r=length(d);
      float rim=exp(-pow((r-voids[i].z*.68)*10.,2.));
      velocity+=vec2(-d.y,d.x)/(r+.06)*rim*(i==1?-.48:.40);
    }
    // A perpendicular gradient of the warped density, with softened field edges.
    float sx=texture(density,uv+dx*2.).r-texture(density,uv-dx*2.).r;
    float sy=texture(density,uv+dy*2.).r-texture(density,uv-dy*2.).r;
    velocity+=vec2(sy,-sx)*2.1;
    value=vec4(velocity/metric,0.,1.);
  } else if(pass==1){
    float l=texture(source,uv-dx).y, r=texture(source,uv+dx).y;
    float t=texture(source,uv+dy).x, b=texture(source,uv-dy).x;
    value=vec4(.5*(r-l-t+b),0.,0.,1.);
  } else if(pass==2){
    float l=texture(curls,uv-dx).x, r=texture(curls,uv+dx).x;
    float t=texture(curls,uv+dy).x, b=texture(curls,uv-dy).x;
    float curl=texture(curls,uv).x;
    vec2 force=.5*vec2(abs(t)-abs(b),abs(r)-abs(l));
    force/=length(force)+2.4414e-4;
    force*=1.7*curl;
    force.y*=-1.;
    value=vec4(texture(source,uv).xy+force*.25,0.,1.);
  } else {
    vec2 previous=uv-texture(source,uv).xy*texel*.53;
    value=vec4(sampleVelocity(previous)*.991,0.,1.);
  }
}
