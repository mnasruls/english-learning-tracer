"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { finishConversation, removeMessage } from "@/app/(app)/conversation/actions";
import {
  MAX_MESSAGE_LENGTH,
  MAX_USER_MESSAGES,
  MIN_USER_MESSAGES,
  splitFix,
} from "@/lib/conversation/scenarios";
import type { SpokenItem } from "@/lib/speech/pronunciation";
import { recordSpeech, RecordingError } from "@/lib/speech/recorder";
import { ListenButton, playSpeech } from "./listen-button";
import { SubmitButton } from "./submit-button";

type Message = { role: "user" | "assistant"; text: string };

export function Chat({ id, initial }: { id: number; initial: Message[] }) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  // After a refresh the server's messages replace ours; other state, such as the error, stays.
  const [loaded, setLoaded] = useState(initial);
  if (loaded !== initial) {
    setLoaded(initial);
    setMessages(initial);
  }
  const [draft, setDraft] = useState("");
  const [spoken, setSpoken] = useState<SpokenItem>();
  const [partial, setPartial] = useState<string>();
  const [error, setError] = useState<string>();
  const [mic, setMic] = useState<"off" | "starting" | "listening">("off");
  const [readAloud, setReadAloud] = useState(false);
  const [removing, startRemoving] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  const said = messages.filter((m) => m.role === "user").length;
  const waiting = partial !== undefined;
  const unanswered = !waiting && messages.at(-1)?.role === "user";
  const full = said >= MAX_USER_MESSAGES;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, partial]);

  async function send(body: { text: string; inputMode: "text" | "voice"; pronunciation?: SpokenItem } | { retry: true }) {
    setError(undefined);
    setPartial("");
    const isNew = "text" in body;
    let answer = "";
    try {
      const response = await fetch(`/api/conversations/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) {
        throw new Error((await response.json().catch(() => null))?.error);
      }
      if (isNew) {
        setMessages((m) => [...m, { role: "user", text: body.text }]);
        setDraft("");
        setSpoken(undefined);
      }
      let finished = false;
      for await (const line of readLines(response.body)) {
        const part = JSON.parse(line) as { text?: string; done?: true; error?: string };
        if (part.error) throw new Error(part.error);
        if (part.text) setPartial((answer += part.text));
        if (part.done) finished = true;
      }
      if (!finished) throw new Error();
      setMessages((m) => [...m, { role: "assistant", text: answer.trim() }]);
      if (readAloud) playSpeech({ text: splitFix(answer.trim()).reply }).catch(() => {});
    } catch (e) {
      const message = e instanceof Error && !(e instanceof TypeError) && e.message;
      setError(message || "The connection was lost. Try again.");
      // The server may know more than this page, for example after a lost connection.
      router.refresh();
    } finally {
      setPartial(undefined);
    }
  }

  async function record() {
    setError(undefined);
    setMic("starting");
    try {
      setSpoken(await recordSpeech(() => setMic("listening")));
    } catch (e) {
      setError(e instanceof RecordingError ? e.message : "The recording failed. Try again.");
    }
    setMic("off");
  }

  return (
    <div className="grid gap-4">
      <label className="flex min-h-9 items-center gap-3">
        <input
          type="checkbox"
          className="size-4 accent-accent"
          checked={readAloud}
          onChange={(event) => setReadAloud(event.target.checked)}
        />
        Read replies aloud
      </label>
      <ol className="grid gap-3" aria-live="polite">
        {messages.map((m, i) => (
          <Bubble key={i} message={m} />
        ))}
        {waiting && <Bubble message={{ role: "assistant", text: partial }} streaming />}
      </ol>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {unanswered ? (
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={() => send({ retry: true })} disabled={removing}>
            Get the reply again
          </button>
          <button
            className="btn-quiet"
            disabled={removing}
            onClick={() =>
              startRemoving(async () => {
                await removeMessage(id);
                setDraft(messages.at(-1)?.text ?? "");
                setMessages((m) => m.slice(0, -1));
                setError(undefined);
              })
            }
          >
            Change my message
          </button>
        </div>
      ) : full ? (
        <p className="card">You have used all {MAX_USER_MESSAGES} messages. Finish to get your report.</p>
      ) : spoken ? (
        <div className="card grid gap-3">
          <p>
            <span className="block text-sm text-muted">The app heard:</span>
            <strong className="text-lg">{spoken.text}</strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              className="btn"
              disabled={waiting}
              onClick={() =>
                send({ text: spoken.text.slice(0, MAX_MESSAGE_LENGTH), inputMode: "voice", pronunciation: spoken })
              }
            >
              {waiting ? "Sending…" : "Send"}
            </button>
            <button className="btn-quiet" onClick={() => setSpoken(undefined)} disabled={waiting}>
              That is not what I said
            </button>
          </div>
          <p className="text-sm text-muted">
            Speech recognition can quietly fix small grammar mistakes, so typed messages get more complete feedback.
          </p>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.trim()) send({ text: draft.trim(), inputMode: "text" });
          }}
        >
          <label htmlFor="message" className="sr-only">
            Your message
          </label>
          <textarea
            id="message"
            className="input min-h-20"
            value={draft}
            maxLength={MAX_MESSAGE_LENGTH}
            placeholder="Type your message"
            spellCheck={false}
            autoCorrect="off"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!waiting) event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn" disabled={waiting || mic !== "off" || !draft.trim()}>
              Send
            </button>
            <button type="button" className="btn-quiet" onClick={record} disabled={waiting || mic !== "off"}>
              {mic === "off" ? "Speak" : mic === "starting" ? "Starting…" : "Listening… speak now"}
            </button>
            <span className="text-sm text-muted">
              {said} of {MAX_USER_MESSAGES} messages
            </span>
          </div>
        </form>
      )}

      <form action={finishConversation.bind(null, id)} className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
        {said >= MIN_USER_MESSAGES ? (
          <SubmitButton pendingText="Finishing…" className="btn-quiet">
            Finish and get my report
          </SubmitButton>
        ) : (
          <p className="text-muted">Send at least {MIN_USER_MESSAGES} messages to get a report.</p>
        )}
      </form>
      <div ref={end} className="scroll-mb-24" />
    </div>
  );
}

function Bubble({ message, streaming = false }: { message: Message; streaming?: boolean }) {
  if (message.role === "user") {
    return (
      <li className="ml-8 justify-self-end rounded-xl bg-accent px-4 py-3 whitespace-pre-line text-on-accent">
        <span className="sr-only">You: </span>
        {message.text}
      </li>
    );
  }
  const { fix, reply } = splitFix(message.text);
  return (
    <li className="mr-8 grid justify-items-start gap-2">
      {fix && <p className="rounded-lg bg-warn-soft px-3 py-2 text-warn">Correction: {fix}</p>}
      {(reply || streaming) && (
        <p className="rounded-xl border border-line bg-surface px-4 py-3 whitespace-pre-line">
          <span className="sr-only">Partner: </span>
          {reply || "…"}
        </p>
      )}
      {!streaming && reply && (
        <span className="flex gap-4">
          <ListenButton source={{ text: reply }} className="link min-h-9 text-sm" />
          <ListenButton source={{ text: reply }} slow className="link min-h-9 text-sm" />
        </span>
      )}
    </li>
  );
}

async function* readLines(body: ReadableStream<Uint8Array>) {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    yield* lines.filter(Boolean);
  }
  if (buffer) yield buffer;
}
