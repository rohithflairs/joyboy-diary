import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/mansalva/400.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./styles/app.css";
import "./styles/web.css";
import "./styles/diary.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
