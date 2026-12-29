# Joyboy web port

## Completed

1. Mounted the diary markup in memoized React components. Copied the artwork and original stylesheet, and bundled Mansalva locally.
2. Ported the lift, cover swing, hit testing, responsive sizing, and phone page movement.
3. Added the Express API, atomic JSON writes, PNG storage, settings, drafts, trash, and chronological spreads.
4. Kept the original fold geometry, spring motion, ribbon, and gesture controls.
5. Connected the welcome slip, writing, image import, zoom editing, appearance menu, and version 1 backups. Restore compares image data as well as metadata. Failed saves leave the editor open and show the error.

6. Added Joyboy daily spreads with local calendar navigation, optional page metadata, long entries, direct photo placement and a full-screen reader. Updated both storage adapters and added a repeatable visual verification workflow.

## Decisions and limits

- Each page has **Write** and **Photo** controls. **Aa → add pictures** opens the batch picker.
- The app uses one private, loopback-only server and one file directory. It has no account system or synchronization between open tabs.
- The optional Electron overlay, tray, and system-wide shortcut remain outside this web port. Ctrl+Alt+W works within the app.
- See README.md for commands and backup scope. The tests use temporary directories. Phone checks use a narrow Chromium viewport.

## Static hosting

The GitHub Pages target has a separate browser storage adapter and relative asset paths. Storage selection is fixed at build time. The default client still uses the Express JSON API. The browser suite also exercises the static build at the repository subpath.
