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
uniform vec4 forms[8]; // x, y, major radius, minor radius
uniform vec3 traits[8]; // angle, weight, circulation
uniform vec3 voids[3];
uniform vec2 offset;
uniform float aspect;

void main() {
  vec2 metric = vec2(aspect,1.);
  vec2 p = uv * metric;
  vec2 n = p * 4.1 + offset;
  vec2 warp = vec2(fbm(n,4),fbm(n+vec2(16.2,5.7),4))-.48;
  vec2 warped = p + warp * .26;
  float mass = 0.;
  float combined = 0.;
  float filaments = 0.;
  for(int i=0;i<8;i++){
    vec2 delta = warped - forms[i].xy * metric;
    vec2 tangent = vec2(cos(traits[i].x), sin(traits[i].x));
    vec2 q = vec2(dot(delta,tangent),dot(delta,vec2(-tangent.y,tangent.x)));
    float w = traits[i].y;
    vec2 body = q / (forms[i].zw * .73);
    float contribution = w * exp(-dot(body,body) * .90);
    mass = max(mass, contribution);
    combined += contribution;

    // Narrow, broken concentrations on the flanks of some source regions.
    float u = q.x / forms[i].z;
    float hand = sign(traits[i].z);
    float bend = hand * forms[i].w * (.72 + .48 * sin(u * 2.6 + float(i)));
    float localNoise = fbm(n * 2.9 + float(i),3);
    float line = abs(q.y - bend + (localNoise - .48) * forms[i].w * .37);
    float thread = exp(-pow(line / (.0035 + forms[i].w * .035),2.));
    thread *= exp(-u*u*2.9) * smoothstep(.28,.62,localNoise);
    if(i>=5){
      // Offset arc fragments make the smaller satellites less knot-like.
      vec2 arc = (p-forms[i].xy*metric) / vec2(1.,.78);
      float phase=atan(arc.y,arc.x)-traits[i].x;
      float radial=length(arc)-forms[i].w*(1.07+.18*sin(phase*2.));
      float part=smoothstep(-.20,.80,cos(phase + hand));
      thread=max(thread,exp(-pow(radial/.0047,2.))*part*smoothstep(.25,.57,localNoise));
    }
    filaments=max(filaments,thread*min(1.,w+.20));
  }
  float clearance = 1.;
  for(int i=0;i<3;i++){
    float d=length((uv-voids[i].xy)*metric+warp*.10);
    clearance *= mix(.046,1.,smoothstep(voids[i].z*.48,voids[i].z*1.02,d));
  }
  float nebula = warpedFbm(n * 1.58, 4, 2.5);
  float ridge = ridgedFbm(n * 2.12 + warp * 4.,4);
  float gaps = smoothstep(.30,.59,nebula);
  float strands = smoothstep(.45,.81,ridge);
  float baseline = clearance * (mass * (.085 + .64 * gaps + .51 * strands) + filaments*.23);
  // The strongest source still sets the silhouette. Only nearby, overlapping
  // shoulders add support, capped before applying the protected opening mask.
  float overlap = smoothstep(.035,.46,combined-mass);
  float shoulder = smoothstep(.045,.29,mass) * (1.-.38*smoothstep(.62,1.10,mass));
  float reinforcement = .25 * overlap * shoulder * (.24+.43*gaps+.33*strands);
  float density = clamp(baseline + reinforcement * clearance,0.,1.);
  // Keep lighting on the original density channel. Added support is spatial.
  field = vec4(density,clamp(baseline,0.,1.),filaments*clearance,clearance);
}
