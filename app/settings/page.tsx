import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import SettingsForm from "@/components/SettingsForm";

export const metadata: Metadata = { title: "Settings | AI Coding Mentor" };

export default function SettingsPage() {
  return (
    <AppShell page="settings">
      <SettingsForm />
    </AppShell>
  );
}
