import { useState, useEffect } from "react";
export default function Guide({ guest = false }: { guest?: boolean }) {
  const key = "thela-guide-v2-" + (guest ? "guest" : "customer");
  const [open, show] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(key)) queueMicrotask(() => show(false));
    } catch {}
  }, [key]);
  function finish() {
    show(false);
    try {
      localStorage.setItem(key, "seen");
    } catch {}
  }
  return open ? (
    <details className="guide">
      <summary>How pickup works · quick guide</summary>
      <button onClick={finish}>Skip</button>
      <p>Saving to your shopping list never reserves stock.</p>
      <ol>
        <li>Find a nearby vendor on the map or search for produce.</li>
        <li>
          {guest ? "Sign in, then add" : "Add"} items to your cart. Check
          quantities and pickup times.
        </li>
        <li>
          Confirm to hold stock for 10–30 minutes. Walk to each vendor before
          time runs out.
        </li>
        <li>
          Check the goods, pay the vendor directly and share that vendor’s
          one-time code. Check Pickups for completion.
        </li>
      </ol>
      <b>Start with a product below. Sample pickups are practice only.</b>{" "}
      <button onClick={finish}>Got it</button>
    </details>
  ) : (
    <button className="return" onClick={() => show(true)}>
      How pickup works
    </button>
  );
}
