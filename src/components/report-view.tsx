import Link from "next/link";
import { formatDay } from "@/lib/dates";
import type { Report } from "@/lib/progress/report-schema";

export function ReportView({
  report,
  weekStart,
  titles,
}: {
  report: Report;
  weekStart: string;
  titles: Map<string, string>;
}) {
  const list = (title: string, items: string[]) =>
    items.length > 0 && (
      <div>
        <h3 className="font-bold">{title}</h3>
        <ul className="list-inside list-disc">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    );
  const exercises = report.exercises.filter((e) => titles.has(e.slug));
  return (
    <section className="card grid gap-4">
      <div>
        <h2>Weekly report</h2>
        <p className="text-sm text-muted">Week of {formatDay(weekStart)}</p>
      </div>
      <p className="max-w-prose text-lg">{report.summary}</p>
      {list("Better", report.improved)}
      {list("Not better yet", report.not_improved)}
      {report.repeated_mistake && (
        <div className="grid gap-1">
          <h3 className="font-bold">Mistake to fix: {report.repeated_mistake.title}</h3>
          <p>{report.repeated_mistake.explanation}</p>
          <ul>
            {report.repeated_mistake.examples.map((e, i) => (
              <li key={i}>
                <del className="text-bad">{e.original}</del>{" "}
                <ins className="font-bold text-good no-underline">{e.correction}</ins>
              </li>
            ))}
          </ul>
        </div>
      )}
      {exercises.length > 0 && (
        <div className="grid gap-2">
          <h3 className="font-bold">Do these next</h3>
          <ul className="grid gap-2">
            {exercises.map((e) => (
              <li key={e.slug}>
                <Link href={`/exercises/${e.slug}`} className="link">
                  {titles.get(e.slug)}
                </Link>
                <span className="block text-muted">{e.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
