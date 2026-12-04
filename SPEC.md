# Milestone Planner – Spec

## Problem
LiU Formula Student has many teams, each with its own milestone list. Milestones overlap
and depend on each other across teams, but there is no overview. People can't easily see
what moved, what is coming up, or where teams conflict.

## Users
- **Leaders** (team leads, management): cross-team overview, conflicts, slipped milestones.
- **Members**: what's coming up for my team / for me in the next weeks.

## Data source
Google Sheet "Milestones ER27", one tab per team:
Organisation, Aero, Chassis, Driverless, Electronics, Packaging, HR, BAM, Logistics,
Internal Systems, Production, Vehicle Dynamics.

Team tab layout (as of Dec 2026):
- A1 = team name. Row 2 = headers. Data from row 3.
- Columns: `Milestone | Goal (dd/mm/yy) | Deadline (dd/mm/yy) | Responsible | Done? |
  Done date | Days left | Comment` (Chassis spells it `Responsible?`).
- Goal = soft deadline (shown to the team). Deadline = hard deadline.
- Done? is `TRUE`/`FALSE`. Done date may be empty.

Known quirks the importer must handle:
- Blank spacer rows containing only `FALSE` → skip silently.
- Dates both `30/09/2026` and `30/9/2026`; free-text dates in Comment are NOT data.
- Extra columns in some tabs (Vehicle Dynamics: `In schedule?`, `Schedule label`, `Week`).
- Organisation tab: calendar grid in A–H; milestone table starts at column K
  (header row 2). Detect the header row/column by finding "Milestone" rather than hardcoding.
- "Deadline sorting" tab is old (ER25) data → ignore by default.
- Responsible can be a person, several people ("Daniel, Sixten"), or a group ("Mgmt").

Optional new columns (supported if present; the tool must work without them):
- `ID` – stable key (e.g. `EL-12`). Fallback key: team + normalized milestone name.
- `Depends on` – comma-separated IDs (may reference other teams).
- `Relevance` – `Team` | `Cross-team` | `Car-critical`.
- `Original goal` – first planned goal date.

## Canonical model
```ts
type Milestone = {
  key: string; team: string; title: string;
  goal?: string; deadline?: string;          // YYYY-MM-DD
  responsible: string[]; done: boolean; doneDate?: string;
  comment?: string; dependsOn: string[];
  relevance?: 'Team' | 'Cross-team' | 'Car-critical';
  originalGoal?: string; source: { tab: string; row: number };
}
```

## Import
1. CSV file upload (one CSV per tab, or many files at once; team taken from A1 or filename).
2. Paste a "Publish to web" CSV URL per tab; remember the URLs; "Refresh" button.
3. (Later) Google Sheets API with OAuth, reading all tabs directly.
After import, show a summary: rows read per team and any warnings.

## Change tracking ("what moved")
- On every import, save a snapshot (localStorage in v1) with a timestamp.
- Diff against the previous snapshot, matched by `key`: goal moved (± days),
  deadline moved, newly added, removed, newly done.
- If `originalGoal` exists, also show total slip vs original.

## Views
1. **Timeline** (main): swimlane per team, time on x-axis, zoom (week/month/season),
   "today" line. Goal = filled marker, Deadline = outline marker joined by a line.
   Done = muted. Overdue (not done, past deadline) = red. Moved = arrow from old date.
   Dependency arrows when `Depends on` is set. Hover/click → detail panel.
2. **Upcoming**: list grouped by week for the next N weeks.
3. **Changes**: what moved since the last import, sorted by slip size.
4. **Conflicts**: list of detected issues, each linking to the timeline.
5. **My view**: filter by person in Responsible.

## Filters (apply to all views, kept in the URL hash)
Team (multi-select), date range (presets: next 2 weeks, this month, season), relevance,
status (open/done/overdue), responsible person, text search.

## Conflict rules (v1)
- **Dependency order**: A depends on B, but A's goal/deadline is before B's.
- **Dependency slip**: B moved later and now lands after a dependent A.
- **Goal after deadline** on the same milestone.
- **Overdue**: not done and deadline passed.
- **Crowding**: more than N (default 3) cross-team/car-critical deadlines in one week,
  or one person responsible for more than M milestones in one week.
Each conflict has a severity, the milestones involved and a one-line explanation.

## Non-goals (v1)
Editing milestones in the app (the sheet stays the source of truth), user accounts,
notifications.

## Phases
1. Model + CSV importer + tests on fixtures
2. Timeline view
3. Filters + Upcoming view
4. Snapshots + Changes view
5. Conflicts view
6. Published-CSV URL import + refresh
7. Deploy (Pages) + share with team leads
