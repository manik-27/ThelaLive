import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
const out = "public/demo";
await mkdir(out, { recursive: true });
await build({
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
  ["demo/index.html", "index.html"],
  ["db/001-market.sql", "schema.sql"],
  ["db/002-preferences.sql", "preferences.sql"],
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
