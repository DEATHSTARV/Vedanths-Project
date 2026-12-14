import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname } from "node:path";

const port = Number(process.env.BTP_SPATIAL_PORT ?? 8019);
const review = process.argv.includes("--proofs");
const prefix = "/beyond-the-pixel/spatial-particle-prototype/";
const types = { ".html":"text/html", ".js":"application/javascript", ".png":"image/png", ".json":"application/json" };
const proof = /^(?:contact-sheet\.png|metrics\.json|seed-\d+(?:-(?:front|side|three-quarter|detail|layers|diagnostics))?\.png)$/;
const refinement = /^(?:before\/|after\/)seed-\d+-(?:front|side|three-quarter|rear|detail|isolation|diagnostics)\.png$|^(?:seed-\d+-comparison\.png|contact-sheet\.png|metrics\.json)$/;
const interwoven = /^(?:(?:before|after)\/(?:front|side|three-quarter|rear|top|bottom|fold-detail|parent-only|extension-only)\.png|(?:point-comparison|depth|normals-curvature|profiles|isolation|orbit-sheet)\.png|metrics\.json|orbit-(?:before|after)\/\d{3}\.png)$/;
const correction = /^(?:(?:before|after)\/(?:front|side|three-quarter|rear|attachment|attachment-side|parent-only|extension-only|rear-only)\.png|comparison\.png|isolation\.png|mesh-comparison\.png|contact-sheet\.png|metrics\.json)$/;

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  try {
    if (request.method === "POST" && review && request.headers.origin === "http://127.0.0.1:" + port) {
      const woven = path.startsWith("/save-interwoven/");
      const folded = path.startsWith("/save-fold/");
      const targeted = folded || path.startsWith("/save-correction/");
      const route = woven ? "/save-interwoven/" : folded ? "/save-fold/" : targeted ? "/save-correction/" : "/save-refinement/";
      const name = path.slice(route.length);
      if (!path.startsWith(route) || !(woven ? interwoven : targeted ? correction : refinement).test(name)) return response.writeHead(404).end();
      let size = 0;
      const chunks = [];
      for await (const chunk of request) {
        size += chunk.length;
        if (size > 20_000_000) return response.writeHead(413).end();
        chunks.push(chunk);
      }
      const file = new URL((woven ? "interwoven-863/" : folded ? "fold-863/" : targeted ? "correction-863/" : "refinement/") + name, import.meta.url);
      await mkdir(new URL(".", file), { recursive: true });
      await writeFile(file, Buffer.concat(chunks));
      return response.writeHead(201).end();
    }
    if (request.method !== "GET") return response.writeHead(405).end();
    if (path === "/") return response.writeHead(302, { location: prefix + (review ? "?review=1" : "") }).end();
    const local = path.startsWith(prefix) ? path.slice(prefix.length) : null;
    const file = local === "" ? "index.html" :
      /^src\/[a-z-]+\.js$/.test(local) ? local :
      local?.startsWith("proofs/") && proof.test(local.slice(7)) ? local :
      local?.startsWith("refinement/") && refinement.test(local.slice(11)) ? local :
      local?.startsWith("correction-863/") && correction.test(local.slice(15)) ? local :
      local?.startsWith("fold-863/") && correction.test(local.slice("fold-863/".length)) ? local :
      local?.startsWith("interwoven-863/") && interwoven.test(local.slice("interwoven-863/".length)) ? local :
      path === "/press/pen.js" ? "../../press/pen.js" :
      /^\/beyond-the-pixel\/pixel-prototype\/(?:gl|export)\.js$/.test(path) ? "../pixel-prototype/" + path.split("/").at(-1) : null;
    if (!file) return response.writeHead(404).end();
    const content = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { "content-type": types[extname(file)], "cache-control": "no-store" }).end(content);
  } catch (error) {
    response.writeHead(error.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + prefix + (review ? "?review=1" : "")));
