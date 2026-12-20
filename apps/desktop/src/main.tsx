import "@fontsource-variable/inter";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/literata/opsz-italic.css";
import "./styles/app.css";
import "./styles/reading.css";
import "./styles/pages.css";
import "./styles/compact.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { applyAppearance, useAppearance } from "./appearance";

// Before the first paint, so the window never flashes in the wrong theme.
applyAppearance(useAppearance.getState());

const root = document.getElementById("root");
if (root === null) {
  throw new Error("The page has no #root element to render into.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
