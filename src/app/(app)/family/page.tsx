import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/current-user";
import { LEVEL_INFO } from "@/lib/levels";
import { loadFamily } from "@/lib/streak/queries";

export const metadata: Metadata = { title: "Family" };

export default async function FamilyPage() {
  const user = await requireUser();
  const family = await loadFamily(user.id);
  return (
    <>
      <h1>Family</h1>
      {family.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {family.map((person) => (
            <li key={person.username} className="card grid gap-1">
              <strong className="text-lg">{person.username}</strong>
              <span>{LEVEL_INFO[person.level].label}</span>
              <span>
                Streak: {person.streak} {person.streak === 1 ? "day" : "days"}
              </span>
              <span className="text-muted">
                {person.activities} activities on {person.activeDays} days in the last 4 weeks
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card">Nobody is sharing progress yet. Each person can turn it on in their own settings.</p>
      )}
      <p className="text-muted">
        {user.shareProgress ? "You are sharing your progress." : "You are not sharing your progress."}{" "}
        <Link href="/settings" className="link">
          Change
        </Link>
      </p>
    </>
  );
}
