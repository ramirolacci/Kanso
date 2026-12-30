import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/jetbrains-mono";
import App from "./App";
import { TrayPopover } from "./components/TrayPopover";
import "./index.css";

const isTrayView = new URLSearchParams(window.location.search).get("view") === "tray";

createRoot(document.getElementById("root")!).render(
  <StrictMode>{isTrayView ? <TrayPopover /> : <App />}</StrictMode>,
);
