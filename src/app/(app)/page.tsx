import Link from "next/link";
import { LevelList } from "@/components/level-list";
import { requireUser } from "@/lib/auth/current-user";

export default async function HomePage() {
  const user = await requireUser();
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
      <section className="grid gap-3">
        <h2>Choose a level</h2>
        <LevelList current={user.currentLevel} />
      </section>
    </>
  );
}
