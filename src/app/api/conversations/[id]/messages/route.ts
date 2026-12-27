import { after } from "next/server";
import { z } from "zod";
import { AI_ERROR_TEXT, AiError } from "@/lib/ai/errors";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ChatError, reply, takeTurn } from "@/lib/conversation/chat";
import { MAX_MESSAGE_LENGTH } from "@/lib/conversation/scenarios";
import { spokenItemSchema } from "@/lib/speech/pronunciation";

export const maxDuration = 120;

const bodySchema = z.union([
  z.strictObject({ retry: z.literal(true) }),
  z.strictObject({
    text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    inputMode: z.enum(["text", "voice"]),
    pronunciation: spokenItemSchema.optional(),
  }),
]);

/** Answers with one JSON object per line: `{text}` parts, then `{done}` or `{error}`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Log in again." }, { status: 401 });
  const id = Number((await params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || !Number.isInteger(id) || id < 1 || id > 2 ** 31 - 1) {
    return Response.json({ error: "Write a message first." }, { status: 400 });
  }
  try {
    await takeTurn(user.id, id, "retry" in body.data ? undefined : body.data);
  } catch (error) {
    if (error instanceof ChatError) return Response.json({ error: error.message }, { status: 409 });
    if (error instanceof AiError) return Response.json({ error: AI_ERROR_TEXT[error.code] }, { status: 429 });
    throw error;
  }

  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream({
    start(controller) {
      const send = (line: object) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      };
      const work = reply(user.id, id, (text) => send({ text }))
        .then(() => send({ done: true }))
        .catch((error: Error) => send({ error: error.message }))
        .finally(() => {
          if (open) controller.close();
          open = false;
        });
      // The reply is still saved when the user closes the page.
      after(() => work);
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
