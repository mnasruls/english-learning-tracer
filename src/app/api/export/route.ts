import { getCurrentUser } from "@/lib/auth/current-user";
import { exportData } from "@/lib/export";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Log in first.", { status: 401 });
  return new Response(JSON.stringify(await exportData(user), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="english-tracker.json"',
      "Cache-Control": "no-store",
    },
  });
}
