# Joyboy

A library of personal diaries for writing and photos. React Three Fiber and Three.js render the cabinet and books. GSAP moves a selected book into view. The original diary engine handles writing, photos and page turns.

[Open Joyboy on GitHub Pages](https://rohithflairs.github.io/joyboy-diary/)

## Run

Use Node 22.12+ or Node 24 and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the Vite address printed in the terminal (port 5173). Vite proxies `/api` to Express on port 3001. Both listen on loopback. To serve the built app instead, stop the dev servers and run

```sh
npm run build
npm start
```

Open `http://127.0.0.1:3001` on the same machine. The font and book artwork are included. No API keys or separate database are needed.

## Using the library

- Select a cover or press **B** to open **My books**. Close the diary with its book button to return to the library.
- Press **N** or choose **New book** to name a diary and choose its cover, lettering and bookmark. New diaries have their own settings, entries and drafts.
- Drag a book onto another to reorder them. **My books** also provides move buttons, per-book downloads, editing and deletion. Extra shelves appear automatically after six books in portrait or ten in landscape.
- Drag the room or use the arrow keys to orbit. Scroll, pinch or use + and − to zoom. Drag while zoomed in to pan. Press **0** to reset. Click the bulb or press **L** to toggle the light.
- The library honors reduced motion. Without WebGL 2, use the flat bookshelf and book list. The original standalone desk is available at `?desk`.

## Using the diary

- Both pages belong to the same local calendar date. Turn a page to move one day, including days without entries. Select the date above the book to jump to another day. **Today** and the ribbon return to today.
- Use **Write** or **Photo** on either page. **Write** can also attach a picture to the same entry. You can write up to 100,000 characters per entry. Older entries appear on the left page of their local date.
- When the content exceeds the paper, click the expand icon on that page to read and edit everything in a scrolling full-screen view. Press Escape or click the collapse icon to return.
- Ctrl+Alt+W opens the slip while the app has focus. Enter saves, Shift+Enter adds a line, and Escape cancels.
- Drop images on the book or paste a screenshot or text. For a batch, choose **Aa → add pictures**. On today’s spread this import can use dates in filenames. The **Photo** button always uses the displayed date.
- Click a print or handwritten entry to edit its caption or date, or confirm **tear it out**. Clicking outside saves. Escape cancels.
- Drag a page, click its bottom corner, use the arrow keys, or swipe horizontally. Below 700 px, use the page buttons or swipe between sides. Swiping forward from the right page turns to the next day. A dot marks a page with entries.
- Open **Aa** or right-click the open diary for covers, page styles, fonts, backups, restore and clear. Press Escape or click the desk to close the diary.

## Files and privacy

The server stores the library in `data/` by default. Set `DIARY_DATA_DIR` to use a different directory. Keep it outside the client and use a single server per directory. Anyone with access to the app can read or change the same library. There are no user accounts. Keep the service private.

- The original book stays in place. Its settings also hold the shelf order. Additional books have the same file layout under `books/<uuid>/` with a separate `/api/books/<uuid>/` route.
- `settings.json` stores appearance, welcome state, example ID, and the draft of an entry being edited.
- `wins/YYYY-MM/` holds one JSON file per entry and its optional PNG. Names use UTC timestamps. Editing a date changes the display order while keeping the original path.
- `trash/` receives removed files, including entries removed by clear all.

Back up each book separately. The **back up** download includes that book’s entries and pictures in Joyboy version 1 format. Restore merges them and skips exact duplicates. For a full copy including settings, custom font, and trash, stop the server and copy the entire data directory. Git ignores these files. Back up before leaving a temporary cloud workspace.

## Verification

```sh
npm test
npm run test:e2e
npm run qa:visual
```

The visual check captures screenshots at 375, 768, 1440 and 1920 pixels in `qa-results/visual/` and `qa-results/library/`. The API tests and browser tests each use isolated temporary data. The browser suite builds the client and uses Chromium. If there is no system Chromium at `/usr/bin/chromium`, run `npx playwright install chromium` first.

## Artwork

The cabinet and covers are built in client/src/library/. The bundled textures and brass armillary can be regenerated from the repository root with `python3 tools/grain.py` (NumPy and Pillow) and `blender -b --factory-startup -P tools/armillary.py` (Blender 4.3). No asset tools are needed to run Joyboy.

## GitHub Pages

Run `npm run build:pages` to generate a standalone static site in `client/pages-dist/`. Publish the contents of that directory at the root of the `gh-pages` branch. In GitHub's Pages settings, select **Deploy from a branch**, **gh-pages**, and **/ (root)**. The build uses relative asset paths so the site can run under `/joyboy-diary/`.

The static build uses IndexedDB for notes, pictures, and settings. No Express server or API credentials are needed. Each browser profile keeps its own library. The original database remains `joyboy-diary`. Each additional book uses `joyboy-diary-<uuid>`. Entries are accessible to people using that profile and scripts on the same origin. They do not sync to GitHub or other devices. Clearing site data removes the library, and deleted entries have no trash folder on Pages. Download a backup before clearing data or switching browsers. Use **Aa → restore** to import entries from the file-backed version.
