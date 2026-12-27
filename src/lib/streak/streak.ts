import { addDays, weekStart } from "../progress/time";

/**
 * Days in a row with the goal reached. One missed day per week (Monday to Sunday)
 * is free, but never two days in a row. Today does not break the streak while it is still going.
 */
export function computeStreak(countByDay: Map<string, number>, goal: number, today: string) {
  const reached = (day: string) => (countByDay.get(day) ?? 0) >= goal;
  const first = [...countByDay.keys()].sort()[0];
  let streak = reached(today) ? 1 : 0;
  let missedBefore = false;
  let freeWeek: string | undefined;
  if (first) {
    for (let day = addDays(today, -1); day >= first; day = addDays(day, -1)) {
      if (reached(day)) {
        streak += 1;
        missedBefore = false;
        continue;
      }
      const week = weekStart(day);
      if (week === freeWeek || missedBefore) break;
      freeWeek = week;
      missedBefore = true;
    }
  }
  return { streak, doneToday: countByDay.get(today) ?? 0, goal };
}
