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
- The server build uses one private, loopback-only server and one data directory containing the library. It has no account system or synchronization between open tabs.
- The optional Electron overlay, tray, and system-wide shortcut remain outside this web port. Ctrl+Alt+W works within the app.
- See README.md for commands and backup scope. The tests use temporary directories. Phone checks use a narrow Chromium viewport.

## Static hosting

The GitHub Pages target has a separate browser storage adapter and relative asset paths. Storage selection is fixed at build time. The default client still uses the Express JSON API. The browser suite also exercises the static build at the repository subpath.

## Joyboy 3D library

Baseline c421e8a. Keep the existing diary at its original storage location. Give additional volumes independent storage. Use the existing page engine for reading and writing, with a custom real-time shelf as the front door.

- [x] Inspect the checkout, prior release, storage adapters, tool installations and runtime.
- [x] Verify 3D skills and MCP connections.
- [x] Build isolated book storage, management, backup and diary transitions.
- [x] Build the walnut shelf, leather books, room, hanging lamp and camera.
- [x] Verify responsive layouts, persistence, controls, performance and fallback.
- [x] Publish main and the static GitHub Pages build, then verify the deployment.

Installed the Three.js collection (18 skills), verified Playwright, Chrome DevTools, shadcn and MCP for Blender. Blender 4.3.2 answered a scene query on a temporary virtual display. Context7 lists tools but its upstream service remains unreachable. The test machine uses Chromium SwiftShader.

The library now uses a custom walnut cabinet, dynamically engraved covers, a Blender armillary model and a hanging bulb. The same-origin diary view opens the existing engine in an isolated frame. Verified 3D picking, controls, reordering, two independent diaries and scoped backup with Playwright. Also verified a legacy IndexedDB diary, a second book with a photo, reload and deletion in the mobile WebGL fallback. Portrait screens now use a narrower six-book cabinet.

### Implementation notes

- The first book retains its original name, settings, entries, images and storage key. No bulk data copy or schema upgrade runs. Only the shelf order is stored in the original settings. Additional books use validated UUIDs. Browser and Express libraries remain independent.
- Library code lives in client/src/library/. The cabinet, bindings and engraved titles use local materials. Source for the original model and textures is in tools/. Keep the GLB and both WebPs alongside the site when publishing.
- My books supports keyboard access, backups, changing order, editing and confirmed deletion. Open a book to restore a version 1 backup. Existing entries, dates, photos, drafts and full-screen reading use the original diary engine.
- Verified the static subpath with 12 synthetic books, normal-motion opening and return, and drag reordering on shelf two. Fixed an offset issue on later shelves and a long return animation on overloaded software renderers. Reduced motion skips shelf transitions. WebGL loss switches to a flat list of covers.

### Verification and environment

- Use Node 24 with npm ci, npm test, npm run test:e2e -- --workers=1 and npm run qa:visual. Set JOYBOY_CAPTURE=1 for the additional full-cabinet image during the browser suite. Keep screenshots and data out of Git.
- Inspected Chromium captures at 375, 768, 1440 and 1920 pixels. Checked normal motion and reduced motion, a forced high graphics path, phone layouts and the no-WebGL path. Automated axe checks of the shelf, new book and book list reported no violations for the selected WCAG A/AA rules. This is partial accessibility coverage.
- With two books, the software renderer recorded 85 draw calls and about 36k triangles on portrait screens or 64k on desktop. Initial local shelf resources transferred about 2.65 MB. Vite reports a large lazy 3D chunk (about 341 kB gzip). Three.js reports a deprecated Clock in a dependency. Hardware frame rate and physical touch devices remain unverified.
- Impeccable, UI UX Pro Max, Web Design Guidelines, React Best Practices and the Three.js collection are available in this workspace. Start a new Codex session if newly installed skills or MCP servers are missing. Blender needs to be running with its add-on for live scene access. Context7 initializes but the cloud network blocks the upstream request. None of these tools are runtime dependencies of the published site.

### Published release

All planned library phases are complete. The source release is [b99f8ef](https://github.com/rohithflairs/joyboy-diary/commit/b99f8ef) on main. The [live library](https://rohithflairs.github.io/joyboy-diary/) uses gh-pages commit 4298686. GitHub [confirmed deployment](https://github.com/rohithflairs/joyboy-diary/actions/runs/53279707734) and all 155 files in the remote release tree match the tested static build.

The final run passed 8 API and unit tests, 11 Playwright tests, both production builds and both visual scripts. The 63 screenshots use temporary fixtures. No diary data was published. The cloud network rejected the direct github.io connection with a proxy 403, so verification used GitHub deployment status, a matching release tree and local browser checks at the Pages subpath.

**On Continue**, read this file and check the branch heads before changing anything. The current release is deployed. If network and hardware access have changed, the remaining verification opportunities are a direct live-site smoke test and frame pacing on a hardware GPU and physical phone. Preserve the existing storage locations and use temporary fixtures.
