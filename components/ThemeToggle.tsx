"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { applyTheme, storedTheme } from "@/lib/theme";

export default function ThemeToggle() {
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
