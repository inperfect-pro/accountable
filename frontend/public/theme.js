// Before anything is drawn, so a page in dark mode never shows white. The key is THEME_KEY in components/theme.ts.
try {
  const theme = localStorage.getItem("accountable-mode");
  if (theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches))
    document.documentElement.dataset.mode = "dark";
} catch {
  // The browser refuses to read the choice: stay in light mode.
}
