import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { cp, copyFile, mkdir } from "node:fs/promises";
const out = "public/demo";
await mkdir(out, { recursive: true });
await cp("public/produce", out + "/produce", { recursive: true });
const output = await build({
  metafile: true,
  entryPoints: { app: "demo/app.tsx" },
  outdir: out,
  splitting: true,
  chunkNames: "chunk-[hash]",
  bundle: true,
  format: "esm",
  jsx: "automatic",
  minify: true,
  platform: "browser",
  external: ["node:*", "fs", "path", "module", "url"],
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".svg": "dataurl" },
});
for (const [src, dest] of [
  [
    "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
    "maplibre-gl-worker.mjs",
  ],
  ...["map-source.txt", "tracks.json", "pattanagere.geojson.gz"].map((n) => [
    "demo/" + n,
    n,
  ]),
  ["demo/index.html", "index.html"],
  ["db/001-market.sql", "schema.sql"],
  ["db/002-preferences.sql", "preferences.sql"],
  ["db/003-recovery.sql", "recovery.sql"],
  ["db/007-lists.sql","lists.sql"],
  ["db/006-market.sql", "upgrade.sql"],
  ["db/005-needs.sql", "needs.sql"],
  ["db/004-email.sql", "email.sql"],
  ["demo/neighbours.sql", "neighbours.sql"],
  ["demo/seed.sql", "seed.sql"],
  ...["pglite.wasm", "initdb.wasm", "pglite.data"].map((n) => [
    "node_modules/@electric-sql/pglite/dist/" + n,
    n,
  ]),
])
  await copyFile(src, out + "/" + dest);
await copyFile("demo/walkthrough.html", out + "/walkthrough.html");
for (const shot of ["customer-mobile", "vendor-mobile", "admin-desktop"])
  await copyFile(
    "docs/screenshots/" + shot + ".png",
    out + "/" + shot + ".png",
  );

// Precache only this build's local, public walkthrough files.
const paths = [
  ...Object.keys(output.metafile.outputs).map((p) => p.slice(out.length + 1)),
  ...[
    "map-source.txt",
    "tracks.json",
    "pattanagere.geojson.gz",
    "index.html",
    "maplibre-gl-worker.mjs",
    "schema.sql",
    "preferences.sql",
    "recovery.sql",
    "needs.sql",
    "upgrade.sql","lists.sql",
    "email.sql",
    "seed.sql",
    "neighbours.sql",
    "pglite.wasm",
    "pglite.data",
    "initdb.wasm",
    "walkthrough.html",
    "customer-mobile.png",
    "vendor-mobile.png",
    "admin-desktop.png",
  ],
  ...Array.from({ length: 25 }, (_, i) => "produce/" + i + ".webp"),
];
// A new CacheStorage name alone does not refresh GitHub Pages' HTTP cache.
// Version the install policy too, so mixed caches from older workers are replaced.
const hash = createHash("sha256").update("reload-v1");
for (const file of paths) hash.update(await readFile(out + "/" + file));
await writeFile(
  out + "/demo-sw.js",
  `
const version='thela-sim-${hash.digest("hex").slice(0, 16)}';
const assets=${JSON.stringify(paths)}.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:"reload"}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith("thela-sim-")&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 const file=new URL(e.request.url);
 if(file.pathname.endsWith('/maplibre-gl-worker.mjs'))file.search='';
 const url=e.request.url===self.registration.scope?new URL('index.html',self.registration.scope).href:file.href;
 if(e.request.method==='GET'&&assets.includes(url))e.respondWith(caches.open(version).then(c=>c.match(url)).then(r=>r||fetch(e.request)));
});
`,
);
