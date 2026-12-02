# Spec: the Accountable MVP

This spec turns `docs/intent.md` into concrete requirements and design, within the stack fixed by `docs/TECH_STACK.md`. Where intent.md and this spec disagree, intent.md wins; this file exists to fill in the decisions intent.md left open.

## Concerns

- **Dashboard revenue vs. pipeline mismatch.** "Deals won and revenue won month by month over the trailing 6 months" means Won-deal revenue, but "the open pipeline and its expected revenue" is a different, present-tense number (open deals only). The two line/bar charts must be labelled so a user doesn't read one as a forecast of the other. *Addressed in §4 "Dashboard layout": dashboard labelling.*
- **"Expected revenue" compounds across the app.** It is value × probability, computed per deal, and re-summed on the dashboard, the pipeline board, and each pipeline column. All four must share one calculation so they never silently disagree after a drag-and-drop move.
- **Deleting an organization cascades silently in the data model but must not feel silent to the user.** The warning has to enumerate exact counts (e.g. "3 contacts, 5 deals, 14 activities") fetched at delete time, not a generic sentence, or the user won't trust the delete. *Addressed in §4 "Delete confirmation wording".*
- **Stage-driven probability vs. hand-set probability** needs a stored flag (or equivalent) distinguishing "probability follows stage default" from "user overrode it," since the rule ("kept until the stage changes") only works if the system can tell the two apart.
- **Pipeline card ordering** needs an explicit sort key per deal (e.g. a float/fractional index within its stage) so "dropped anywhere, stays there" survives reordering without rewriting every card's position on each drop.
- **No auth means no soft multi-tenancy either** — single SQLite file, single implicit user. Fine for MVP per intent.md, but worth stating so nobody adds a `user_id` column prematurely.
- **E2E test data isolation**: tests must not run against the real seeded SQLite file (TECH_STACK.md already requires a separate test database — this spec assumes a `DATABASE_URL`-style override or equivalent per test run).

## 1. Architecture

```
frontend/   React + Vite + TypeScript, talks to backend over HTTP/JSON
backend/    FastAPI + SQLAlchemy Core (no raw SQL), SQLite file on disk
e2e/        Playwright Test, starts the whole app itself
```

- Backend owns all business rules (cascade checks, probability defaults, stage-change timeline entries, expected-revenue math). The frontend never recomputes a rule the backend already enforces — it only renders what the API returns.
- Frontend state/data-fetching: React Query (TanStack Query) for all API reads/writes, so every mutation (edit, delete, drag-move) invalidates and refetches the affected views without hand-rolled cache logic.
- No websocket/live sync needed — single user, single browser tab is the assumed usage; a refetch-on-mutation model is sufficient.

### Libraries (per TECH_STACK.md's "prefer mature libraries")

- **Data tables**: TanStack Table (headless, pairs with React Query) for sorting, search-filtering, and row actions.
- **Charts**: Recharts for the line and bar charts (SVG, themeable, lightweight).
- **Pipeline board / drag-and-drop**: `@hello-pangea/dnd` (maintained fork of react-beautiful-dnd) for column + within-column dragging with persisted drop position.
- **Forms**: React Hook Form + Zod for add/edit forms and client-side validation (email format etc.), mirroring backend validation.
- **Fonts**: Instrument Sans, Instrument Serif, JetBrains Mono loaded from Google Fonts per the brand skill.

## 2. Data model

SQLAlchemy Core tables (no ORM classes required, but shown here as logical entities):

### Organization
| field | type | notes |
|---|---|---|
| id | integer PK | |
| name | text, required | |
| website | text, optional | |
| industry | text, optional | |
| notes | text, optional | |
| created_at | datetime | |

### Contact
| field | type | notes |
|---|---|---|
| id | integer PK | |
| name | text, required | |
| email | text, optional | validated as email-shaped if present |
| phone | text, optional | |
| job_title | text, optional | |
| organization_id | FK → Organization, required | |
| status | enum: lead / qualified / customer, required, default lead | |
| created_at | datetime | |

### Deal
| field | type | notes |
|---|---|---|
| id | integer PK | |
| name | text, required | |
| organization_id | FK → Organization, required | |
| primary_contact_id | FK → Contact, optional | must belong to organization_id if set |
| stage | enum: New / Qualified / Proposal / Negotiation / Won / Lost, required, default New | |
| value_usd | decimal, required | US dollars only |
| probability_percent | integer 0-100, required | see stage-default rule below |
| probability_is_custom | boolean, default false | true once a user hand-edits probability; cleared back to false on any stage change |
| expected_close_date | date, optional while open | |
| actual_close_date | date, optional | set when stage becomes Won or Lost |
| board_position | float | fractional index for ordering within a stage column |
| created_at | datetime | |

Stage default probabilities (used whenever `probability_is_custom` is false, and reapplied on every stage change unless the user then edits it by hand):

| Stage | Default probability |
|---|---|
| New | 10% |
| Qualified | 25% |
| Proposal | 50% |
| Negotiation | 75% |
| Won | 100% |
| Lost | 0% |

### Activity
| field | type | notes |
|---|---|---|
| id | integer PK | |
| type | enum: note / call / email / stage_change, required | `stage_change` is system-generated, not user-selectable in the log-activity form |
| contact_id | FK → Contact, optional | |
| deal_id | FK → Deal, optional | at least one of contact_id / deal_id must be set |
| description | text, required | system-generated text for stage_change, e.g. "Moved from Proposal to Negotiation" |
| occurred_at | datetime, required | |
| follow_up_date | date, optional | |
| follow_up_done | boolean, default false | only meaningful when follow_up_date is set |
| created_at | datetime | |

Deleting a Deal or Contact deletes its Activities. Deleting an Organization deletes its Contacts and Deals, which deletes their Activities (implemented as one transaction, not relying on database-level `ON DELETE CASCADE`, so the backend can first compute the counts shown in the confirmation).

## 3. API surface (FastAPI, JSON)

REST-ish, resource-based. All list endpoints support `?q=` (search), `?sort=field&dir=asc|desc`, and pagination is not required at this data scale (a few dozen rows per table) — return full lists.

```
GET    /api/organizations                 list + search + sort
POST   /api/organizations
GET    /api/organizations/{id}            includes its contacts and deals
PATCH  /api/organizations/{id}
DELETE /api/organizations/{id}?confirm=true   first call without confirm returns the impact summary (counts); confirm=true performs it

GET    /api/contacts                      list + search + sort + ?status=lead|qualified|customer
POST   /api/contacts
GET    /api/contacts/{id}                 includes organization and activity timeline
PATCH  /api/contacts/{id}
DELETE /api/contacts/{id}                 409 with explanation if contact is a deal's primary contact

GET    /api/deals                         list + search + sort
POST   /api/deals
GET    /api/deals/{id}                    includes activity timeline
PATCH  /api/deals/{id}                    stage change triggers: probability reset (unless custom), actual_close_date set/cleared, stage_change activity row
DELETE /api/deals/{id}?confirm=true

GET    /api/deals/board                   deals grouped by stage, ordered by board_position, with per-column and board totals (value, expected revenue)
PATCH  /api/deals/{id}/move               { stage, board_position } — used by drag-and-drop; applies the same stage-change side effects as PATCH

POST   /api/activities                    logs a note/call/email against a contact or deal
PATCH  /api/activities/{id}
DELETE /api/activities/{id}
PATCH  /api/activities/{id}/complete      marks a follow-up done

GET    /api/dashboard                     one call returning: trailing-6-months won deals + revenue, open pipeline totals, funnel-by-stage values, recent activity feed, upcoming/overdue follow-ups

POST   /api/seed/reset                    wipes and reloads the sample dataset (also exposed as `npm run seed`)
```

Delete-impact and delete-refusal responses carry structured counts/reasons, not just prose, so the frontend renders exact numbers:

```json
// DELETE /api/organizations/5 (no confirm)
{ "requires_confirmation": true, "contacts": 3, "deals": 5, "activities": 14 }

// DELETE /api/organizations/5?confirm=true (actual counts removed)
{ "deleted": true, "contacts": 3, "deals": 5, "activities": 14 }

// DELETE /api/contacts/9 when it is a deal's primary contact
{ "error": "primary_contact_in_use", "deals": [{"id": 12, "name": "Acme renewal"}] }
```

## 4. Frontend structure

```
frontend/src/
  pages/
    Dashboard.tsx
    Organizations.tsx       (list) + OrganizationDetail.tsx
    Contacts.tsx             (list, status filter) + ContactDetail.tsx
    Deals.tsx                (list) + DealDetail.tsx
    Pipeline.tsx             (board)
  components/
    DataTable/               wraps TanStack Table: search box, sortable headers, row actions, add button
    ConfirmDeleteDialog/      renders the impact summary or refusal reason returned by the API
    Timeline/                 shared by ContactDetail and DealDetail, renders activities newest-first
    ActivityForm/             log a note/call/email + optional follow-up date
    PipelineBoard/            @hello-pangea/dnd columns, deal cards, board/column totals
    charts/
      RevenueLineChart.tsx    won revenue, trailing 6 months
      DealsBarChart.tsx       deals won, trailing 6 months
      FunnelChart.tsx         value reaching each stage
  lib/
    api.ts                   typed fetch client
    queryClient.ts
  theme/                      brand tokens: colors, fonts, spacing
```

### Dashboard layout

- Top row: two stat cards — open pipeline total value, open pipeline expected revenue.
- Line chart: revenue won, trailing 6 months (Sea Green).
- Bar chart: deals won (count), trailing 6 months (Marigold), placed beside or below the line chart — distinct chart, distinct axis, so it's never mistaken for the same series.
- Funnel visual: value reaching each stage (New → Negotiation; Won/Lost shown separately as outcomes, not pipeline stages), using Sea Green / Marigold / Coral / Cerulean / Raspberry in that stage order.
- Two lists side by side: recent activity (includes stage-change entries) and follow-ups due/overdue (checkbox to mark done inline).

#### Dashboard labelling

The dashboard is split into two visibly separate groups so historical results are never read as a forecast of the open pipeline, or the reverse.

| Group heading | Element | Title | Subtitle / axis note |
|---|---|---|---|
| **Open pipeline (today)** | Stat card | Open pipeline value | "Open deals only, as of today" |
| | Stat card | Expected revenue | "Open deals, value × probability. An estimate, not booked revenue." |
| | Funnel | Value by stage | "Open deals, as of today". Won/Lost outcomes are shown beside it, not as funnel stages. |
| **Won in the last 6 months** | Line chart | Revenue won | "Closed Won deals by close month". Y-axis "Revenue won ($)", X-axis month labels, e.g. "Jul 2026". |
| | Bar chart | Deals won | "Closed Won deals by close month". Y-axis "Deals won", whole numbers only. |

- Every element shows a visible title and subtitle. A tooltip on its own is not enough, and a chart never relies on its legend alone for its title.
- Labels never use "forecast", "projected" or "pipeline" on the Won charts. They never use "revenue" alone on the pipeline elements; it is always "Expected revenue" or "Open pipeline value".
- The Won charts' month range is printed in the group heading (e.g. "Won, Jul 2026 – Dec 2026"). The current month is labelled "Dec 2026 (to date)" so a partial month is not read as a drop.
- Tooltips repeat the series name with the value, e.g. "Revenue won, Oct 2026: $48,200" and "Expected revenue (open deals): $112,350".
- Empty state: a Won chart with no wins in the range shows "No deals won in the last 6 months". It does not show an empty axis.
- All label strings live in one `dashboardLabels` constant in `frontend/src/pages/Dashboard.tsx` so the Vitest and Playwright tests assert against the same text.

### Pipeline board

- One column per stage (New, Qualified, Proposal, Negotiation, Won, Lost). Each column header shows its count, total value and expected revenue.
- Board header shows the same totals summed across open stages only (Won/Lost excluded from "open pipeline" totals, included in the dashboard's historical charts instead).
- Card shows: deal name, organization, value, probability, close date; a late-and-open deal (expected_close_date in the past, stage not Won/Lost) gets a Raspberry left accent and a "late" label, per brand's alert color.
- "Add deal" control at the bottom of each column creates a deal pre-set to that column's stage.
- Drop anywhere in a column (including reordering within the same column) persists via `board_position`; totals recompute from the `PATCH /api/deals/{id}/move` response, no full-page refetch required for the moved card's own column, but related totals are refetched.

### Tables (Organizations, Contacts, Deals)

- Each list page: search box (debounced, hits `?q=`), clickable sortable column headers, "Add" button opening a form (modal or side panel), per-row Edit and Delete.
- Contacts list adds a status filter (All / Lead / Qualified / Customer) as a segmented control above the table.
- Delete always opens `ConfirmDeleteDialog`, which calls the delete endpoint once without `confirm`, shows the returned counts or refusal reason, and only calls it again with `confirm=true` on explicit confirmation.

#### Delete confirmation wording

Counts are fetched fresh every time the dialog opens: the dialog never uses cached data and never reuses counts from a previous dialog. While the request is in flight, the Delete button stays disabled and the dialog reads "Checking what else will be deleted…".

Organization (the cascading case):

> **Delete Acme Corp?**
> This also permanently deletes:
> - 3 contacts
> - 5 deals
> - 14 activities (notes, calls, emails and follow-ups on those contacts and deals)
>
> This cannot be undone.
>
> [Cancel] [Delete organization and 22 related records]

- Each count appears only when it is non-zero. Each label is singular or plural to match its count ("1 contact", "2 contacts").
- When all counts are zero, the list is replaced with "Nothing else is linked to this organization."
- The confirm button carries the total ("…and 22 related records"), so the number is still in front of the user at the moment they click. It uses the Raspberry delete emphasis (§5). Cancel has initial focus.
- `activities` is the count of distinct activities removed. An activity linked to both a deleted contact and a deleted deal is counted once. The backend computes this in the same transaction query it uses for the delete.
- If the confirmed delete removes a different number of records than the preview showed, because data changed in between, the delete still goes ahead. The success toast reports the actual numbers from the confirm response, e.g. "Deleted Acme Corp, 3 contacts, 6 deals and 15 activities." The `confirm=true` response therefore returns the same count fields as the preview.

Deal and Contact use the same dialog, listing only their activities ("This also permanently deletes 4 activities."). A refused contact delete (primary contact on a deal) shows the reason and links to the blocking deals. It shows no Delete button.

### Detail pages

- OrganizationDetail: fields + two sub-tables (contacts, deals) linking into their own detail pages.
- ContactDetail: fields + organization link + Timeline + "Log activity" button.
- DealDetail: fields (including stage selector) + Timeline + "Log activity" button. Changing stage here uses the same side effects as the pipeline drag (probability reset unless custom, close date, stage_change activity).

## 5. Visual design (per brand skill)

- Fonts: Instrument Sans for all UI text and headings; Instrument Serif reserved for a short tagline/quote treatment if the dashboard has one (e.g. a one-line empty-state or header flourish) — not for data; JetBrains Mono for monetary figures, dates-as-codes, and IDs in tables.
- Page background `#F0F4F5`, white rounded panels/cards, no single-edge borders, no top-of-page border line.
- Three-way comparisons (pipeline stage colors, three chart series) use Sea Green → Marigold → Coral in that order; a fourth series adds Cerulean, a fifth adds Raspberry.
- Sea Green and Marigold are darkened for text/headings per brand note (they're too bright at small sizes on light backgrounds); full-saturation versions are reserved for larger fills (bars, chart lines, card accents).
- Raspberry is reserved for the "late deal" alert treatment and delete-confirmation emphasis — not used decoratively elsewhere, so it keeps its alert meaning.
- Money always rendered with its currency, e.g. `$12,400`, never a bare number (even though USD is the only currency in MVP, per intent.md's constraint).
- Tone: plain business English, short labels, no exclamation marks, no filler phrasing.

## 6. Sample data

Seed script (`npm run seed`, also `POST /api/seed/reset`) generates, in one transaction after wiping existing data:

- 8-12 organizations across varied industries (e.g. software, manufacturing, logistics, retail, healthcare).
- 20-30 contacts spread across those organizations, covering all three statuses (lead, qualified, customer), each with a valid-looking email.
- 15-25 deals spread across all six stages, including:
  - several Won and several Lost with `actual_close_date` in the past 6 months (to populate the dashboard charts),
  - several open deals with `expected_close_date` in the future,
  - a few open deals with `expected_close_date` already past (to populate the "late" treatment).
- 30-50 activities across contacts and deals, including some with `follow_up_date` in the future (undone), some overdue (past date, undone), and some already done — plus the stage_change activities implied by any seeded deal that isn't still at New.

Seed data uses fixed (not random-every-run) values so the demo is reproducible and the "roughly 8-12 / 20-30 / 15-25 / 30-50" counts in intent.md are met deterministically.

## 7. Testing approach (maps to TECH_STACK.md's three layers)

- **Backend (pytest)**: cascade delete counts (preview and confirm responses agree; distinct-activity counting), primary-contact delete refusal, probability default/override/reset-on-stage-change behavior, expected-revenue math, board_position ordering, dashboard aggregation correctness against known seeded data.
- **Frontend (Vitest)**: component-level — DataTable sorting/search, ConfirmDeleteDialog rendering of both counts and refusal messages (zero counts omitted, singular/plural, total on the confirm button), Timeline ordering, chart components rendering given fixed data with their `dashboardLabels` titles, subtitles and axis labels.
- **E2E (Playwright)**: the walkthroughs in intent.md's success criteria end to end — add/search/sort/edit/delete a record of each kind with refresh-persistence checks, cascade-delete and refusal-delete flows, drag a card between columns and within a column and confirm persistence + totals update, log an activity and a follow-up and see it on the dashboard, mark a deal Won and see the dashboard move, reset command restores sample data. Each run uses its own database per TECH_STACK.md so it never touches real data.
- Before calling the MVP done: a manual end-to-end pass in a real browser per intent.md's success criterion 8, console-error-free, is required in addition to passing automated tests — automated tests alone don't satisfy this criterion.

## Revision history

- **2026-12-02**: Resolved two concerns from the Concerns list.
  - Dashboard revenue vs. pipeline: added "Dashboard labelling" (§4). The dashboard is now in two labelled groups, and each element has a set title, subtitle and axis labels. A `dashboardLabels` constant holds all label text.
  - Organization delete warning: added "Delete confirmation wording" (§4). The dialog lists exact counts fetched when it opens and shows the total on the confirm button. The `confirm=true` response now returns the counts actually deleted (§3), and test coverage in §7 was updated to match.
