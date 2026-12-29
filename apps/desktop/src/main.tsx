import "@fontsource-variable/inter";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/literata/opsz-italic.css";
import "@fontsource-variable/noto-serif-hebrew";
import "./styles/app.css";
import "./styles/motion.css";
import "./styles/reading.css";
import "./styles/pages.css";
import "./styles/commentary.css";
import "./styles/window.css";
import "./styles/workspace.css";
import "./styles/map.css";
import "./styles/settings.css";
import "./styles/listening.css";
import "./styles/ahead.css";
import "./styles/today.css";
import "./styles/stats.css";
import "./styles/explore.css";
import "./styles/learn.css";
import "./styles/finished.css";
// Last: a phone or narrow window overrides the rest.
import "./styles/compact.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { applyAppearance, useAppearance } from "./appearance";
import { ContextMenu } from "./components/ContextMenu";
import { drawsOwnTitleBar, overlaysTitleBar, WindowControls } from "./components/WindowControls";
import { startMotion } from "./motion";
import { applyZoom, useZoom } from "./zoom";

// Before the first paint, so the window never flashes in the wrong theme.
applyAppearance(useAppearance.getState());
applyZoom(useZoom.getState().level);
const ownTitleBar = drawsOwnTitleBar();
document.documentElement.dataset.frame = ownTitleBar
  ? "own"
  : overlaysTitleBar()
    ? "overlay"
    : "system";

startMotion();

const root = document.getElementById("root");
if (root === null) {
  throw new Error("The page has no #root element to render into.");
}

createRoot(root).render(
  <StrictMode>
    <App />
    {ownTitleBar ? <WindowControls /> : null}
    <ContextMenu />
  </StrictMode>,
);
