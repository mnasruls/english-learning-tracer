import Link from "next/link";
import type { PlanItem } from "@/lib/plan/plan";

export function TodayPlan({ items }: { items: PlanItem[] }) {
  if (!items.length) return null;
  const done = items.filter((i) => i.done).length;
  return (
    <section className="grid gap-2" aria-labelledby="plan">
      <h2 id="plan">
        Today’s plan{" "}
        <span className="text-base font-normal text-muted">
          {done} of {items.length} done
        </span>
      </h2>
      <ul className="card divide-y divide-line py-1! sm:py-1!">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="flex min-h-14 items-center gap-3 py-2 hover:text-accent">
              <span className="flex-1">
                <span className={`block font-bold ${item.done ? "text-muted" : ""}`}>{item.title}</span>
                <span className="block text-sm text-muted">{item.detail}</span>
              </span>
              {item.done && <span className="text-sm font-bold text-good">✓ Done</span>}
            </Link>
          </li>
        ))}
      </ul>
      {done === items.length && <p className="text-good">You finished today’s plan. A new one comes tomorrow.</p>}
    </section>
  );
}
