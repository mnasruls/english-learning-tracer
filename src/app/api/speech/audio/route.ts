import type { NextRequest } from "next/server";
import { cancelUsage, reserveUsage } from "@/lib/ai/usage";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getExercise } from "@/lib/exercises/queries";
import { speechConfigured, synthesize } from "@/lib/speech/azure";

/** `?slug=…&item=0` reads an exercise item, so a dictation page never contains its own answer. */
async function findText(params: URLSearchParams) {
  const slug = params.get("slug");
  if (!slug) return params.get("text")?.trim().slice(0, 600);
  const exercise = await getExercise(slug);
  return exercise && "items" in exercise.content ? exercise.content.items[Number(params.get("item"))] : undefined;
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return Response.json({}, { status: 401 });
  const params = request.nextUrl.searchParams;
  const text = await findText(params);
  if (!text) return Response.json({}, { status: 404 });

  // Without Azure the browser reads the text with its own voice.
  const fallback = () => Response.json({ text }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!speechConfigured()) return fallback();
  let reservation: number | undefined;
  try {
    reservation = await reserveUsage(user.id, "voice");
    const audio = await synthesize(text, params.has("slow"));
    return new Response(audio, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=2592000" },
    });
  } catch (error) {
    console.error(error);
    if (reservation) await cancelUsage(reservation);
    return fallback();
  }
}
