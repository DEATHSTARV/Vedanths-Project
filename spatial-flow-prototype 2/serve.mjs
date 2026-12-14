import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";

const port = Number(process.env.BTP_FLOW_PORT ?? 8024);
const proofs = process.argv.includes("--proofs");
const prefix = "/beyond-the-pixel/spatial-flow-prototype/";
const proofFile = /^(?:(?:orbit|transit)\/\d{3}\.png|[a-z0-9-]+\.(?:png|json|mp4))$/;
const developmentFile = /^(?:orbit\/\d{3}\.png|[a-z0-9-]+\.(?:png|json|mp4))$/;
const types = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png",
  ".mp4": "video/mp4", ".json": "application/json" };

createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  try {
    if (req.method === "POST" && proofs && req.headers.origin === "http://127.0.0.1:" + port) {
      const name = path.slice("/save-flow/".length);
      if (!path.startsWith("/save-flow/") || !(proofFile.test(name) ||
        (/^stage-3-[12]\//.test(name) && developmentFile.test(name.slice(10))))) return res.writeHead(404).end();
      const parts = [];
      let total = 0;
      for await (const part of req) {
        total += part.length;
        if (total > 20_000_000) { res.writeHead(413).end(); return; }
        parts.push(part);
      }
      const file = new URL("proofs/" + name, import.meta.url);
      await mkdir(new URL(".", file), { recursive: true });
      await writeFile(file, Buffer.concat(parts));
      return res.writeHead(201).end();
    }
    if (req.method !== "GET") return res.writeHead(405).end();
    if (path === "/") return res.writeHead(302, { location: prefix }).end();
    const local = path.startsWith(prefix) ? path.slice(prefix.length) : null;
    const file = local === "" ? "index.html"
      : local === "integration.html" ? local
      : /^proofs\/stage-3-[12]\//.test(local) && developmentFile.test(local.slice(17)) ? local
      : /^src\/[a-z-]+\.js$/.test(local) ? local
      : local?.startsWith("proofs/") && proofFile.test(local.slice(7)) ? local
      : path === "/press/pen.js" ? "../../press/pen.js"
      : /^\/beyond-the-pixel\/spatial-particle-prototype\/src\/[a-z-]+\.js$/.test(path) ? "../spatial-particle-prototype/src/" + path.split("/").at(-1)
      : /^\/beyond-the-pixel\/pixel-prototype\/(?:gl|export)\.js$/.test(path) ? "../pixel-prototype/" + path.split("/").at(-1)
      : null;
    if (!file) return res.writeHead(404).end();
    const data = await readFile(new URL(file, import.meta.url));
    res.writeHead(200, { "content-type": types[extname(file)], "cache-control": "no-store" }).end(data);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 500).end(error.message);
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + prefix));
