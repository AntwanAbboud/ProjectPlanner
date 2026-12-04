# Milestone Planner – UI & UX

Goal: someone opens the page and within 5 seconds sees **what's coming up, what moved,
and where it clashes**. The timeline is the centrepiece, but the summary and the lists
answer most everyday questions faster than the timeline does.

Design principles:
1. **Overview first, details on demand.** Show the summary, then the timeline, and open the detail panel only when someone clicks.
2. **Never use colour alone.** Status is shown by colour *and* shape/icon (team colours are already used up).
3. **Calm by default, loud only for problems.** Neutral base, team colours muted;
   red/amber is reserved for overdue, conflicts and slips.
4. **Every view shares one filter state**, kept in the URL hash so links can be shared
   ("here's Electronics + Chassis, next 4 weeks").
5. **Read-only.** The sheet is the source of truth. Every milestone links back to its sheet row.

---

## 1. App shell

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ER27 Milestones   [Timeline][Upcoming][Changes][Conflicts][Mine]   ⟳ Updated 12 min ago  [Import] │
├──────────────────────────────────────────────────────────────────────────┤
│ [ 7 due this week ] [ 4 moved since last import ] [ 3 conflicts ] [ 2 overdue ] │  ← summary strip
├────────────┬─────────────────────────────────────────────┬───────────────┤
│ Filters    │                main view                     │ Detail drawer │
│ (collaps.) │                                              │ (on click)    │
└────────────┴─────────────────────────────────────────────┴───────────────┘
```

- **Top bar:** title, view tabs, data freshness ("Updated 12 min ago", turns amber after
  24 h), Refresh button, Import button.
- **Summary strip:** 4 clickable counters. Clicking one applies that filter and switches to the
  matching view (for example, "3 conflicts" opens Conflicts). The counters respect the current filters.
- **Filter rail (left, 260 px, collapsible to icons):** see §3.
- **Detail drawer (right, 380 px, slides in):** see §8. Esc closes it. The main view keeps
  its scroll position.

## 2. Timeline view (main)

**Layout**
- One **swimlane per team**, with a sticky label column on the left (team colour dot, name,
  count of open milestones, collapse chevron).
- A pinned **"All teams" lane on top** for organisation-wide milestones. A milestone
  with the same name and date in several team tabs (for example, "Conceptual design finished") is
  merged into one marker here, showing a "×6 teams" badge instead of being drawn 6 times.
- **Sticky time header:** months on the top row and ISO week numbers on the bottom row (the team
  plans in weeks). Weekends are shaded lightly.
- **Today line:** a vertical accent line labelled "Today".
- **Lanes can be reordered by dragging.** The order is remembered in localStorage.

**Milestone glyphs**
- **Goal (soft):** filled diamond ◆ in the team colour.
- **Deadline (hard):** outlined tick │ joined to the goal by a thin bar (the slack window).
  Hidden by default, toggled by "Show hard deadlines".
- **Done:** grey diamond with ✓. Its label is muted.
- **Overdue** (not done and past its deadline): red diamond with !.
- **Moved since last import:** a ghost (dashed) diamond at the old date and a dashed arrow
  to the new one. A small "+5d" label shows the slip.
- **In a conflict:** red ring around the glyph.
- **Car-critical relevance:** slightly larger glyph and bold label.

**Overlap handling (important, there are many milestones)**
- Inside a lane, markers that would overlap are **stacked into sub-rows**. The lane grows taller
  instead of letting labels collide.
- Labels sit to the right of the glyph and are truncated with an ellipsis. The full title shows in a tooltip.
- At season zoom, dense clusters collapse into a **"+4" bubble**. Clicking it zooms into that week.

**Dependencies**
- Arrows are hidden by default to avoid spaghetti. On hover or select, show only that
  milestone's dependencies (upstream in grey, downstream in the accent colour). A toggle shows all of them.
- An arrow pointing backwards in time (dependency order violated) is drawn in red.

**Navigation**
- Zoom presets: **2 weeks / Month / Quarter / Season**. Ctrl/⌘ + scroll zooms around the cursor.
- Drag the background or shift + scroll to pan. A "Today" button recentres.
- Hovering shows a tooltip with the title, team, goal → deadline, responsible person and status.
- Clicking opens the detail drawer and highlights the milestone and its dependency chain.

**Meeting mode** (button in the top bar): fullscreen, larger text, filter rail hidden,
shows "this week + next 2 weeks". Made for showing on a screen in meetings.

## 3. Filters (shared by every view)

- **Teams:** colour-coded toggle chips with "All / None / Only this" (alt-click = only this).
- **Date range:** presets (This week, Next 2 weeks, This month, Rest of season, Custom).
  Custom opens a two-month date picker.
- **Status:** Open · Done · Overdue · Moved.
- **Relevance:** Team · Cross-team · Car-critical (hidden if the column doesn't exist).
- **Responsible:** searchable multi-select built from all names (split on commas).
- **Search:** text search. On the timeline, **non-matching milestones are dimmed, not hidden**,
  so context stays visible. In the lists they are removed.
- Active filters show as removable chips above the main view, with "Clear all".
- Shortcut: `/` focuses search.

## 4. Upcoming view

The everyday "what do we need to do" list.
- Grouped by week: header **"Week 50 · 7–13 Dec"**, with "This week" and "Next week" labels.
- Row: big day number and weekday | title | team chip | responsible | "in 3 days" / "2 days late"
  | status glyph. Hard deadline shown as a secondary date.
- Overdue items are pinned to the top in their own red-tinted group.
- Done items are hidden by default (toggle "Show done").

## 5. Changes view ("what moved")

- Header: "Changes since **[last import ▾]**". The dropdown picks any earlier snapshot.
- Sections: **Moved later** (sorted by slip size), **Moved earlier**, **New**, **Removed**,
  **Completed**.
- Row: title, team chip, `14 Oct → 21 Oct`, a slip badge (`+7d`, amber at 7 days or more, red at 14 or more), and
  "affects 2 dependents" if downstream milestones are now at risk.
- With an `Original goal` column, also show the total slip against the original plan.

## 6. Conflicts view

- Cards sorted by severity (High / Medium / Low, shown with icon and colour).
- Each card has a one-line plain-language explanation, for example: *"Chassis 'Frame welding done' (21 Feb)
  is due before 'Frame drawings released' (24 Feb), which it depends on."*
- The involved milestones appear as chips. A **"Show on timeline"** button zooms to the range and
  highlights them.
- Groups: Dependency order · Dependency slip · Crowded weeks · Person overloaded ·
  Goal after deadline · Overdue.
- A **Dismiss** action ("acknowledged") stores the dismissal locally, so the list shows only new conflicts.

## 7. Mine view

- The first visit asks "Who are you?" (pick from the Responsible names) and remembers the answer.
- Shows that person's milestones, plus team-level ones ("Electronics", "Mgmt") for their team,
  in the Upcoming layout.

## 8. Detail drawer

- Title, team chip, status badge.
- Goal and deadline dates with relative time ("in 5 days"), done date if done.
- Responsible names, comment, relevance.
- **Date history:** a small strip showing the goal date in every snapshot (visualises slips).
- **Depends on / Blocks:** clickable lists that navigate the drawer.
- Conflicts involving this milestone.
- "Open in sheet" link (tab + row) and a "Copy link" button that copies a URL to this milestone.

## 9. Import flow

- Import opens a modal with three tabs: **Upload CSV** (drag & drop zone, multiple files),
  **Published Sheet URLs** (one row per tab, with a Test button), **Paste**.
- After parsing, a **preview** shows a table per team (rows read, rows skipped) and a
  warnings list ("Aero row 14: '31/02/2026' is not a valid date") before confirming.
- After confirming, a toast says "Imported 214 milestones from 11 teams · 6 changes since last import
  → View changes".
- **First run / empty state:** a friendly panel with "Import your milestones" plus
  "Try with sample data", and a short note on the expected columns.

## 10. Visual style

- Neutral base (white / near-black in dark mode, grey 50–900 scale). One accent colour
  for interactive elements and the today line.
- **Team colours:** a 12-colour categorical palette that is colour-blind safe (for example, Okabe-Ito
  extended), muted at around 70% saturation. The same team always gets the same colour, stored in a config file.
- **Status colours:** red (overdue/conflict), amber (slip/warning), green only for "done"
  counters. Always paired with an icon.
- **Typography:** Inter (or the system UI font), with tabular numerals for dates and counts. Sizes:
  12 (meta), 14 (body), 16 (titles in lists), 20–24 (view headings).
- **Density toggle:** Comfortable / Compact (row height 40 → 28 px).
- Light and dark themes follow the system setting.
- Motion is limited to drawer slide, zoom easing and highlight pulse. Respect `prefers-reduced-motion`.

## 11. Keyboard & accessibility

- `1–5` switch views, `/` search, `t` today, `+/-` zoom, `←/→` move between milestones
  in time order, `Enter` opens the drawer, `Esc` closes it, `?` shows the shortcut sheet.
- All glyphs are focusable, with aria-labels like "Electronics: Finalize EDD, goal 20 Sep, overdue".
- Contrast is WCAG AA. Hit targets are at least 32 px (44 px on touch).

## 12. Responsive

- **≥ 1200 px:** full layout.
- **768–1200 px:** the filter rail collapses to a button, and the drawer overlays the view.
- **< 768 px:** the default view is Upcoming. Filters open in a bottom sheet. The timeline still works
  with horizontal scroll and lanes collapsed to show one row each.

## 13. States to design explicitly

Loading (skeleton lanes), empty filter result ("No milestones match. Clear filters"),
import errors, stale data (amber freshness), no snapshot yet (the Changes view explains that
the next import will show changes), and missing optional columns (the relevant UI is hidden, with
an explanation of how to enable it).
