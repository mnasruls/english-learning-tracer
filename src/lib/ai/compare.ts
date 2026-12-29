type Span = { start: number; end: number };
type Token = Span & { text: string };

/** Words and punctuation marks, with their place in the text. */
function tokenize(text: string): Token[] {
  const pattern = /[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu;
  return [...text.replace(/[‘’]/g, "'").matchAll(pattern)].map((m) => ({
    text: m[0],
    start: m.index,
    end: m.index + m[0].length,
  }));
}

/** Two very long texts would need too much memory. They are then treated as completely different. */
const MAX_CELLS = 9_000_000;

/** For each old token, the place of the same token in the new text, or -1 (longest common subsequence). */
function matchTokens(a: Token[], b: Token[]) {
  const match = new Array<number>(a.length).fill(-1);
  const width = b.length + 1;
  if (a.length * b.length > MAX_CELLS) return match;
  const best = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      best[i * width + j] =
        a[i]!.text === b[j]!.text
          ? best[(i + 1) * width + j + 1]! + 1
          : Math.max(best[(i + 1) * width + j]!, best[i * width + j + 1]!);
    }
  }
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i]!.text === b[j]!.text) match[i++] = j++;
    else if (best[(i + 1) * width + j]! >= best[i * width + j + 1]!) i++;
    else j++;
  }
  return match;
}

const same = (a: Token[], b: Token[]) => a.length === b.length && a.every((t, i) => t.text === b[i]!.text);
const contains = (list: Token[], part: Token[]) =>
  part.length > 0 && list.some((_, i) => same(list.slice(i, i + part.length), part));
const overlaps = (a: Span, b: Span) => a.start < b.end && a.end > b.start;

export type MistakeStatus = "fixed" | "not_right" | "same";

/**
 * Follows every mistake of the old text into the new one. Code finds what changed;
 * the mistakes that the AI found in the new text decide whether a change was right.
 */
export function compareVersions<Old extends Span & { correction: string }, New extends Span>(
  before: { text: string; mistakes: Old[] },
  after: { text: string; mistakes: New[] },
) {
  const [a, b] = [tokenize(before.text), tokenize(after.text)];
  const match = matchTokens(a, b);
  const seen = new Set<New>();

  const mistakes = before.mistakes.map((mistake) => {
    const inside = a.flatMap((t, i) => (overlaps(t, mistake) ? [i] : []));
    const first = inside[0] ?? 0;
    const last = inside.at(-1) ?? 0;
    // The nearest unchanged words on both sides show where this part is in the new text.
    let left = first - 1;
    while (left >= 0 && match[left] === -1) left--;
    let right = last + 1;
    while (right < a.length && match[right] === -1) right++;
    const old = a.slice(first, last + 1);
    const now = b.slice(left < 0 ? 0 : match[left]! + 1, right < a.length ? match[right]! : b.length);
    const place = { start: now[0]?.start ?? 0, end: now.at(-1)?.end ?? 0 };
    const found = after.mistakes.filter((m) => overlaps(m, place));
    found.forEach((m) => seen.add(m));

    const untouched = contains(now, old) && !contains(now, tokenize(mistake.correction));
    const status: MistakeStatus =
      same(now, old) || (untouched && found.length) ? "same" : found.length ? "not_right" : "fixed";
    return { ...mistake, status, now: after.text.slice(place.start, place.end) };
  });

  const kept = new Set(match);
  const changed: Span[] = [];
  b.forEach((token, i) => {
    if (kept.has(i)) return;
    if (i > 0 && !kept.has(i - 1) && changed.length) changed.at(-1)!.end = token.end;
    else changed.push({ start: token.start, end: token.end });
  });
  return { mistakes, changed, others: after.mistakes.filter((m) => !seen.has(m)) };
}
