import { useSyncExternalStore } from "react";
const key = "thelalive.language";
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener("locale-change", fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener("locale-change", fn);
  };
}
function current() {
  try {
    return Math.min(
      3,
      Math.max(0, Number.parseInt(localStorage.getItem(key) || "0") || 0),
    );
  } catch {
    return 0;
  }
}
export function useLocale() {
  const locale = useSyncExternalStore(subscribe, current, () => 0);
  return [
    locale,
    (i: number) => {
      try {
        localStorage.setItem(key, String(i));
      } catch {
        return;
      }
      document.documentElement.lang = ["en", "hi", "kn", "ta"][i];
      window.dispatchEvent(new Event("locale-change"));
    },
  ] as const;
}
