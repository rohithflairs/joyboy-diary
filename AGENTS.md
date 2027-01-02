# Joyboy project instructions

## Keep the diary working

- Read README.md, the relevant code and existing tests before editing. Preserve the original diary interactions, privacy expectations, storage and backup compatibility unless the user requests a change.
- Respect the stack. React mounts the desk and dialogs. The engine owns the mounted DOM, book geometry, page turns, gestures and animation. Keep the app usable with local assets. Reuse existing patterns and avoid competing component or animation libraries.
- Each date has one left and one right page. Keep local calendar navigation safe across time zones and daylight saving changes. A missing side in a legacy entry means left. Only the overflowing page opens in the full-screen reader.
- Maintain Express file storage and the GitHub Pages IndexedDB adapter. Preserve API paths, error handling, atomic writes, old backups, the browser database name and relative static asset URLs. Test with isolated synthetic data. Never commit or publish diary files, credentials or private screenshots.

## Design and accessibility

- Keep Joyboy recognizable through its illustrated book, paper, ink, restrained rust accents and handwritten entries. Use the shared type, spacing and color rules in client/src/styles/diary.css. Use the display face for hierarchy, the UI face for controls and the selected handwriting for diary content.
- Design for phone, tablet and desktop. Keep both pages aligned to the book. Leave room for page turns and reachable controls. Keep navigation and actions usable with short windows, long content and different handwriting sizes. Avoid redundant panels, decorative gradients and repeated cards.
- Target WCAG 2.2 AA. Use semantic buttons, labels, visible focus, logical keyboard navigation, focus restoration, clear validation and accessible status messages. Aim for 44px touch targets with a 24px minimum or equivalent spacing. Check 4.5 to 1 text contrast and 3 to 1 for large text and meaningful controls. Never rely on color or gestures alone.
- Include loading, empty, populated, saving, failure and recovery states. Keep failed edits available. Use purposeful motion, respect reduced motion and avoid animating expensive layout changes. Prefer the current Lucide icons and native controls.
- When available, use Impeccable for design critique, UI UX Pro Max for design research and the Vercel web interface and React guidelines for review. Adapt guidance to this project.

## Verify UI changes

1. Use Node 22.12+ and install locked dependencies with npm ci as needed. Run npm test and npm run test:e2e. The latter builds both production targets and tests them in Chromium. Use npx playwright install chromium if no Chromium is available.
2. Run npm run qa:visual. Inspect the actual rendered screenshots in qa-results/visual at 375, 768, 1440 and 1920 CSS pixels. Add coverage for new screens. Review visual hierarchy, alignment, spacing, contrast, touch targets, text wrapping, clipping, image sizing and scrolling.
3. Exercise the cover, settings, keyboard and pointer controls, phone swipes, dates, both pages, writing, attaching a picture, editing, full-screen expansion, returning to the book, errors, reload, backups and restore. Check normal and reduced motion. Check focus and keyboard access manually alongside any automated accessibility checks.
4. Inspect console and network errors, local navigation timings, transfer size and interaction performance. Fix regressions, rebuild, rerun affected tests and inspect fresh screenshots. Report failed or skipped checks and limitations. Use clean test data for any screenshots shared with the user.

## Library and 3D checks

- Read and update PROGRESS.md when continuing work. Record the last verified state, open limitations, deployment and any next steps.
- The library owns the root view. Keep the WebGL bundle lazy and the original diary engine isolated in its same-origin frame. Validate both message origin and sender. The standalone desk is available at `?desk`.
- Preserve the original database, API, and file paths. Use validated volume IDs for other books. Never infer a migration from an empty or failed read. Test that writing, deleting, backing up and restoring one volume leave its neighbors untouched.
- Keep the walnut, leather, warm light, gold type and reachable controls consistent. Check cover legibility, long titles, camera limits, touch and keyboard alternatives, focus after closing, reduced motion and the no-WebGL path. Preserve locally generated assets and their source in tools/.
- Inspect qa-results/library/ at the same four sizes as the diary. Verify picking and returning a book, both camera modes, the lamp, shelf order, multiple shelves and the static build under its repository subpath. Record renderer and draw costs for performance claims. Distinguish software rendering from hardware tests.
