import type { Metadata } from "next";
import Preview from "./Preview";
import "./robot-preview.css";

export const metadata: Metadata = { title: "Robot mascot options | AI Coding Mentor" };

export default function RobotPreviewPage() {
  return <Preview />;
}
