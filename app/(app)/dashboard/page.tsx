import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = { title: "Dashboard | AI Coding Mentor" };

export default function DashboardPage() {
  return <Dashboard />;
}
