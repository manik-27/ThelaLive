import { useRef, useState, useEffect } from "react";
interface Recognizer {
  lang: string;
  processLocally: boolean;
  start(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: () => void;
}
export default function Voice({
  locale,
  onName,
}: {
  locale: number;
  onName: (v: string) => void;
}) {
  const [message, setMessage] = useState("");
  const recording = useRef<Recognizer | undefined>(undefined);
  useEffect(() => () => recording.current?.abort(), []);
  function listen() {
    const w = window as Window & {
      SpeechRecognition?: new () => Recognizer;
      webkitSpeechRecognition?: new () => Recognizer;
    };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    const r = C && new C();
    if (!r || !("processLocally" in r)) {
      setMessage(
        "On-device voice input unavailable. Enter the product name below.",
      );
      return;
    }
    recording.current?.abort();
    recording.current = r;
    r.processLocally = true;
    r.lang = ["en-IN", "hi-IN", "kn-IN", "ta-IN"][locale];
    r.onresult = (e) => {
      onName(e.results[0][0].transcript);
      setMessage(
        "Review name, quantity, unit and price. Confirm with Add product.",
      );
    };
    r.onerror = () =>
      setMessage("Voice unavailable or permission denied. Use the stock form.");
    try {
      r.start();
      setMessage("Listening for name, quantity, unit and price…");
    } catch {
      r.onerror();
    }
  }
  return (
    <>
      <button type="button" onClick={listen}>
        Dictate inventory
      </button>
      <p>
        Say the product, quantity, unit and unit price in the selected language.
        Example “Tomatoes 5 kg 40”. Review the draft before choosing Add
        product.
      </p>
      <label>
        Or type a draft
        <input
          onChange={(e) => onName(e.target.value)}
          placeholder="Tomatoes 5 kg 40"
        />
      </label>
      <p role="status">{message}</p>
    </>
  );
}
