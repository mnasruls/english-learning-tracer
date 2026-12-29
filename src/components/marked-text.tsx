import { splitByMistakes } from "@/lib/ai/mistakes";

/** A text with every mistake underlined and numbered. */
export function MarkedText({ text, mistakes }: { text: string; mistakes: { start: number; end: number }[] }) {
  return splitByMistakes(text, mistakes).map((part, i) =>
    part.mistake === undefined ? (
      part.text
    ) : (
      <mark key={i} className="rounded bg-bad-soft px-0.5 text-bad underline decoration-wavy underline-offset-4">
        {part.text}
        <sup className="ml-0.5 text-xs">{part.mistake + 1}</sup>
      </mark>
    ),
  );
}
