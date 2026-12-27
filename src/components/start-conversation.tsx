"use client";

import { useActionState, useState } from "react";
import { startAction } from "@/app/(app)/conversation/actions";
import { CUSTOM, type Scenario } from "@/lib/conversation/scenarios";
import { LEVEL_INFO, LEVELS, type Level } from "@/lib/levels";

type Choice = Pick<Scenario, "id" | "level" | "title">;

export function StartConversation({ scenarios, current }: { scenarios: Choice[]; current: Level }) {
  const [state, action, pending] = useActionState(startAction, {});
  const [level, setLevel] = useState(current);
  const [scenario, setScenario] = useState("");
  const options = [
    ...scenarios.filter((s) => s.level === level),
    { id: CUSTOM, level, title: "My own topic" },
  ];
  return (
    <form action={action} className="card grid gap-5">
      <label className="grid max-w-xs gap-1 font-bold">
        Level
        <select
          className="input font-normal"
          value={level}
          onChange={(event) => {
            setLevel(event.target.value as Level);
            setScenario("");
          }}
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {LEVEL_INFO[l].label}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-bold">Situation</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((s) => (
            <label
              key={s.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 has-checked:border-accent has-checked:bg-accent-soft"
            >
              <input
                type="radio"
                name="scenario"
                value={s.id}
                checked={scenario === s.id}
                onChange={() => setScenario(s.id)}
                className="size-4 accent-accent"
                required
              />
              {s.title}
            </label>
          ))}
        </div>
      </fieldset>
      {scenario === CUSTOM && (
        <label className="grid gap-1 font-bold">
          Your topic
          <input name="topic" className="input font-normal" maxLength={150} required placeholder="For example: my favourite football team" />
        </label>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-bold">Corrections</legend>
        <label className="flex min-h-9 items-center gap-3">
          <input type="radio" name="mode" value="at_end" defaultChecked className="size-4 accent-accent" />
          At the end, in a report
        </label>
        <label className="flex min-h-9 items-center gap-3">
          <input type="radio" name="mode" value="as_i_go" className="size-4 accent-accent" />
          Also one short correction as I go
        </label>
      </fieldset>
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn justify-self-start" disabled={pending}>
        {pending ? "Starting…" : "Start talking"}
      </button>
    </form>
  );
}
