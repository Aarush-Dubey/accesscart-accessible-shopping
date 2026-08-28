import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./ui/theme.css";
import App from "./App";
import { StoreProvider } from "./store/StoreProvider";
import { readSystemPreferences } from "./ui/displayMode";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <StoreProvider seedDisplayMode={readSystemPreferences()}>
      <App />
    </StoreProvider>
  </StrictMode>,
);
