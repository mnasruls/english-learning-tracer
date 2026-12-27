import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { listExercises } from "@/lib/exercises/queries";
import { SKILL_LABELS, SKILLS } from "@/lib/exercises/types";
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
      {SKILLS.map((skill) => {
        const list = exercises.filter((e) => e.skill === skill);
        if (!list.length) return null;
        return (
          <section key={skill} className="grid gap-2">
            <h2>{SKILL_LABELS[skill]}</h2>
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
