import React from "react";
import type { Listing } from "../market/catalog";

export function Diagram({
  rows,
  demo,
  choose,
  selected,
  moving,
}: {
  rows: Listing[];
  demo: boolean;
  choose?: (name: string) => void;
  selected?: string;
  moving?: boolean;
}) {
  const xs = rows.map((v) => v.lng!),
    ys = rows.map((v) => v.lat!);
  const scale = (n: number, values: number[]) =>
    Math.max(...values) === Math.min(...values)
      ? 0.5
      : (n - Math.min(...values)) / (Math.max(...values) - Math.min(...values));
  const points = rows.map((v) => ({
    v,
    x: 12 + 76 * scale(v.lng!, xs),
    y: 22 + 51 * (1 - scale(v.lat!, ys)),
  }));
  const routes = [...new Set(points.map((p) => p.y > 48))].map((bottom) =>
    points.filter((p) => p.y > 48 === bottom).sort((a, b) => a.x - b.x),
  );
  return (
    <div
      className="street diagram"
      data-play={!!moving}
      role="group"
      aria-label={
        demo
          ? "Fictional vendor routes"
          : "Approximate relative vendor locations"
      }
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {demo &&
          routes.map((route, i) => (
            <polyline
              key={i}
              points={[
                "2," + route[0].y,
                ...route.map((p) => p.x + "," + p.y),
                "98," + route.at(-1)!.y,
              ].join(" ")}
              fill="none"
              stroke={i ? "#aa5529" : "#256650"}
              strokeWidth="4"
              vectorEffect="non-scaling-stroke"
              strokeDasharray="8 4"
            />
          ))}
      </svg>
      {points.map(({ v, x, y }, i) => (
        <div
          key={v.stall}
          className="stop"
          style={{ left: x + "%", top: y + "%" }}
          data-moving={v.state === "Moving"}
        >
          <button
            className="pin"
            aria-label={"Open " + v.stall}
            aria-pressed={selected === v.stall}
            onClick={() => choose?.(v.stall)}
          >
            {i + 1}
          </button>
          <span>{v.stall}</span>
        </div>
      ))}
    </div>
  );
}
