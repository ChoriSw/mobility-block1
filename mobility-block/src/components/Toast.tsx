import { useEffect, useState } from "react";

let push: (msg: string) => void = () => {};

export function toast(msg: string) {
  push(msg);
}

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    push = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2200);
    };
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`toast ${msg ? "is-on" : ""}`} role="status" aria-live="polite">
      {msg}
    </div>
  );
}

export async function copyText(text: string, message = "Link copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    window.prompt("Copy this link", text);
  }
}
