# Milestone Planner – Project Plan (ER27)

## Context
LiU Formula Student teams keep their milestones in the Google Sheet "Milestones ER27", with one tab per team. There is no cross-team overview. This project builds a small static web app on GitHub Pages that stays connected to that sheet. A daily GitHub Action (22:00 Stockholm) snapshots the sheet, and a Refresh button reads the live sheet. Teammates open one shared link. The sheet stays the single source of truth. Editing from the site comes later and writes directly to the sheet, never to a copy.

Requirements: `SPEC.md` (repo root). Conventions: `CLAUDE.md`.

## Decisions (from Q&A)
- **Reading the sheet:** use "Publish to web" CSV links, one per tab, stored in `public/sources.json` (committed). No Google Cloud setup in v1.
- **Daily GitHub Action (22:00 Stockholm):** fetches every tab and writes `public/data/latest.json` plus a gzipped `public/data/snapshots/YYYY-MM-DD.json.gz` and a `snapshots/index.json` listing them. It commits and redeploys. Snapshots are shared by everyone, which replaces the spec's per-browser localStorage snapshots.
- **Live refresh:** the app loads `latest.json` on open. A "Refresh from sheet" button fetches the published CSVs in the browser. Nothing polls; fetches happen only on page load and on click.
- **Visibility:** public repo and public Pages site are OK.
- **v1 views:** Timeline, Upcoming, Conflicts. Changes and editing come later.
- **Key:** team + normalized title until teams add an `ID` column. IDs are required before the editing milestone.
- **Fixtures:** you export real CSVs (e.g. Organisation, Chassis, Vehicle Dynamics) into `test_milestones/`. Claude does not search Drive or the web for the sheet.
- **Deploy early:** the Pages deploy workflow was pulled forward before M2 (issue #7), so every push to `main` is live at https://antwanabboud.github.io/ProjectPlanner/. M3 keeps only the sheet sync and Refresh.

## Milestones

### M0 – Scaffold
Set up Vite + React + TS strict, Vitest, oxlint, and the `npm` scripts from CLAUDE.md. Create the folders `src/import`, `src/domain`, `src/views`, and `scripts/`. Fix the CLAUDE.md spec link (`@docs/SPEC.md` → `@SPEC.md`).
*Done when:* `npm test`, `npm run build`, `npm run lint` and `npm run typecheck` all pass.

### M1 – Model + CSV importer
- `src/domain/types.ts`: `Milestone` and `ImportWarning` (as defined in the spec).
- `src/import/parseTab.ts`: raw CSV rows → `{milestones, warnings}`. It finds the header by looking for "Milestone" (handles the Organisation tab's column K), parses d/m/yyyy dates into `YYYY-MM-DD`, handles `Responsible?`, skips FALSE-only spacer rows, ignores extra columns, and ignores the "Deadline sorting" tab.
- It never throws on bad input. Problems go into the warnings instead.
- The same pure code must run both in Node (the Action) and in the browser.
- Tests run against the files in `test_milestones/`. Manual CSV upload is the dev and fallback import path.

### M2 – Timeline view
Custom SVG with one swimlane per team, week/month/season zoom and a today line. Goal and deadline are joined by a line. Done items are muted and overdue items are red. Clicking an item opens a detail panel. An import summary shows rows per team and the warnings.

### M3 – Sheet connection + deploy (first live version)
- `public/sources.json`: tab name → published CSV URL.
- `scripts/fetch-sheet.ts`: runs in Node, reuses `src/import`, and writes `latest.json` plus a dated gzipped snapshot and index.
- `.github/workflows/sync.yml`: runs daily at 22:00 Stockholm (cron at 20:00 and 21:00 UTC, with a step that skips the run that is not 22:00 local, for DST) and supports `workflow_dispatch`. It fetches the sheet, commits if anything changed, then builds and deploys to Pages (Vite `base` set to the repo name).
- In the app: load `latest.json`, show "Data as of <timestamp>", and add a Refresh button that fetches live (check that CORS works for the published CSVs; if not, fall back to triggering the Action).
- Share the link with the team leads.

### M4 – Filters + Upcoming
Filters for team, date-range presets, status, person and text search, kept in the URL hash so filtered links can be shared. The Upcoming view lists the next N weeks grouped by week. "My view" is just the person filter.

### M5 – Conflicts
`src/domain/conflicts.ts` (pure, with unit tests) checks goal after deadline, overdue, crowding (N/M thresholds) and, once `Depends on` exists, dependency order. Each conflict has a severity, the milestones involved and a one-line explanation, and links to the timeline.

### M-UI – UI overhaul (design: `docs/UI.md`)
Split so each step can be reviewed:
- **UI1 – App shell + summary strip:** top bar (tabs, freshness, refresh, import), four clickable counters, shell grid, hash-backed nav state, CSS tokens, dev-only sample data.
- **UI2 – Timeline rebuild:** sticky label column and time header, continuous zoom (Ctrl/⌘+wheel) and drag pan, layered SVG, glyphs by shape, "+N" cluster bubbles, pinned "All teams" lane.
- **UI3 – Filter rail + chips, detail drawer, Upcoming/Conflicts restyle, import modal, empty/stale states.
- Parts of UI.md that need M6 snapshots (Moved counter, Changes tab, ghost markers, date history) and the Mine view are stubbed or hidden until those exist.

### Later (not v1)
- **M6 – Changes view:** diff consecutive snapshots in `public/data/snapshots/` (goal or deadline moved, added, removed, newly done), plus slip against `Original goal`.
- **M7 – Editing:** teams add the `ID` column first. Writes go to the sheet through a Google Apps Script web app bound to the sheet (or Google OAuth). Each write finds the row by `ID`, re-reads it before writing to detect a concurrent edit, and writes only the changed cells. The Action stays read-only, so it can't race with edits.

## Verification
- Unit tests for the parser and conflict rules on `fixtures/` (`npm test`).
- Run `scripts/fetch-sheet.ts` locally against the real published URLs and check the warnings.
- Trigger the Action manually and confirm the snapshot commit and the Pages deploy.
- Open the Pages URL in a fresh browser, check that the timeline renders, Refresh works and a filtered URL hash reproduces the same view.

## Status (2026-12-07)
Done and live: M0–M6 (Changes view), UI1–UI3 restyle, four-colour status, waterfall timeline, daily 22:00 sync with gzipped snapshots (`public/data/snapshots/`), dates limited to 2026–2027 (`MIN_YEAR`/`MAX_YEAR` in `src/import/parseTab.ts`). Source is the real "Milestones ER27" sheet (`public/sources.json`, regenerate with `npm run sources -- <pubhtml-url>`).

## Timeline polish (issue #11: items 1, 3, 4, 5 done; 2 and 6 left open)
Found while reviewing the live site with real data (508 milestones). Do as one small milestone: GitHub issue → tests → implementation → commit `Closes #N`.

1. **"All teams" lane is too tall.** It has ~29 rows, mostly past dates, and fills the first screen so team lanes need scrolling. Collapse it by default (state in `Timeline.tsx`, `collapsed` Set initial value; keep it expandable). Alternative if collapsing hides too much: show only open (not done/not past) rows by default with a "show past" toggle.
2. **Open on what matters.** Initial vertical position is the top of the list, but past milestones are the bulk. Consider collapsing lanes with nothing open this month, or scrolling each lane's first row to the first not-yet-done item. Decide when building; keep it simple (functionality over complexity).
3. **Status filter buttons wrap** to two lines in the 17rem filter rail (`.filter-group .seg` in `src/styles.css`). Make the segments fit (smaller padding or two-by-two grid) without changing `FilterBar.tsx` behaviour.
4. **"All teams" lane has no colour dot** (`color: 'var(--accent)'` in `Timeline.tsx` no longer exists after the restyle). Use `var(--ink)`.
5. **Freshness label:** `TopBar.tsx` marks data stale after 24 h (`DAY`); with a weekly sync use 8 days.
6. **Skipped earlier, optional:** ghost markers for moved milestones (needs `diffMilestones` from `src/domain/diff.ts`), detail drawer, import modal, keyboard shortcut sheet (`docs/UI.md` §8).

Tests: extend `src/views/Timeline.test.tsx` (default-collapsed lane, expand button label "Expand All teams"), `TopBar.test.tsx` (stale threshold). Verify on the live site with Chrome after deploy (hard reload; Pages caches index.html 10 min) and re-run the timing check: ~2.8k DOM nodes, ~70 ms per zoom or click.
