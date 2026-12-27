import type { DictationItem } from "@/lib/speech/dictation";

export function DictationResult({ items }: { items: DictationItem[] }) {
  return (
    <ol className="grid gap-3">
      {items.map((item, i) => {
        const right = item.words.every((w) => w.expected === w.typed);
        return (
          <li key={i} className="card grid gap-1">
            <p className="font-bold">{item.text}</p>
            {right ? (
              <p className="text-good">✓ Correct</p>
            ) : (
              <p className="text-lg leading-relaxed">
                {item.words.map((w, j) => (
                  <span key={j}>
                    {w.typed === w.expected ? (
                      w.typed
                    ) : (
                      <>
                        {w.typed && <del className="text-bad">{w.typed}</del>}{" "}
                        {w.expected && <ins className="font-bold text-good no-underline">{w.expected}</ins>}
                      </>
                    )}{" "}
                  </span>
                ))}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
