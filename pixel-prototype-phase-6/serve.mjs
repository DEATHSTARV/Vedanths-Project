import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";

const permitProofs=process.argv.includes("--proofs");
const port=Number(process.env.BTP_PORT ?? 8018);
const base="/beyond-the-pixel/pixel-prototype-phase-6/";
const baseline="/beyond-the-pixel/pixel-prototype/";
const foundation="/beyond-the-pixel/pixel-prototype-phase-3/";
const previous="/beyond-the-pixel/pixel-prototype-phase-5/";
const types={".html":"text/html",".js":"application/javascript",".png":"image/png",".glsl":"text/plain",".json":"application/json",".md":"text/plain"};

createServer(async (request,response)=>{
  const path=new URL(request.url,"http://localhost").pathname;
  try {
    if(request.method==="POST" && permitProofs && request.headers.origin==="http://127.0.0.1:"+port){
      const name=path.match(/^\/save\/((?:contact-sheet|detail-sheet|comparison-full|comparison-medium|comparison-close|diagnostics|reference-comparison|seed-[0-9]+(?:-detail|-medium|-comparison|-diagnostics)?)\.png|metrics\.json)$/)?.[1];
      if(!name){response.writeHead(404).end();return;}
      const chunks=[];
      let bytes=0;
      for await(const chunk of request){
        bytes+=chunk.length;
        if(bytes>32_000_000){response.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      await mkdir(new URL("./proofs/",import.meta.url),{recursive:true});
      await writeFile(new URL("./proofs/"+name,import.meta.url),Buffer.concat(chunks));
      response.writeHead(201).end();
      return;
    }
    if(request.method!=="GET"){response.writeHead(405).end();return;}
    if(path==="/"){response.writeHead(302,{location:base}).end();return;}
    const file=path==="/press/pen.js" ? new URL("../../press/pen.js",import.meta.url) :
      path.startsWith(baseline) && /^(?:[\w-]+\/)*[\w.-]+$/.test(path.slice(baseline.length)) && !path.split("/").includes("..") ? new URL("../pixel-prototype/"+path.slice(baseline.length),import.meta.url) :
      path.startsWith(foundation) && /^(?:[\w-]+\/)*[\w.-]+$/.test(path.slice(foundation.length)) && !path.split("/").includes("..") ? new URL("../pixel-prototype-phase-3/"+path.slice(foundation.length),import.meta.url) :
      path.startsWith(previous) && /^(?:coverage\.js|proofs\/[\w.-]+)$/.test(path.slice(previous.length)) ? new URL("../pixel-prototype-phase-5/"+path.slice(previous.length),import.meta.url) :
      path.startsWith(base) && /^(?:[\w-]+\/)*[\w.-]*$/.test(path.slice(base.length)) &&
      !path.split("/").includes("..") ? new URL(path.slice(base.length)||"index.html",import.meta.url) : null;
    if(!file){response.writeHead(404).end();return;}
    const data=await readFile(file);
    response.writeHead(200,{"content-type":types[extname(file.pathname)]??"application/octet-stream","cache-control":"no-store"}).end(data);
  }catch(error){
    response.writeHead(error.code==="ENOENT"?404:500).end();
  }
}).listen(port,"127.0.0.1",()=>console.log("http://127.0.0.1:"+port+base+(permitProofs?"?review=1":"")));
