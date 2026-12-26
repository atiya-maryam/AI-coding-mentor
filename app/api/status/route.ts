import { geminiKey } from "@/lib/ai-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reports which features are available. Booleans only; no configuration values.
export function GET() {
  return Response.json({ ai: geminiKey() !== null }, { headers: { "Cache-Control": "no-store" } });
}
