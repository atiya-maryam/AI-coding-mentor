import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { buildSystemPrompt } from "@/lib/mentor-prompt";
import { LearnerProfile } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { messages, profile, codeSnippet } = await req.json();

    if (!profile || !profile.language || !profile.skillLevel || !profile.goal) {
      return NextResponse.json(
        { error: "Learner profile (language, skill level, goal) is required." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        {
          error: "Missing API Key",
          message:
            "GEMINI_API_KEY is not configured in .env.local. Please create a .env.local file with your Gemini API key from https://aistudio.google.com/ to start learning with the AI Mentor.",
        },
        { status: 401 }
      );
    }

    const systemInstruction = buildSystemPrompt(profile as LearnerProfile);

    // Initialize Gemini SDK
    const ai = new GoogleGenAI({ apiKey });

    // Format conversation history for Gemini
    const contents: any[] = [];

    // Add prior conversation messages
    if (Array.isArray(messages) && messages.length > 0) {
      // Exclude the very last message if it's already represented in user request
      const history = messages.slice(0, -1);
      for (const msg of history) {
        contents.push({
          role: msg.role === "mentor" ? "model" : "user",
          parts: [{ text: msg.content + (msg.codeSnippet ? `\n\n\`\`\`${profile.language}\n${msg.codeSnippet}\n\`\`\`` : "") }],
        });
      }

      const lastMessage = messages[messages.length - 1];
      let userPrompt = lastMessage.content;
      if (codeSnippet || lastMessage.codeSnippet) {
        const code = codeSnippet || lastMessage.codeSnippet;
        userPrompt += `\n\nHere is my ${profile.language} code:\n\`\`\`${profile.language}\n${code}\n\`\`\``;
      }

      contents.push({
        role: "user",
        parts: [{ text: userPrompt }],
      });
    } else {
      contents.push({
        role: "user",
        parts: [{ text: "Hello! I am ready to learn." }],
      });
    }

    // Call Gemini 2.5 Flash
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      },
    });

    const replyText = response.text || "I'm here to help! Could you please repeat or elaborate your question?";

    return NextResponse.json({ reply: replyText });
  } catch (error: any) {
    console.error("API Chat Error:", error);
    return NextResponse.json(
      {
        error: "Failed to generate mentor response",
        details: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
