import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { getInitialTheme } from "./lib/theme";

// Resolve the theme before the first paint so there is no light/dark flash.
const initialTheme = getInitialTheme();
document.documentElement.dataset.theme = initialTheme;

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <App initialTheme={initialTheme} />
  </StrictMode>,
);
