import paths from "./tracks.json";
const tracks: Record<string, number[][]> = paths;
const [lng, lat] = paths["Rose Street Greens"][0];
export const sampleStart = { lat, lng };
export const alertPoint = paths["Rose Street Greens"].at(-1)!;
const length = (a: number[], b: number[]) =>
  Math.hypot((a[0] - b[0]) * 108500, (a[1] - b[1]) * 111200);
export function position(name: string, seconds: number) {
  const path = tracks[name];
  let remaining = seconds < 0 ? 0 : Math.abs(30 - ((seconds * 2) % 60));
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i],
      b = path[i - 1],
      d = length(a, b);
    if (remaining <= d)
      return a.map((x, j) => x + ((b[j] - x) * remaining) / d);
    remaining -= d;
  }
  return path[0];
}
// Trim a fixed street path at the moving cart, never draw across a block.
export function streetPath(name: string, target: number[]) {
  const path = tracks[name];
  if (!path) return [];
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i - 1],
      b = path[i];
    if (Math.abs(length(a, target) + length(target, b) - length(a, b)) < 0.0001)
      return [...path.slice(0, i), target];
  }
  return [];
}
