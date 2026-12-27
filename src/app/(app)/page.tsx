import Link from "next/link";
import { LevelList } from "@/components/level-list";
import { requireUser } from "@/lib/auth/current-user";
import { LEVEL_INFO } from "@/lib/levels";
import { loadProgress, nextCheckpoint } from "@/lib/progress/queries";
import { checkpointDue, suggestNextLevel } from "@/lib/progress/stats";
import { dayKey } from "@/lib/progress/time";

export default async function HomePage() {
  const user = await requireUser();
  const { writings } = await loadProgress(user.id);
  const due = user.placedAt !== null && checkpointDue(writings, dayKey(new Date(), user.timezone), user.timezone);
  const checkpoint = due ? await nextCheckpoint(user.id, user.currentLevel) : undefined;
  const nextLevel = suggestNextLevel(user.currentLevel, writings);
  return (
    <>
      <h1>Hello, {user.username}</h1>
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
      {checkpoint && (
        <section className="card grid justify-items-start gap-3">
          <h2>Monthly checkpoint</h2>
          <p>Write one text without any help. Comparing checkpoints is the fairest way to see your progress.</p>
          <Link href={`/exercises/${checkpoint.slug}`} className="btn">
            Start: {checkpoint.title}
          </Link>
        </section>
      )}
      <section className="grid gap-3">
        <h2>Choose a level</h2>
        <LevelList current={user.currentLevel} />
      </section>
    </>
  );
}
