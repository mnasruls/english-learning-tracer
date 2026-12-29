import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/dates";
import { listAttempts, PAGE_SIZE } from "@/lib/exercises/queries";
import { SKILL_LABELS, SKILLS, type Skill } from "@/lib/exercises/types";
import { isLevel, LEVEL_INFO, LEVELS } from "@/lib/levels";

export const metadata: Metadata = { title: "History" };

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function HistoryPage({ searchParams }: { searchParams: Search }) {
  const user = await requireUser();
  const params = await searchParams;
  const level = isLevel(params.level) ? params.level : undefined;
  const skill = SKILLS.includes(params.skill as Skill) ? (params.skill as Skill) : undefined;
  const before = Number(params.before) > 0 ? Math.min(Math.floor(Number(params.before)), 2 ** 31 - 1) : undefined;
  const rows = await listAttempts(user.id, { level, skill, before });
  const last = rows.at(-1);

  return (
    <>
      <h1>History</h1>
      <form className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 font-bold">
          Level
          <select name="level" defaultValue={level ?? ""} className="input font-normal">
            <option value="">All levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_INFO[l].label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 font-bold">
          Skill
          <select name="skill" defaultValue={skill ?? ""} className="input font-normal">
            <option value="">All skills</option>
            {SKILLS.map((s) => (
              <option key={s} value={s}>
                {SKILL_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-quiet">Filter</button>
      </form>
      {rows.length ? (
        <ul className="card divide-y divide-line py-1! sm:py-1!">
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={`/history/${row.id}`} className="flex min-h-14 items-center gap-3 py-2 hover:text-accent">
                <span className="flex-1">
                  <span className="block font-bold">
                    {row.title} {row.revises && <span className="tag">Rewrite</span>}
                  </span>
                  <span className="block text-sm text-muted">
                    {LEVEL_INFO[row.level].label}, {SKILL_LABELS[row.skill].toLowerCase()},{" "}
                    {formatDate(row.submittedAt, user.timezone)}
                  </span>
                </span>
                <span className="font-bold">{row.status !== "done" ? "Not checked yet" : row.score === null ? `${row.wordCount} words` : `${row.score}%`}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card">
          Nothing here yet.{" "}
          <Link href={`/levels/${user.currentLevel}`} className="link">
            Choose an exercise
          </Link>
        </p>
      )}
      {rows.length === PAGE_SIZE && last && (
        <Link
          className="btn-quiet justify-self-start"
          href={{ query: { ...(level && { level }), ...(skill && { skill }), before: last.id } }}
        >
          Older
        </Link>
      )}
    </>
  );
}
