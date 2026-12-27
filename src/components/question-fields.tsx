import type { PublicQuestion } from "@/lib/exercises/quiz";

export function QuestionFields({ questions, offset = 0 }: { questions: PublicQuestion[]; offset?: number }) {
  return questions.map((question, i) => (
    <fieldset key={question.q} className="card">
      <legend className="sr-only">Question {offset + i + 1}</legend>
      <p className="mb-3 font-bold">
        {offset + i + 1}. {question.q}
      </p>
      <div className="grid gap-2">
        {question.options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 has-checked:border-accent has-checked:bg-accent-soft"
          >
            <input type="radio" name={`q${offset + i}`} value={option} className="size-4 accent-accent" />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  ));
}
