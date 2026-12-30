import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";

test("new demo worker replaces fresh HTTP cache entries before offline use", async ({
  page,
  context,
}) => {
  let old = true;
  const worker = await readFile("public/demo/demo-sw.js");
  const server = createServer((req, res) => {
    const url = req.url;
    if (url === "/") {
      res.setHeader("content-type", "text/html");
      return res.end("<title>Offline update test</title>");
    }
    if (url === "/demo-sw.js") {
      res.setHeader("content-type", "application/javascript");
      return res.end(worker);
    }
    res.setHeader("cache-control", "public,max-age=3600");
    res.end(old ? "previous" : "current");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await page.goto(
      "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/",
    );
    const read = () =>
      page.evaluate(async () => (await fetch("./app.js")).text());
    expect(await read()).toBe("previous");
    old = false;
    expect(await read()).toBe("previous");
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("./demo-sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    expect(await read()).toBe("current");
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
