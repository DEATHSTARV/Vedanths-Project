#version 300 es
precision highp float;
/* Noise helpers from zeitport/galaxy-generator, c6ed14c.
MIT License

Copyright (c) 2026 zeitport

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}
float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

// Smooth value noise
float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0,0.0));
    float c = hash12(i + vec2(0.0,1.0));
    float d = hash12(i + vec2(1.0,1.0));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}

// Fractal Brownian Motion with rotation
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p, int oct) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        v += a * vnoise(p);
        p = ROT * p * 2.02;
        a *= 0.5;
    }
    return v;
}

// Domain-warped nebula density
float warpedFbm(vec2 p, int oct, float warp) {
    vec2 q = vec2(fbm(p, oct), fbm(p + vec2(5.2, 1.3), oct));
    return fbm(p + warp * q, oct);
}

// Ridged noise (sharp veining) — used by dust lanes
float ridgedFbm(vec2 p, int oct) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        float n = abs(vnoise(p) * 2.0 - 1.0);
        n = 1.0 - n;
        n = n * n;
        v += a * n;
        p = ROT * p * 2.03;
        a *= 0.5;
    }
    return v;
}


in vec2 uv;
out vec4 field;
uniform vec4 forms[12];
uniform vec3 traits[12];
uniform vec3 voids[3];
uniform vec2 offset;
uniform float aspect;

void main(){
  vec2 metric=vec2(aspect,1.);
  vec2 p=uv*metric;
  vec2 n=p*4.7+offset;
  vec2 warp=vec2(fbm(n,4),fbm(n+vec2(16.2,5.7),4))-.46;
  vec2 shear=vec2(fbm(n*1.94+39.1,3),fbm(n*1.94+7.7,3))-.46;
  vec2 displaced=p+warp*.36+shear*.11;
  float mainMass=0., sumMass=0., core=0.;
  for(int i=0;i<12;i++){
    vec2 d=displaced-forms[i].xy*metric;
    vec2 tangent=vec2(cos(traits[i].x),sin(traits[i].x));
    vec2 q=vec2(dot(d,tangent),dot(d,vec2(-tangent.y,tangent.x)))/forms[i].zw;
    // An asymmetric shoulder allows adjoining sources to knit, without
    // tracing any region or connecting the concentrations with a drawn line.
    q.y+=(q.x*q.x-.35)*traits[i].z*.16;
    float w=traits[i].y;
    float contribution=w*exp(-dot(q,q)*1.16);
    mainMass=max(mainMass,contribution);
    sumMass+=contribution;
    core=max(core,w*exp(-dot(q,q)*3.1));
  }
  float clearance=1.;
  for(int i=0;i<3;i++){
    float d=length((uv-voids[i].xy)*metric+shear*.069+warp*.030);
    clearance*=smoothstep(voids[i].z*.48,voids[i].z*1.02,d);
  }
  float mesh=warpedFbm(n*1.55+15.2,4,2.6);
  float detail=ridgedFbm(n*2.33+warp*3.6,4);
  float gaps=smoothstep(.28,.60,mesh);
  float ridges=smoothstep(.38,.87,detail);
  float reinforce=.30*smoothstep(.06,.63,sumMass-mainMass)*smoothstep(.065,.39,mainMass);
  float material=clamp(mainMass+reinforce,0.,1.30);
  float density=clearance*material*(.12+.61*gaps+.30*ridges);
  float bright=clearance*clamp(core*(.31+.84*gaps)*(.55+.56*ridges),0.,1.);
  float shoulders=smoothstep(.05,.23,density)*(1.-smoothstep(.25,.63,density));
  float release=clearance*shoulders*(.20+.80*ridges);
  field=vec4(clamp(density,0.,1.),bright,release,clearance);
}
