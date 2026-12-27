import { getTips } from "@/app/(app)/history/[id]/actions";
import type { pronunciationResults } from "@/db/schema";
import { overallScore } from "@/lib/speech/pronunciation";
import { weakWords } from "@/lib/speech/tips";
import { SpokenWords, wordLegend } from "./spoken-words";
import { TipsButton } from "./tips-button";

export function SpeakingResult({ result }: { result: typeof pronunciationResults.$inferSelect }) {
  return (
    <>
      <dl className="card grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Overall", overallScore(result)],
          ["Accuracy of sounds", result.accuracy],
          ["Fluency", result.fluency],
          ["Words said", result.completeness],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-bold">{value}%</dd>
          </div>
        ))}
      </dl>
      <section className="grid gap-2">
        <h2>How to improve</h2>
        {result.tips ? (
          <ul className="card grid gap-3">
            {result.tips.tips.map((tip) => (
              <li key={tip.sound}>
                <strong className="block">{tip.sound}</strong>
                {tip.advice}
              </li>
            ))}
          </ul>
        ) : weakWords(result.details).length ? (
          <TipsButton action={getTips.bind(null, result.attemptId ?? 0)} />
        ) : (
          <p className="card">Every word was clear. There is nothing to fix in this recording.</p>
        )}
      </section>
      <section className="grid gap-3">
        <h2>Word by word</h2>
        {result.details.map((item, i) => (
          <div key={i} className="card">
            <SpokenWords item={item} />
          </div>
        ))}
        {wordLegend}
      </section>
    </>
  );
}
