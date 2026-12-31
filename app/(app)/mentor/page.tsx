import { Suspense } from "react";
import type { Metadata } from "next";
import Workspace from "@/components/Workspace";

export const metadata: Metadata = { title: "AI Mentor | AI Coding Mentor" };

export default function MentorPage() {
  // The workspace reads ?tab, ?lab and ?chat from the URL.
  return (
    <Suspense
      fallback={
        <div className="loading" role="status">
          Opening your workspace…
        </div>
      }
    >
      <Workspace />
    </Suspense>
  );
}
