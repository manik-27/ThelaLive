import type { Snapshot, Hold } from "../market/model";
import { useLocale } from "./locale";
import { translate } from "./i18n";
import { Pickup } from "./Insights";

export function CodeCard({ code, visit }: { code: string; visit?: boolean }) {
  const [locale] = useLocale();
  return (
    <div className="notice codeCard">
      <span>{translate("Pickup code", locale)}</span>
      <code>{code}</code>
      <small>
        {visit ? "Wait for arrival. " : ""}Share only at handoff. Save before
        refresh.
      </small>
    </div>
  );
}

export function Tracking({
  data,
  h,
  lines,
  demo,
  code,
  openVisit,
}: {
  data: Snapshot;
  h: Hold;
  lines: Hold[];
  demo?: boolean;
  code?: string;
  openVisit: () => void;
}) {
  const [locale] = useLocale();
  const vendor = data.vendors.find((v) => v.id === h.vendor);
  const visit = data.offers.find((o) => o.pickup === h.id);
  const accepted = visit
    ? ["accepted", "arrived"].includes(visit.state)
    : h.state === "accepted";
  const subtotal = lines.reduce((sum, l) => sum + l.qty * l.price, 0);
  return (
    <div className="tracking">
      <ol aria-label="Collection progress">
        {[
          "Held",
          visit ? "Visit agreed" : "Accepted",
          visit ? "Arrived" : "Collected",
        ].map((label, i) => (
          <li
            key={label}
            data-done={
              i === 0 ||
              (i === 1 && accepted) ||
              (i === 2 && visit?.state === "arrived")
            }
          >
            {translate(label, locale)}
          </li>
        ))}
      </ol>
      <h3>
        {vendor?.name || "Vendor"} · #{h.id}
      </h3>
      <p>{lines.map((l) => l.name + " × " + l.qty).join(" · ")}</p>
      <p>
        <strong>₹{subtotal + (visit && accepted ? visit.amount : 0)}</strong>{" "}
        {visit && accepted
          ? "including ₹" + visit.amount + " visit fee"
          : "items"}{" "}
        · {translate("Pay directly", locale)}
      </p>
      {visit && (
        <button className="return" onClick={openVisit}>
          {visit.state === "requested"
            ? translate("Awaiting vendor quote", locale)
            : visit.state === "countered"
              ? translate("Review counteroffer", locale)
              : visit.state === "arrived"
                ? translate("Vendor arrived", locale)
                : "Visit agreed"}{" "}
          · ₹{visit.amount} →
        </button>
      )}
      <Pickup data={data} h={h} demo={demo}>
        {code ? (
          <CodeCard code={code} visit={!!visit && visit.state !== "arrived"} />
        ) : (
          <p>Use your saved code at handoff.</p>
        )}
      </Pickup>
      <small>
        Expires{" "}
        {new Date(Number(h.expires)).toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
        })}{" "}
        IST
      </small>
    </div>
  );
}
