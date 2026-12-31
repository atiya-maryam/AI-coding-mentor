import type { Metadata } from "next";
import Progress from "@/components/Progress";

export const metadata: Metadata = { title: "Learning Progress | AI Coding Mentor" };

export default function ProgressPage() {
  return <Progress />;
}
