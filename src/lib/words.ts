export const MAX_WORDS = 1000;

export function countWords(text: string) {
  return text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
}
