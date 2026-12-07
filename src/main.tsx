import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Шрифт Golos Text раздаётся с нашего сервера (раньше — с Google Fonts)
import "@fontsource-variable/golos-text/wght.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
