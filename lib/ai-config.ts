// Server-only. Returns the Gemini key when it looks real, otherwise null. Never send it to the client.
const placeholders = ["your_actual_gemini_api_key_here", "your_gemini_api_key_here"];

export function geminiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && !placeholders.includes(key) ? key : null;
}
