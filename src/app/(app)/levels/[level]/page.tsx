import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/current-user";
import { isLevel, LEVEL_INFO } from "@/lib/levels";

export default async function LevelPage({ params }: { params: Promise<{ level: string }> }) {
  await requireUser();
  const { level } = await params;
  if (!isLevel(level)) notFound();
  return (
    <>
      <h1>{LEVEL_INFO[level].label}</h1>
      <p className="card text-muted">Exercises arrive in Phase 2.</p>
    </>
  );
}
