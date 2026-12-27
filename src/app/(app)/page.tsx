import Link from "next/link";
import { LevelList } from "@/components/level-list";
import { requireUser } from "@/lib/auth/current-user";
import { LEVEL_INFO } from "@/lib/levels";
import { loadProgress, nextCheckpoint } from "@/lib/progress/queries";
import { checkpointDue, isDue, suggestNextLevel } from "@/lib/progress/stats";
import { loadStreak } from "@/lib/streak/queries";
import { countDue } from "@/lib/words/review";
import { dayKey } from "@/lib/progress/time";

export default async function HomePage() {
  const user = await requireUser();
  const [{ writings }, streak, dueWords] = await Promise.all([
    loadProgress(user.id),
    loadStreak(user),
    countDue(user.id),
  ]);
  const due = user.placedAt !== null && checkpointDue(writings, dayKey(new Date(), user.timezone), user.timezone);
  const checkpoint = due ? await nextCheckpoint(user.id, user.currentLevel) : undefined;
  const reading = user.placedAt ? await nextCheckpoint(user.id, user.currentLevel, "read_aloud") : undefined;
  const readAloud = reading && isDue(reading.last, dayKey(new Date(), user.timezone), user.timezone) ? reading : undefined;
  const nextLevel = suggestNextLevel(user.currentLevel, writings);
  return (
    <>
      <h1>Hello, {user.username}</h1>
      <section className="card flex flex-wrap items-center gap-x-8 gap-y-3" aria-label="Today">
        <p>
          <strong className="block text-2xl">
            {streak.streak} {streak.streak === 1 ? "day" : "days"}
          </strong>
          <span className="text-muted">in a row</span>
        </p>
        <p>
          <strong className="block text-2xl">
            {Math.min(streak.doneToday, streak.goal)} of {streak.goal}
          </strong>
          <span className="text-muted">{streak.doneToday >= streak.goal ? "today’s goal reached" : "done today"}</span>
        </p>
        <p className="flex flex-wrap gap-x-5 gap-y-2 sm:ml-auto">
          {dueWords > 0 && (
            <Link href="/words/review" className="link">
              Review {dueWords} {dueWords === 1 ? "word" : "words"}
            </Link>
          )}
          <Link href="/history" className="link">
            History
          </Link>
          <Link href="/family" className="link">
            Family
          </Link>
        </p>
      </section>
      {!user.placedAt && (
        <section className="card grid justify-items-start gap-3">
          <h2>Find your level</h2>
          <p>Answer 20 short questions and the app suggests where to start. It takes about 5 minutes.</p>
          <Link href="/placement" className="btn">
            Start the test
          </Link>
        </section>
      )}
      {nextLevel && (
        <section className="card grid justify-items-start gap-3">
          <h2>You may be ready for {LEVEL_INFO[nextLevel].label}</h2>
          <p>Your last two checkpoints both reached that level. You decide when to move.</p>
          <Link href={`/levels/${nextLevel}`} className="btn">
            Look at {LEVEL_INFO[nextLevel].label}
          </Link>
        </section>
      )}
      {(checkpoint || readAloud) && (
        <section className="card grid justify-items-start gap-3">
          <h2>Monthly checkpoint</h2>
          <p>Work without any help. Comparing checkpoints is the fairest way to see your progress.</p>
          <div className="flex flex-wrap gap-3">
            {checkpoint && (
              <Link href={`/exercises/${checkpoint.slug}`} className="btn">
                Write: {checkpoint.title}
              </Link>
            )}
            {readAloud && (
              <Link href={`/exercises/${readAloud.slug}`} className="btn-quiet">
                Read aloud: {readAloud.title}
              </Link>
            )}
          </div>
        </section>
      )}
      <section className="grid gap-3">
        <h2>Choose a level</h2>
        <LevelList current={user.currentLevel} />
      </section>
    </>
  );
}
