import AppShell from "@/components/AppShell";

// One shared sidebar for every internal page, so it stays mounted while navigating.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
