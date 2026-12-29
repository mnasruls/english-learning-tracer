import advanced from "../../../content/lessons/advanced.json";
import beginner from "../../../content/lessons/beginner.json";
import intermediate from "../../../content/lessons/intermediate.json";
import professional from "../../../content/lessons/professional.json";
import { LEVELS, type Level } from "../levels";
import { lessonFileSchema } from "./types";

// Lessons are the same for everybody and need no database, so they are part of the app itself.
const files = { beginner, intermediate, advanced, professional };
const lessons = LEVELS.flatMap((level) => lessonFileSchema.parse(files[level]).map((l) => ({ ...l, level })));
export type Lesson = (typeof lessons)[number];

export const lessonsOf = (level: Level) => lessons.filter((l) => l.level === level);
export const getLesson = (slug: string) => lessons.find((l) => l.slug === slug);
/** The lessons that prepare for an exercise. */
export const lessonsFor = (exercise: string) => lessons.filter((l) => l.practice.includes(exercise));
