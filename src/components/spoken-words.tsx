import { wordStatus, type SpokenItem, type WordStatus } from "@/lib/speech/pronunciation";
import { ListenButton } from "./listen-button";

const STYLES: Record<WordStatus, { className: string; label: string }> = {
  good: { className: "text-good", label: "good" },
  unclear: { className: "bg-warn-soft text-warn underline decoration-dotted", label: "unclear" },
  wrong: { className: "bg-bad-soft text-bad underline decoration-wavy", label: "wrong" },
  skipped: { className: "text-muted line-through", label: "skipped" },
  extra: { className: "text-muted italic", label: "extra word" },
};

export function SpokenWords({ item }: { item: SpokenItem }) {
  const weak = item.words.filter((w) => ["unclear", "wrong"].includes(wordStatus(w)));
  return (
    <div className="grid gap-3">
      <p className="text-xl leading-relaxed">
        {item.words.map((word, i) => {
          const { className, label } = STYLES[wordStatus(word)];
          return (
            <span key={i}>
              <span className={`rounded px-0.5 underline-offset-4 ${className}`}>{word.word}</span>
              <span className="sr-only"> ({label})</span>{" "}
            </span>
          );
        })}
      </p>
      {weak.length > 0 && (
        <ul className="grid gap-2">
          {weak.map((word, i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <strong>{word.word}</strong>
              {word.sounds.length > 0 && (
                <span>
                  /
                  {word.sounds.map((s, j) => (
                    <span key={j} className={s.accuracy < 80 ? "font-bold text-bad underline" : ""}>
                      {s.ipa}
                    </span>
                  ))}
                  /
                </span>
              )}
              <span className="text-muted">{Math.round(word.accuracy)}%</span>
              <ListenButton source={{ text: word.word }} className="link min-h-10" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const wordLegend = (
  <p className="text-sm text-muted">
    <span className="text-good">Green</span> is good, <span className="bg-warn-soft text-warn">yellow</span> is unclear,{" "}
    <span className="bg-bad-soft text-bad">red</span> is wrong, <span className="line-through">crossed out</span> was
    skipped. The app compares you with US English. Your accent is fine; the goal is that people understand you.
  </p>
);
