import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = { title: "Dashboard | AI Coding Mentor" };

export default function DashboardPage() {
  return (
    <AppShell page="dashboard">
      <Dashboard />
    </AppShell>
  );
}
