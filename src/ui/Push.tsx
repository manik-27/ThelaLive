import { useState } from "react";
export default function Push() {
  const [msg, status] = useState("");
  async function post(action: string, fields: Record<string, string> = {}) {
    const r = await fetch("/api/market", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, fields }),
    });
    const j = await r.json();
    if (!r.ok) throw Error(j.error);
    return j;
  }
  async function change(enable: boolean) {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        throw Error("This browser supports in-app updates only.");
      if (!enable) {
        const sw = await navigator.serviceWorker.getRegistration("/");
        const sub = await sw?.pushManager.getSubscription();
        await post("unpush");
        await sub?.unsubscribe();
        status("Browser alerts disabled");
        return;
      }
      const { key } = await post("pushKey");
      if ((await Notification.requestPermission()) !== "granted")
        throw Error("Permission declined. Updates appear here.");
      await navigator.serviceWorker.register("/market-sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        }));
      await post("push", { subscription: JSON.stringify(sub.toJSON()) });
      status("Browser alerts enabled for this session.");
    } catch (e) {
      status((e as Error).message);
    }
  }
  return (
    <>
      <div className="row">
        <button onClick={() => change(true)}>Enable browser alerts</button>
        <button onClick={() => change(false)}>Disable browser alerts</button>
      </div>
      <p role="status">{msg}</p>
    </>
  );
}
