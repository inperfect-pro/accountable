import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/instrument-sans/700.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";

import "./zodSetup";
import { type CSSProperties, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { Toaster } from "sonner";
import { App } from "./App";
import { SignInGate } from "./auth/SignInGate";
import { followDevice } from "./components/theme";

/** Sonner's own names for the colors of a save confirmation. */
const toastColors = {
  "--normal-bg": "var(--floating)",
  "--normal-text": "var(--toast-ink)",
  "--normal-border": "var(--toast-border)",
} as CSSProperties;

followDevice();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SignInGate>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Toaster position="bottom-right" style={toastColors} />
    </SignInGate>
  </StrictMode>,
);
