import {
  Component,
  createElement,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LibraryBig,
  Plus,
  Minus,
  Scan,
  Lightbulb,
  LightbulbOff,
  CircleHelp,
  X,
  Pencil,
  ArrowUp,
  ArrowDown,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Mouse,
  Move,
  Check,
} from "lucide";
import { binding, hides, threads } from "./art.js";
import { readShelf, changeShelf, defaults, exportBook } from "./catalog.js";
import { isPages } from "../storage/index.js";
import { lettering } from "../storage/volumes.js";
const Scene = lazy(() => import("./Scene.jsx"));
const portrait = matchMedia("(max-aspect-ratio: 4/5)");

function Icon({ k, s = 19 }) {
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {k.map(([tag, props], i) => createElement(tag, { ...props, key: i }))}
    </svg>
  );
}
function Tool({ k, label, ...rest }) {
  return (
    <button type="button" className="tool" aria-label={label} title={label} {...rest}>
      <Icon k={k} />
    </button>
  );
}
function Cover({ book }) {
  const node = useRef();
  useLayoutEffect(() => {
    node.current.replaceChildren(binding(book));
  }, [book]);
  return <span className="miniBook" ref={node} aria-hidden="true" />;
}
function Dialog({ title, children, close, kind }) {
  const dialog = useRef();
  useLayoutEffect(() => {
    const el = dialog.current;
    el.showModal();
    el.querySelector("input")?.select();
    return () => el.close();
  }, [kind]);
  return (
    <dialog
      className={"libraryDialog " + kind}
      ref={dialog}
      aria-labelledby="modalTitle"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <section>
        <header>
          <h2 id="modalTitle">{title}</h2>
          <Tool label="Close" k={X} onClick={close} />
        </header>
        {children}
      </section>
    </dialog>
  );
}
function Editor({ book, save, remove, busy }) {
  const [form, set] = useState(() => {
    const { name, cover, bookmark, lettering } = book || { ...defaults, name: "", cover: "green" };
    return { name, cover, bookmark, lettering };
  });
  const field = (key) => (v) => set((prev) => ({ ...prev, [key]: v }));
  function choices(label, key, values) {
    return (
      <fieldset>
        <legend>{label}</legend>
        <div className="options">
          {Object.entries(values).map(([name, value]) => (
            <button
              key={name}
              type="button"
              className={key === "lettering" ? "optionText" : "chip"}
              aria-pressed={form[key] === name}
              aria-label={name + " " + label.toLowerCase()}
              title={name}
              style={key !== "lettering" ? { backgroundColor: value } : undefined}
              onClick={() => field(key)(name)}
            >
              {key === "lettering" ? value : form[key] === name ? <Icon k={Check} s={16} /> : null}
            </button>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (form.name.trim()) save({ ...form, name: form.name.trim() });
      }}
    >
      <div className="editLayout">
        <div className="previewBook">
          <Cover book={{ ...form, name: form.name.trim() || "Untitled" }} />
        </div>
        <div className="editorFields">
          <label>
            Book name
            <input
              maxLength={28}
              required
              autoComplete="off"
              placeholder="Name your diary"
              value={form.name}
              onChange={(e) => field("name")(e.target.value)}
            />
          </label>
          {choices("Cover", "cover", hides)}
          {choices(
            "Lettering",
            "lettering",
            Object.fromEntries(lettering.map((k) => [k, k[0].toUpperCase() + k.slice(1)])),
          )}
          {choices("Bookmark", "bookmark", threads)}
        </div>
      </div>
      <footer>
        {book && (
          <button type="button" className="dangerText" onClick={remove}>
            <Icon k={Trash2} s={16} /> Delete book
          </button>
        )}
        <button className="primary" disabled={busy || !form.name.trim()}>
          {busy ? "Saving…" : book ? "Save changes" : "Create book"}
        </button>
      </footer>
    </form>
  );
}
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onLost();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function detect() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "none";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const slow = info && /SwiftShader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (slow) return "software";
    return navigator.hardwareConcurrency <= 4 || innerWidth < 750 ? "low" : "high";
  } catch {
    return "none";
  }
}
const mode = detect();
export default function Library() {
  const [compact, setCompact] = useState(portrait.matches);
  const size = compact ? 6 : 10;
  useEffect(() => {
    const resize = () => setCompact(portrait.matches);
    portrait.addEventListener("change", resize);
    return () => portrait.removeEventListener("change", resize);
  }, []);
  const [assets, setAssets] = useState(0);
  const [books, setBooks] = useState(null),
    [page, setPage] = useState(0),
    [view, setView] = useState(null),
    [id, select] = useState(null);
  const [light, setLight] = useState(true),
    [zoom, setZoom] = useState(100),
    [fallback, setFallback] = useState(mode === "none"),
    [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const [active, setActive] = useState(null),
    [phase, setPhase] = useState("");
  const api = useRef(null),
    frame = useRef(null),
    stage = useRef(null),
    state = useRef({});
  const selected = books?.find((b) => b.id === id);
  const pages = Math.ceil((books?.length || 0) / size);
  const shown = useMemo(() => books?.slice(page * size, (page + 1) * size), [books, page, size]);
  useLayoutEffect(() => {
    if (books)
      setPage((i) =>
        active
          ? Math.max(0, Math.floor(books.findIndex((b) => b.id === active) / size))
          : Math.max(0, Math.min(i, pages - 1)),
      );
  }, [size, pages]);
  const visible = ready || fallback;
  const toggle = () => setLight((x) => !x);
  function lost() {
    setFallback(true);
    setReady(true);
    if (state.current.open) {
      state.current.arrived = true;
      present();
    }
  }
  function notify(text) {
    setStatus(text);
    clearTimeout(state.current.timer);
    state.current.timer = setTimeout(() => setStatus(""), 3000);
  }
  async function load() {
    try {
      const [list] = await Promise.all([
        readShelf(),
        document.fonts.load('500 24px "Fraunces Variable"'),
        document.fonts.load("24px Mansalva"),
      ]);
      setBooks(list);
      setPage((p) => Math.min(p, Math.max(0, Math.ceil(list.length / size) - 1)));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
    return () => clearTimeout(state.current.timer);
  }, []);
  const locked = useRef(false);
  async function change(action) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const list = await changeShelf(books, action);
      setBooks(list);
      const index =
        action.type === "create"
          ? list.length - 1
          : action.type === "move"
            ? action.to
            : Math.min(page * size, list.length - 1);
      setPage(Math.max(0, Math.floor(index / size)));
      if (action.type !== "move") setView(action.type === "remove" ? "list" : null);
      notify(
        {
          create: "Book added to your shelf",
          edit: "Changes saved",
          remove: "Book deleted",
          move: "Shelf order saved",
        }[action.type],
      );
    } catch (e) {
      setError(e.message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function close() {
    if (!busy) {
      setView(null);
      setError("");
      setStatus("");
    }
  }
  function edit(b) {
    select(b.id);
    setStatus("");
    setView("edit");
  }
  function create() {
    select(null);
    setStatus("");
    setView("create");
  }
  function present() {
    const r = state.current;
    if (!r.arrived || !r.ready || r.opened || r.returning) return;
    r.opened = true;
    clearTimeout(r.wait);
    setPhase("reading");
    frame.current?.contentWindow.postMessage("joyboy:open", location.origin);
    frame.current?.focus();
  }
  function take(key) {
    if (state.current.open || locked.current) return;
    const targetPage = Math.floor(books.findIndex((b) => b.id === key) / size);
    setPage(targetPage);
    setView(null);
    setError("");
    setStatus("");
    setActive(key);
    setPhase("taking");
    const r = state.current;
    Object.assign(r, { open: key, arrived: false, ready: false, opened: false });
    r.wait = setTimeout(() => {
      if (!r.opened) putBack("Opening the diary took too long. Please try again.");
    }, 30000);
    const start = () => {
      const finish = () => {
        r.arrived = true;
        present();
      };
      if (api.current && !fallback) api.current.fly(key, 1, finish);
      else finish();
    };
    requestAnimationFrame(start);
  }
  async function putBack(message) {
    const r = state.current;
    if (!r.open || r.returning) return;
    r.returning = true;
    clearTimeout(r.wait);
    setPhase("returning");
    await load();
    const finish = () => {
      r.open = null;
      r.returning = false;
      setActive(null);
      setPhase("");
      if (message) setError(message);
      stage.current?.focus({ preventScroll: true });
    };
    if (api.current && !fallback) api.current.fly(r.open, 0, finish);
    else finish();
  }
  useEffect(() => {
    const message = (e) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data === "joyboy:ready") {
        state.current.ready = true;
        present();
      }
      if (e.data === "joyboy:closed") putBack();
      if (e.data === "joyboy:error") putBack("Could not open this book. Check your storage and try again.");
    };
    addEventListener("message", message);
    return () => removeEventListener("message", message);
  }, [fallback]);
  useEffect(() => {
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  });
  function keydown(e) {
    if (view || active || !books || !visible || e.ctrlKey || e.metaKey || e.altKey) return;
    const control = api.current;
    const commands = {
      ArrowLeft: () => control?.turn(-0.09, 0),
      ArrowRight: () => control?.turn(0.09, 0),
      ArrowUp: () => control?.turn(0, 0.06),
      ArrowDown: () => control?.turn(0, -0.06),
      "+": () => control?.zoomBy(0.2),
      "=": () => control?.zoomBy(0.2),
      "-": () => control?.zoomBy(-0.2),
      0: () => control?.reset(),
      Home: () => control?.reset(),
      l: toggle,
      n: create,
      b: () => setView("list"),
    };
    if (Object.hasOwn(commands, e.key)) {
      e.preventDefault();
      commands[e.key]();
    }
  }
  function move(key, to) {
    change({ type: "move", id: key, to });
  }
  async function download(book) {
    try {
      setError("");
      setBusy(true);
      notify(await exportBook(book));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const alert = error && (
    <div className="shelfError" role="alert">
      {error} <button onClick={load}>Reload shelf</button>
    </div>
  );
  const titles = {
    list: "My books",
    edit: "Edit book",
    create: "New book",
    remove: "Delete book?",
    help: "Using your library",
  };
  return (
    <main tabIndex={-1} className={"library " + (!light ? "unlit " : "") + phase}>
      <div className="room" ref={stage} tabIndex={-1} inert={!!active}>
        {books && !fallback && (
          <Boundary onLost={lost}>
            <Suspense fallback={null}>
              <Scene
                onAssets={setAssets}
                compact={compact}
                books={shown}
                api={api}
                light={light}
                slow={mode !== "high"}
                software={mode === "software"}
                paused={phase === "reading" || !!view}
                onReady={() => setReady(true)}
                onLost={lost}
                onLamp={toggle}
                onMove={(key, index) => move(key, page * size + index)}
                onPick={take}
                onZoom={setZoom}
              />
            </Suspense>
          </Boundary>
        )}
        {fallback && books && (
          <div className="flatShelf">
            <p>Simple view · 3D unavailable</p>
            <div>
              {shown.map((b) => (
                <button key={b.id} onClick={() => take(b.id)}>
                  <Cover book={b} />
                  {b.name}
                </button>
              ))}
            </div>
          </div>
        )}
        {!visible && !error && (
          <div className="wait" role="status">
            <Icon k={BookOpen} s={38} />
            Opening your library…
            <progress max="4" value={assets + (books ? 1 : 0)} aria-label="Loading library assets" />
          </div>
        )}
        <div className="roomShade" />
      </div>
      <div className="interface" inert={!!active}>
        <header className="mast">
          <h1>
            <svg
              viewBox="0 0 44 40"
              width="43"
              height="39"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.45"
              aria-hidden="true"
            >
              <path d="M22 35Q15 29 2 29V10L6 11M22 35Q29 29 42 29V10L38 11M22 32Q16 25 7 25V6Q16 7 22 15Q28 7 37 6V25Q28 25 22 32V15M22 0V8M16 2L18 7M28 2L26 7" />
            </svg>
            Joyboy
          </h1>
          <nav aria-label="Library">
            <button
              className="myBooks"
              aria-label="My books"
              disabled={!books}
              onClick={() => {
                setStatus("");
                setView("list");
              }}
            >
              <Icon k={LibraryBig} />
              My books
            </button>
            <button className="primary" onClick={create} disabled={!books || busy}>
              <Icon k={Plus} s={18} />
              New book
            </button>
          </nav>
        </header>
        {visible && books && (
          <>
            {!books.length && (
              <button className="emptyShelf" onClick={create}>
                <Icon k={Plus} />
                Create your first book
              </button>
            )}
            {pages > 1 && (
              <div className="bays">
                <Tool
                  k={ChevronLeft}
                  label="Previous shelf"
                  disabled={!page}
                  onClick={() => setPage(page - 1)}
                />
                {page + 1} / {pages}
                <Tool
                  k={ChevronRight}
                  label="Next shelf"
                  disabled={page === pages - 1}
                  onClick={() => setPage(page + 1)}
                />
              </div>
            )}
            <footer className="tools">
              <div className="hints">
                {!fallback && (
                  <>
                    <span>
                      <Icon k={Move} s={16} />
                      Drag to move
                    </span>
                    <span>
                      <Icon k={Mouse} s={16} />
                      Scroll to zoom
                    </span>
                  </>
                )}
              </div>
              {!fallback && (
                <div className="controls">
                  <Tool
                    label="Zoom out"
                    k={Minus}
                    onClick={() => api.current?.zoomBy(-0.2)}
                    disabled={zoom <= 78}
                  />
                  <output aria-label="Zoom level">{zoom}%</output>
                  <Tool
                    label="Zoom in"
                    k={Plus}
                    onClick={() => api.current?.zoomBy(0.2)}
                    disabled={zoom >= 265}
                  />
                  <i />
                  <Tool label="Reset view" k={Scan} onClick={() => api.current?.reset()} />
                </div>
              )}
              <div className="extras">
                {!fallback && (
                  <Tool
                    label={light ? "Turn light off" : "Turn light on"}
                    k={light ? Lightbulb : LightbulbOff}
                    aria-pressed={light}
                    onClick={toggle}
                  />
                )}
                <Tool label="Help" k={CircleHelp} onClick={() => setView("help")} />
              </div>
            </footer>
          </>
        )}
        {!view && alert}
        {status && !view && (
          <div className="toast" role="status">
            {status}
          </div>
        )}
      </div>
      {view && (
        <Dialog key={view} title={titles[view]} close={close} kind={view}>
          {view === "list" && (
            <>
              <div className="volumes">
                {books.map((b, i) => (
                  <div className="bookRow" key={b.id}>
                    <button className="bookLink" onClick={() => take(b.id)}>
                      <Cover book={b} />
                      <span>{b.name}</span>
                    </button>
                    <div className="rowTools">
                      <Tool
                        label={"Move " + b.name + " earlier"}
                        k={ArrowUp}
                        disabled={busy || !i}
                        onClick={() => move(b.id, i - 1)}
                      />
                      <Tool
                        label={"Move " + b.name + " later"}
                        k={ArrowDown}
                        disabled={busy || i === books.length - 1}
                        onClick={() => move(b.id, i + 1)}
                      />
                      <Tool
                        label={"Back up " + b.name}
                        k={Download}
                        disabled={busy}
                        onClick={() => download(b)}
                      />
                      <Tool label={"Edit " + b.name} k={Pencil} disabled={busy} onClick={() => edit(b)} />
                    </div>
                  </div>
                ))}
                {!books.length && <p>Your shelf is empty.</p>}
              </div>
              <footer>
                <small>
                  {isPages
                    ? "Saved in this browser. Download backups before clearing site data."
                    : "Saved on this diary server. Download backups to keep a copy."}
                </small>
                <button className="primary" onClick={create}>
                  <Icon k={Plus} />
                  New book
                </button>
              </footer>
            </>
          )}
          {(view === "edit" || view === "create") && (
            <Editor
              book={selected}
              save={(details) => change({ type: view, id, details })}
              remove={() => setView("remove")}
              busy={busy}
            />
          )}
          {view === "remove" && (
            <>
              <p>
                Remove “{selected.name}” and all its entries and photos?{" "}
                {isPages ? "This cannot be undone." : "Removed entries go to the server’s trash."}
              </p>
              <button className="backupLink" onClick={() => download(selected)}>
                <Icon k={Download} /> Back up first
              </button>
              <footer>
                <button onClick={close}>Cancel</button>
                <button
                  className="primary delete"
                  disabled={busy}
                  onClick={() => change({ type: "remove", id })}
                >
                  Delete book
                </button>
              </footer>
            </>
          )}
          {view === "help" && (
            <div className="guide">
              <h3>Read and write</h3>
              <p>
                Choose a book on the shelf or open <b>My books</b> (B). Turn a page to change the day. Use the
                book icon above the diary to put it back.
              </p>
              <h3>Arrange the shelf</h3>
              <p>
                Drag one book onto another to reorder them. Use <b>My books</b> to move, rename, customize,
                back up or delete a book. Press N to create one.
              </p>
              <h3>Look around</h3>
              <p>
                Drag the room or use the arrow keys to rotate. Scroll, pinch or press + and − to zoom. Drag
                while zoomed in to pan. Press 0 to reset. Click the bulb or press L to switch the light.
              </p>
              <h3>Keep your writing safe</h3>
              <p>
                {isPages
                  ? "This library stays in this browser on this device."
                  : "This library is shared by everyone with access to this server."}{" "}
                Download a backup for each book and use <b>Aa → restore</b> inside the destination diary.
              </p>
            </div>
          )}
          {alert}
          {status && <p role="status">{status}</p>}
        </Dialog>
      )}
      {phase === "taking" && (
        <div role="status" className="opening">
          Opening diary…
        </div>
      )}
      {active && <iframe ref={frame} title="Open diary" src={"?volume=" + active} className="openVolume" />}
    </main>
  );
}
