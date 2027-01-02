import { join } from "node:path";
import { validVolume, original } from "../client/src/storage/volumes.js";
import express from "express";
import multer from "multer";
import { fileURLToPath } from "node:url";
import { createStore, problem } from "./store.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 25 * 1024 * 1024, fields: 5, fieldSize: 400000 },
});

export function createApp(root) {
  const app = express();
  const store = createStore(root);
  app.disable("x-powered-by");
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      res.set("X-Content-Type-Options", "nosniff");
      if (
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host &&
          req.headers.origin !== "https://" + req.headers.host)
      ) {
        return next(problem(403, "Open your diary directly to make changes."));
      }
      next();
    },
    express.json({ limit: "3mb" }),
  );
  const routes = express.Router();
  const books = new Map();
  app.use(
    "/api/books/:book",
    (req, res, next) => {
      const id = req.params.book;
      if (!validVolume(id) || id === original) return next(problem(400, "Invalid book ID."));
      if (!books.has(id)) books.set(id, createStore(join(root, "books", id)));
      req.diary = books.get(id);
      next();
    },
    routes,
  );
  app.use(
    "/api",
    (req, res, next) => {
      req.diary = store;
      next();
    },
    routes,
  );
  routes.get("/wins", async (req, res) => res.json(await req.diary.list()));
  routes.post("/wins", upload.single("image"), async (req, res) => {
    // FormData uses CRLF on the wire. Match textarea and IndexedDB line breaks.
    if (req.is("multipart/form-data") && typeof req.body?.text === "string") {
      req.body.text = req.body.text.replaceAll("\r\n", "\n");
    }
    const win = await req.diary.add(req.body ?? {}, req.file?.buffer);
    res.status(win ? 201 : 200).json(win);
  });
  routes.patch("/wins/:id", async (req, res) => res.json(await req.diary.update(req.params.id, req.body)));
  routes.delete("/wins/:id", async (req, res) => {
    await req.diary.remove(req.params.id);
    res.sendStatus(204);
  });
  routes.get("/wins/:id/image", async (req, res) =>
    res.type("png").send(await req.diary.image(req.params.id)),
  );
  routes.get("/settings", async (req, res) => res.json(await req.diary.settings()));
  routes.put("/settings", async (req, res) => res.json(await req.diary.settings(req.body ?? null)));
  app.use("/api", (req, res) => res.status(404).json({ error: "Unknown diary route." }));
  app.use(express.static(fileURLToPath(new URL("../client/dist", import.meta.url))));
  app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError || error.status === 413) {
      return res.status(413).json({ error: "Invalid upload. Use one PNG up to 25 MB." });
    }
    if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    res.status(500).json({ error: "Cannot access the diary files. Check the data folder and server log." });
  });
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.env.DIARY_DATA_DIR || fileURLToPath(new URL("../data", import.meta.url));
  createApp(root).listen(3001, "127.0.0.1", () => console.log("Joyboy listening on 127.0.0.1:3001"));
}
