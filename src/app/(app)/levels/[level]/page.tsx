import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { listExercises } from "@/lib/exercises/queries";
import { SKILL_LABELS, SKILLS } from "@/lib/exercises/types";
import { lessonsOf } from "@/lib/lessons";
import { LESSON_KIND_LABELS } from "@/lib/lessons/types";
import { isLevel, LEVEL_INFO, LEVELS } from "@/lib/levels";
import { setLevel } from "./actions";

type Props = { params: Promise<{ level: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level } = await params;
  return { title: isLevel(level) ? LEVEL_INFO[level].label : undefined };
}

export default async function LevelPage({ params }: Props) {
  const user = await requireUser();
  const { level } = await params;
  if (!isLevel(level)) notFound();
  const exercises = await listExercises(user.id, level);
  const info = LEVEL_INFO[level];
  const lessons = lessonsOf(level);
  const done = new Set(exercises.filter((e) => e.done).map((e) => e.slug));
  const skills = SKILLS.map((skill) => {
    const list = exercises.filter((e) => e.skill === skill);
    return { skill, list, done: list.filter((e) => e.done).length };
  }).filter((s) => s.list.length);

  return (
    <>
      <nav aria-label="Levels" className="flex flex-wrap gap-2">
        {LEVELS.map((l) => (
          <Link
            key={l}
            href={`/levels/${l}`}
            aria-current={l === level ? "page" : undefined}
            className={l === level ? "btn" : "btn-quiet"}
          >
            {LEVEL_INFO[l].label}
          </Link>
        ))}
      </nav>
      <div className="grid justify-items-start gap-2">
        <h1>
          {info.label} <span className="font-normal text-muted">{info.cefr}</span>
        </h1>
        <p className="text-muted">{info.focus}</p>
        {level === user.currentLevel ? (
          <span className="tag">Your level</span>
        ) : (
          <form action={setLevel.bind(null, level)}>
            <button className="link min-h-10">Make this my level</button>
          </form>
        )}
      </div>
      <nav aria-label="On this page" className="flex flex-wrap gap-x-4">
        <a href="#lessons" className="link inline-flex min-h-10 items-center">
          Lessons
        </a>
        {skills.map(({ skill }) => (
          <a key={skill} href={`#${skill}`} className="link inline-flex min-h-10 items-center">
            {SKILL_LABELS[skill]}
          </a>
        ))}
      </nav>
      <section id="lessons" className="grid scroll-mt-4 gap-2">
        <h2>Lessons</h2>
        <p className="text-muted">Read a lesson first, then do its exercises.</p>
        <ul className="card divide-y divide-line py-1! sm:py-1!">
          {lessons.map((lesson) => {
            const finished = lesson.practice.filter((slug) => done.has(slug)).length;
            return (
              <li key={lesson.slug}>
                <Link href={`/lessons/${lesson.slug}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-accent">
                  <span className="flex-1">
                    {lesson.title}
                    <span className="block text-sm text-muted">{LESSON_KIND_LABELS[lesson.kind]}</span>
                  </span>
                  <span className={`text-sm ${finished === lesson.practice.length ? "font-bold text-good" : "text-muted"}`}>
                    {finished} of {lesson.practice.length} done
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      {skills.map(({ skill, list, done: finished }) => {
        return (
          <section key={skill} id={skill} className="grid scroll-mt-4 gap-2">
            <h2>
              {SKILL_LABELS[skill]}{" "}
              <span className="text-base font-normal text-muted">
                {finished} of {list.length} done
              </span>
            </h2>
            <ul className="card divide-y divide-line py-1! sm:py-1!">
              {list.map((e) => (
                <li key={e.slug}>
                  <Link href={`/exercises/${e.slug}`} className="flex min-h-12 items-center gap-3 py-2 hover:text-accent">
                    <span className="flex-1">
                      {e.title} {e.isCheckpoint && <span className="tag">Checkpoint</span>}
                    </span>
                    {e.done && (
                      <span className="text-sm font-bold text-good">
                        ✓ {e.best === null ? "Done" : `Best ${e.best}%`}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!exercises.length && <p className="card">No exercises yet. Run “npm run content:sync”.</p>}
    </>
  );
}
