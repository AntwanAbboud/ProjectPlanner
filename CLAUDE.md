# Milestone Planner (LiU Formula Student, ER27)

A web app that imports team milestones (Google Sheets / CSV) and draws them on a shared
timeline, so team leaders and members can see what is upcoming, what has moved, and where
teams' milestones conflict. Full requirements: @SPEC.md · Roadmap: @docs/PLAN.md

## Project status & decision-making
- This is a demo to evaluate whether the tool is useful for LiU Formula Student.
  Favour shipping something working over polish.
- Claude owns technical decisions (libraries, tooling, structure, implementation details):
  make the call, note it in the commit message or issue, and keep going. Prefer
  well-known existing packages over hand-written code.
- Only ask the user about scope, spec or priorities (what to build, not how), and batch
  those questions between milestones, never in the middle of a task.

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
- Per milestone: GitHub issue → requirements + test plan (in the issue) → tests (separate
  agent) → implementation (separate agent) → run tests → check the diff for excess code →
  commit with `Closes #N` and push to main. Plan at the start; don't stop for approval mid-task.
- Small commits per feature, with tests. Don't refactor unrelated code.
- `fixtures/` holds real sheet exports named `Milestone ER27 - <team>.csv`; the team
  comes from A1, or from the filename (strip the `Milestone ER27 - ` prefix) if A1 is empty.
- When the sheet format surprises you, add a fixture reproducing it and a test before fixing.
- Add dependencies freely when they clearly save code; keep the list lean.
