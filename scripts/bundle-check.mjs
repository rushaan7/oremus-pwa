import fs from "node:fs";import zlib from "node:zlib";
const html=fs.readFileSync(".next/server/app/index.html","utf8");const srcs=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);let total=0;for(const s of srcs){const p=".next/static/"+s.split("/_next/static/")[1];total+=zlib.gzipSync(fs.readFileSync(p)).length}
console.log(`/ initial ${srcs.length} scripts ${(total/1024).toFixed(1)} KB gzip (baseline 337.2, budget 338.2)`);
if(total/1024>338.2)console.warn(`WARN exceeds budget by ${(total/1024-338.2).toFixed(1)} KB`);
