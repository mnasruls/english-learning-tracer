import type { Metadata } from "next";
import { LevelList } from "@/components/level-list";
import { requireUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "Practice" };

export default async function LevelsPage() {
  const user = await requireUser();
  return (
    <>
      <h1>Practice</h1>
      <LevelList current={user.currentLevel} />
    </>
  );
}
