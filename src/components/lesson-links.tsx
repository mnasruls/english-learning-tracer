import Link from "next/link";
import type { Lesson } from "@/lib/lessons";

export function LessonLinks({ lessons }: { lessons: Lesson[] }) {
  if (!lessons.length) return null;
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      {lessons.map((lesson) => (
        <Link key={lesson.slug} href={`/lessons/${lesson.slug}`} className="link">
          Lesson: {lesson.title}
        </Link>
      ))}
    </p>
  );
}
