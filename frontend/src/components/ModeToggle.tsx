import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import styles from "./IconRail.module.css";

/** Where the choice is saved. The start-up script in index.html reads the same key. */
export const MODE_KEY = "accountable-mode";

/** Switches between light and dark mode. `data-mode` on <html> is what the colors in tokens.css follow. */
export function ModeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.mode === "dark");

  function toggle() {
    const mode = dark ? "light" : "dark";
    if (mode === "dark") document.documentElement.dataset.mode = mode;
    else delete document.documentElement.dataset.mode;
    setDark(mode === "dark");
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // The browser refuses to save: the mode still holds for this visit.
    }
  }

  // It names the mode it switches to.
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      className={`${styles.item} ${styles.toggle}`}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggle}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden />
      {dark ? "Light" : "Dark"}
    </button>
  );
}
