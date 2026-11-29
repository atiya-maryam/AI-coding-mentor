// POST /api/chat
// Receives the chat history and returns the mentor's reply.
// This is a placeholder: it does not call an AI model yet.

import type { ChatMessage } from "@/lib/types";

const MAX_MESSAGE_LENGTH = 4000;

// Check that the request body has the shape we expect.
// Never trust input coming from the browser.
function isValidMessages(value: unknown): value is ChatMessage[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (message) =>
        typeof message === "object" &&
        message !== null &&
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.length <= MAX_MESSAGE_LENGTH,
    )
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const messages = (body as { messages?: unknown })?.messages;
  if (!isValidMessages(messages)) {
    return Response.json(
      { error: "Send a non-empty 'messages' array of { role, content } objects." },
      { status: 400 },
    );
  }

  const lastMessage = messages[messages.length - 1];

  // TODO: Replace this placeholder with a call to an AI model.
  // Send the mentor instructions as the system prompt, followed by `messages`.
  const reply =
    `You said: "${lastMessage.content}". ` +
    "I'm not connected to an AI model yet, but once I am, I'll help you learn step by step!";

  return Response.json({ reply });
}
