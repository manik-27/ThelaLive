import { useEffect, useState } from "react";
type Prompt = Event & { prompt: () => Promise<void> };
export default function Install() {
  const [prompt, save] = useState<Prompt>(),
    [installed, done] = useState(false),
    [open, toggle] = useState(false);
  useEffect(() => {
    const ready = (e: Event) => {
      e.preventDefault();
      save(e as Prompt);
    };
    const hide = () => done(true);
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    )
      queueMicrotask(hide);
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", hide);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", hide);
    };
  }, []);
  if (installed) return null;
  return (
    <div className="install">
      <button
        aria-expanded={open}
        onClick={async () => {
          if (!prompt) return toggle(!open);
          save(undefined);
          try {
            await prompt.prompt();
          } catch {
            toggle(true);
          }
        }}
      >
        ↓ Install ThelaLive app
      </button>
      {open && (
        <section>
          <strong>Save to your home screen</strong>
          <p>
            Android • In Chrome, open ⋮ and choose Install app or Add to Home
            screen.
          </p>
          <p>iPhone • In Safari, tap Share, then Add to Home Screen and Add.</p>
          <p>Desktop • Use the install icon in your browser if available.</p>
          <button onClick={() => toggle(false)}>Close</button>
        </section>
      )}
    </div>
  );
}
