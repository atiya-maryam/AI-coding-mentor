import { MAX_BODY, MAX_REPLY, requestSchema, type ChatRequest } from "./types";

const fail = (status: number, error: string, retry?: number) =>
  Response.json({ error }, { status, headers: retry ? { "Retry-After": String(retry) } : {} });

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > MAX_BODY) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

// A shared budget for one process. Public multi-instance deployments need a shared store.
export function createBudget(limit = 30, now = Date.now) {
  let count = 0;
  let until = 0;
  return () => {
    const time = now();
    if (time >= until) {
      count = 0;
      until = time + 60000;
    }
    return ++count > limit ? Math.ceil((until - time) / 1000) : 0;
  };
}

type Generator = (input: ChatRequest, signal: AbortSignal) => Promise<string | undefined>;
export type Streamer = (input: ChatRequest, signal: AbortSignal) => AsyncIterable<string>;

const CONTINUE = "\n\n… Ask me to continue.";

function providerError(error: unknown, signal: AbortSignal) {
  if (signal.aborted) return fail(504, "The request stopped. Please try again.");
  if (error && typeof error === "object" && "status" in error && error.status === 429) {
    return fail(429, "The mentor is at capacity. Please try again later.", 60);
  }
  return fail(502, "Could not reach the mentor. Please try again.");
}

// Server-sent events: {"delta": "..."} chunks, then {"done": true} or {"error": "..."}.
async function streamReply(stream: Streamer, input: ChatRequest, request: Request, timeoutMs: number) {
  const local = new AbortController();
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeoutMs), local.signal]);
  const iterator = stream(input, signal)[Symbol.asyncIterator]();
  const stop = () => {
    local.abort();
    void iterator.return?.()?.catch(() => {});
  };

  // Wait for the first visible text so early failures keep their HTTP status codes.
  let first = "";
  try {
    while (!first) {
      const next = await iterator.next();
      if (next.done) break;
      first = next.value.trimStart();
    }
  } catch (error) {
    const response = providerError(error, signal);
    stop();
    return response;
  }
  if (!first) {
    stop();
    return fail(502, "No reply received. Try rephrasing your question.");
  }

  const encoder = new TextEncoder();
  const limit = MAX_REPLY - 40;
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      let total = 0;
      let chunk = first;
      try {
        while (true) {
          if (total + chunk.length > limit) {
            send({ delta: chunk.slice(0, limit - total) + CONTINUE });
            stop();
            break;
          }
          if (chunk) send({ delta: chunk });
          total += chunk.length;
          const next = await iterator.next();
          if (next.done) break;
          chunk = next.value;
        }
        send({ done: true });
      } catch {
        if (!request.signal.aborted && !local.signal.aborted) {
          send({ error: signal.aborted ? "The reply took too long and stopped." : "The reply was interrupted." });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by a cancelled reader.
        }
      }
    },
    cancel: stop,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}

export function createChatHandler(
  generate: Generator | null,
  take = createBudget(),
  timeoutMs = 30000,
  stream: Streamer | null = null,
) {
  return async (request: Request) => {
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail(415, "Use a JSON request.");
    }
    const large = () => fail(413, "That request is too large. Try a smaller example.");
    if (Number(request.headers.get("content-length")) > MAX_BODY) return large();
    let body: unknown;
    try {
      const text = await readBody(request);
      if (text === null) return large();
      body = JSON.parse(text);
    } catch {
      return fail(400, "Malformed JSON.");
    }
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) return fail(400, "Check your profile and message length.");
    if (!generate) return fail(503, "AI chat is not configured. You can still use the practice lab.");
    const retry = take();
    if (retry) return fail(429, "Chat is busy. Please wait a minute and retry.", retry);

    if (stream && request.headers.get("accept")?.includes("text/event-stream")) {
      return streamReply(stream, parsed.data, request, timeoutMs * 2);
    }

    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = AbortSignal.any([request.signal, timeout]);
    try {
      const text = (await generate(parsed.data, signal))?.trim();
      if (!text) return fail(502, "No reply received. Try rephrasing your question.");
      const reply = text.length > MAX_REPLY ? text.slice(0, MAX_REPLY - 40) + CONTINUE : text;
      return Response.json({ reply }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return providerError(error, signal);
    }
  };
}
