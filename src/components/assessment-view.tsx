import { SKILL_BAND_LABELS, SKILL_BANDS } from "@/lib/ai/assessment-schema";
import { locateMistakes, splitByMistakes } from "@/lib/ai/mistakes";
import type { getAssessment } from "@/lib/ai/queries";
import { BandMeter } from "./band-meter";
import { MistakeList } from "./mistake-list";

type SavedAssessment = NonNullable<Awaited<ReturnType<typeof getAssessment>>>;

export function AssessmentView({
  text,
  assessment,
  conversation = false,
}: {
  text: string;
  assessment: SavedAssessment;
  conversation?: boolean;
}) {
  const { feedback, mistakes } = assessment;
  const located = locateMistakes(text, mistakes);
  return (
    <>
      <p className="max-w-prose text-lg">{feedback.summary}</p>
      <section className="card grid gap-5 sm:grid-cols-2">
        {SKILL_BANDS.map((skill) => (
          <BandMeter
            key={skill}
            label={conversation && skill === "task" ? "Interaction" : SKILL_BAND_LABELS[skill]}
            step={assessment[skill]}
            reason={feedback[skill].reason}
          />
        ))}
      </section>
      <section className="grid gap-2">
        <h2>Practise next</h2>
        <p className="card">{feedback.next_focus}</p>
      </section>
      <section className="grid gap-2">
        <h2>{conversation ? "What you said" : "Your text"}</h2>
        <p className="card max-w-prose text-lg leading-relaxed whitespace-pre-line">
          {splitByMistakes(text, located).map((part, i) =>
            part.mistake === undefined ? (
              part.text
            ) : (
              <mark key={i} className="rounded bg-bad-soft px-0.5 text-bad underline decoration-wavy underline-offset-4">
                {part.text}
                <sup className="ml-0.5 text-xs">{part.mistake + 1}</sup>
              </mark>
            ),
          )}
        </p>
      </section>
      <section className="grid gap-2">
        <h2>
          {mistakes.length} {mistakes.length === 1 ? "mistake" : "mistakes"}
        </h2>
        <MistakeList mistakes={located} />
      </section>
      {feedback.strengths.length > 0 && (
        <section className="grid gap-2">
          <h2>Done well</h2>
          <ul className="card grid list-inside list-disc gap-1">
            {feedback.strengths.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}
      {feedback.more_natural.length > 0 && (
        <section className="grid gap-2">
          <h2>Correct, but more natural another way</h2>
          <ul className="card grid gap-3">
            {feedback.more_natural.map((n, i) => (
              <li key={i}>
                <span className="text-muted">{n.original}</span>
                <span className="block font-bold">{n.suggestion}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {feedback.corrected_text && (
        <details className="card">
          <summary className="font-bold">Corrected version</summary>
          <p className="mt-3 max-w-prose leading-relaxed whitespace-pre-line">{feedback.corrected_text}</p>
        </details>
      )}
      <p className="text-sm text-muted">AI can be wrong. If a correction looks strange, check it in a dictionary.</p>
    </>
  );
}
