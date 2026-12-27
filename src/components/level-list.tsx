import Link from "next/link";
import { LEVEL_INFO, LEVELS, type Level } from "@/lib/levels";

export function LevelList({ current }: { current: Level }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {LEVELS.map((level) => {
        const info = LEVEL_INFO[level];
        return (
          <li key={level}>
            <Link href={`/levels/${level}`} className="card block h-full hover:border-accent">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold">{info.label}</span>
                <span className="text-muted">{info.cefr}</span>
                {level === current && <span className="tag">Your level</span>}
              </span>
              <span className="mt-1 block text-muted">{info.focus}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
