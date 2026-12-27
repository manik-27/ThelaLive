import { sample } from "../src/ui/sample";
import { writeFileSync } from "node:fs";
writeFileSync(
  "public/offline.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ThelaLive offline</title><style>body{background:#faf8ed;color:#163f32;font:16px system-ui;margin:5%}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:12px}article{background:white;border-radius:16px;padding:12px}img{width:100%}header{position:sticky;top:0;background:#faf8ed;padding:8px}</style><header><b>ThelaLive · Offline sample</b><p>Saved fictional catalog. Prices may be stale. Reservations unavailable. <a href="/">Reconnect</a></p></header><main>${sample.map((p) => `<article><img src="${p.picture}" alt=""><b>${p.name}</b><br>₹${p.price}/${p.unit}<br>${p.stall}</article>`).join("")}</main></html>`,
);
