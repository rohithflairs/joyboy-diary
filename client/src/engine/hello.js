import { $, prefs } from "./util.js";
import { stamp } from "./book.js";
import { coverButtons, fontButtons, markLook } from "./look.js";

const el = $("hello"), name = $("hName"), main = $("hMain");
export const greeting = () => !el.hidden;

async function fill() {
  $("hCovers").replaceChildren(...(await coverButtons()));
  $("hFonts").replaceChildren(...fontButtons(fill));
  markLook();
}

export function finishGreeting() {
  if (el.hidden) return;
  prefs.set("name", name.value.trim());
  prefs.set("welcomed", true);
  el.hidden = true;
  document.body.classList.remove("greeting");
}

export async function hello(open) {
  if (prefs.get("welcomed", false)) return;
  name.value = prefs.get("name", "");
  el.hidden = false;
  document.body.classList.add("greeting");
  await fill();
  name.addEventListener("input", () => { prefs.set("name", name.value.trim()); stamp(); });
  name.addEventListener("keydown", (e) => { if (e.key === "Enter") main.click(); e.stopPropagation(); });
  main.addEventListener("click", open);
}
