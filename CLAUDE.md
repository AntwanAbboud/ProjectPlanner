# Milestone Planner (LiU Formula Student, ER27)

A web app that imports team milestones (Google Sheets / CSV) and draws them on a shared
timeline, so team leaders and members can see what is upcoming, what has moved, and where
teams' milestones conflict. Full requirements: @SPEC.md

## Stack
- Vite + React + TypeScript (strict). No backend in v1; static deploy (Pages).
- CSV parsing: PapaParse. Dates: date-fns. Timeline: custom SVG (no heavy chart lib).
- Tests: Vitest. Parser and conflict logic must have unit tests against `fixtures/`.

## Commands
- `npm run dev` – dev server
- `npm test` – unit tests (run before every commit)
- `npm run build` – production build
- `npm run lint` / `npm run typecheck`

## Architecture rules
- Keep layers separate: `src/import/` (raw rows → Milestone[]), `src/domain/`
  (pure logic: filtering, diffing, conflicts), `src/views/` (React). Domain code has
  no React and no I/O.
- One canonical `Milestone` type in `src/domain/types.ts`; every importer maps to it.
- Dates are date-only: store as `YYYY-MM-DD` strings or local-midnight Dates, never
  `new Date("2026-09-30")` (parses as UTC). Sheet dates are dd/mm/yyyy, sometimes d/m/yyyy.
- Parsing never throws on a bad row: collect it in an `ImportWarning[]` shown to the user.
- Treat all imported text as untrusted: render as text, never as HTML.

## Working style
- Plan first for anything touching more than one layer; wait for approval.
- Small commits per feature, with tests. Don't refactor unrelated code.
- When the sheet format surprises you, add a fixture reproducing it and a test before fixing.
- Ask before adding a dependency.
