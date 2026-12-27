type Quote = { original: string };

/** Same length as the input, so positions stay valid. */
const plain = (text: string) =>
  text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, " ").toLowerCase();

/**
 * Finds each quoted mistake in the text, giving every one its own place.
 * Quotes that are not in the text are dropped: the AI made them up.
 */
export function locateMistakes<M extends Quote>(text: string, mistakes: M[]) {
  const haystack = plain(text);
  const taken: { start: number; end: number }[] = [];
  const found: (M & { start: number; end: number })[] = [];
  let from = 0;
  for (const mistake of mistakes) {
    const needle = plain(mistake.original.trim());
    if (!needle) continue;
    const place = findFree(haystack, needle, from, taken) ?? findFree(haystack, needle, 0, taken);
    if (!place) continue;
    taken.push(place);
    from = place.start;
    found.push({ ...mistake, ...place });
  }
  return found.sort((a, b) => a.start - b.start);
}

const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);

function findFree(text: string, needle: string, from: number, taken: { start: number; end: number }[]) {
  for (let start = text.indexOf(needle, from); start !== -1; start = text.indexOf(needle, start + 1)) {
    const end = start + needle.length;
    const cutsWord =
      (isWord(needle[0]) && isWord(text[start - 1])) || (isWord(needle.at(-1)) && isWord(text[end]));
    if (!cutsWord && !taken.some((t) => start < t.end && end > t.start)) return { start, end };
  }
  return undefined;
}

/** Splits the text into normal parts and marked mistakes. */
export function splitByMistakes(text: string, mistakes: { start: number; end: number }[]) {
  const parts: { text: string; mistake?: number }[] = [];
  let position = 0;
  mistakes.forEach(({ start, end }, i) => {
    if (start < position) return;
    if (start > position) parts.push({ text: text.slice(position, start) });
    parts.push({ text: text.slice(start, end), mistake: i });
    position = end;
  });
  if (position < text.length) parts.push({ text: text.slice(position) });
  return parts;
}
