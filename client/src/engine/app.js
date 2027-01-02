// Joyboy Artifact. One page, one window: shut book, open diary and everything between are states of it.
import { $, clamp, lerp, easeInOutCubic, tween, prefs, wait, ui, phone, report } from "./util.js";
import { book, loadArt, draw, geometry, open, close, onBook, flash, stamp } from "./book.js";
import { store, isPages, embedded } from "../storage/index.js";
import { backup, restore } from "../storage/backup.js";
import { pages, setWins, placePages, show, latest, spreadCount, pageOf, sideName, renderReader, syncNavigation } from "./pages.js";
import { whenIdle, settled, flip, flipTo, turning, onStep, debug as turnDebug } from "./turn.js";
import { initZoom, openZoom } from "./zoom.js";
import { dayIndex, spreadOf, onDay, label } from "./calendar.js";
import { land } from "./add.js";
import { initLook, closeLook, lookOpen } from "./look.js";
import { hello, finishGreeting, greeting } from "./hello.js";

const bookEl = $("book"), hint = $("hint");
const app = { store, wins: [] };
ui.modal++; // Hold input until the diary has loaded.

// ---------------------------------------------------------------- the line under the shut book
let hintTimer = 0;
function say(text, ms = 4000) {
  clearTimeout(hintTimer);
  hint.replaceChildren();
  hint.textContent = text;
  if (ms) hintTimer = setTimeout(() => { if (hint.textContent === text) hint.textContent = ""; }, ms);
}
const cardHeight = () => $("hello").scrollHeight || innerHeight * 0.5;
function restSize() {
  if (phone() && greeting()) return Math.round(clamp(Math.min(innerWidth * 0.86, (innerHeight - cardHeight() - 20) / 0.9), 130, 360));   // above the hello card, in the room it leaves
  const room = greeting() ? innerWidth / 2 - 30 : innerWidth * 0.9;
  return Math.round(clamp(Math.min(room, innerHeight * 0.9), 180, 600));
}
function restingPlace() {
  const S = book.size;
  if (greeting() && phone())                          // the diary and the card under it, centred together
    return { x: (innerWidth - S) / 2, y: Math.max(0, (innerHeight - 0.9 * S - cardHeight()) / 2) - 0.08 * S };
  if (greeting()) return { x: Math.max(10, innerWidth / 2 - S - 10), y: (innerHeight - S) / 2 - 10 };   // the hello card is beside it
  return { x: (innerWidth - S) / 2, y: (innerHeight - S) / 2 - 10 };
}
function settle() {
  if (book.state === "shut") { book.size = restSize(); book.rest = restingPlace(); }
  document.documentElement.style.setProperty("--hello-top", Math.round(book.rest.y + book.size * 0.98) + "px");
  place();
  syncNavigation();
}
function place() {
  draw();
  hint.style.left = book.rest.x + "px";
  hint.style.top = book.rest.y + book.size * 0.985 + "px";
  hint.style.width = book.size + "px";
}
addEventListener("resize", () => { if (book.state !== "moving") settle(); });

function point(x, y) {
  const over = book.state === "shut" && onBook(x, y);
  bookEl.classList.toggle("hover", over);
  bookEl.style.cursor = over ? "pointer" : "default";
}
addEventListener("mousemove", e => point(e.clientX, e.clientY));
document.addEventListener("mouseleave", () => bookEl.classList.remove("hover"));

// ---------------------------------------------------------------- open and close
// ---------------------------------------------------------------- a phone shows one page at a time
// The open book is wider than the window there, and slides under it from one page to the other.
let panRun = 0, panAim = null;                        // panAim: where a slide in progress is heading
function panTo(v, ms = 420) {
  const from = book.pan, id = ++panRun;
  panAim = v;
  if (!phone() || from === v) { book.pan = v; syncNavigation(); return Promise.resolve(); }
  return tween(ms, (k) => { if (id === panRun) { book.pan = lerp(from, v, easeInOutCubic(k)); draw(); } }).then(syncNavigation);
}
// A swipe or an edge tap: to the other page of this spread, or a real turn to the next one.
// Turning back from the very first page shuts the cover.
onStep((dir) => {
  if (book.state !== "open" || ui.modal) return;
  closeLook();
  const at = (panAim ?? book.pan) >= 0.5 ? 1 : 0;      // quick swipes count from where the last one is heading
  if (dir > 0) {
    if (!at) panTo(1);
    else if (pages.spread + 1 < spreadCount()) { flip(1); panTo(0, 620); }
  } else if (at) panTo(0);
  else if (pages.spread > 0) { flip(-1); panTo(1, 620); }
  else closeDiary();
});

async function openDiary() {
  if (book.state !== "shut" || ui.modal) return;
  finishGreeting();
  show(latest());
  book.pan = panAim = 0;
  syncNavigation();
  const hovered = bookEl.classList.contains("hover");
  bookEl.classList.remove("hover");
  await open({ hovered, ms: embedded ? 680 : 1000 });
  syncNavigation();
  $("closeDiary").focus({preventScroll:true});
}
async function closeDiary() {
  if (book.state !== "open" || ui.modal) return;
  closeLook();
  await settled();                                    // a page in the air lands first
  if (embedded && !(await prefs.settled())) return;
  if (!(await close({ ms: embedded ? 540 : 850 }))) return;
  if (embedded) window.parent.postMessage("joyboy:closed", location.origin);
  settle();
  bookEl.focus({preventScroll:true});
}
addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.key !== "Escape" || ui.modal) return;
  if (lookOpen()) closeLook(true);
  else closeDiary();
});
bookEl.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && book.state === "shut") { e.preventDefault(); openDiary(); } });
// A click on the desk closes the book, but only a plain click that both starts and ends clear of it:
// a page dragged past the edge, or a corner clicked a hair outside, does not count.
const clearOfBook = (x, y) => {
  const b = geometry().book, pad = phone() ? 2 : b.w * 0.05;
  return x < b.x - pad || x > b.x + b.w + pad || y < b.y - pad || y > b.y + b.h + pad;
};
let deskDown = null;
addEventListener("pointerdown", (e) => {
  deskDown = book.state === "open" && e.button === 0 && clearOfBook(e.clientX, e.clientY) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
}, true);
$("desk").addEventListener("click", (e) => {
  const d = deskDown; deskDown = null;
  if (book.state !== "open" || ui.modal || !d || turning()) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 700) return;
  if (clearOfBook(e.clientX, e.clientY)) closeDiary();
});

$("flat").addEventListener("keydown", e => {
  if (book.state !== "open" || ui.modal || !["Enter", " "].includes(e.key)) return;
  if (!e.target.matches('[role="button"]')) return;
  e.preventDefault();
  if (e.target === $("tailHit")) e.target.click();
  else $("flat").dispatchEvent(new CustomEvent("lwa-press", {detail:{target:e.target}}));
});

// The ribbon's tail: a click turns to the latest page.
$("tailHit").addEventListener("click", (e) => {
  e.stopPropagation();
  if (book.state !== "open" || ui.modal) return;
  whenIdle(() => { flipTo(latest()); panTo(0, 620); });
});

// ---------------------------------------------------------------- the shut book: click to open
let down = null;
bookEl.addEventListener("pointerdown", e => {
  if (book.state !== "shut" || e.button !== 0 || !onBook(e.clientX, e.clientY)) return;
  down = {x:e.clientX, y:e.clientY};
  bookEl.setPointerCapture(e.pointerId);
});
bookEl.addEventListener("pointercancel", () => { down = null; });
bookEl.addEventListener("pointerup", e => {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) openDiary();
  down = null;
});

// ---------------------------------------------------------------- adding a win: drop, paste, write
let chain = Promise.resolve();
const byDate = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);
const currentSpread = () => book.state === "shut" ? latest() : pages.spread;
const visibleSide = () => phone() && book.state !== "shut" ? Math.round(book.pan) : 0;

function jump(index) {
  if (ui.modal || book.state !== "open" || !Number.isInteger(index) || index < 0 || index >= spreadCount()) return;
  closeLook();
  whenIdle(() => { flipTo(index); panTo(0, 620); });
}
$("closeDiary").onclick = closeDiary;
$("today").onclick = () => jump(latest());
$("previousDay").onclick = () => jump(pages.spread - 1);
$("nextDay").onclick = () => jump(pages.spread + 1);
$("jumpDate").onchange = e => {
  if(e.target.value && e.target.validity.valid) jump(dayIndex(e.target.value));
  else syncNavigation();
};
["leftPage","rightPage"].forEach((id, side) => {
  $(id).onclick = () => {
    if (ui.modal) return;
    closeLook();
    whenIdle(() => panTo(side));
  };
});

const reader = $("reader");
function expandPage(side) {
  if(ui.modal) return;
  closeLook();
  renderReader(side);
  ui.modal++;
  reader.showModal();
  reader.scrollTop = 0;
}
reader.addEventListener("close", () => {
  ui.modal--;
  $("readerBody").replaceChildren();
});
$("exitReader").onclick = () => reader.close();
function readerEdit(e) {
  const slot = e.target.closest(".entryEdit")?.closest(".slot");
  if (!slot) return;
  reader.addEventListener("close", () => openZoom(slot.dataset.id), {once:true});
  reader.close();
}
$("readerBody").onclick = readerEdit;


// When a picture is from. A date in the file's name wins ("Screenshot 2026-11-23 at 4.58.30 PM.png", or any
// name with 2026-11-23 in it), then the file's own date; one made just now is simply dated now.
function taken(file) {
  const m = /(\d{4})-(\d{2})-(\d{2})(?:\D{1,6}(\d{1,2})\.(\d{2})(?:\.(\d{2}))?\s*([ap]m)?)?/i.exec(file.name || "");
  if (m) {
    let h = m[4] ? +m[4] : 12;
    if (m[7]) h = (h % 12) + (/p/i.test(m[7]) ? 12 : 0);
    const d = new Date(+m[1], +m[2] - 1, +m[3], h, +(m[5] || 0), +(m[6] || 0));
    if (!isNaN(d) && d.getMonth() === +m[2] - 1 && d.getTime() < Date.now() - 60000) return d.toISOString();
    if (!isNaN(d) && d.getMonth() === +m[2] - 1 && d.getTime() <= Date.now()) return undefined;
  }
  return file.lastModified > 0 && file.lastModified < Date.now() - 60000 ? new Date(file.lastModified).toISOString() : undefined;
}
async function keep(entry, how = "show", onSaved) {
  let w;
  try {
    w = await app.store.add(entry);
  } catch (error) {
    flash("shake");
    report("Could not save this entry. " + error.message);
    return;
  }
  onSaved?.();
  app.wins.push(w);
  app.wins.sort(byDate);
  if (how === "quiet") return;
  chain = chain.then(() => showAdd(w, how === "quick")).catch(error => {
    report("Saved, but could not show the entry. " + error.message);
  });
  await chain;
}
// Several pictures at once all go in, in order. The last few are taped in one after another; a long run before them is not played out.
async function addPictures(files, side = visibleSide(), spread = currentSpread(), explicit = false) {
  const now = new Date().toISOString();
  const list = [...files].map((f) => ({ f, at: explicit || spread !== latest() ? onDay(spread) : taken(f) })).sort((a, b) => ((a.at || now) < (b.at || now) ? -1 : (a.at || now) > (b.at || now) ? 1 : 0));
  const shown = 4, from = list.length - shown, before = app.wins.length;
  for (let i = 0; i < list.length; i++) {
    if (from > 0) say(`taping in ${i + 1} of ${list.length}\u2026`, 0);

    await keep({ kind: "screenshot", text: "", blob: list[i].f, side: sideName(side), createdAt: list[i].at }, i < from ? "quiet" : i < list.length - 1 ? "quick" : "show");
  }
  say("");
  const got = app.wins.length - before;
  if (got < list.length) {
    whenIdle(() => setWins(app.wins, app.store));
    say(`${list.length - got} of those ${list.length} pictures could not be kept`, 8000);
  }
}
function addWin(data, side = visibleSide()) {
  const files = [...(data.files || [])].filter((f) => f.type.startsWith("image/"));
  const text = files.length ? "" : (data.getData("text/plain") || "").trim();
  if (!files.length && !text) { flash("shake"); return; }
  if(text.length > 100000) return report("Paste up to 100,000 characters at a time.");
  return files.length ? addPictures(files,side) : keep({ kind: "note", text, side:sideName(side), createdAt:onDay(currentSpread()) });
}
$("flat").addEventListener("click", e => {
  const button = e.target.closest(".page button");
  if (!button || ui.modal || book.state !== "open") return;
  const side = button.closest(".page").classList.contains("right") ? 1 : 0;
  if(button.matches(".aa")) return;
  closeLook();
  whenIdle(() => {
    if(button.matches(".plus, .emptyPrompt")) writeWin(side);
    if(button.matches(".photo")) pickPictures(side, true);
    if(button.matches(".expand")) expandPage(side);
  });
});
function pickPictures(side = visibleSide(), explicit = false) {
  const input = $("pics");
  const spread = currentSpread();
  input.value = "";
  input.onchange = () => {
    const files = [...input.files].filter(file => file.type.startsWith("image/"));
    if (files.length) addPictures(files,side,spread,explicit);
  };
  input.click();
}
// The add animation, over everything else. One at a time; a second win waits its turn.
async function showAdd(w, quick) {
  while (book.state === "moving" || ui.modal) await wait(60);
  ui.modal++;
  $("flat").setAttribute("aria-busy", "true");
  try {
    const wasShut = book.state === "shut";
    closeLook();
    await settled();
    pages.pending = w.id;
    if (wasShut) {                                    // it opens at the page the win goes on
      finishGreeting();
      setWins(app.wins, app.store);
      show(spreadOf(w));
      book.pan = panAim = pageOf(w);
      bookEl.classList.remove("hover");
      await open({ ms: 800 });
      syncNavigation();
    } else {                                          // already open: one real turn to that page, if it is elsewhere
      setWins(app.wins, app.store, { jump: false });
      await Promise.all([flipTo(spreadOf(w)), panTo(pageOf(w), 620)]);
    }
    await land(w, quick ? 140 : 750);
    pages.pending = null;                             // and it stays open: add a note, look around, close it yourself
  } finally {
    $("flat").removeAttribute("aria-busy");
    pages.pending = null;
    ui.modal--;
  }
}

// "What went well?": a slip of paper in the page (there are no extra windows).
const wEl = $("write"), wField = $("wField"), wPic = $("wPic");
let wBlob = null, writingSide, writingDay, writeTrigger;
function writeWin(side = visibleSide()) {
  if (ui.modal || book.state === "moving" || !wEl.hidden) return;
  closeLook();
  ui.modal++;
  writeTrigger = document.activeElement;
  writingDay = currentSpread();
  writingSide = sideName(side);
  $("wDate").textContent = label(writingDay) + " · " + (side ? "Right" : "Left") + " page";
  $("hello").inert = $("desk").inert = $("dayNav").inert = $("sideNav").inert = true;
  wField.value = "";
  wEl.hidden = false;
  wField.focus();
}
function attach(file) {
  if (wBlob) URL.revokeObjectURL(wPic.src);
  wBlob = file;
  wPic.hidden = !file;
  if (file) wPic.src = URL.createObjectURL(file);
  else wPic.removeAttribute("src");
  $("wAttach").textContent = file ? "Remove photo" : "Add photo";
}
$("wAttach").onclick = () => {
  if (wBlob) return attach(null);
  $("attach").value = "";
  $("attach").click();
};
$("attach").onchange = e => attach(e.target.files[0] || null);
$("wCancel").onclick = () => endWrite(false);
$("wSave").onclick = () => endWrite(true);
async function endWrite(save) {
  if (wEl.hidden || wField.readOnly) return;
  const closeSlip = () => {
    $("hello").inert = $("desk").inert = $("dayNav").inert = $("sideNav").inert = false;
    wEl.hidden = true;
    ui.modal--;
    attach(null);
    writeTrigger?.focus({preventScroll:true});
  };
  const text = wField.value.trim();
  if (!save || (!text && !wBlob)) return closeSlip();
  wField.readOnly = $("wAttach").disabled = $("wSave").disabled = true;
  const entry = { kind:wBlob ? "screenshot" : "note", text, blob:wBlob, side:writingSide, createdAt:onDay(writingDay) };
  await keep(entry, "show", closeSlip);
  wField.readOnly = $("wAttach").disabled = $("wSave").disabled = false;
  if (!wEl.hidden) wField.focus();
  else if (document.activeElement === document.body) {
    $(writingSide === "right" ? "slotR" : "slotL").querySelector(".plus")?.focus({preventScroll:true});
  }
}
addEventListener("keydown", e => {
  if (e.ctrlKey && e.altKey && e.code === "KeyW") { e.preventDefault(); whenIdle(() => writeWin()); }
});
wEl.addEventListener("keydown", (e) => {
  if (e.target === wField && e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); endWrite(true); }
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endWrite(false); }
});
wField.addEventListener("paste", (e) => {
  const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
  if (!file) return;
  e.preventDefault();
  if (!wField.readOnly) attach(file);
});
wEl.addEventListener("pointerdown", (e) => { if (e.target === wEl) endWrite(true); });

addEventListener("dragover", (e) => { e.preventDefault(); point(e.clientX, e.clientY); });
addEventListener("drop", (e) => {
  e.preventDefault();
  if (ui.modal || (book.state === "shut" && !onBook(e.clientX, e.clientY))) return;
  addWin(e.dataTransfer, e.target.closest?.(".page.right") ? 1 : visibleSide());
});
addEventListener("paste", (e) => {
  if (e.target.closest?.("input, textarea, [contenteditable]") || ui.modal) return;
  addWin(e.clipboardData);
});

// ---------------------------------------------------------------- storage
async function loadWins() {
  app.wins = await app.store.list();
  whenIdle(() => setWins(app.wins, app.store));
}

async function manage(note, action) {
  if (ui.modal) return;
  ui.modal++;
  try {
    note(await action());
  } catch (error) {
    report(error.message);
    note(error.message);
  } finally {
    ui.modal--;
  }
}

initZoom({
  find: id => app.wins.find(w => w.id === id),
  save: (w, patch) => app.store.update(w, patch),
  redated(w) {
    app.wins.sort(byDate);
    whenIdle(() => {
      setWins(app.wins, app.store, {jump:false});
      flipTo(spreadOf(w));
      panTo(pageOf(w), 620);
    });
  },
  async remove(w) {
    await app.store.remove(w);
    app.wins = app.wins.filter(x => x !== w);
  },
  removed() {
    whenIdle(() => setWins(app.wins, app.store, {jump:false}));
  }
});

initLook({
  pickPictures, writeWin: () => writeWin(),
  backup(note) {
    note("Gathering entries…");
    manage(note, backup);
  },
  restore(note) {
    const input = $("pick");
    input.value = "";
    input.onchange = () => {
      const file = input.files[0];
      if (!file) return;
      note("restoring…");
      manage(note, async () => {
        try { return await restore(file); }
        finally { await loadWins(); }
      });
    };
    input.click();
  },
  count: () => app.wins.length,
  kept: () => isPages ? "this cannot be undone. back up first." : "they go to data/trash.",
  clearAll(note) {
    manage(note, async () => {
      prefs.set("example", prefs.get("example", "cleared"));
      prefs.set("draft", null);
      try {
        for (const w of [...app.wins]) {
          await app.store.remove(w);
          app.wins = app.wins.filter(x => x !== w);
        }
      } finally {
        whenIdle(() => setWins(app.wins, app.store));
      }
      return "the diary is empty";
    });
  },
  where: () => isPages ? "kept only in this browser. back up a copy now and then." : "kept in the server’s data folder. back up a copy now and then.",
  renamed() { stamp(); },
  recovered() { settle(); },
});

// ---------------------------------------------------------------- start
await Promise.all([loadArt(prefs.get("cover", "black")), document.fonts.load('17px Mansalva')]);
placePages();
await loadWins();
if (!app.wins.length && !prefs.get("example", null)) {
  const response = await fetch("art/example.png");
  if (!response.ok) throw new Error("Example picture missing.");
  const w = await app.store.add({kind:"screenshot", text:"this made my week", blob:await response.blob(), example:true});
  if (w) prefs.set("example", w.id);
  await loadWins();
}
if (!embedded) await hello(openDiary);
else {
  const filters = {
    claret: "none",
    honey: "hue-rotate(42deg) saturate(1.5) brightness(1.7)",
    sage: "hue-rotate(132deg) brightness(1.4)",
    blue: "hue-rotate(220deg) brightness(1.45)",
  };
  document.documentElement.style.setProperty("--ribbon-tone", filters[prefs.get("bookmark", "claret")] ?? "none");
  $("closeDiary").setAttribute("aria-label", "Return to library");
  $("closeDiary").title = "Return to library";
}
stamp();
settle();
ui.modal--;
$("loading").hidden = true;
if (import.meta.env.DEV) window.__lwa = {app, book, pages, writeWin, ui, turn:turnDebug};

if (embedded) {
  await new Promise((resolve) => {
    function start(e) {
      if (e.source !== parent || e.origin !== location.origin || e.data !== "joyboy:open") return;
      removeEventListener("message", start);
      resolve();
    }
    addEventListener("message", start);
    parent.postMessage("joyboy:ready", location.origin);
  });
}
const draft = prefs.get("draft", null);
const win = draft && app.wins.find(w => w.id === draft.id);
if (win) {
  await openDiary();
  show(spreadOf(win));
  await panTo(pageOf(win));
  openZoom(win.id, draft.text);
} else if (embedded) await openDiary();
