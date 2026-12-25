import type { ChatRequest } from "./types";

export type StreamEvent = { delta?: string; done?: boolean; error?: string };

// Parses "data: {...}\n\n" server-sent events from a byte stream.
export async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let end: number;
      while ((end = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const data = block
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (!data) continue;
        try {
          const event: unknown = JSON.parse(data);
          if (event && typeof event === "object") yield event as StreamEvent;
        } catch {
          // Ignore a malformed event rather than failing the whole reply.
        }
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Thrown when a reply ends early. `partial` holds the text received so far.
 * `reason` is empty when the learner pressed Stop, otherwise it explains the interruption.
 */
export class StoppedError extends Error {
  constructor(
    readonly partial: string,
    readonly reason = "",
  ) {
    super(reason || "Stopped.");
  }
}

export async function askMentor(
  input: ChatRequest,
  abort: AbortSignal,
  onDelta?: (text: string) => void,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(onDelta ? { Accept: "text/event-stream, application/json" } : {}),
      },
      body: JSON.stringify(input),
      signal: AbortSignal.any([abort, AbortSignal.timeout(onDelta ? 90000 : 40000)]),
    });
  } catch {
    if (abort.aborted) throw new StoppedError("");
    throw new Error("The connection stopped. Please try again.");
  }

  if (response.ok && onDelta && response.body && response.headers.get("content-type")?.includes("text/event-stream")) {
    let text = "";
    try {
      for await (const event of readEvents(response.body)) {
        if (typeof event.delta === "string") {
          text += event.delta;
          onDelta(text);
        } else if (event.error) {
          throw new StoppedError(text, event.error);
        } else if (event.done) break;
      }
    } catch (error) {
      if (error instanceof StoppedError) throw error;
      throw new StoppedError(text, abort.aborted ? "" : "The connection stopped. Please try again.");
    }
    if (!text.trim()) throw new Error("No reply received. Please try again.");
    return text;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    if (abort.aborted) throw new StoppedError("");
    throw new Error("The connection stopped. Please try again.");
  }
  if (!response.ok || typeof data?.reply !== "string" || !data.reply.trim()) {
    throw new Error(
      typeof data?.error === "string" ? data.error : "No reply received. Please try again.",
    );
  }
  onDelta?.(data.reply);
  return data.reply;
}
