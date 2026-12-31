"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  Braces,
  ChevronsLeft,
  ChevronsUpDown,
  CodeXml,
  DoorOpen,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  PenLine,
  Settings,
  X,
} from "lucide-react";
import { setGuestCookie, signOut, useLearner } from "@/lib/use-learning";
import { useProfile } from "@/lib/profile";
import { useShell } from "@/lib/shell-store";
import { supabaseConfig } from "@/lib/supabase/config";
import ThemeToggle from "./ThemeToggle";
import Avatar from "./Avatar";
import NamePrompt from "./NamePrompt";
import dynamic from "next/dynamic";

// Browser-only: the companion measures the page and renders WebGL.
const Companion = dynamic(() => import("./Companion"), { ssr: false });

export { ThemeToggle };

type NavId = "dashboard" | "mentor" | "practice" | "progress" | "history" | "settings";
const links: { href: string; label: string; icon: typeof Braces; id: NavId }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, id: "dashboard" },
  { href: "/mentor", label: "AI Mentor", icon: MessageSquareText, id: "mentor" },
  { href: "/mentor?tab=practice", label: "Practice Lab", icon: Braces, id: "practice" },
  { href: "/progress", label: "Learning Progress", icon: BarChart3, id: "progress" },
  { href: "/history", label: "Chat History", icon: History, id: "history" },
  { href: "/settings", label: "Settings", icon: Settings, id: "settings" },
];
const COLLAPSE = "mentor.sidebar.v1";

function Nav({ practice, collapsed, onNavigate }: { practice: boolean; collapsed: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const { solved } = useShell();
  const active: NavId | undefined = pathname.startsWith("/mentor")
    ? practice
      ? "practice"
      : "mentor"
    : links.find((l) => l.href === pathname)?.id;
  return (
    <nav className="side-nav" aria-label="Sections">
      {links.map(({ href, label, icon: Icon, id }) => {
        const on = id === active;
        return (
          <Link
            key={id}
            href={href}
            aria-label={label}
            title={collapsed ? label : undefined}
            aria-current={on ? "page" : undefined}
            // Switching between mentor and lab keeps the workspace mounted, so keep the scroll too.
            scroll={!(id === "mentor" || id === "practice") || !pathname.startsWith("/mentor")}
            onClick={onNavigate}
          >
            {on && (
              <motion.span
                layoutId="nav-pill"
                className="nav-pill"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            <Icon size={18} />
            <span className="label">{label}</span>
            {id === "practice" && solved && <span className="nav-meta label">{solved}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function NavWithParams(props: { collapsed: boolean; onNavigate: () => void }) {
  const params = useSearchParams();
  return <Nav {...props} practice={params.get("tab") === "practice" || params.has("lab")} />;
}

function Profile() {
  const learner = useLearner();
  const { name, ready } = useProfile();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const account = learner?.store.kind === "account";
  const sub = !learner ? "" : account ? (learner.email ?? "Signed in") : "Saved in this browser";

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  async function leave() {
    await signOut();
    router.replace("/login");
    router.refresh();
  }
  function exitGuest() {
    setGuestCookie(false);
    setOpen(false);
    router.push("/");
  }

  return (
    <div className="profile" ref={box}>
      {open && (
        <div className="profile-menu" role="dialog" aria-label="Profile menu">
          <div className="profile-card">
            <Avatar name={name} size={40} />
            <span>
              <strong>{name || "Add your name"}</strong>
              <span className="muted">{sub}</span>
            </span>
          </div>
          {!name || editing ? (
            <NamePrompt key={name} label={name ? "Change your name" : "What should Pip call you?"} autoFocus />
          ) : (
            <button className="menu-item" onClick={() => setEditing(true)}>
              <PenLine size={16} /> Edit name
            </button>
          )}
          <Link className="menu-item" href="/settings" onClick={() => setOpen(false)}>
            <Settings size={16} /> Profile settings
          </Link>
          {account ? (
            <button className="menu-item" onClick={leave}>
              <LogOut size={16} /> Sign out
            </button>
          ) : (
            <>
              {supabaseConfig() && (
                <Link className="menu-item" href="/login" onClick={() => setOpen(false)}>
                  <LogIn size={16} /> Sign in to sync
                </Link>
              )}
              <button className="menu-item" onClick={exitGuest}>
                <DoorOpen size={16} /> Exit guest mode
              </button>
            </>
          )}
        </div>
      )}
      <button
        className="profile-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Profile menu for ${name || "you"}`}
        title={name || undefined}
        onClick={() => {
          setOpen(!open);
          setEditing(false);
        }}
      >
        <Avatar name={name} />
        <span className="who-text label">
          {!ready ? (
            <span className="skeleton line" />
          ) : (
            <>
              <strong>{name || "Add your name"}</strong>
              <span className="muted">{sub}</span>
            </>
          )}
        </span>
        <ChevronsUpDown size={15} className="label chev" />
      </button>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const top = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Restore the desktop preference after hydration.
    const id = setTimeout(() => setCollapsed(localStorage.getItem(COLLAPSE) === "1"), 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!open) return;
    // The drawer is visibility:hidden until the open class applies; focus after it is visible.
    const focus = setTimeout(() => close.current?.focus(), 60);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(focus);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  // The mobile top bar height lets full-height pages (the chat) size themselves below it.
  useEffect(() => {
    const el = top.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--nav-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty("--nav-h");
    };
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE, next ? "1" : "0");
    } catch {
      // Optional preference.
    }
  }
  const navProps = { collapsed, onNavigate: () => setOpen(false) };

  return (
    <div className="shell" data-collapsed={collapsed}>
      <header className="shell-top" ref={top}>
        <button className="icon-button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <Menu size={19} />
        </button>
        <Link href="/" className="brand small">
          <span className="logomark">
            <CodeXml size={18} strokeWidth={2.4} />
          </span>
          AI Coding Mentor
        </Link>
        <span className="pip-dock-top" data-pip-dock aria-hidden="true" />
        <ThemeToggle />
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main">
        <div className="side-head">
          <Link href="/" className="brand small" aria-label="AI Coding Mentor">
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
          <button ref={close} className="icon-button close" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <Suspense fallback={<Nav {...navProps} practice={false} />}>
          <NavWithParams {...navProps} />
        </Suspense>
        {/* Empty space Pip can rest in when the page has no free room. */}
        <div className="pip-dock" data-pip-dock aria-hidden="true" />
        <div className="side-foot">
          <div className="theme-row">
            <span className="label muted">Appearance</span>
            <ThemeToggle />
          </div>
          <Profile />
        </div>
      </aside>
      <main className="shell-main">{children}</main>
      <Companion />
    </div>
  );
}
