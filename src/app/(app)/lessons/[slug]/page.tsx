import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListenButton } from "@/components/listen-button";
import { SaveWordButton } from "@/components/word-form";
import { requireUser } from "@/lib/auth/current-user";
import { listExercises } from "@/lib/exercises/queries";
import { SKILL_LABELS } from "@/lib/exercises/types";
import { getLesson, lessonsOf } from "@/lib/lessons";
import { LEVEL_INFO } from "@/lib/levels";

type Props = { params: Promise<{ slug: string }> };

const SMALL_BUTTON = "min-h-9 shrink-0 text-sm font-bold text-accent disabled:opacity-50";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getLesson((await params).slug)?.title };
}

export default async function LessonPage({ params }: Props) {
  const user = await requireUser();
  const lesson = getLesson((await params).slug);
  if (!lesson) notFound();
  const exercises = await listExercises(user.id, lesson.level);
  const practice = lesson.practice.flatMap((slug) => exercises.find((e) => e.slug === slug) ?? []);
  const all = lessonsOf(lesson.level);
  const next = all[all.indexOf(lesson) + 1];

  return (
    <>
      <div className="max-w-prose">
        <Link href={`/levels/${lesson.level}`} className="link">
          {LEVEL_INFO[lesson.level].label}
        </Link>
        <h1 className="mt-2">{lesson.title}</h1>
        <p className="mt-2 text-lg">{lesson.intro}</p>
      </div>

      {lesson.words.length > 0 && (
        <section className="grid gap-2">
          <h2>Words and phrases</h2>
          <ul className="card divide-y divide-line py-1! sm:py-1!">
            {lesson.words.map((item) => (
              <li key={item.word} className="grid gap-1 py-3">
                <p>
                  <strong>{item.word}</strong>: {item.meaning}
                </p>
                <p className="text-muted">{item.example}</p>
                <div className="flex flex-wrap items-center gap-x-5">
                  <ListenButton source={{ text: item.example }} className={SMALL_BUTTON} />
                  <SaveWordButton {...item} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lesson.sections.map((section) => (
        <section key={section.title} className="card grid gap-3">
          <h2>{section.title}</h2>
          <p className="max-w-prose">{section.text}</p>
          {section.examples.length > 0 && (
            <ul className="grid gap-2">
              {section.examples.map((example) => (
                <li key={example.text} className="flex items-start gap-3 rounded-lg bg-accent-soft px-3 py-2">
                  <span className="flex-1 self-center">
                    {example.text}
                    {example.note && <span className="block text-sm text-muted">{example.note}</span>}
                  </span>
                  <ListenButton source={{ text: example.text }} className={SMALL_BUTTON} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {lesson.mistakes.length > 0 && (
        <section className="grid gap-2">
          <h2>Common mistakes</h2>
          <ul className="grid gap-3">
            {lesson.mistakes.map((m) => (
              <li key={m.wrong} className="card grid gap-1">
                <p className="text-bad">✗ {m.wrong}</p>
                <p className="font-bold text-good">✓ {m.right}</p>
                <p className="text-muted">{m.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-2">
        <h2>Now practise</h2>
        <ul className="card divide-y divide-line py-1! sm:py-1!">
          {practice.map((e) => (
            <li key={e.slug}>
              <Link href={`/exercises/${e.slug}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-accent">
                <span className="flex-1">
                  {e.title}
                  <span className="block text-sm text-muted">{SKILL_LABELS[e.skill]}</span>
                </span>
                {e.done && <span className="text-sm font-bold text-good">✓ {e.best === null ? "Done" : `Best ${e.best}%`}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {next && (
        <Link href={`/lessons/${next.slug}`} className="btn-quiet justify-self-start">
          Next lesson: {next.title}
        </Link>
      )}
    </>
  );
}
