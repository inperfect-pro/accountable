// Before anything is drawn, so a page in dark mode never shows white. The key is MODE_KEY in ModeToggle.tsx.
try {
  if (localStorage.getItem("accountable-mode") === "dark") document.documentElement.dataset.mode = "dark";
} catch {
  // The browser refuses to read the choice: stay in light mode.
}
