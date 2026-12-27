import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import type { Assessment } from "../../src/lib/ai/assessment-schema";

/** A small local copy of the Claude API, so tests are free and use the real SDK code. */
export type StubReply = { status?: number; stop_reason?: string; json?: unknown; text?: string };
export type StubRequest = {
  system: string;
  model: string;
  messages: { role: string; content: unknown }[];
  stream?: boolean;
  output_config?: { format?: { schema: { properties: Record<string, unknown> } } };
};

export async function startAiStub(reply: (body: StubRequest) => StubReply | Promise<StubReply>, port = 0) {
  const requests: StubRequest[] = [];
  const server = createServer(async (request, response) => {
    const body = JSON.parse(await readBody(request)) as StubRequest;
    requests.push(body);
    const r = await reply(body);
    response.setHeader("content-type", "application/json");
    if (r.status && r.status >= 400) {
      response.statusCode = r.status;
      response.end(JSON.stringify({ type: "error", error: { type: "api_error", message: "stub" } }));
      return;
    }
    const text = r.text ?? JSON.stringify(r.json);
    const message = {
      id: "msg_stub",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-6",
      content: [{ type: "text", text }],
      stop_reason: r.stop_reason ?? "end_turn",
      stop_sequence: null,
      usage: { input_tokens: 1000, output_tokens: 500 },
    };
    if (!body.stream) {
      response.end(JSON.stringify(message));
      return;
    }
    response.setHeader("content-type", "text/event-stream");
    const send = (type: string, data: object) =>
      response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    send("message_start", { message: { ...message, content: [], stop_reason: null } });
    send("content_block_start", {
      index: 0,
      content_block: { type: "thinking", thinking: "", signature: "" },
    });
    send("content_block_delta", { index: 0, delta: { type: "signature_delta", signature: "stub-signature" } });
    send("content_block_stop", { index: 0 });
    send("content_block_start", { index: 1, content_block: { type: "text", text: "" } });
    for (const part of text.match(/.{1,12}/gs) ?? []) {
      send("content_block_delta", { index: 1, delta: { type: "text_delta", text: part } });
    }
    send("content_block_stop", { index: 1 });
    send("message_delta", {
      delta: { stop_reason: message.stop_reason, stop_sequence: null },
      usage: { output_tokens: 500 },
    });
    send("message_stop", {});
    response.end();
  });
  await new Promise<void>((done) => server.listen(port, "127.0.0.1", done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    close: () => new Promise((done) => server.close(done)),
  };
}

async function readBody(request: IncomingMessage) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body;
}

const band = (cefr: "A2" | "B1", position: "low" | "mid" | "high") => ({ cefr, position, reason: "Evidence." });

export const sampleAssessment: Assessment = {
  grammar: band("A2", "low"),
  vocabulary: band("A2", "high"),
  clarity: band("B1", "low"),
  task: band("B1", "mid"),
  summary: "The meaning is clear, but verbs need work.",
  mistakes: [
    { original: "She go", correction: "She goes", category: "agreement", explanation: "Add -es with she." },
    { original: "becaus", correction: "because", category: "spelling", explanation: "It ends in -se." },
    { original: "not in the text", correction: "x", category: "other", explanation: "Invented." },
  ],
  more_natural: [{ original: "very big", suggestion: "huge" }],
  strengths: [],
  next_focus: "Practise the present simple.",
  corrected_text: "She goes to school because she likes it.",
};
