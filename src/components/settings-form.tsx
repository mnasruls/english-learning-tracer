"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/(app)/settings/actions";
import type { Theme } from "@/lib/theme";

type Props = { dailyGoal: number; timezone: string; timezones: string[]; shareProgress: boolean; theme: Theme };

export function SettingsForm({ dailyGoal, timezone, timezones, shareProgress, theme }: Props) {
  const [state, action, pending] = useActionState(saveSettings, {});
  return (
    <form action={action} className="card grid gap-5">
      <label className="grid max-w-sm gap-1 font-bold">
        Daily goal
        <select name="dailyGoal" defaultValue={dailyGoal} className="input font-normal">
          <option value={1}>1 activity a day</option>
          <option value={2}>2 activities a day</option>
          <option value={3}>3 activities a day</option>
        </select>
      </label>
      <label className="grid max-w-sm gap-1 font-bold">
        Colours
        <select name="theme" defaultValue={theme} className="input font-normal">
          <option value="system">Same as my device</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label className="grid max-w-sm gap-1 font-bold">
        Timezone
        <select name="timezone" defaultValue={timezone} className="input font-normal">
          {timezones.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="shareProgress" defaultChecked={shareProgress} className="mt-1 size-4 accent-accent" />
        <span>
          <strong className="block">Share my progress with my family</strong>
          The other users can see your level, streak and number of activities. They never see your texts, scores or
          mistakes.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        {state.saved && !pending && (
          <span role="status" className="text-good">
            Saved
          </span>
        )}
        {state.error && (
          <span role="alert" className="text-bad">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
