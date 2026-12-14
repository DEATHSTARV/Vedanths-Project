import { bindTarget, freeTarget, fullscreen, program, shader, target } from "./gl.js";

const fragment = `#version 300 es
precision highp float;
in vec3 values;
out vec4 art;
void main(){
  float energy=values.x, opacity=values.y, density=values.z;
  vec3 dim=vec3(.008,.25,.34);
  vec3 cyan=vec3(.028,.76,.91);
  vec3 bright=vec3(.41,.96,1.);
  float strength=clamp(energy*.68+density*.38,0.,1.);
  vec3 ink=mix(dim,cyan,smoothstep(.16,.67,strength));
  ink=mix(ink,bright,smoothstep(.66,1.,strength));
  float alpha=opacity*(.34+strength*.62);
  art=vec4(ink*alpha,alpha);
}`;

export async function createRenderer(gl) {
  const [vertex, composite] = await Promise.all([shader("pixels"), shader("composite")]);
  const squares=program(gl,vertex,fragment);
  const finish=program(gl,fullscreen,composite);
  const resolution=gl.getUniformLocation(squares,"resolution");
  const scene=gl.getUniformLocation(finish,"scene");
  const vao=gl.createVertexArray(), buffer=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let attribute=0;attribute<2;attribute++){
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,24,attribute*12);
    gl.vertexAttribDivisor(attribute,1);
  }
  gl.bindVertexArray(null);
  let count=0, layer;

  function upload(instances){
    count=instances.length/6;
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,instances,gl.DYNAMIC_DRAW);
  }
  function draw(width,height,destination=null){
    if(!layer || layer.width!==width || layer.height!==height){
      if(layer) freeTarget(gl,layer);
      layer=target(gl,width,height);
    }
    bindTarget(gl,layer);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(squares);
    gl.uniform2f(resolution,width,height);
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);

    bindTarget(gl,destination);
    gl.useProgram(finish);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,layer.texture);
    gl.uniform1i(scene,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return { upload, draw };
}
