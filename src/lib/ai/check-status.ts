/** After this time a check that never finished may be started again. */
export const STALE_MINUTES = 5;

export function checkStatus(row: { status: string; checkStartedAt: Date | null }) {
  const started = row.checkStartedAt?.getTime() ?? 0;
  const running = row.status === "pending" && Date.now() - started < STALE_MINUTES * 60_000;
  return running ? "running" : "failed";
}
