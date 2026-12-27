export function formatDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
}

/** For calendar days such as 2026-03-09, which have no timezone. */
export const formatDay = (day: string) => formatDate(new Date(`${day}T00:00:00Z`), "UTC");
