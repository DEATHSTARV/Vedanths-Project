import { bindTarget, freeTarget, target } from "./gl.js";

export function png(canvas) {
  return new Promise((resolve,reject) => canvas.toBlob(
    blob=>blob ? resolve(blob) : reject(new Error("The browser couldn't encode the PNG.")), "image/png"
  ));
}

// Re-render the same square instances to a target, then flip the framebuffer rows.
export async function exportPNG(gl, renderer, width, height) {
  const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  if(width>limit || height>limit || width*height>24_000_000) throw new Error("Requested PNG exceeds the export limits.");
  const buffer=target(gl,width,height);
  const raw=new Uint8Array(width*height*4);
  const canvas=document.createElement("canvas");
  canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext("2d");
  try{
    renderer.draw(width,height,buffer);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,raw);
    const image=ctx.createImageData(width,height);
    const row=width*4;
    for(let y=0;y<height;y++) image.data.set(raw.subarray((height-1-y)*row,(height-y)*row),y*row);
    ctx.putImageData(image,0,0);
    return { blob: await png(canvas), canvas };
  } finally {
    freeTarget(gl,buffer);
    bindTarget(gl,null);
  }
}

export function download(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
