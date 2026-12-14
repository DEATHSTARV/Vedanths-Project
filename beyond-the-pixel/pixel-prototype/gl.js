export const fullscreen = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  uv=p;
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;

export function program(gl, vertex, fragment) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  };
  const v = compile(gl.VERTEX_SHADER, vertex), f = compile(gl.FRAGMENT_SHADER, fragment);
  const result = gl.createProgram();
  gl.attachShader(result, v);
  gl.attachShader(result, f);
  gl.linkProgram(result);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
  return result;
}

export function target(gl, width, height, floating = false) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, floating ? gl.RGBA32F : gl.RGBA8,
    width, height, 0, gl.RGBA, floating ? gl.FLOAT : gl.UNSIGNED_BYTE, null);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(framebuffer);
    gl.deleteTexture(texture);
    throw new Error("This GPU could not allocate the requested framebuffer.");
  }
  return { width, height, framebuffer, texture };
}

export function freeTarget(gl, buffer) {
  gl.deleteTexture(buffer.texture);
  gl.deleteFramebuffer(buffer.framebuffer);
}

export function bindTarget(gl, buffer) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer?.framebuffer ?? null);
  gl.viewport(0, 0, buffer?.width ?? gl.drawingBufferWidth, buffer?.height ?? gl.drawingBufferHeight);
}

export async function shader(name) {
  const response = await fetch(new URL("shaders/" + name + ".glsl", import.meta.url));
  if (!response.ok) throw new Error("Couldn't load shader " + name);
  return response.text();
}
