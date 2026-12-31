import type { Metadata } from "next";
import ChatHistory from "@/components/ChatHistory";

export const metadata: Metadata = { title: "Chat History | AI Coding Mentor" };

export default function HistoryPage() {
  return <ChatHistory />;
}
