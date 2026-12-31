import { GoogleGenAI } from "@google/genai";
import { buildContents, buildSystemPrompt } from "@/lib/mentor-prompt";
import { createBudget, createChatHandler } from "@/lib/chat-handler";
import type { ChatRequest } from "@/lib/types";
import { geminiKey } from "@/lib/ai-config";

export const runtime = "nodejs";

const key = geminiKey();
const client = key ? new GoogleGenAI({ apiKey: key }) : null;

const request = (input: ChatRequest, signal: AbortSignal) => ({
  model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  contents: buildContents(input),
  config: {
    systemInstruction: buildSystemPrompt(input.profile, input.mode),
    abortSignal: signal,
    temperature: 0.4,
    maxOutputTokens: 2048,
  },
});

export const POST = createChatHandler(
  client
    ? async (input, signal) => (await client.models.generateContent(request(input, signal))).text
    : null,
  createBudget(),
  30000,
  client
    ? async function* (input, signal) {
        for await (const chunk of await client.models.generateContentStream(request(input, signal))) {
          if (chunk.text) yield chunk.text;
        }
      }
    : null,
);
