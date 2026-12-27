"use client";

import { useEffect, useRef, useState } from "react";

/** Plays text with the Azure voice, or with the browser's own voice when Azure is not available. */
export async function playSpeech(source: { text: string } | { slug: string; item: number }, slow = false) {
  const params = new URLSearchParams(
    "text" in source ? { text: source.text } : { slug: source.slug, item: String(source.item) },
  );
  if (slow) params.set("slow", "1");
  const response = await fetch(`/api/speech/audio?${params}`);
  if (response.ok) {
    const url = URL.createObjectURL(await response.blob());
    const audio = new Audio(url);
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("Audio failed"));
      audio.play().catch(reject);
    }).finally(() => URL.revokeObjectURL(url));
    return;
  }
  const { text } = await response.json();
  if (!text || !("speechSynthesis" in window)) throw new Error("No voice available");
  await new Promise<void>((resolve, reject) => {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = slow ? 0.6 : 0.95;
    speech.onend = () => resolve();
    speech.onerror = () => reject(new Error("Voice failed"));
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  });
}

export function ListenButton({
  source,
  slow = false,
  label = slow ? "Slowly" : "Listen",
  className = "btn-quiet",
}: {
  source: Parameters<typeof playSpeech>[0];
  slow?: boolean;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "playing" | "failed">("idle");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function play() {
    setState("playing");
    let next: "idle" | "failed" = "idle";
    try {
      await playSpeech(source, slow);
    } catch {
      next = "failed";
    }
    if (mounted.current) setState(next);
  }
  return (
    <button type="button" className={className} onClick={play} disabled={state === "playing"}>
      {state === "playing" ? "Playing…" : state === "failed" ? "No sound. Try again" : `▶ ${label}`}
    </button>
  );
}
