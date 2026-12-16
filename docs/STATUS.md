# Status

**Phase:** Spec. No application code yet.

## Done

- `docs/spec.md` drafted from the MVP intent (now `docs/changes/mvp/intent.md`) and `docs/TECH_STACK.md`. It covers architecture, data model, API, frontend structure, visual design, sample data and testing.
- 2026-12-02: Resolved two spec concerns:
  - Dashboard charts are labelled so won revenue (last 6 months) is never read as a forecast of the open pipeline (spec §4, "Dashboard labelling").
  - The organization delete warning lists the exact contact, deal and activity counts fetched when the dialog opens, and the confirm button shows the total (spec §4, "Delete confirmation wording"; spec §3 confirm response).
- 2026-12-16: Reorganized docs for future changes. `docs/spec.md` now describes the whole product, with the problem statement, and is the source of truth. The MVP intent moved to `docs/changes/mvp/`. Each change gets `docs/changes/<branch name>/` with its `intent.md` and `plan.md`. Added `docs/REVIEW.md`.

## Other concerns (now built into the spec)

- One shared expected-revenue calculation across the dashboard, board and columns.
- A stored flag that tells stage-default probability apart from a probability the user set.
- A fractional `board_position` sort key for pipeline cards.
- No auth or multi-tenancy in the MVP.
- A separate E2E test database.

## Next

- Scaffold `backend/`, `frontend/` and `e2e/` per spec §1.
