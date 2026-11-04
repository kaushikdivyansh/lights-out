"use client";

/*
  Light/dark theme. With no saved choice the site follows the system setting
  (color-scheme: light dark). Choosing a theme saves it and sets data-theme on
  <html>; THEME_SCRIPT re-applies it before first paint on the next visit.
*/

import { Moon, Sun } from "lucide-react";
import { ICON_STROKE } from "./icon";

const KEY = "lights-out:theme";

/** Inline in <head>: applies a saved theme before the page paints. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}})()`;

export function currentTheme(): "light" | "dark" {
  const set = document.documentElement.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Calls back whenever the theme in effect changes, by toggle or by system setting. */
export function onThemeChange(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", callback);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", callback);
  };
}

export function ThemeToggle() {
  const toggle = () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the choice still applies for this visit.
    }
  };

  // Which icon shows is decided in CSS (.when-light / .when-dark), so the
  // server-rendered button is already right before React hydrates.
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch between light and dark theme"
      className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-[color,transform] duration-150 before:absolute before:-inset-1.5 before:content-[''] hover:text-ink active:scale-[0.94]"
    >
      {/* sun: shown in light mode */}
      <Sun size={14} {...ICON_STROKE} className="when-light" />
      {/* moon: shown in dark mode */}
      <Moon size={14} {...ICON_STROKE} className="when-dark" />
    </button>
  );
}
