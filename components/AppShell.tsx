"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Braces,
  CodeXml,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Settings,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { signOut, useLearner } from "@/lib/use-learning";
import { applyTheme, storedTheme } from "@/lib/theme";

type Page = "dashboard" | "settings";
const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, id: "dashboard" },
  { href: "/?tab=mentor", label: "Mentor", icon: MessageSquareText, id: "mentor" },
  { href: "/?tab=practice", label: "Practice lab", icon: Braces, id: "practice" },
  { href: "/settings", label: "Settings", icon: Settings, id: "settings" },
] as const;

export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return (
    <button
      className="icon-button"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => applyTheme(dark ? "light" : "dark")}
      title={storedTheme() === "system" ? "Following system theme" : undefined}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

export default function AppShell({ page, children }: { page: Page; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const learner = useLearner();
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  async function leave() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="shell">
      <header className="shell-top">
        <button className="icon-button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu size={19} />
        </button>
        <Link href="/dashboard" className="brand small">
          <span className="logomark">
            <CodeXml size={19} strokeWidth={2.4} />
          </span>
          AI Coding Mentor
        </Link>
        <ThemeToggle />
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main">
        <div className="row between">
          <Link href="/dashboard" className="brand small">
            <span className="logomark">
              <CodeXml size={19} strokeWidth={2.4} />
            </span>
            AI Coding Mentor
          </Link>
          <button className="icon-button close" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <nav className="side-nav" aria-label="Sections">
          {links.map(({ href, label, icon: Icon, id }) => (
            <Link key={id} href={href} aria-current={id === page ? "page" : undefined} onClick={() => setOpen(false)}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <div className="who">
            <span className="avatar small">
              <UserRound size={16} />
            </span>
            <span className="who-text">
              {learner === null ? (
                <span className="skeleton line" />
              ) : learner.email ? (
                <>
                  <strong>Signed in</strong>
                  <span className="muted">{learner.email}</span>
                </>
              ) : (
                <>
                  <strong>Guest</strong>
                  <span className="muted">Saved in this browser</span>
                </>
              )}
            </span>
          </div>
          <div className="row between">
            {learner?.email ? (
              <button className="quiet" onClick={leave}>
                <LogOut size={15} /> Sign out
              </button>
            ) : (
              <Link className="quiet" href="/login">
                <LogIn size={15} /> Sign in
              </Link>
            )}
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <main className="shell-main">{children}</main>
    </div>
  );
}
