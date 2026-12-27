export type DictationWord = { expected: string | null; typed: string | null };
export type DictationItem = { text: string; typed: string; words: DictationWord[] };

/** Ignores capital letters and punctuation, but keeps apostrophes: "its" and "it's" differ. */
export const toWords = (text: string) =>
  text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .split(/[^\p{L}\p{N}']+/u)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean);

export function editDistance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
}

/** Lines up the typed words with the expected ones, so one missing word does not spoil the rest. */
export function compareDictation(text: string, typed: string): DictationItem {
  const a = toWords(text);
  const b = toWords(typed).slice(0, 100);
  // Replacing a word costs less when the two words look alike.
  const swap = (x: string, y: string) => (x === y ? 0 : 0.5 + editDistance(x, y) / Math.max(x.length, y.length));
  const cost = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      cost[i]![j] = Math.min(
        cost[i - 1]![j]! + 1,
        cost[i]![j - 1]! + 1,
        cost[i - 1]![j - 1]! + swap(a[i - 1]!, b[j - 1]!),
      );
    }
  }
  const words: DictationWord[] = [];
  let [i, j] = [a.length, b.length];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && cost[i]![j] === cost[i - 1]![j - 1]! + swap(a[i - 1]!, b[j - 1]!)) {
      words.unshift({ expected: a[--i]!, typed: b[--j]! });
    } else if (i > 0 && cost[i]![j] === cost[i - 1]![j]! + 1) {
      words.unshift({ expected: a[--i]!, typed: null });
    } else {
      words.unshift({ expected: null, typed: b[--j]! });
    }
  }
  return { text, typed, words };
}

export function gradeDictation(items: string[], answers: string[]) {
  const result = items.map((text, i) => compareDictation(text, (answers[i] ?? "").slice(0, 500)));
  const all = result.flatMap((r) => r.words);
  const right = all.filter((w) => w.expected !== null && w.expected === w.typed).length;
  return { result, score: Math.round((right / all.length) * 100) };
}

/** Words that were heard correctly but written wrongly, not words that were missed. */
export const spellingMistakes = (result: DictationItem[]) =>
  result
    .flatMap((r) => r.words)
    .filter(
      (w): w is { expected: string; typed: string } =>
        w.expected !== null &&
        w.typed !== null &&
        w.expected !== w.typed &&
        editDistance(w.expected, w.typed) <= Math.max(1, Math.floor(w.expected.length / 3)),
    );
