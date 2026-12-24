/** Where the choice is saved. The start-up script in public/theme.js reads the same key. */
export const THEME_KEY = "accountable-mode";

export type Theme = "light" | "dark" | "system";

const device = () => matchMedia("(prefers-color-scheme: dark)");

function saved(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "dark" || value === "system" ? value : "light";
  } catch {
    return "light"; // The browser refuses to read the choice.
  }
}

let theme = saved();

export const currentTheme = () => theme;

/** `data-mode` on <html> is what the colors in tokens.css follow. */
function show() {
  const dark = theme === "dark" || (theme === "system" && device().matches);
  if (dark) document.documentElement.dataset.mode = "dark";
  else delete document.documentElement.dataset.mode;
}

export function setTheme(next: Theme) {
  theme = next;
  show();
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // The browser refuses to save: the theme still holds for this visit.
  }
}

/** Keeps the system theme in step with the device, for as long as the page is open. */
export function followDevice() {
  const setting = device();
  setting.addEventListener("change", show);
  show();
  return () => setting.removeEventListener("change", show);
}
