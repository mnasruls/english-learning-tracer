import type { Question } from "./types";

/** What the browser may see before the quiz is submitted: no answer, no explanation. */
export type PublicQuestion = { q: string; options: string[] };
export type QuizResultItem = { q: string; chosen: string | null; answer: string; why: string };

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Mixes the options in an order that is always the same for one question. */
export function toPublicQuestion(question: Question): PublicQuestion {
  const options = [question.answer, ...question.wrong].sort(
    (a, b) => hash(question.q + a) - hash(question.q + b),
  );
  return { q: question.q, options };
}

export function gradeQuiz(questions: Question[], choices: (string | null)[]) {
  const result: QuizResultItem[] = questions.map(({ q, answer, wrong, why }, i) => {
    const chosen = choices[i] ?? null;
    return { q, answer, why, chosen: chosen === answer || wrong.includes(chosen ?? "") ? chosen : null };
  });
  const correct = result.filter((r) => r.chosen === r.answer).length;
  return { result, correct, score: Math.round((correct / questions.length) * 100) };
}
