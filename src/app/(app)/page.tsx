import { LevelList } from "@/components/level-list";
import { requireUser } from "@/lib/auth/current-user";

export default async function HomePage() {
  const user = await requireUser();
  return (
    <>
      <h1>Hello, {user.username}</h1>
      <section className="grid gap-3">
        <h2>Choose a level</h2>
        <LevelList current={user.currentLevel} />
      </section>
    </>
  );
}
