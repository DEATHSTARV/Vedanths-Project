import {createServer} from "node:http";
import {readFile,writeFile} from "node:fs/promises";
import {extname} from "node:path";

const port=Number(process.env.BTP_34C_PORT??8030);
const proofs=process.argv.includes("--proofs");
const prefix="/beyond-the-pixel/spatial-flow-prototype/";
const types={".html":"text/html",".js":"text/javascript",".png":"image/png",".json":"application/json"};
const namePattern=/^[a-z0-9-]+\.(png|json)$/;
function localFile(path){
  if(path===prefix+"density-34c.html")return "density-34c.html";
  if(path.startsWith(prefix+"src/")&&/^[a-z0-9-]+\.js$/.test(path.slice((prefix+"src/").length)))return path.slice(prefix.length);
  if(/^\/beyond-the-pixel\/spatial-particle-prototype\/src\/[a-z-]+\.js$/.test(path))return "../spatial-particle-prototype/src/"+path.split("/").at(-1);
  if(/^\/beyond-the-pixel\/pixel-prototype\/(gl|export)\.js$/.test(path))return "../pixel-prototype/"+path.split("/").at(-1);
  if(path==="/press/pen.js")return "../../press/pen.js";
  if(path.startsWith(prefix+"proofs/stage-3-4c/")&&namePattern.test(path.split("/").at(-1)))return "proofs/stage-3-4c/"+path.split("/").at(-1);
  return null;
}

createServer(async(req,res)=>{
  const {pathname}=new URL(req.url,"http://127.0.0.1");
  try{
    if(req.method==="POST"&&proofs&&pathname.startsWith("/save-34c/")&&req.headers.origin==="http://127.0.0.1:"+port){
      const name=pathname.slice("/save-34c/".length);
      if(!namePattern.test(name))return res.writeHead(404).end();
      let length=0;
      const body=[];
      for await(const chunk of req){
        length+=chunk.length;
        if(length>20_000_000){res.writeHead(413).end();return;}
        body.push(chunk);
      }
      await writeFile(new URL("proofs/stage-3-4c/"+name,import.meta.url),Buffer.concat(body));
      return res.writeHead(201).end();
    }
    if(req.method!=="GET")return res.writeHead(405).end();
    if(pathname==="/")return res.writeHead(302,{location:prefix+"density-34c.html"}).end();
    const file=localFile(pathname);
    if(!file)return res.writeHead(404).end();
    const bytes=await readFile(new URL(file,import.meta.url));
    res.writeHead(200,{"content-type":types[extname(file)],"cache-control":"no-store"}).end(bytes);
  }catch(error){res.writeHead(error.code==="ENOENT"?404:500).end(error.message);}
}).listen(port,"127.0.0.1",()=>console.log("http://127.0.0.1:"+port+prefix+"density-34c.html"));
