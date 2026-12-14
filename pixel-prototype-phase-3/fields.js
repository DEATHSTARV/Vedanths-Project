import { bindTarget, freeTarget, fullscreen, program, target } from "../pixel-prototype/gl.js";

export async function createFields(gl) {
  if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("Floating-point WebGL2 render targets are required for the flow field.");
  const loadDensity = await fetch(new URL("shaders/density.glsl", import.meta.url));
  if (!loadDensity.ok) throw new Error("Could not load the Phase 3 density shader.");
  const loadFlow = await fetch(new URL("shaders/flow.glsl", import.meta.url));
  if (!loadFlow.ok) throw new Error("Could not load the Phase 3 flow shader.");
  const [densitySource, flowSource] = await Promise.all([loadDensity.text(), loadFlow.text()]);
  const densityProgram = program(gl, fullscreen, densitySource);
  const flowProgram = program(gl, fullscreen, flowSource);

  return function bake(plan, resolution) {
    const width = Math.round(resolution * plan.aspect);
    const height = resolution;
    const allocate = () => target(gl, width, height, true);
    const buffers = [];
    const make = () => { const buffer = allocate(); buffers.push(buffer); return buffer; };
    const forms = plan.regions.flatMap(p => [p.x,p.y,p.length,p.radius]);
    const traits = plan.regions.flatMap(p => [p.angle,p.weight,p.spin]);

    function setPlan(p) {
      gl.useProgram(p);
      gl.uniform4fv(gl.getUniformLocation(p,"forms[0]"), forms);
      gl.uniform3fv(gl.getUniformLocation(p,"traits[0]"), traits);
      gl.uniform3fv(gl.getUniformLocation(p,"voids[0]"), plan.voids.flat());
      gl.uniform1f(gl.getUniformLocation(p,"aspect"), plan.aspect);
    }
    function read(buffer) {
      bindTarget(gl, buffer);
      const values = new Float32Array(width * height * 4);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.FLOAT,values);
      return values;
    }
    function bind(unit, buffer, uniform) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, buffer.texture);
      gl.uniform1i(gl.getUniformLocation(flowProgram, uniform), unit);
    }
    try {
      const density = make(), curl = make();
      let current = make(), next = make();
      gl.disable(gl.BLEND);
      setPlan(densityProgram);
      gl.uniform2fv(gl.getUniformLocation(densityProgram,"offset"),plan.offset);
      bindTarget(gl,density);
      gl.drawArrays(gl.TRIANGLES,0,3);
      setPlan(flowProgram);
      gl.uniform2f(gl.getUniformLocation(flowProgram,"texel"),1/width,1/height);
      gl.uniform2fv(gl.getUniformLocation(flowProgram,"drift"),plan.drift);
      const pass = gl.getUniformLocation(flowProgram,"pass");
      function run(mode, destination, source, curlSource) {
        bindTarget(gl,destination);
        gl.uniform1i(pass,mode);
        bind(0,source,"source");
        bind(1,curlSource,"curls");
        bind(2,density,"density");
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
      run(0,current,next,curl);
      for(let i=0;i<7;i++){
        run(1,curl,current,density);
        run(2,next,current,curl);
        [current,next]=[next,current];
        run(3,next,current,curl);
        [current,next]=[next,current];
      }
      const result = { width, height, density:read(density), velocity:read(current), voids:plan.voids };
      if (gl.getError() !== gl.NO_ERROR || !result.density.some((v, i) => i % 4 === 0 && v > .1)) {
        throw new Error("WebGL could not read the generated fields.");
      }
      return result;
    } finally {
      bindTarget(gl,null);
      buffers.forEach(buffer => freeTarget(gl,buffer));
    }
  };
}

export function sample(field, x, y, channel, values = field.density) {
  const u = Math.max(0,Math.min(field.width-1,x*field.width-.5));
  const v = Math.max(0,Math.min(field.height-1,y*field.height-.5));
  const a = Math.floor(u), b = Math.floor(v);
  const i = (a+b*field.width)*4+channel;
  const right = a+1<field.width ? 4 : 0;
  const up = b+1<field.height ? field.width*4 : 0;
  const s = u-a, t = v-b;
  return (values[i]*(1-s)+values[i+right]*s)*(1-t) +
    (values[i+up]*(1-s)+values[i+up+right]*s)*t;
}
