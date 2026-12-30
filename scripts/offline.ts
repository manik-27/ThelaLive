import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Diagram } from "../src/ui/Diagram";
import { readFileSync } from "node:fs";
import { sample } from "../src/ui/sample";
import { writeFileSync } from "node:fs";
const rows = [...new Map(sample.map((p) => [p.stall, p])).values()];
const diagram = renderToStaticMarkup(
  createElement(Diagram, { rows, demo: true }),
);
writeFileSync(
  "public/offline.html",
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ThelaLive offline</title><style>body{background:#faf8ed;color:#163f32;font:16px system-ui;margin:5%}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:12px}article{background:white;border-radius:16px;padding:12px}img{width:100%}header{position:sticky;top:0;background:#faf8ed;padding:8px}${readFileSync("src/ui/diagram.css", "utf8")}header{z-index:5}button,select{min-height:42px;font:inherit}output{display:block;margin:10px 0}</style><header><b>ThelaLive · Offline sample</b><p>Saved fictional catalog. Prices may be stale. Real reservations unavailable. <a href="/demo/index.html">Explore Demo · offline practice</a> <a href="/">Reconnect</a></p></header><details><summary>Offline vendor map · fictional routes</summary><p>Sample diagram · not to scale</p>${diagram}<button id="play">Play sample routes</button><label> Vendor <select id="vendor"><option value="">All stalls</option>${rows.map((v, i) => `<option value="${v.stall}">${i + 1}. ${v.stall}</option>`).join("")}</select></label><output></output></details><main>${sample.map((p) => `<article data-stall="${p.stall}"><img src="${p.picture}" alt=""><b>${p.name}</b><br>₹${p.price}/${p.unit}<br>${p.stall}</article>`).join("")}</main><script>
const diagram=document.querySelector(".diagram"),play=document.querySelector("#play"),vendor=document.querySelector("#vendor"),pins=[...diagram.querySelectorAll(".pin")];
function filter(){pins.forEach((b,i)=>b.setAttribute("aria-pressed",String(i+1===vendor.selectedIndex)));document.querySelector("output").textContent=vendor.value?"Selected · "+vendor.value:"All stalls";document.querySelectorAll("article").forEach(a=>a.hidden=!!vendor.value&&a.dataset.stall!==vendor.value)}
vendor.onchange=filter;
pins.forEach((b,i)=>b.onclick=()=>{vendor.selectedIndex=i+1;filter()});
play.onclick=()=>{const playing=diagram.dataset.play!=="true";diagram.dataset.play=String(playing);play.textContent=playing?"Pause routes":"Play sample routes"};
</script></html>`,
);
