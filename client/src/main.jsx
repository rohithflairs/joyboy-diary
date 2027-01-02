import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/mansalva/400.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./styles/app.css";
import "./styles/web.css";
import "./styles/diary.css";
import "./styles/library.css";

const query = new URLSearchParams(location.search);
const root = createRoot(document.getElementById("root"));
if (query.has("desk") || query.has("volume")) {
  const { default: App } = await import("./App.jsx");
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} else {
  const { default: Library } = await import("./library/Library.jsx");
  root.render(<Library />);
}
