import { AI_ERROR_TEXT, AiError } from "@/lib/ai/errors";
import { cancelUsage, reserveUsage } from "@/lib/ai/usage";
import { getCurrentUser } from "@/lib/auth/current-user";
import { issueToken, speechConfigured } from "@/lib/speech/azure";

const error = (message: string, status: number) => Response.json({ error: message }, { status });

/** One token per recording, which is also how recordings are counted. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return error("Log in again.", 401);
  if (!speechConfigured()) return error("Pronunciation is not set up yet. Check the AZURE_SPEECH settings.", 503);
  let reservation: number;
  try {
    reservation = await reserveUsage(user.id, "recording");
  } catch (e) {
    if (e instanceof AiError) return error(AI_ERROR_TEXT.limit, 429);
    throw e;
  }
  try {
    return Response.json(await issueToken(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    await cancelUsage(reservation);
    return error("The speech service is not available right now. Try again in a few minutes.", 502);
  }
}
