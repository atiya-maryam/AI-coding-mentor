import type { Metadata } from "next";
import SettingsForm from "@/components/SettingsForm";

export const metadata: Metadata = { title: "Settings | AI Coding Mentor" };

export default function SettingsPage() {
  return <SettingsForm />;
}
