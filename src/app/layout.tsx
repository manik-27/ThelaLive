import "@/ui/diagram.css";
import type { Metadata } from "next";
import "@/ui/market.css";
import "@/ui/entry.css";
import "maplibre-gl/dist/maplibre-gl.css";
export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
  title: "ThelaLive · Neighbourhood market",
  description:
    "Discover local street vendors and reserve fresh produce for pickup.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
