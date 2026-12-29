// Each pair of pages belongs to one local calendar day. Only the current
// spread and its neighbors are mounted, even across years of blank days.
import { $, prefs, report, phone } from "./util.js";
import { book } from "./book.js";
import { dayCount, localDay, dayDate, dateKey, label, spreadOf } from "./calendar.js";
import { icon } from "./icons.js";

const TILT = [-1.2, 1, 1.4, -0.9];
const TAPE = ["#d9bd85", "#8fbcae"];
export const pages = { wins: [], store: null, spread: localDay(), pending: null };
export const slots = [$("slotL"), $("slotR")];
const holder = $("pre");
const built = new Map();
const days = new Map();
export const latest = () => localDay();
export const spreadCount = () => dayCount;
export const pageOf = (entry) => (entry.side === "right" ? 1 : 0);
export const sideName = (side) => (side ? "right" : "left");
const entries = (index, side) => days.get(index)?.[side] ?? [];

const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function button(cls, text, symbol) {
  const b = make("button", cls, text);
  if (symbol) b.prepend(icon(symbol));
  return b;
}

function slot(win, index, expanded = false) {
  const s = make("article", "slot");
  s.dataset.id = win.id;
  if (pages.pending === win.id) s.classList.add("pending");
  const d = new Date(win.createdAt);
  const time = make(
    "time",
    "date",
    win.id === prefs.get("example", null)
      ? "Example"
      : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
  );
  time.dateTime = win.createdAt;
  s.append(time);
  if (win.image) {
    const print = make("div", "print");
    print.style.setProperty("--tilt", TILT[index % 4] + "deg");
    const tape = make("div", "tape");
    tape.style.setProperty("--tape", TAPE[index % 2]);
    const img = make("img");
    img.alt = win.text.slice(0, 150) || "Diary photo";
    img.draggable = false;
    img.style.aspectRatio = win.width + "/" + win.height;
    if (!expanded) img.style.width = "calc(var(--u) * " + Math.min(25, (15 * win.width) / win.height) + ")";
    img.onerror = () => report("Could not load the photo. Check your diary storage.");
    img.sourceReady = pages.store
      .url(win)
      .then((url) => {
        img.src = url;
      })
      .catch((error) => report(error.message));
    print.append(tape, img);
    const cap = make("div", "cap");
    cap.append(win.text ? make("span", "note", win.text) : make("span", "add", "+ Add caption"));
    s.append(print);
    if (win.text || !expanded) s.append(cap);
  } else {
    s.classList.add("text");
    s.append(make("div", "written", win.text));
  }
  if (expanded) {
    const edit = button("entryEdit", "Edit", "PenLine");
    const info = make("div", "entryInfo");
    s.prepend(info);
    info.append(time, edit);
    return s;
  }
  const target = s.querySelector(".print, .written");
  target.tabIndex = 0;
  target.setAttribute("role", "button");
  target.setAttribute("aria-label", "Edit " + (win.text.slice(0, 60) || "photo"));
  return s;
}

function updateOverflow(page) {
  const viewport = page.querySelector(".pageContent");
  if (!viewport.clientHeight) return;
  const clipped = viewport.scrollHeight > viewport.clientHeight + 1;
  page.classList.toggle("overflowing", clipped);
  page.querySelector(".expand").hidden = !clipped;
  for (const slot of viewport.querySelectorAll(".slot")) {
    const target = slot.querySelector('[role="button"]');
    target.tabIndex = slot.offsetTop >= viewport.clientHeight ? -1 : 0;
  }
}

const measure = new ResizeObserver((records) => {
  for (const record of records) {
    const page = record.target.closest(".page");
    if (page?.isConnected) updateOverflow(page);
  }
});

function build(spread, side) {
  const el = make("section", "page " + sideName(side));
  el.dataset.spread = spread;
  el.dataset.date = dateKey(spread);
  el.setAttribute("aria-label", label(spread) + ", " + sideName(side) + " page");
  const head = make("div", "pageHead");
  const date = dayDate(spread);
  if (!side) {
    const heading = make("div", "month");
    heading.append(
      make("strong", null, date.toLocaleDateString("en-US", { weekday: "long" })),
      make("span", null, date.toLocaleDateString("en-US", { month: "long", year: "numeric" })),
    );
    head.append(make("span", "dayNumber", date.getDate()), heading);
  } else {
    const aa = button("aa", "Aa");
    aa.setAttribute("aria-label", "Diary settings");
    head.append(make("span", "rightDate", label(spread)), aa);
  }
  const viewport = make("div", "pageContent");
  const flow = make("div", "pageFlow");
  const list = entries(spread, side);
  list.forEach((entry, i) => flow.append(slot(entry, i)));
  if (!list.length) {
    const empty = button("emptyPrompt", side && entries(spread, 0).length ? "Keep writing…" : "Dear diary…");
    flow.append(empty);
  }
  viewport.append(flow);
  const controls = make("footer", "pageActions");
  const expand = button("expand", null, "Maximize2");
  expand.hidden = true;
  expand.title = "Expand " + sideName(side) + " page";
  expand.setAttribute("aria-label", expand.title);
  controls.append(button("plus", "Write", "PenLine"), button("photo", "Photo", "ImagePlus"), expand);
  el.append(head, viewport, controls);
  measure.observe(flow);
  measure.observe(viewport);
  return el;
}

export function renderReader(side) {
  $("readerTitle").textContent = label(pages.spread) + " · " + (side ? "Right" : "Left") + " page";
  $("readerBody").replaceChildren(...entries(pages.spread, side).map((entry, i) => slot(entry, i, true)));
}

export function syncNavigation() {
  $("chosenDay").textContent = label(pages.spread);
  $("jumpDate").value = dateKey(pages.spread);
  $("previousDay").disabled = pages.spread === 0;
  $("nextDay").disabled = pages.spread === dayCount - 1;
  $("today").setAttribute("aria-current", pages.spread === latest() ? "date" : "false");
  slots.forEach((s, side) => {
    const selected = side === Math.round(book.pan);
    const control = $(side ? "rightPage" : "leftPage");
    control.setAttribute("aria-pressed", selected);
    const count = entries(pages.spread, side).length;
    control.classList.toggle("hasEntries", count > 0);
    control.setAttribute(
      "aria-label",
      control.textContent + ", " + count + (count === 1 ? " entry" : " entries"),
    );
    s.inert = phone() && !selected;
  });
}

function dispose(el) {
  measure.unobserve(el.querySelector(".pageFlow"));
  measure.unobserve(el.querySelector(".pageContent"));
  el.remove();
}

export function pageEl(spread, side) {
  const key = spread + ":" + side;
  if (!built.has(key)) {
    const el = build(spread, side);
    built.set(key, el);
    holder.append(el);
  }
  return built.get(key);
}
export const stash = (el) => {
  if (el) holder.append(el);
};

// Keep the open spread and its neighbours built; drop the rest.
export function tidy() {
  const keep = new Set();
  for (let s = pages.spread - 1; s <= pages.spread + 1; s++) {
    if (s < 0 || s >= spreadCount()) continue;
    for (const side of [0, 1]) {
      keep.add(s + ":" + side);
      pageEl(s, side);
    }
  }
  for (const [key, el] of built)
    if (!keep.has(key)) {
      dispose(el);
      built.delete(key);
    }
  syncNavigation();
  $("flat").classList.toggle("marked", pages.spread === latest()); // the ribbon keeps your place: the latest spread
}

export function show(spread = pages.spread) {
  pages.spread = Math.max(0, Math.min(spread, spreadCount() - 1));
  for (const side of [0, 1]) {
    const old = slots[side].firstElementChild,
      el = pageEl(pages.spread, side);
    if (old !== el) {
      slots[side].replaceChildren(el);
      stash(old);
    }
  }
  tidy();
}

// Put the page boxes where the render says the paper is, as fractions of the flat book.
export function placePages() {
  const O = book.meta.open,
    pc = (v) => (v * 100).toFixed(3) + "%";
  for (const [el, b] of [
    [slots[0], O.leftPage],
    [slots[1], O.rightPage],
    [holder, O.rightPage],
  ]) {
    el.style.left = pc(b.x);
    el.style.top = pc(b.y);
    el.style.width = pc(b.w);
    el.style.height = pc(b.h);
  }
}

// Only call when no page is in the air (turn.js whenIdle).
export function setWins(wins, store, { jump = true } = {}) {
  pages.wins = wins;
  pages.store = store;
  days.clear();
  for (const win of wins) {
    const day = spreadOf(win);
    if (!days.has(day)) days.set(day, [[], []]);
    days.get(day)[pageOf(win)].push(win);
  }
  for (const el of built.values()) dispose(el);
  built.clear();
  slots.forEach((s) => s.replaceChildren());
  show(jump ? latest() : pages.spread);
}

export const slotFor = (id) =>
  slots.map((s) => [...s.querySelectorAll(".slot[data-id]")].find((e) => e.dataset.id === id)).find(Boolean);

export function patchCaption(win) {
  const el = slotFor(win.id);
  if (!el) return;
  const words = el.querySelector(".written");
  if (words) words.textContent = win.text;
  else {
    el.querySelector("img").alt = win.text.slice(0, 150) || "Diary photo";
    el.querySelector(".cap").replaceChildren(
      win.text ? make("span", "note", win.text) : make("span", "add", "+ Add caption"),
    );
  }
  el.querySelector('[role="button"]').setAttribute(
    "aria-label",
    "Edit " + (win.text.slice(0, 60) || "photo"),
  );
}
