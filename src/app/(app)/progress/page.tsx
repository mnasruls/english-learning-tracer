import type { Metadata } from "next";
import Link from "next/link";
import { CreateQuiz } from "@/components/create-quiz";
import { MistakeBars } from "@/components/mistake-bars";
import { ReportLoader } from "@/components/report-loader";
import { ReportView } from "@/components/report-view";
import { SkillChart } from "@/components/skill-chart";
import { TrendLabel } from "@/components/trend-label";
import { CATEGORY_LABELS, SKILL_BAND_LABELS, SKILL_BANDS } from "@/lib/ai/assessment-schema";
import { stepLabel } from "@/lib/ai/bands";
import { requireUser } from "@/lib/auth/current-user";
import { formatDate } from "@/lib/dates";
import { exerciseTitles } from "@/lib/exercises/queries";
import { SKILL_LABELS } from "@/lib/exercises/types";
import { topCategory } from "@/lib/mistake-quiz/quiz";
import { loadProgress } from "@/lib/progress/queries";
import { getLatestReport, lastWeek, wasActive } from "@/lib/progress/report";
import { computeStats, MIN_WRITINGS, type Writing } from "@/lib/progress/stats";
import { loadSpeechProgress, soundExercises } from "@/lib/speech/queries";
import { dayKey } from "@/lib/progress/time";

export const metadata: Metadata = { title: "Progress" };
// The weekly report is written by a server action on this page.
export const maxDuration = 300;

export default async function ProgressPage() {
  const user = await requireUser();
  const now = new Date();
  const [data, latest] = await Promise.all([loadProgress(user.id), getLatestReport(user.id)]);
  if (!data.activity.length) {
    return (
      <>
        <h1>Progress</h1>
        <div className="card grid justify-items-start gap-3">
          <p>
            Your charts start after your first exercises. Write at least {MIN_WRITINGS} texts a month so the app can tell
            real progress from luck.
          </p>
          <Link href={`/levels/${user.currentLevel}`} className="btn">
            Choose an exercise
          </Link>
        </div>
      </>
    );
  }

  const stats = computeStats(data, dayKey(now, user.timezone), user.timezone);
  const week = lastWeek(now, user.timezone);
  const reportMissing = latest?.weekStart !== week.start && wasActive(data, week, user.timezone);
  const titles = latest ? await exerciseTitles(latest.report.exercises.map((e) => e.slug)) : new Map();
  const practice = await topCategory(user.id);
  const speech = await loadSpeechProgress(user.id);
  const soundLinks = await soundExercises(speech.sounds.map((s) => s.ipa));
  const speaking = data.scored.filter((s) => s.skill === "speaking");
  const { writings } = data;
  const scaleChanges = writings
    .filter((w, i) => i > 0 && !sameScale(w, writings[i - 1]!))
    .map((w) => w.date.getTime());
  const [first, last] = [writings[0], writings.at(-1)];

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1>Progress</h1>
        <Link href="/history" className="link">
          History
        </Link>
      </div>
      {reportMissing && <ReportLoader />}
      {latest && <ReportView report={latest.report} weekStart={latest.weekStart} titles={titles} />}

      <section className="grid gap-3">
        <h2>Last 4 weeks</h2>
        <dl className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Fact label="Active days" value={stats.activeDays} />
          <Fact label="Words written" value={stats.wordsWritten} />
          <Fact label="Texts checked" value={stats.writings.recent} before={stats.writings.previous} />
          <Fact
            label="Mistakes per 100 words"
            value={stats.mistakesPer100Words.recent}
            before={stats.mistakesPer100Words.previous}
          />
          {stats.accuracy.map((a) => (
            <Fact
              key={a.skill}
              label={`${SKILL_LABELS[a.skill]} score`}
              value={percent(a.recent)}
              before={percent(a.previous)}
            />
          ))}
        </dl>
        <p className="text-muted">
          Mistakes can go up when you try harder sentences, so read that number together with your skill levels.
        </p>
      </section>

      {writings.length > 0 && (
        <section className="grid gap-3">
          <h2>Writing skills</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {SKILL_BANDS.map((skill) => {
              const { recent, trend } = stats.skills[skill];
              return (
                <div key={skill} className="card grid gap-2">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold">{SKILL_BAND_LABELS[skill]}</span>
                    <TrendLabel trend={trend} />
                  </p>
                  <p className="text-2xl font-bold">{recent === null ? "No recent texts" : stepLabel(recent)}</p>
                  <SkillChart
                    name={SKILL_BAND_LABELS[skill]}
                    scaleChanges={scaleChanges}
                    points={writings.map((w) => ({
                      time: w.date.getTime(),
                      step: w[skill],
                      label: `${w.title}, ${formatDate(w.date, user.timezone)}`,
                      isCheckpoint: w.isCheckpoint,
                    }))}
                  />
                </div>
              );
            })}
          </div>
          <p className="text-muted">
            Rings are monthly checkpoints, the fairest texts to compare.
            {scaleChanges.length > 0 &&
              " A dashed line means the AI judge changed. Do not compare scores across it."}
          </p>
          <details className="card">
            <summary className="font-bold">Show as a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead>
                  <tr>
                    {["Date", "Text", ...SKILL_BANDS.map((s) => SKILL_BAND_LABELS[s])].map((h) => (
                      <th key={h} className="py-1 pr-4">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {writings.toReversed().map((w) => (
                    <tr key={w.attemptId} className="border-t border-line">
                      <td className="py-2 pr-4">{formatDate(w.date, user.timezone)}</td>
                      <td className="py-2 pr-4">
                        <Link href={`/history/${w.attemptId}`} className="link">
                          {w.title}
                        </Link>
                      </td>
                      {SKILL_BANDS.map((s) => (
                        <td key={s} className="py-2 pr-4">
                          {stepLabel(w[s])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      {data.conversations.length > 0 && (
        <section className="grid gap-3">
          <h2>Conversation skills</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {SKILL_BANDS.map((skill) => {
              const { recent, trend } = stats.conversation[skill];
              const name = skill === "task" ? "Interaction" : SKILL_BAND_LABELS[skill];
              return (
                <div key={skill} className="card grid gap-2">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-bold">{name}</span>
                    <TrendLabel trend={trend} />
                  </p>
                  <p className="text-2xl font-bold">
                    {recent === null ? "No recent conversations" : stepLabel(recent)}
                  </p>
                  <SkillChart
                    name={`Conversation: ${name}`}
                    scaleChanges={[]}
                    points={data.conversations.map((c) => ({
                      time: c.date.getTime(),
                      step: c[skill],
                      label: `${c.title}, ${formatDate(c.date, user.timezone)}`,
                      isCheckpoint: false,
                    }))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {speaking.length > 0 && (
        <section className="grid gap-3">
          <h2>Pronunciation</h2>
          <div className="card">
            <SkillChart
              name="Pronunciation"
              scale="percent"
              scaleChanges={[]}
              points={speaking.map((s) => ({
                time: s.date.getTime(),
                step: s.score,
                label: `${s.title}, ${formatDate(s.date, user.timezone)}`,
                isCheckpoint: s.isCheckpoint,
              }))}
            />
          </div>
          {speech.sounds.length > 0 && (
            <div className="card grid gap-3">
              <h3 className="font-bold">Your weakest sounds in the last 4 weeks</h3>
              <ul className="grid gap-2">
                {speech.sounds.map((s) => {
                  const link = soundLinks.get(s.ipa);
                  return (
                    <li key={s.ipa}>
                      <strong>/{s.ipa}/</strong> {s.accuracy}%{s.words.length > 0 && `, for example in ${s.words.join(", ")}`}
                      {link && (
                        <Link href={`/exercises/${link.slug}`} className="link ml-2">
                          Practise
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {speech.misspelled.length > 0 && (
        <section className="grid gap-3">
          <h2>Words you misspelled in dictation</h2>
          <ul className="card grid gap-1 sm:grid-cols-2">
            {speech.misspelled.map((m) => (
              <li key={m.word}>
                <del className="text-bad">{m.typed}</del> <strong className="text-good">{m.word}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats.topMistakes.length > 0 && (
        <section className="grid gap-3">
          <h2>Most common mistakes, per 100 words</h2>
          <MistakeBars items={stats.topMistakes} />
        </section>
      )}

      {practice && (
        <section className="card grid gap-3">
          <h2>Practise your own mistakes</h2>
          <p>
            Your most common problem in the last 8 weeks: <strong>{CATEGORY_LABELS[practice.category]}</strong>.
          </p>
          <CreateQuiz />
        </section>
      )}

      {first && last && first !== last && (
        <section className="grid gap-3">
          <h2>Then and now</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[first, last].map((w, i) => (
              <article key={w.attemptId} className="card grid content-start gap-2">
                <h3 className="font-bold">
                  {i === 0 ? "First text" : "Latest text"}: {w.title}
                </h3>
                <p className="text-sm text-muted">{formatDate(w.date, user.timezone)}</p>
                <p className="line-clamp-12 leading-relaxed whitespace-pre-line">{w.text}</p>
                <Link href={`/history/${w.attemptId}`} className="link">
                  See the feedback
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const percent = (value: number | null) => (value === null ? null : `${Math.round(value)}%`);
const sameScale = (a: Writing, b: Writing) => a.model === b.model && a.rubricVersion === b.rubricVersion;

function Fact({
  label,
  value,
  before,
}: {
  label: string;
  value: number | string | null;
  before?: number | string | null;
}) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value ?? "–"}</dd>
      {before !== undefined && before !== null && <dd className="text-sm text-muted">{before} in the 4 weeks before</dd>}
    </div>
  );
}
