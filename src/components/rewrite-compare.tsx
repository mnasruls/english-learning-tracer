import { SKILL_BAND_LABELS, SKILL_BANDS } from "@/lib/ai/assessment-schema";
import { stepLabel } from "@/lib/ai/bands";
import { compareVersions, type MistakeStatus } from "@/lib/ai/compare";
import { locateMistakes, splitByMistakes } from "@/lib/ai/mistakes";
import type { getAssessment } from "@/lib/ai/queries";
import { MarkedText } from "./marked-text";

type Version = { text: string; assessment: NonNullable<Awaited<ReturnType<typeof getAssessment>>> };

const STATUS: Record<MistakeStatus, { text: string; style: string }> = {
  fixed: { text: "✓ Fixed", style: "text-good" },
  not_right: { text: "✗ Changed, but not right yet", style: "text-warn" },
  same: { text: "✗ Still there", style: "text-bad" },
};

const TEXT = "card leading-relaxed whitespace-pre-line";

export function RewriteCompare({ before, after }: { before: Version; after: Version }) {
  const [old, fresh] = [before, after].map(({ text, assessment }) => locateMistakes(text, assessment.mistakes));
  const { mistakes, changed, others } = compareVersions(
    { text: before.text, mistakes: old! },
    { text: after.text, mistakes: fresh! },
  );
  const fixed = mistakes.filter((m) => m.status === "fixed").length;
  const comparable =
    before.assessment.model === after.assessment.model &&
    before.assessment.rubricVersion === after.assessment.rubricVersion;

  return (
    <>
      <section className="grid gap-3">
        <h2>Your two versions</h2>
        {mistakes.length > 0 && (
          <p className="text-3xl font-bold">
            {fixed} of {mistakes.length} {mistakes.length === 1 ? "mistake" : "mistakes"} fixed
          </p>
        )}
        <div className="grid items-start gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <h3 className="font-bold">Before</h3>
            <p className={TEXT}>
              <MarkedText text={before.text} mistakes={old!} />
            </p>
          </div>
          <div className="grid gap-1">
            <h3 className="font-bold">
              After <span className="font-normal text-muted">(your changes are marked)</span>
            </h3>
            <p className={TEXT}>
              {splitByMistakes(after.text, changed).map((part, i) =>
                part.mistake === undefined ? (
                  part.text
                ) : (
                  <mark key={i} className="rounded bg-accent-soft px-0.5 font-bold text-accent">
                    {part.text}
                  </mark>
                ),
              )}
            </p>
          </div>
        </div>
      </section>
      {mistakes.length > 0 && (
        <section className="grid gap-2">
          <h2>What happened to each mistake</h2>
          <ol className="card divide-y divide-line py-1! sm:py-1!">
            {mistakes.map((m, i) => (
              <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <span>
                  <span className="mr-2 text-muted">{i + 1}.</span>
                  {m.original}
                  {m.status !== "same" && <strong> → {m.now || "(removed)"}</strong>}
                </span>
                <span className={`text-sm font-bold ${STATUS[m.status].style}`}>{STATUS[m.status].text}</span>
              </li>
            ))}
          </ol>
          {others.length > 0 && (
            <p>
              The AI also found {others.length} other {others.length === 1 ? "mistake" : "mistakes"} in the new version.
              You can see {others.length === 1 ? "it" : "them"} below.
            </p>
          )}
        </section>
      )}
      {comparable && (
        <section className="grid gap-2">
          <h2>Scores, before and after</h2>
          <dl className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
            {SKILL_BANDS.map((skill) => (
              <div key={skill}>
                <dt className="text-sm text-muted">{SKILL_BAND_LABELS[skill]}</dt>
                <dd className="font-bold">
                  {before.assessment[skill] === after.assessment[skill]
                    ? stepLabel(after.assessment[skill])
                    : `${stepLabel(before.assessment[skill])} → ${stepLabel(after.assessment[skill])}`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-muted">
            You had feedback for this version, so it does not count in your progress. One small step up or down can also
            be chance.
          </p>
        </section>
      )}
    </>
  );
}
