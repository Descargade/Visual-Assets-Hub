import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Capture-phase listener that runs BEFORE Vite's error overlay handler.
// Sandboxed iframes (sandbox="allow-scripts" without allow-same-origin) fire
// a cross-origin error on the parent window with a null error object when the
// generated JS throws. We detect that and swallow it so Vite never shows the
// overlay. Real app errors always have an Error object.
window.addEventListener(
  "error",
  (event) => {
    // Cross-origin / sandboxed-iframe errors arrive with null error object.
    // If there is no Error object we assume it came from the preview iframe.
    if (!(event.error instanceof Error)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true, // capture phase — fires before any bubble-phase handlers (including Vite's)
);

// Same treatment for unhandled promise rejections coming from the iframe.
window.addEventListener("unhandledrejection", (event) => {
  if (!(event.reason instanceof Error)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
});

createRoot(document.getElementById("root")!).render(<App />);
