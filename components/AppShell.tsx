"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Braces,
  ChevronsLeft,
  CodeXml,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { signOut, useLearner } from "@/lib/use-learning";
import ThemeToggle from "./ThemeToggle";
import { supabaseConfig } from "@/lib/supabase/config";

export { ThemeToggle };

type Page = "dashboard" | "settings";
const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, id: "dashboard" },
  { href: "/mentor", label: "Mentor", icon: MessageSquareText, id: "mentor" },
  { href: "/mentor?tab=practice", label: "Practice lab", icon: Braces, id: "practice" },
  { href: "/settings", label: "Settings", icon: Settings, id: "settings" },
] as const;
const COLLAPSE = "mentor.sidebar.v1";

export default function AppShell({ page, children }: { page: Page; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const learner = useLearner();
  const router = useRouter();

  useEffect(() => {
    // Restore the desktop preference after hydration.
    const id = setTimeout(() => setCollapsed(localStorage.getItem(COLLAPSE) === "1"), 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE, next ? "1" : "0");
    } catch {
      // Optional preference.
    }
  }

  async function leave() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="shell" data-collapsed={collapsed}>
      <header className="shell-top">
        <button className="icon-button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu size={19} />
        </button>
        <Link href="/dashboard" className="brand small">
          <span className="logomark">
            <CodeXml size={18} strokeWidth={2.4} />
          </span>
          AI Coding Mentor
        </Link>
        <ThemeToggle />
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main">
        <div className="side-head">
          <Link href="/dashboard" className="brand small" aria-label="AI Coding Mentor">
            <span className="logomark">
              <CodeXml size={18} strokeWidth={2.4} />
            </span>
            <span className="label">AI Coding Mentor</span>
          </Link>
          <button
            className="icon-button side-collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            onClick={toggle}
          >
            <ChevronsLeft size={16} />
          </button>
          <button className="icon-button close" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <nav className="side-nav" aria-label="Sections">
          {links.map(({ href, label, icon: Icon, id }) => (
            <Link
              key={id}
              href={href}
              aria-label={label}
              title={collapsed ? label : undefined}
              aria-current={id === page ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} /> <span className="label">{label}</span>
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <div className="who">
            <span className="avatar small">
              <UserRound size={15} />
            </span>
            <span className="who-text label">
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
              <button className="quiet" onClick={leave} aria-label="Sign out">
                <LogOut size={15} /> <span className="label">Sign out</span>
              </button>
            ) : supabaseConfig() ? (
              <Link className="quiet" href="/login" aria-label="Sign in">
                <LogIn size={15} /> <span className="label">Sign in</span>
              </Link>
            ) : (
              <span />
            )}
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <main className="shell-main">{children}</main>
    </div>
  );
}
