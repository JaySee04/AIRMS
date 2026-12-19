# AIRMS — Design Decisions

> Why we chose what we chose. Read this **before** suggesting "improvements" — most obvious alternatives have already been considered and rejected, and the rejection rationale is here.
>
> This file is also the **FYP defensibility cheat-sheet**. Every entry has a one-liner JC can use in viva voce.

---

## 1. sRPE for internal training load

> **Implementation removed 2026-07-20.** The UI that captured this (Activity
> Tracking — `/athlete/activity`, the FYP I Module 1) was fully removed at JC's
> request, along with its backend model/route. The **decision below is still
> locked** for the report — the formula and its literature grounding are
> unchanged — but nothing in the running system computes it anymore. See
> `docs/MASTER_CLARIFICATIONS.md §4` and `docs/fyp/ACWR_REBUILD.md`.

**Decision:** Load (AU) = Duration (min) × RPE (1–10), self-reported by the athlete.

**Why:**
- Validated method per Inoue et al. (2022) and Yang et al. (2024)
- Captures **internal** load (how hard the athlete experienced the session) rather than external load (HR, GPS, power)
- Scales without any sensor hardware — works for every sport at every venue
- ISN does not have universal HRM/GPS coverage across its athlete pool

**Rejected alternatives:**
- **Heart-rate-zone-based load** — requires HRM hardware, sport-specific zone calibration
- **GPS / TRIMP** — only viable for outdoor field sports
- **Coach-rated intensity** — adds delay, doesn't scale

**Counter to "but isn't self-reporting gameable?":** The system tracks the *ratio* of acute to chronic. Even if an athlete consistently over- or under-rates, their personal trend is meaningful. Internal consistency matters more than inter-athlete comparability.

**Defensibility one-liner:** *"sRPE is the most widely cited method for capturing internal training load in team-sport literature, validated in contemporary contexts by Inoue et al. (2022) and Yang et al. (2024); Gabbett (2016) built ACWR around it. Self-reporting is by design — it captures how the athlete experienced the session, which is what predicts injury risk."*

---

## 2. Composite risk model (FYP differentiator)

> **No live caller as of 2026-07-20.** `classifyCompositeRisk()` is unchanged
> in `risk.ts` — the formula below is a locked decision — but its ACWR input
> came from Activity Tracking (the FYP I Module 1), which was fully removed.
> Nothing in the running system calls this function. See `docs/fyp/ACWR_REBUILD.md`.

**Decision:** Risk classification combines (a) standard ACWR thresholds personalised by the athlete's screening data, with (b) escalation when active injuries or high muscle-flag counts align with the workload.

**Implementation:** [frontend/src/lib/risk.ts](../frontend/src/lib/risk.ts) → `classifyCompositeRisk()` (kept, dormant).

**Why:**
- A textbook ACWR pipeline (Gabbett's 0.8 / 1.3 / 1.5 bands) ignores the rich screening data AIRMS already stores
- ISN cares about **per-athlete vulnerability** — same ACWR ≠ same risk if one athlete has knee weakness plus an active injury and the other doesn't
- Integrating workload + biomechanical screening + injury history into one classification is what makes AIRMS more than a re-implementation of textbook ACWR
- The model is explainable — every modifier surface as a chip on the UI ("escalated from Optimal", "2 active injury records")

**Rejected alternatives:**
- **Plain Gabbett bands** — too generic. Same 0.8–1.3 "sweet spot" applies to a recovering athlete and a robust one alike
- **Machine-learning classifier** — out of scope for an undergrad FYP; not enough labelled ISN data; loses explainability which is the whole point for a clinical user
- **Multiplicative-only personalisation** — escalation step (active injuries → bump band up) catches cases personalisation alone misses

**Defensibility one-liner:** *"The composite model is the system's main contribution. Workload alone misses the screening data; screening alone misses the workload. The model integrates them into a single explainable classification, which clinicians can interrogate factor by factor."*

---

## 3. Athletes self-report intensity

> **Feature removed 2026-07-20.** The self-report logging UI (Activity
> Tracking, the FYP I Module 1) was fully removed. The reasoning below explains a UX
> decision for a feature that no longer exists — kept for the report as the
> record of why the (now-dormant) design looked the way it did.

**Decision:** Athletes log their own session type, duration, and RPE intensity. No coach gating, no sensor integration.

**Why:**
- Coaches and medical staff cannot be present at every session, especially with athletes training across multiple sports and venues
- RPE has been validated as a stable measure when collected consistently from the same individual
- For ACWR purposes the **ratio** is the meaningful quantity, not the absolute number. Even noisy self-rating gives meaningful trend signal
- Removing the bottleneck of "wait for a coach to log this" is what makes daily logging actually happen

**Acknowledged limitation:** Athletes may game the system (rate up to look hard-working, rate down to avoid being pulled). The composite risk model mitigates this by cross-referencing with attendance, injury history, and biomechanical screening — gaming the load alone doesn't change the rest of the picture.

**Defensibility one-liner:** *"The whole product would fall apart if logging required a coach to be present. Self-reported RPE is industry-standard practice in sports science; the risk model is designed to be robust against single-channel manipulation."*

---

## 4. Body map: react-muscle-highlighter (MIT) — aggregated

> **SUPERSEDED 2026-10-08 by [§144](#144-the-body-map-is-ours-now-2026-10-08-jc).**
> JC replaced this asset with original geometry and the licensed files are
> deleted. The record below stands as the reasoning that held for fourteen
> months, and its third bullet — *"hand-drawing 26 anatomically accurate muscles
> is weeks of vector work"* — is the estimate §144 tested and found wrong: a
> parametric landmark system does it in one pass, because the shapes are
> *derived* rather than drawn one at a time. **The MIT attribution must now be
> REMOVED from the report**, not preserved; see §144 and `docs/fyp/REFERENCES.md`
> §6.3.

**Decision:** Use the path data from `react-muscle-highlighter` by Sorooj Shehryar (MIT) as the body silhouette source. Aggregate AIRMS-specific muscles to library regions on the figure; preserve full granularity in side cards.

**Why:**
- The user explicitly rejected hand-drawn boxy silhouettes ("system is meant for international level athletes")
- Hand-drawing 26 anatomically accurate muscles at clinical detail is weeks of vector work
- MIT licence permits the use; attribution is preserved in every imported file and called out in this doc + FYP references
- The library lumps muscles to anatomical regions (e.g. one `quadriceps` path for Vastus Lateralis + Rectus Femoris + Vastus Medialis + Sartorius). This is a **clinical communication norm** — show region on figure, list specifics in panel
- Granularity is not lost — the flag cards below the figure list every specific AIRMS muscle with side. Tooltips on hover surface the specific muscles too

**Rejected alternatives:**
- **Hand-drawn primitives** — boxy, unprofessional, not befitting elite athletes
- **react-body-highlighter by Giavinh** — also evaluated; visually too cartoony, low-poly polygon shapes
- **Buying a commercial atlas** — out of scope for FYP budget
- **Subdividing library paths into the specific AIRMS muscles** — ~~possible but adds significant maintenance burden and risks visual misalignment with the underlying silhouette~~ **superseded 2026-08-04, see §4a**

---

## 4a. Body map: muscle-level partition to the HoloMotion vocabulary (2026-08-04)

**Supersedes the aggregation half of §4.** The asset, its MIT attribution and the
side cards are unchanged; what changed is the *grain* of the figure in Muscle
Flags mode.

**Decision:** In flags mode the figure draws HoloMotion's individual muscles, not
the library's workout regions. ROM & Stability mode still draws regions.

**Why:**
- §4's aggregation was set when AIRMS ingested a different data source. After the
  HoloMotion-only pivot the figure was rendering a *clinical postural* vocabulary
  (piriformis, iliopsoas, rectus capitis anterior) on a *workout* atlas (chest,
  biceps, quads). The taxonomies don't correspond
- The collapse was destroying clinically meaningful contrast. All four glute
  muscles shared one shape, so "piriformis weak **while** gluteus maximus tight"
  — a textbook deep-stabiliser compensation pattern, and exactly the pairing in
  the Nazwan 2025-08-13 report — rendered as one undifferentiated blob
- `Iliopsoas` was mapped to `adductors`, putting a deep hip-flexor finding on the
  inner thigh
- §4's stated risk (misalignment) applied to *drawing new paths*. It does not
  apply here: **16 of the 22 muscles are recovered from sub-paths the asset
  already contains** — the library draws the three vasti and the two glute heads
  as separate `d` strings and merely labels them all `quadriceps` / `gluteal`. No
  geometry is redrawn, so nothing can drift
- Sub-paths are selected by **measured geometry, not array index**: the asset does
  not order left and right limbs identically (`upper-back` left `[1]` is the large
  sheet, right `[2]` is), so index slicing would have mirror-swapped muscles.
  `bodymap-data/muscles.test.ts` asserts this — e.g. vastus medialis is medial to
  vastus lateralis on *both* legs
- The 6 genuinely deep/absent muscles (Piriformis, Gluteus Minimus, Iliopsoas,
  Internal Oblique, Rectus Capitis Anterior, Sartorius) are drawn as schematic
  insets derived from their parent's measured bounding box — the same convention
  the HoloMotion report itself uses, which shades piriformis *inside* the gluteal
  mass rather than as surface anatomy
- Mode grain now matches data grain: the Physical Fitness Subitem Score genuinely
  *is* five regions, so ROM & Stability mode still renders regions. The backend
  PDF figure is fed subitems only, so it needed no change

**Known collapse (deliberate):** `Middle Deltoid` and `Lateral Deltoid` share one
shape. HoloMotion names both, but they are the same anatomical head — this is not
information loss. Declared explicitly as `MUSCLE_ALIASES`.

**Defensibility one-liner:** *"The figure speaks the instrument's own vocabulary.
We partitioned the licensed geometry the asset already contained rather than
inventing anatomy — and the partition is verified by test, not by eye."*

---

## 5. MySQL with Sequelize (single persistence layer)

**Decision:** AIRMS persists all data in **MySQL** via Sequelize. There is one backend, one model tree, one seeder. The Next.js frontend reads a stable JSON shape, with Sequelize's numeric `id` exposed as a stringified `_id` field through `backend/src/utils/serialize.js` so frontend components have a consistent identifier to use as a React key.

| Layer | File |
|---|---|
| Entry | [`backend/src/server.js`](../backend/src/server.js) (port 5000) |
| Connection | [`backend/src/config/db.js`](../backend/src/config/db.js) |
| Models | [`backend/src/models/`](../backend/src/models/) (Sequelize) |
| Seeder | [`backend/src/utils/seeder.js`](../backend/src/utils/seeder.js) (deterministic, seed=42) |
| Routes | [`backend/src/routes/`](../backend/src/routes/) |
| Response shaper | [`backend/src/utils/serialize.js`](../backend/src/utils/serialize.js) |

### Why MySQL

- **ISN's production environment is MySQL.** Anything that gets deployed at ISN must run against MySQL; using it during development eliminates the cost of a future translation step.
- **Engine-level relational integrity.** Foreign keys on `athleteId` are enforced by MySQL itself across `activities`, `injuries`, `self_reports`, and `muscle_flags`. Orphaned clinical records cannot exist regardless of how badly a route handler is written.
- **ACID transactions are first-class.** The self-report → injury promotion in Module 2 (Injury & Recovery Logging) is wrapped in `sequelize.transaction()` so the status update and the new injury insert either both commit or both roll back.
- **Mature tooling.** MySQL Workbench gives a working schema inspector and query workbench out of the box, which made schema work during the migration much faster.

### Why not MongoDB

MongoDB was the original FYP I demo stack — see [`MONGO_RECOVERY.md`](MONGO_RECOVERY.md) for the historical record and an emergency restoration procedure. The reasons it was retired:

- **The FYP I review panel flagged document storage as inappropriate for a clinical-record system**, citing ACID and foreign-key concerns. The concerns are answerable on MongoDB 4.x+ (which has both), but defending the choice in viva voce is meaningfully harder than just using a relational engine when the deployment target is relational anyway.
- **Two backends, one frontend** was unsustainable maintenance overhead once the schema stabilised. Every model change had to be made twice; every route had to be ported.
- **The serialisation shim** ([`backend/src/utils/serialize.js`](../backend/src/utils/serialize.js)) proved the frontend never needed to know which database it was talking to. Once that was true, keeping both backends had no remaining technical justification.

### Rejected alternatives

- **MongoDB-only.** Leaves the panel's criticism unanswered and forces a migration before any ISN deployment can happen.
- **PostgreSQL.** Reasonable on technical merit but doesn't match ISN's production target.
- **SQLite.** Fine for local dev but doesn't represent the production environment and would have to be replaced before deployment anyway.

### Hierarchical-data note

The original Mongo rationale leaned on the hierarchical shape of athlete screening data — embedded `myodynamia[]` and `tension[]` arrays, a nested `risks` object. The Sequelize implementation handles this with:

- A single `muscle_flags` table discriminated by `flag_type` (`'myodynamia'` | `'tension'`), with an index on `(athlete_id, flag_type)` so the join is essentially free at read time.
- The 8 risk indicators stored as flat columns on `athletes`; reassembled into a nested `risks` object by the serialiser before the frontend sees the response.

The net result is the same JSON shape on the wire, with engine-enforced integrity behind it.

### Intentional snapshot denormalisation in `injuries` and `self_reports`

Both tables store `athlete_name`, `sport`, `gender`, and `athlete_age` as columns even though the same data exists on the `athletes` table. This is deliberate: an injury record is a clinical snapshot that must remain accurate regardless of future profile edits (name correction, sport transfer, etc.). The denormalised fields are written once at record creation and never updated. This is the same pattern used in financial ledgers — the line-item records the price at the time of the transaction, not the current catalogue price.

The `athletes` table and the normalised `muscle_flags` / `recovery_baselines` tables are fully normalised. Only the two event-log tables (`injuries`, `self_reports`) carry intentional snapshot columns.

**Defensibility one-liner:** *"Clinical and financial records both snapshot the relevant context at the time of creation. The athlete could be transferred to a different sport next month — the injury record from today must still reflect the sport they were playing when they were injured."*

**Defensibility one-liner:** *"MySQL matches ISN's production environment, provides engine-level foreign keys and ACID transactions for clinical records, and lets the same Sequelize model layer drive both schema validation and derived-field hooks like sRPE load computation. The original document-store choice is documented in MONGO_RECOVERY.md as a historical record."*

---

## 6. Next.js App Router (frontend)

> **Version moved 2026-09-10: 14 → 15.5.24.** Everything this section argues is
> unchanged — the framework, the App Router, TypeScript, no SPA build step, and
> the last bullet below (client components carry the interactivity, SSR is
> unused) is precisely *why* the move was cheap. It was taken for security, not
> for features: seventeen advisories against 14, including two RCEs, all clear at
> 15.5.24. React stays at **18.3.1**. See **§78**.

**Decision:** Next.js with the App Router (`app/` directory), TypeScript, no separate SPA build step. Originally 14; now 15.

**Why:**
- Filesystem routing maps cleanly to the role-based URL structure (`app/athlete/dashboard/page.tsx` → `/athlete/dashboard`)
- TypeScript catches data-shape mismatches between frontend and Sequelize-defined backend models — important for an FYP where there's no QA team
- Client components (`'use client'`) handle interactivity; server components stay out of the way (we don't really use SSR here since the app is fully authenticated)
- `npm run dev` HMR is fast and reliable
- Easy to deploy to Vercel later if needed

**Rejected alternatives:**
- **Pages Router** — older, more boilerplate, no auto layout sharing
- **Vite + React Router** — would require manually setting up TS configs, routing, build pipeline
- **Plain CRA** — deprecated, slow build

**Defensibility one-liner:** *"App Router gives filesystem-driven routing that matches our role-based URL hierarchy. TypeScript catches schema drift between frontend and Sequelize models. No special build infrastructure needed."*

---

## 7. JWT in `localStorage` over httpOnly cookies

**Decision:** JWT stored in `localStorage`, attached to every API call via `Authorization: Bearer` header.

**Why:**
- Simpler — no CSRF token machinery, no cross-origin cookie attributes
- Suits the demo/FYP scope: the app is a single-tenant clinical tool not exposed to anonymous users
- Easy to clear on sign-out: `localStorage.removeItem('airms_token')`

**Acknowledged limitation:** Vulnerable to XSS if an attacker can inject JavaScript. The mitigation is that this is a controlled clinical app — not a public-facing site — and React naturally escapes most user-provided content.

**Defensibility one-liner:** *"The threat model is internal ISN use, not a public-facing application. localStorage with JWT keeps the implementation simple. A production deployment would migrate to httpOnly cookies with CSRF protection."*

---

## 8. Single-file global CSS (no Tailwind, no CSS-in-JS)

**Decision:** All styles in [frontend/src/styles/globals.css](../frontend/src/styles/globals.css), using CSS variables for theming.

**Why:**
- The prototype was already plain CSS. Migrating to Tailwind would have rewritten the whole UI for no functional gain
- CSS variables make light/dark theming trivial (`[data-theme="dark"] { --bg: ...; }`)
- A single stylesheet is easy to grep, easy to debug, easy to teach to a successor

**Rejected alternatives:**
- **Tailwind** — chosen against because we inherited a prototype already in CSS; Tailwind would force a full rewrite
- **CSS-in-JS (Emotion / styled-components)** — extra runtime overhead, harder for a single FYP author to maintain
- **Sass/SCSS** — modern CSS variables and nesting do everything Sass used to do

**Defensibility one-liner:** *"Plain CSS with variables matches the prototype we inherited and works for the scope. No build infrastructure overhead, easy to maintain, supports light/dark theming via one attribute swap."*

---

## 9. `concurrently` at the root for dev orchestration

**Decision:** Root-level `package.json` with `npm run dev` that spawns backend + frontend together via the `concurrently` package.

**Why:**
- Single-command dev experience matches what an FYP supervisor expects to see during a demo
- No need to maintain two terminal windows manually
- One `Ctrl+C` stops everything cleanly

**Rejected alternatives:**
- **Two separate terminals** — fine for production deploy but bad for demo
- **Docker Compose** — overkill for the FYP; would require Docker on the demo machine
- **PM2** — process manager for production; not what dev workflow needs

**Defensibility one-liner:** *"Single command boots the system. Logs prefixed by service. Stop both with one Ctrl+C. The supervisor never sees a "which terminal is which" moment during the demo."*

---

## 10. ACWR baseline thresholds 0.8 / 1.3 / 1.5 (with personalised modifier ±15%)

> **`personalisedThresholds()` has no live caller as of 2026-07-20** — it's
> unchanged code in `risk.ts`, reachable only if the composite model is
> rewired to a rebuilt training-load input (Activity Tracking was fully
> removed; see `docs/fyp/ACWR_REBUILD.md`). The thresholds stay locked/
> citable regardless.

**Decision:** Use Gabbett (2016)'s standard thresholds as the literature baseline; modify by ±15% per athlete via `personalisedThresholds()`.

**Why:**
- 0.8–1.3 is the most cited "sweet spot" in the team-sport literature
- 1.5 is the most cited danger threshold for non-contact injury risk
- ±15% modifier swing is intentionally small — it personalises without contradicting the well-established baseline

**Defensibility one-liner:** *"The textbook thresholds anchor the model. The personalisation modifier is small enough that an athlete at median vulnerability sees almost exactly Gabbett's numbers; only the outliers (very robust or very vulnerable) see meaningfully different bands. This is consistent with the literature while adding clinical nuance."*

---

## 11. Memory file system maintained outside the project repo

**Decision:** Auto-memory entries (`~/.claude/projects/.../memory/MEMORY.md`) live in JC's user folder, not in the project repo.

**Why:**
- Memory is for **JC + Claude** collaboration, not for collaborators or successors
- Putting it in the repo would either bloat the repo with session state or leak context unrelated to the FYP
- The docs folder is the canonical project knowledge; memory is just a faster path for Claude

**Implication:** If JC ever hands the project to another student, they get `docs/` not `memory/`. The docs are the source of truth.

---

## 12. Pragmatic decisions table

Minor calls that didn't get a full section but are worth recording:

| Topic | Choice | Reason |
|---|---|---|
| Chart library | Chart.js | Well-known, low ceremony, fits within Next.js client components |
| Avatar style | Initials in a navy circle | No external dependency (DiceBear etc.); brand-consistent |
| Theme persistence | `localStorage["airms_theme"]` | Survives reload; no cookie complexity |
| Date format in UI | ISO `YYYY-MM-DD` for inputs, `15 May 2026` style for display | Consistent across the app |
| Currency | None — health data, not financial | N/A |
| Numbers | `toLocaleString()` for thousand separators | Locale-aware |
| Error display | Inline `<div class="alert alert-error">` per card | Avoids modal interruption |

---

---

## 13. Excel→HoloMotion PDF ingestion (vision AI)

**Decision:** Add a HoloMotion-PDF ingestion path that renders the report's pages and reads them with a **configurable, provider-agnostic vision model**, mapping the result onto the existing `Athlete` + `muscle_flags` schema. The Excel uploader was initially kept alongside it as a fallback.

**Update (2026-07-12):** the Excel *import* was retired entirely. The PDF path became strictly superior once it gained **batch import** (drop a squad's reports at once; sequential extraction inside free-tier rate limits) and **name-match autofill** (the extracted name is matched against the roster to auto-fill Athlete ID / sport / programme; new athletes pick their sport from a searchable list of ISN's 52 sports). The removed Excel code is preserved verbatim in [`archive/excel-upload/`](../archive/excel-upload/README.md); the Excel **backup export** is unrelated and remains live.

**Implementation:** [`pdfRender.js`](../backend/src/utils/pdfRender.js) (render) → [`visionClient.js`](../backend/src/utils/visionClient.js) (provider adapter) → [`holomotionExtract.js`](../backend/src/utils/holomotionExtract.js) (prompt → JSON → mapping); routes in [`upload.js`](../backend/src/routes/upload.js); UI [`PdfScreeningUpload.tsx`](../frontend/src/components/upload/PdfScreeningUpload.tsx).

**Why:**
- Dr Thung's real workflow produces **HoloMotion PDFs**, not Excel rosters — ingesting them directly removes a manual transcription step
- The report has **no text layer**: it's generated by jsPDF as baked-in graphics. Verified — both `pdf-parse` and `pdfjs` extract zero characters. So text parsing is impossible and OCR is unreliable on the dark, gauge-embedded numbers (the most important values). A vision model is the only path that reads them automatically and accurately
- **Rendering to images** (not sending the PDF) is the portable choice: every vision provider accepts images, but not all accept raw PDFs. This is what makes the feature provider-agnostic
- The graded composite-risk logic ([`risk.ts`](../frontend/src/lib/risk.ts)) is **not** touched — only screening *ingestion* changed

**Provider-agnostic by design:** one OpenAI-compatible adapter covers OpenAI, Gemini (via its OpenAI-compatible endpoint — free-tier AI Studio keys work), Qwen (DashScope), OpenRouter, Together, Groq, and local Ollama/LM Studio; a second adapter covers Anthropic native. Switching is env-only (`VISION_PROVIDER` / `VISION_BASE_URL` / `VISION_MODEL` / `VISION_API_KEY`). Feature self-disables when unconfigured — same console-fallback philosophy as the SMTP mailer.

**Rejected alternatives:**
- **`pdf-parse` / text extraction** — impossible; no text layer
- **Local OCR (Tesseract)** — free and offline, but tested against the real report it misses the gauge-embedded scores (Total Score, Exercise Risks, the 8 injury-risk numbers) — i.e. the values that matter most — and would need a human-correction step that defeats the purpose
- **Hard-coding one provider (e.g. Anthropic only)** — locks the project to one vendor/key; the env-driven adapter costs little and keeps options open
- **Replacing Excel outright (at introduction)** — initially kept as a fallback + for bulk roster import. Revisited and retired on 2026-07-12: batch PDF import covers the bulk case and name-match autofill removes the manual-entry advantage, so the parallel path became maintenance without benefit (code archived, backup export retained)

**Defensibility one-liner:** *"HoloMotion reports are image-only PDFs, so the system renders the pages and reads them with a vision model — provider-agnostic, so any OpenAI-compatible or Anthropic key works — then maps the result onto the same athlete schema. OCR was tested and rejected because it can't reliably read the numbers locked inside the gauge graphics."*

---

## 14. Per-user feature permissions for medical staff (opt-out)

**Decision:** Layer a per-user permission gate on top of coarse RBAC, letting an admin revoke individual capabilities (`viewRecords`, `uploadData`, `reviewReports`, `injuryReports` — the last two were **removed on 2026-08-02** with the self-report and injury-log features they gated, and `editCohortNorms` was added; the live catalogue is `viewRecords` / `uploadData` / `editCohortNorms`) from a specific medical staffer, or deactivate the account. **Opt-out model:** a capability is granted unless explicitly set `false`.

**Implementation:** [`utils/permissions.js`](../backend/src/utils/permissions.js) (catalogue + helpers) + [`middleware/permission.js`](../backend/src/middleware/permission.js) (`requirePermission`) on the protected routes; admin UI at `/admin/staff` *(since merged into `/admin/personnel`)*; mirrored client-side in [`lib/auth.ts`](../frontend/src/lib/auth.ts) so revoked features vanish from the sidebar.

**Why:**
- RBAC answers "what role are you"; ISN also needs "which features may *this* staffer use" — e.g. a junior physio who can view records but not upload screening data
- Opt-out keeps the default behaviour identical to before (everything on), so existing medical accounts are unaffected until an admin deliberately restricts one
- Enforced server-side (the frontend mirror is convenience, not security) — defense in depth, same principle as the password policy
- Scoped to **medical** only by deliberate choice: athlete access is self-only by nature, and admin is the one granting permissions, so neither needs the layer

**Rejected alternatives:**
- **Full RBAC permission matrix / custom roles** — over-engineered for a small, fixed-role institution (four roles); opt-out booleans on the existing role cover the actual need
- **Opt-in (everything off by default)** — would require configuring every existing account before it kept working; worse migration story for no benefit

**Defensibility one-liner:** *"RBAC sets the role; the permission layer lets an admin fine-tune exactly which features each medical staffer can use, enforced at every route. It's opt-out, so it changes nothing until an admin deliberately restricts someone."*

**Refinement (2026-07-06):** a revoked feature now *vanishes* rather than dead-ending — sidebar entry hidden, direct navigation redirects to the staffer's first still-permitted page, and the layout refreshes the session user from `/api/auth/me` on every load so revocations take effect without re-login. The access-denied panel was rejected as a dead end that advertises the existence of a feature the user can't reach.

---

## 15. Screening lives on the dashboards; the data is HoloMotion-only

**Decision:** The athlete's latest HoloMotion screening renders **inside the athlete and medical dashboards** (shared [`ScreeningPanel`](../frontend/src/components/dashboard/ScreeningPanel.tsx)) — there are no standalone screening pages. And AIRMS stores/seeds **only fields the HoloMotion report actually carries**: integer gauge scores, the eight risk indicators, and the two muscle lists. Weight/height (never on the report) are left null; sport/programme are operator-supplied at import.

**Implementation:** `ScreeningPanel` = five score gauges with tick marks at HoloMotion's own 60/75/85 tier boundaries + the eight indicators as **threshold strips** (tinted OK ≤15 / Watch ≤25 / High >25 zones, marker coloured by the zone it lands in, sport-critical regions starred via [`screeningAlerts.ts`](../frontend/src/lib/screeningAlerts.ts)'s shared region map). Seeder anchors: John Doe (Module 1 demo profile) and **ATH0061 Thung Jin Seng — transcribed 1:1 from the sample HoloMotion PDF** as pipeline ground truth (`thung@isn.gov.my / airms2026).

**Why:**
- The dashboard is where decisions are made — a separate screening page forced a context switch to read data that directly feeds the composite risk model shown on the same screen
- Threshold strips show the athlete's values *on their thresholds* (the report's own risk bands) instead of restating the report's numbers — colour + position answer "is this a problem?" at a glance
- Storing only report-carried fields keeps every displayed value traceable to the real ingestion source — nothing on screen is data the system couldn't actually have
- The ground-truth athlete makes the vision pipeline testable: the printed report values are pinned in `backend/scripts/verify-holomotion-extract.js` (`npm run verify:vision`), and ATH0061 is seeded as a deliberately *stale earlier assessment* so a live import of the sample PDF visibly updates his dashboard to those printed values — the update itself becomes the demo

**Rejected alternatives:**
- **Keeping the standalone screening pages** — duplicated the dashboard's audience with a poorer context; two places to maintain one view
- **Radar-only presentation** — the radar shows the *shape* of risk across regions but not threshold state; the strips carry the band semantics (the radar stays as the shape view)
- **Seeding Excel-era decimal values** — looked plausible but could not have come from the actual ingestion source; indefensible under "where did this number come from?"

**Defensibility one-liner:** *"Everything on the dashboard is the HoloMotion report, read against the report's own thresholds — and one seeded athlete is Dr Thung himself, seeded with his older assessment so that importing his actual report live updates the dashboard to the printed values, checked field-by-field against ground truth."*

**Extension (2026-07-08) — per-sport thresholds + training focus:**
- Every athlete takes the same eight tests, but each indicator is banded against **its region's sport-specific thresholds** ([`thresholdsFor()`](../frontend/src/lib/screeningAlerts.ts)): sport-critical regions are tightened to 12/20 (~20% stricter — deliberately the same personalisation scale as the composite model's ±15%), all others keep the instrument's 15/25. **Tightening only** — relaxing beyond the report's own Low boundary was rejected as clinically indefensible ("why did AIRMS wait longer than the instrument?"). The threshold strips draw each region's actual zones, so the tightened standard is visible, not just annotated.
- The panel closes with **Training Focus** ([`trainingFocus.ts`](../frontend/src/lib/trainingFocus.ts)) — AIRMS' counterpart of the report's closing Training Prescription: up to three out-of-range regions (sport-critical first) with corrective exercises and reps × sets · rest dosing, using the HoloMotion prescription exercise vocabulary. Rule-based, no model call. Ground-truth validated: for the sample report it selects Ankle / Knee / Neck — the same three problems the report's own summary flags ("neck pain, ankle sprain, ligament strain").

---

## 16. FYP II — cohort-normed overall risk indicator (ACWR demoted, then Activity Tracking removed)

> **Update 2026-07-20.** The "demote, not delete" framing below described the
> state from 2026-07-16 to 2026-07-20. On 2026-07-20 JC asked to fully remove
> Activity Tracking (the FYP I Module 1) — its only training-load input — with
> the fallout accepted. The ACWR/composite model is no longer a
> dormant-but-intact secondary view; its data source is gone. `risk.ts` itself
> is still not deleted (the formula is a locked decision), but there is
> nothing left to "demote" — see [`ACWR_REBUILD.md`](fyp/ACWR_REBUILD.md) for
> the full history. The six-module set was also **restructured** that same day
> to fill the gap Activity Tracking's removal left — see
> `MASTER_CLARIFICATIONS.md §4` for the current module numbering.

**Decision:** make a **cohort-normed HoloMotion overall risk indicator** the
primary risk signal, and **demote** the ACWR/composite-workload model to a
secondary "Training Load" view (not deleted — see [`ACWR_REBUILD.md`](fyp/ACWR_REBUILD.md)).
Full design in [`FYP2_REDESIGN_SPEC.md`](fyp/FYP2_REDESIGN_SPEC.md).

**Method (Total Score of Athleticism):** each athlete's oriented screening
components (Total Score, ROM, Stability, Symmetry, inverted exercise-risk
burden over the 7 *shown* indicators, and L/R asymmetry from the subitem
scores) are **z-scored against the athlete's cohort** (sport + programme +
gender, with a spg → sg → s → all fallback) and averaged. z-score +
traffic-light against a sport/sex reference is the accepted sports-science
standard for cohort-normed screening; equal-weighted standardised components is
the published TSA default (removes arbitrary weighting).

**Escalation band (Dr Thung's spec):** base green; **+1 escalation** if below
the cohort mean, **+1** if in the cohort's bottom-k, **+1** (per-indicator, added
2026-07-19) if a single exercise-risk indicator is *both* over the Elevated
threshold (≥25) *and* the athlete is a clear peer-outlier on it (per-indicator
z ≥ 1.5 vs the cohort). Band: 0 = green, 1 = amber, **≥2 = red** (the count can
now reach 3; band caps at red). So a good raw score that is below cohort and
among the worst performers still escalates to red, and an athlete who is fine on
the composite but has one indicator that is both elevated and worse than their
squad is escalated for exactly that.

The per-indicator rule is deliberately the "peers **and** the threshold" form,
not "threshold alone": on the seeded squad a threshold-only rule would flag
54–93% of athletes (every indicator ≥15 hits everyone), whereas requiring a
1.5-SD per-indicator outlier flags 6 of 59 (z ≥ 1.0 flagged ~half; z ≥ 2.0 caught
nobody — so 1.5 is the selective sweet spot). It is an **admin toggle**
(`escalation_indicator`, with tunable `escalation_indicator_high` / `_z`) and the
escalation **reasons are persisted** (`screenings.factors`) and shown on the risk
badge ("Knee 27 — over threshold and worse than cohort"). Reuses the standard
Elevated boundary (25); per-indicator cohort mean/SD are computed in
`cohorts.js` alongside the component stats.

**Governance:** cohort thresholds are auto-computed but **admin-approved** (the
computed averages are pre-filled and editable); a **clinician can override** an
athlete's band after a real assessment (note required, auto-expires on the next
import). Minimum cohort size + fallback are **admin settings**. New amber/red
imports **email** medical staff + the sport's coaches.

**Why exclude Lumbar Disc Herniation** from all displays/scoring (still stored):
Dr Thung's direction — ISN's current facilities don't support that assessment,
so surfacing it would imply a capability the institute doesn't have.

**Rejected alternatives:** deleting ACWR outright (it is the FYP I graded
differentiator and lit-review anchor — demote + preserve instead); absolute
per-metric cutoffs (cohort-normed z-scores are the sports-science standard and
adapt per sport/sex); hand-picked component weights (equal-weighted z-scores
are the published TSA method).

**Defensibility one-liner:** *"FYP I personalised workload thresholds by an
athlete's own vulnerability; FYP II extends the same normed-threshold
philosophy to the screening domain — z-scoring each athlete against their
sport/programme/gender cohort, the accepted sports-science standard, with
admin-approved norms, clinician override, and escalation for the athletes who
look fine on paper but sit at the bottom of their group."*

---

## 17. Coach role evolution — one sport, athlete detail view, event disciplines

**Status:** **first-class 4th role (promoted 2026-07-19).** FYP II adds `coach`
to the athlete/medical/admin model — read-only and sport-scoped
(MASTER_CLARIFICATIONS §12 and CLAUDE.md updated to own it; FYP I shipped three
roles). Built incrementally through 2026-07-18/19 on JC's direction.

**One sport per coach.** `User.coachSports` (JSON array) → `User.coachSport`
(scalar string). A coach's jurisdiction is exactly one squad; enforced in
[`routes/coach.js`](../backend/src/routes/coach.js) and the team-report scope
check in [`routes/screeningReports.js`](../backend/src/routes/screeningReports.js).
Coaches are managed from `/admin/coaches` *(since merged into `/admin/personnel`)*
(create, reassign the sport, activate/deactivate) via `POST` / `PATCH /api/users` —
no reseed needed, unlike the original seed-only setup.

**Coach can read an athlete's screening detail.** Coach board rows are now
selectable → a READ-ONLY detail view (risk badge, radar, `ScreeningPanel`
threshold strips, body map, events) reusing the same components the medical view
uses, minus every clinical affordance (no override, no injury logging).

**Individual PDF unblocked for coaches (2026-07-23, reversing the 07-19 call).**
The original stance was "on-screen read-only detail is within remit, a portable
clinical report is not". JC reversed this: a coach may now download the
individual screening PDF for athletes **in their assigned sport only** — the
same `coachSport` scope check the team report applies, enforced server-side in
[`routes/screeningReports.js`](../backend/src/routes/screeningReports.js)
(athlete is fetched first, then sport compared). The report content is
screening-derived data the coach already sees on the detail view, so the PDF
adds portability, not new disclosure. Read-only remit is unchanged.

**Coach-scope hardening sweep (same day).** Auditing for the pattern behind the
above turned up three pre-coach routes gated only by `auth +
requirePermission` — their athlete self-check let the coach role fall through
**unscoped**: `GET /screenings/athlete/:id`, `GET /athletes/:id` and
`GET /injuries/athlete/:id`. The first two now sport-scope coaches (screening
detail is in remit); the third 403s coaches outright — clinical injury records
were never in the remit (coaches get active-injury *counts* via
`/coach/readiness`). Rule of thumb going forward: any route relying on an
in-handler self-check instead of `rbac(...)` must decide the coach case
explicitly.

**Athlete events ("disciplines").** New `athlete_disciplines` join table
(`Athlete hasMany`) — an athlete can hold multiple events (a badminton player may
play Men's Singles AND Men's Doubles), so a join table, not a column. The DB
stores free strings, so events are **not a fixed catalogue**: on the PDF-import
identity step the operator uses a **combobox** ([`PdfScreeningUpload.tsx`](../frontend/src/components/upload/PdfScreeningUpload.tsx))
to pick an already-used event (autocomplete via `GET /api/athletes/meta/disciplines`,
distinct (sport, event) pairs on record) **or type a brand-new one** — for any
sport. `lib/disciplines.ts` (`SPORT_DISCIPLINES`) now only ships **seed
suggestions** (the racket/pair sports — badminton, tennis, table tennis, squash —
which share Singles/Doubles/Mixed), pre-populating the autocomplete before any
events exist. Events are also **editable after import** on the medical athlete
header (same combobox → `PATCH /athletes/:id`, no re-import). Roster **filters
are data-driven**: the medical and coach event dropdowns list the distinct events
actually present on the loaded athletes, so an admin-added event is immediately
filterable (no catalogue edit). Sport / programme / gender / event are all
filterable (the `/api/athletes` list already filtered the first three;
`discipline` was added).

**Locked-schema note.** Adding `athlete_disciplines` and renaming `coachSport`
touch schema §12 calls locked. Done with JC's explicit go-ahead: the Athlete
TABLE itself is unchanged (a new *related* table), coach is experimental, and
disciplines model ISN's real badminton event structure — defensible as domain
fidelity, not scope creep.

**Rejected alternatives:** one discipline per athlete as a single column
(rejected — real players compete in several events); a hardcoded per-sport event
taxonomy for all 52 sports (rejected — events are admin-extensible free strings
via the import combobox, so no code change is needed to introduce a sport's
events; badminton's five are only seed suggestions); a fixed dropdown that
forbids new values (rejected — JC asked for "add a new one OR choose an existing
one"); keeping the coach multi-sport (rejected — JC scoped a coach to exactly
one squad).

---

## 18. On-device name redaction before vision extraction (PII minimisation)

**Decision:** Before a HoloMotion page image is sent to the vision model, the athlete's **name is located and blacked out locally**, on the server, so the only direct identifier on the report never reaches the (potentially cloud) vision provider. Implemented in [`redactName.js`](../backend/src/utils/redactName.js), invoked from [`pdfRender.js`](../backend/src/utils/pdfRender.js) for **page 1 only** (the sole page carrying the name — verified against both layouts).

**Why:** the rendered page images are the only athlete data that leaves the machine during ingestion. Auditing the two real report layouts showed the **only** direct identifier printed on the pages is the **name** (top-left "Information" block, page 1 only); the phone number, when present, lives solely in the *filename* — never on the page, and filenames are not sent to the model. So redacting the name from page 1 means the vision provider only ever sees a de-identified report. Age/gender/time and every score are **left intact** (only the name value is covered, not the whole Information block), so extraction — including the screening timestamp — is unaffected.

**Why OCR to locate it (and why that isn't contradicted by §13):** the two HoloMotion layouts place the name at very different vertical positions (~16 % of page height on the compact layout, ~35 % on the expanded one), and the compact layout packs the Summary directly beneath it — so no single fixed rectangle is both safe (won't cover the timestamp/gauges/summary) and sufficient (covers the name on both). The name must be *located*, not guessed. A lightweight local **Tesseract** pass (`tesseract.js`, pure WASM) reads page 1, finds the "Name" line, and the value to its right is blacked out. This does **not** contradict §13's rejection of OCR: §13 rejected OCR for **reading the gauge-embedded scores** (which it genuinely can't do reliably) — here OCR only has to find one plain, high-contrast label ("Name"), a task it does easily. Vision still does all the actual data extraction.

**Fail-closed:** if OCR is unavailable or can't find the name, the pass blacks out the top-left Information quadrant (still clear of the right-hand gauges) rather than sending page 1 unredacted — privacy is preserved even on an unrecognised layout, at worst losing the timestamp on that one page.

**Downstream:** the model no longer returns a name, so the operator attaches each report to a roster athlete by **Athlete ID** (the retired name-match is now an ID-match that fills identity/sport/programme back from the roster), and the commit backfills `name` from the roster record ([`upload.js`](../backend/src/routes/upload.js)). Identity therefore comes from AIRMS's own data, never from the model.

**Verification:** [`verify-redaction.js`](../backend/scripts/verify-redaction.js) renders page 1, redacts, and writes before/after PNGs + the detected box — confirmed on **both** sample layouts that the name (short and long) is fully covered while Gender/Age, time, both gauges, and the Summary survive. Real athlete PDFs are gitignored (`backend/scripts/samples/`).

**Rejected alternatives:** a fixed-coordinate redaction box (rejected — the two layouts differ too much; a box safe for one leaks or clobbers on the other); redacting the whole Information block and re-sourcing age/gender + operator-entered date (rejected — needlessly drops the objective screening timestamp and eats the Summary on the compact layout); routing to a self-hosted/local vision model instead of redacting (viable and complementary — the provider is already env-swappable to Ollama — but redaction protects identity *regardless* of which provider is configured, so it's the stronger default).

**Defensibility one-liner:** *"The report images are the only thing that leaves the machine, and the athlete's name is the only direct identifier on them — so AIRMS locates and blacks out the name locally, with a fail-closed fallback, before any image reaches the vision model. The name never leaves the machine; the operator re-attaches identity by Athlete ID from our own roster."*

---

## 19. One status palette, four renderers (2026-08-06)

**Decision:** A status colour is defined once, in `globals.css`, as one of four
risk tokens. Everything that draws that status — CSS, inline styles, Chart.js,
and the backend's pdfkit reports — resolves to those same values.

```
--risk-low          green   Safe        · Low        · Excellent (≥85)
--risk-undertrained blue                             · Good (≥75)
--risk-moderate     amber   Needs att.  · Watch      · Average (≥60)
--risk-high         red     Immediate   · Elevated   · Below Average (<60)
```

**Why:** an audit found four renderers had drifted apart.

- **The PDF had invented a second palette.** Bands were `#2e9e5b / #d99a16 /
  #d14b4b` against the website's `#3d7c47 / #c89b3c / #b03030`. Worse, the same
  file's subitem tiers *already* used the website values — so a "Safe" pill and
  an "Excellent" disc were two different greens **on the same page**.
- **The radar's threshold ring was a hardcoded literal** (`#d14b4b`) while every
  other colour in that chart flipped with the theme. It sits inches from the
  risk hero, so in dark mode the hero lifted to `#e57373` and the ring did not.
- **The 60/75/85 tier was defined five times** — the panel, the subitem table,
  the body map, the import preview and the PDF. Boundaries agreed; wording had
  not. The lowest tier read **"Below Average"** in two and **"Below"** in three,
  and since the panel *renders the subitem table inside itself*, both words were
  on screen at once describing the same number.
- **Eight CSS-variable fallbacks carried the retired PDF palette**
  (`var(--risk-low, #2e9e5b)`), so a stylesheet failure would have repainted the
  app in a design system that no longer existed.

**Implementation:** [`lib/holomotionTiers.ts`](../frontend/src/lib/holomotionTiers.ts)
owns the tier (boundaries, ranks, wording, colours, legend ranges);
[`lib/chartTheme.ts`](../frontend/src/lib/chartTheme.ts) gains `riskLow/Mod/High`
so Chart.js gets theme-aware status colours; `pdfDraw.js` keeps a written-out
copy of the light-theme values, marked as a mirror, because a Node process
cannot read CSS custom properties.

**Contrast rule that comes with it:** the amber token is a light yellow. White
on it fails legibility, so any *filled* amber mark takes dark ink (`#3d2f05`),
and amber used as *text on white* darkens to `#8a6a16`. This already existed for
the PDF's "Average" tier and is now applied consistently — it caught a
white-on-amber pill in the import preview.

**Rejected:** *let print differ from screen.* Print legibility is a real
constraint, but it argues for the ink/onLight rule above, not for a second set
of hues — and the divergence here was accidental, not a print decision.

**Defensibility one-liner:** *"A risk band is one colour with one name, whether
you meet it on the dashboard, in a chart, or on the printed report. The tokens
live in one file, and the two places that can't read CSS — Chart.js and the PDF
generator — carry a copy that's marked as a mirror."*

---

## 20. Accountability, immediate norms, and reporting that happens unasked (2026-08-10)

Five decisions from one session. They share a shape: the *data* was usually
already there, and what was missing was either a way to read it or a guarantee
that it stayed true.

### 20a. The audit trail copies the actor, and is fire-and-forget

AIRMS could not say who imported a screening, who moved a norm, or who marked an
athlete injured. Six actions now write an append-only `AuditLog` row.

**Decided:** the actor's **name and role are copied onto the row**, not joined
from `users`.

**Why:** a trail that changes when someone is renamed, has their role changed, or
is deleted is not a trail. It has to say who they *were* when they acted. The
cost is duplication that cannot be normalised away, which is the correct cost for
this table and the wrong one almost everywhere else.

**Decided:** audit writes are **fire-and-forget**, never awaited inside the
caller's transaction.

**Why:** logging must not be able to fail the operation it describes. A missing
`audit_logs` table on an older dev DB would otherwise take down every import.

**The cost, stated plainly:** a lost audit row is silent to the user. That is the
right trade for *transparency* logging and the wrong one for anything the
institution must be able to **prove**. If AIRMS ever needs the latter, this
becomes an awaited write inside the caller's transaction — noted in
`utils/audit.js` for whoever needs it.

**Defensibility one-liner:** *"It records who they were when they acted, not who
they are now — and it can never be the reason an import fails."*

### 20b. Norm eligibility applies immediately, and says so

Marking an athlete injured, or unticking them on the Cohort Norms page, changed
who was **eligible** but left the published norm untouched until someone
happened to import a report. The route comment said so out loud — *"applied on
the next recompute"*.

**Decided:** both routes rebuild the norms and rescore every indicator **in the
same request**, awaited rather than queued like the import path.

**Why:** the admin is looking at the cohort table and expects it to move when the
tick does. Deferral made the exclusion real in the eligibility rules and
invisible in the numbers — the worst of both.

**Decided:** a one-time modal discloses that the norm moves, dismissible for
good.

**Why:** unticking one athlete silently shifts the baseline every *other* athlete
in that cohort is scored against. That is a governance action wearing the clothes
of a checkbox. Once, not every time: a confirmation that fires on every click
stops being read by the third one.

**Rejected:** *disclosure instead of immediacy.* JC offered either. Immediacy
without disclosure is surprising; disclosure without immediacy just explains a
stale number.

### 20c. Deep muscles are marked, not drawn

The muscle hero rendered five deep muscles (piriformis, iliopsoas, gluteus
minimus, internal oblique, rectus capitis anterior) as filled ellipses inside
their parent. The licensed asset is a *surface* atlas with no geometry for any of
them, so the ellipse was an attempt to draw a muscle that failed at it — and
**four of the eight muscles HoloMotion actually emits are in that set**, so the
instrument's commonest findings were the ones drawn worst.

**Decided:** a ring-and-dot **marker** at a fixed radius, hidden entirely when
unflagged.

**Why:** the marker makes a truthful claim — *this structure, at this location* —
where the ellipse claimed to be its shape. Always-visible markers were the first
attempt and were worse than the blobs: every deep muscle became a grey target
sitting on a healthy structure. A marker is an attention glyph and has to earn
its place.

**Defensibility one-liner:** *"A surface atlas cannot draw a deep muscle, so it
points at one instead of pretending."*

### 20d. Alerts group by recipient

`alertMany` called `sendMail` inside the per-athlete loop. A 15-PDF import where
all 15 landed amber sent **15 separate emails into every medical inbox**, over 15
sequential SMTP round-trips. The burst was already coalesced one layer up —
`queuePostImport` debounces so N commits produce one recompute — and that
batching stopped short of the mailer.

**Decided:** one email per recipient. Medical see every flagged athlete; each
coach sees only their own sport. A single finding keeps its full detail;
multi-athlete digests sort worst-first.

**Why:** an alert that arrives 15 times gets filtered, which makes the feature
worse than not having it. Worst-first because a red buried under six ambers is
the one thing that must not be missed.

**Rejected:** *sport-scope the medical alerts too.* A physio at ISN covers many
sports, so scoping would hide athletes from the people meant to see them.

### 20e. The monthly digest uses a marker, not a cron expression

**Decided:** an hourly tick asking *"is this month still owed?"* against a
`YYYY-MM` marker persisted in settings — no cron library.

**Why:** a cron expression fires at an *instant*. If the process is down at that
instant, the month is skipped with no error, no log and no email; for a monthly
report that means the year quietly has eleven entries. The marker approach is
idempotent (a restart cannot double-send), self-healing (down all of the 1st →
sends on the 2nd), and safe under two instances (the loser sees the month already
recorded). A cron library would have given none of those.

The marker is written only *after* a successful send, so an SMTP failure retries
next hour rather than losing the month — but it **is** written when there are no
recipients, so an empty admin list does not retry hourly for ever.

**Not done:** the holistic PDF is not attached. The report route streams straight
to `res`, so buffering it requires extracting the handler's data-fetching. The
email carries the headline numbers and points at PDF Reports.

**Defensibility one-liner:** *"It asks whether the month is owed, so being switched
off on the 1st delays the report instead of losing it."*

### 20f. One band vocabulary

`BAND_RANK` was defined in three files and `BAND_LABEL` in two. Identical, and
nothing stopped them drifting.

**Decided:** `utils/bands.js` is the single source, with `effectiveBand(screening)`
for the override-wins precedence.

**Why:** the repetition was not the problem — the drift was. A divergent
`BAND_RANK` makes "worse than" disagree between the alert threshold and the
period comparison, so an athlete is flagged in one place and not the other. A
divergent `BAND_LABEL` makes two emails call the same band different things.
Neither raises an error. Same failure mode as §19.

The inline `overrideBand || overallBand` was initially left alone at its ~20
pre-existing sites — it cannot drift to a wrong *value*, only be written
backwards. On JC's instruction all **14** remaining ones (six files: the athlete,
coach, cohort, screening and report routes, plus `pdfDraw`) now call
`effectiveBand`. The mechanical win is small; the real one is that the
override-wins precedence is no longer *restatable*, so a future reader cannot
introduce a backwards copy by pattern-matching the neighbouring line. It also
made every call null-safe, where the inline form threw on a missing screening.

### 20g. The digest attaches the report by sharing it, not by rebuilding it

The monthly digest carried headline numbers and pointed at PDF Reports. The
holistic report was composed **inline in its route handler, straight onto `res`**
— which is exactly what made it unattachable: a stream already handed to Express
cannot also be put in an email.

**Decided:** extract `holisticData(query)` (fetch) and `drawHolistic(doc, data)`
(draw) into `utils/holisticReport.js`; the route still streams, and
`renderHolisticPdf()` buffers the same drawing for the mailer.

**Why not just write a smaller report for the email:** two generators meant to
agree is the §19 failure mode with a month's latency on discovering the drift. The
email and the download now cannot disagree, because they are the same code.

**Verified byte-identical** against the previous handler across four query shapes
(unfiltered, month grain, sport+focus, gender+programme) before anything else was
changed — a faithful extraction has to be *demonstrated*, not asserted, when the
old code is about to be deleted.

**Decided:** a render failure downgrades the digest to summary-only, and the
wording follows what actually got attached.

**Why:** cancelling the email would lose the report *and* the numbers, which is
the silent-missing-month failure this feature exists to prevent. And claiming an
attachment that is not there sends the reader hunting for a file — a small lie
that costs a recurring report its credibility.

### 20h. Per-user email opt-out, with the institution switch still on top

The only control over who got mailed was the admin's institution-wide switches.
A physio wanting fewer import alerts could only ask an admin to turn them off
**for everyone** — so the realistic outcome was not an admin edit but an inbox
rule, and a filtered alert is worse than no alert because AIRMS still believes it
was delivered.

**Decided:** `users.notify_prefs`, an **opt-OUT** JSON column mirroring
`User.permissions`. Null means everything on.

**Why opt-out:** an opt-in default would have silenced every notification in the
system the instant the column was added — the worst possible migration for a
clinical alert. Only the opt-*outs* are stored (`{ digest: false }`), so a
notification added later defaults to on rather than inheriting a stale `true`
nobody actually chose.

**Decided:** two gates, in order. The institution setting decides whether AIRMS
sends this kind of mail at all; the per-user preference decides who still wants
it. A user cannot opt *in* to something the institution switched off.

**Why:** it keeps the admin switch as governance rather than a mere default.

**Decided:** the endpoint reads and writes `req.user` only — no id in the path.

**Why:** muting a colleague's clinical alerts would be quietly serious, and the
most reliable way to not allow it is to have no route that can express it.
`sanitizePrefs` additionally refuses keys the caller's role cannot receive, so a
coach cannot write a `digest` preference the UI would never show them.

### 20i. Seasonality reports its own limits

Dr Thung's §6 request — *"is it that particular quarter that they have more
injuries"* — needed the chronological period view folded so every Q3 pools
together. The aggregation is genuinely small.

**Decided:** build it, and have it **decline to name a season below two years of
data** (`yearsCovered`, `sufficient`), with the caveat drawn *before* the table.

**Why:** with one year, *"Q3 is worst"* and *"Q3 is when the weaker squads
happened to be screened"* produce identical numbers. Four quarters with one
visibly worst is exactly the shape a reader converts into a policy decision at a
glance, so the caveat cannot be a footnote. This is the one output in AIRMS whose
plausible failure is a confidently wrong institutional decision.

**Decided:** rank by the **share** of screenings flagged, not the count.

**Why:** ISN does not screen the same number of athletes each quarter, so counts
rank by throughput. In the test fixtures a 4-test quarter with 1 flagged
outranks a 2-test quarter with 2 flagged under counting, and the second is
plainly the worse quarter.

**Rejected:** *month-of-year granularity.* Twelve buckets over ISN's volume is
two or three tests each — it looks like a pattern and is not one. `seasonality()`
accepts a month grain for future use, but `screeningPeriods` pins it to quarters.

**Rejected:** *leaving it as a documented gap.* It was defensible while
"unbuildable", but the aggregation is ~60 lines and the honest version is
self-enabling: it turns into a real reading when the second year of data arrives,
with no code change.

### 20j. Shared dashboard components take an audience and a tense (2026-08-11)

The history views (athlete Screening History; the medical/coach date picker) reuse
the dashboard components — deliberately, so all roles read one verdict. What came
with the reuse was the dashboard's **copy**, which is written for one context and
asserts things that are false in the other.

**Decided:** `OverallRiskBadge`, `ScreeningAlertBanner`, `ScreeningPanel` and
`BodyMap` take `historical`, and the hero also takes `audience`. Wording only —
band, indicator, factors and geometry are whatever that screening recorded.

**Why `historical`:** "Current Status" over a screening from March asserts
something the system does not know, and "before your next high-load session"
instructs about a session that has already happened. Worst of the set was Training
Focus, which prescribes corrective exercises: from a superseded screening, that is
not stale wording but stale *advice*.

**Rejected:** *hiding Training Focus in history.* "What did that screening say to
work on" is a fair question to ask of history. It is retitled *Training Focus at
This Screening* and its footnote says to work from the latest screening — the
block stops instructing rather than disappearing.

**Why `audience`, which was a real bug and not a wording preference:** `HERO_MSG`
was second-person only, so the **medical and coach dashboards told the clinician
that *they* were among the athletes most in need of attention, and to arrange an
assessment with *their* medical team**. Present on every staff view of a flagged
athlete, and it reads plausibly until you notice who is holding the screen. Found
by reading the rendered hero text per role, not by review — `ScreeningAlertBanner`
had had an `audience` prop all along, which is exactly why the hero's absence went
unnoticed.

Both defaults follow `ScreeningAlertBanner`: `audience` defaults to `'staff'` and
the athlete views pass `'self'` explicitly. One default across the shared
components, so "which way round is it again?" never costs a bug.

The phrasing itself is single-sourced in `lib/screeningAlerts.ts`
(`screeningRef`, `HISTORICAL_NOTE`) because three components have to agree — a
fourth divergent copy is the §19 failure mode.


## 21. Showing the printed score, not the derived one (2026-08-11)

JC, looking at the hero: *"Tell me what this indicator is"* — then *"is there no
other way to show this? Like just straight using the total score?"* That the owner
of the project had to ask what his own headline number meant is the finding; the
number was `50 + z x (50/3)`, a linear remap of a z-score, presented as if it were
a measurement.

### 21a. What HoloMotion's Total Score actually is

Established against the three 1:1-verified real reports, not from the vendor's
marketing (they publish no formula and no norms — checked their assessment,
technology and healthcare pages):

**Total Score is the mean of the Physical Fitness Subitem table** (5 regions x
{ROM L/R, Stability L/R, Symmetry}). It predicts the printed gauge to within ~1
point on all three reports (residuals -0.9 / -1.2 / -0.1); no other combination
came close.

**It excludes injury risk.** The report is titled *"Report of Physical Quality and
Exercise Risks"* — two halves, and Total Score sits under the first. In the real
data Total Score is flat at **77 / 78 / 78** while the worst risk indicator climbs
**23 -> 26 -> 29**.

**And it is not age- or sex-adjusted.** Thung is **51 and scores 77**; Nazwan is
**21 and scores 78**. On the raw number an elite 21-year-old and a 51-year-old are
indistinguishable — which is precisely what a cohort norm exists to fix, and it is
evidence from ISN's own reports rather than a hypothetical.

**Rejected: raw Total Score as the verdict.** Blind to injury risk in a system
named for injury risk, unadjusted for age or sex, and a black box we could not
defend in viva. It would also reduce the project to import-and-display: the
cohort norm is the contribution.

**Discarded as evidence:** the correlation between Total Score and the indicator
across the 58 screened athletes (r = 0.35). The seeder draws Total Score and the
risk indicators as *independent uniform randoms*, so that number measures the
seeder. Recorded because it is exactly the sort of figure that would collapse
under questioning.

### 21b. What the hero shows now

**Decided:** the printed **Total Score** is the headline; the 0-100 indicator is
retained internally (ranking, alerts, report ordering, coach table) and no longer
displayed.

**Why:** Total Score is the one value a clinician can check against the PDF in
their hand — a real trust win with Dr Thung — and it needs no explanation.

**Decided:** in place of the abstract score, a **signed per-component comparison**
against the athlete's cohort, and a **two-sided reason list**.

**Why:** the same z-scores, in units people already read. The case that settled it
is Nazwan: Total Score **+0.3** against his squad (dead average), stability
**+6.0** and symmetry **+6.3** *above* it — and amber because his **ROM is 7.8
below** his peers. The old hero said "47/100" and "below cohort average"; neither
could say that, and it is the only thing a clinician would act on.

**The trap this had to avoid:** showing a *positive* Total Score delta beside an
amber band reads as a contradiction — the same "competing verdicts" failure that
got ACWR pulled (2026-07-16). The per-component profile is what resolves it: the
delta that explains the band is visible, not just the headline one.

**Decided:** all deltas are **oriented** — positive always means better than the
group, on every row — and the copy says "better/worse than", never
"above/below".

**Why:** two components (`riskGood`, `balance`) are stored negated so that higher
= better for scoring. Left raw, the panel showed a clinician an injury-risk group
mean of **-14.1**, and the first draft of the reason text read *"Injury risk 4.9
below the group"* for an athlete at 19 against a group mean of 14.1 — the exact
opposite of the truth. Both were caught by reading the rendered page, not by
review. Test-pinned in `overallIndicator.test.js`.

**Decided:** reasons and escalations are **different things**. The rules look only
at the composite z, the bottom-k rank and the exercise-risk indicators, so a
single badly-below component escalates nothing: Nazwan's ROM sits 1.45 SD under
his squad with an empty escalation list. The panel therefore also names any
component at or below -1 SD, derived in the frontend from the deltas already sent.
The **band is untouched** — showing "no reasons to assess" for that athlete would
have been worse than the opaque score it replaced.

**Persisted, not derived on read:** `cohortZ`, `cohortRank`, `cohortSize`,
`cohortLabel`, `cohortDeltas`, `reasonsAgainst`. All but the last were already
being computed inside `recomputeIndicators` and thrown away. Persisted for the
same reason every other derived value here is: norms move when cohort membership
changes, so a screening must carry the comparison it was actually scored against.

### 21c. The below-mean rule became a cutoff

**Decided:** the below-cohort-mean escalation fires at `escalation_below_mean_z`
(default **-0.5 SD**), not at any `z < 0`.

**Why:** a sign test flags half of every cohort *by construction*. Measured: 27 of
58 tripped it, and **12 of the 14 ambers rested on it alone**, one at z = -0.163.
"Lost a coin toss" is not a clinical finding, and the moment the reasons became
visible a clinician would have asked why half the squad was flagged. Recomputing
moved the seeded distribution from 29/14/15 to **41 green / 13 amber / 4 red** —
which also retires the long-standing "red-heavy band distribution is a seed
artifact" note.

**Cost, stated:** the demo numbers changed materially, and 23 athletes moved band.
Worth knowing before viva.

### 21d. One indicator payload

`toIndicator` was hand-built in three routes. They had already drifted — the coach
payload silently dropped the clinician override, so a coach saw the generic band
message where the override card had promised them the clinician's note. Nothing
errored; the coach just got worse information. Adding six fields to three copies
was the moment to extract `utils/indicatorPayload.js`. §19 again.


## 22. A pinned norm set, not just a saved one (2026-08-11)

JC: *"I believe I asked for a like pinned or saved cohort norm no? Do that
properly."* He had, and what shipped in B1 (2026-08-03) was half of it.

**What existed:** save the current norms under a name, list, rename, **restore**,
delete. That is an *archive* — a manual undo.

**What was missing, and what makes it a pin:** nothing marked a saved set as the
one **in force**. `recomputeCohorts` overwrote `stats` on every import, so the
norm every athlete is scored against moved whenever a report landed. AIRMS claims
norms are "institution-governed (approved, versioned, auditable)"; without a pin
that was only true *between* imports.

### 22a. Pinning is a rule about recompute, not a label on a row

**Decided:** `pinned_norm_version_id` in settings, and `recomputeCohorts` holds
`stats`/`n` while it is set.

**Why not a flag on the version row:** the flag would have been decoration. The
behaviour that matters is the *recompute skipping the write*, so the pin lives
where the engine reads it.

**Decided:** pinning REUSES the restore installer (`applySnapshot`). "In force"
means the live `cohort_thresholds` rows genuinely are the snapshot.

**Why:** the scorer keeps reading one table. The alternative — teaching the scorer
to consult a pinned snapshot — would have created a second place that decides
which numbers apply, which is §19 with clinical consequences.

### 22b. A held norm must say how stale it is

**Decided:** while pinned, recompute still calculates and parks the answer in
`freshStats`/`freshN`/`freshAt`; `pinDrift()` reports the gap per component,
worst-first, plus the change in cohort size.

**Why:** a pin freezes the baseline, which is the point (one reference for a
season) and the danger (it silently ages). A frozen number with no way to see how
far reality has moved would be worse than no pin at all. Drift is measured against
the norm **actually in force**, so a manual override layered on a pinned snapshot
is what gets compared — comparing against the raw snapshot would report a gap
nobody is scored against. Test-pinned in `cohorts.test.js`.

**Decided:** `freshStats` is CLEARED when nothing is pinned.

**Why:** unpinned, `stats` *is* current, so the comparison is always zero. A stale
non-null value would leave the UI drawing a drift badge for a norm that has none.

### 22c. Three refusals, each protecting a specific lie

- **Restoring a different version while pinned → 409.** It would install one set of
  numbers and leave the pin naming another, so the page would claim norms are held
  to a version the athletes are not scored against.
- **Deleting the pinned version → 409.** The live rows would stay frozen with
  nothing to say what they are frozen *to*.
- **A cohort that appears after the pin is still created live**, flagged
  `addedSincePin`. It cannot be in the snapshot, and refusing to create it would
  leave its athletes with no norm and therefore no score at all — the pin must not
  be able to make an athlete unscoreable.

The banner sits at the TOP of the Cohort Norms page rather than in the versions
card, because a pin changes what every number below it *means*.

### 22d. A NOT NULL column that made "release" impossible

Verifying against the live database turned up a real bug: `Setting.value` is
`allowNull: false`, so `setSetting('pinned_norm_version_id', null)` threw — the
unpin endpoint would have 500'd every time.

**Fixed by making a null write DELETE the row.** Absence is the more honest
representation of "no value" anyway: `getSettings` falls back to `DEFAULTS`, so a
deleted row and a never-set row behave identically. Found by exercising the
feature end to end, not by review — the code read fine.


## 23. Charting what the instrument actually measures (2026-08-11)

JC, after two rounds of visual work: *"I am still not satisfied with the graphics
and charts used for the dashboard. Think what they really need to extract from the
Holomotion PDF, then build it."*

The previous passes fixed how things were DRAWN. This one asks what should be
drawn at all, from the source document rather than from what happened to be in
the API already.

### 23a. What the report contains, against what AIRMS used

| HoloMotion produces | AIRMS did with it |
|---|---|
| Total Score, ROM / Stability / Symmetry gauges | shown everywhere |
| 7 exercise-risk indicators | radar, threshold strips, admin ranked bars |
| Muscle imbalance lists | body map, admin bars |
| **25-cell subitem table** (5 regions × ROM L/R, Stability L/R, Symmetry) | printed as raw numbers on an individual; **the admin dashboard aggregated none of it** |
| **Left vs right, in every region** | **no dashboard visual at all** |

The subitem table is the densest thing the instrument produces — Total Score is
literally its mean (verified against three real reports, residual ≤ 1.2) — and the
squad-level view ignored it entirely while aggregating the seven summary
indicators derived from it.

### 23b. Left–right asymmetry was the real omission

It is the only bilateral data the report carries, it is what a movement screen
exists to find, and AIRMS collapsed it three separate ways: the body map paints a
region by the WORSE of L/R, the cohort composite averages every gap into one
`balance` number, and the subitem table prints L and R side by side and leaves the
subtraction to the reader.

The magnitudes in the verified reports are not marginal:

| athlete | region | ROM L / R | gap |
|---|---|---|---|
| Thung | Neck | 95 / 62 | **33** |
| Elffie | Neck | 86 / 71 | 15 |
| Elffie | Pelvis | 53 / 66 | 13 |
| Nazwan | Neck | 83 / 72 | 11 |

**Decided:** a matrix heatmap for the 5 × 5 table, and an asymmetry panel, both on
Screening Analytics, fed by a new `utils/subitemAggregate.js`.

**Decided: the asymmetry panel counts ATHLETES, it does not average gaps.** Looking
at the aggregate decided this. The mean gap is flat at 3–4 points across every
region and metric — it carries almost nothing. The number of athletes with a gap of
10+ runs from 0 to 9 and separates ROM from stability cleanly. A panel built on the
mean would have looked precise and said nothing.

**Decided:** the threshold is 10 points — one full HoloMotion band, since the
instrument's own boundaries are 60/75/85. Below that, screening noise and ordinary
handedness are not separable, and flagging them would bury the Thung-sized
findings.

**Decided:** report the mean ABSOLUTE gap and the mean SIGNED gap, and only name a
weaker side when the squad tips the same way. A squad split between left- and
right-dominant athletes has a large absolute gap and a signed mean near zero —
that is a technique or screening story, not a shared weakness, and reporting one
number without the other would hide the difference.

### 23c. A field name that was the wrong way round

The "which side" field was first called `leans`, and it returned `"right"` for a
squad scoring 95/62 in favour of the LEFT. Both readings of the name are
defensible — "leans left" means either "left is stronger" or "the deficit is on the
left" — which is exactly why it was wrong to use. Renamed `weakerSide`, which is
the thing a clinician acts on and has only one meaning.

Caught by a test written against the real reports rather than invented fixtures.
The same test run corrected two of my own wrong expectations about which cell is
weakest, which is the argument for using real data as fixtures.

### 23d. No charting library, despite being offered one

JC explicitly permitted libraries. A heatmap and a shared-axis count chart are
about forty lines of CSS each; Chart.js has no native heatmap at all and would
need a plugin, it would add roughly 70 KB to a page that currently ships 117 KB,
and it would reverse the E1 decision that removed it from this page on 2026-08-04.
The honest answer was that these two shapes do not need one — the reach for a
library would be for something like interactive zoom over a long time series,
which nothing here asks for.

**Caveat, stated because the seeded demo hides it:** the seeder draws subitem
cells uniformly at random, so the matrix reads flat at 75–76 and no weaker side is
ever named. The real reports vary hugely. The asymmetry COUNTS carry signal even on
seeded data (9 athletes at the pelvis, 0 for stability anywhere); the heatmap will
not look like much until real HoloMotion PDFs are imported.


## 24. The period chart: a continuous axis, and admitting when a grain is useless (2026-08-11)

JC: *"The monthly quarterly yearly one still needs work. Go research how other
websites do it."*

Researched, and the answer was not a better-looking bar. The data explains the
complaint entirely: monthly gives 5 periods (4 / 17 / 34 / 21 / 1), quarterly
gives 2, yearly gives 1. **No chart makes a single data point impressive.**

### 24a. A continuous axis

Standard practice, stated plainly by the sources: *"On a continuous date axis each
period is accounted for whether data exists for that period or not, which clearly
shows periods missing a transaction, whereas discrete date axes hide missing
values."*

AIRMS bucketed only the periods that HAD screenings. A quarter in which nobody was
screened vanished, and the quarters either side sat adjacent as though
consecutive. For a screening PROGRAMME that is backwards — an unscreened period is
not absent data, it is the finding.

`bucketByPeriod` now fills the calendar between the first and last period that has
data. Nothing is invented before the first screening or after the last: a gap means
"we ran the programme and tested nobody", whereas padding earlier would assert a
period before the programme existed.

**Consequence, deliberately accepted:** a period following a gap no longer reports
a delta. Its predecessor is now the empty period, whose averages are null. That is
more honest than the old behaviour, which compared Q4 against Q1 and presented the
difference as a quarter-on-quarter move. The test that asserted the old skipping
behaviour was rewritten rather than deleted, and says why.

### 24b. One period is not a trend

**Decided:** a single period renders as a SUMMARY — the figures, the band split,
and an explicit sentence that there is nothing to compare against — not as a lone
column under a "Direction of travel" heading.

**Why:** the previous version drew one bar and printed an apology underneath. The
apology was the honest part; the bar was decoration pretending to be a chart.

### 24c. Say which grains are worth clicking, before they are clicked

**Decided:** `grainCounts` travels with every periods response, and each grain
button carries how many periods it would draw ("5 periods" / "2 periods" /
"1 period"). A grain with none is disabled.

**Why:** this is the actual fix for the complaint. Quarterly and yearly look
disappointing because they ARE disappointing for four months of data — that is a
property of the dataset, not of the rendering. The guidance is to align
granularity with what is being reviewed; the interface can simply say so, and then
the user picks Monthly knowing why rather than clicking through three views to
find out.

### 24d. What was researched and NOT adopted

- **Padding to a fixed window** (last 12 months / 8 quarters), which several
  dashboards do to keep a constant footprint. Rejected: it would draw quarters
  before ISN's programme began as though they were unscreened, which is a
  different and false claim.
- **Switching to a line chart past ~20 periods.** Sound advice, and not yet
  reachable — the trend strip caps at 6 periods and the activity page has 5. Noted
  for when a second year of data exists rather than built speculatively.


## 25. Three graphics that show what an average cannot (2026-08-11)

JC: *"I want a new graphic."* Offered three, he said **"Everything"**. All three
answer the same complaint from different directions: this page was entirely
composed of AVERAGES, and an average cannot describe a population.

### 25a. Squad body map — the same figure, at cohort level

The admin dashboard had **no anatomical view at all**, in a product whose entire
vocabulary is body regions and which already licenses a body map used per athlete.

**Decided:** feed the cohort's mean subitem table into the existing `BodyMap`
rather than building a squad-specific figure.

**Why:** the clinician and the administrator then read the same picture at
different scales, and there is no second anatomical component to keep in step with
the first. The muscle-flag mode lights a muscle if ANYONE in the cohort was
flagged for it, with side `'B'` — a squad has no single left or right, and the
per-muscle counts already live in the two ranked lists above it.

### 25b. Risk vs movement quality — the athlete no single number surfaces

**Decided:** a scatter, one dot per athlete, Total Score against Exercise Risks,
quadrants split on the cohort MEDIANS.

**Why:** these are the two halves of the report and they measure different things —
§21 established that HoloMotion's Total Score excludes injury risk entirely. An
athlete can therefore move well and still score risky, and no averaged panel will
ever show them. On the seeded cohort the top-right quadrant holds **13 athletes**,
including one at Total Score 90 with Exercise Risks 30.

**Why medians, not fixed cut-offs:** a fixed line would call an entire strong squad
high-risk, or an entire weak one safe. The quadrant has to mean "high for this
group", which is the same argument the cohort norm rests on.

### 25c. Distribution — the shape averages destroy

**Decided:** a histogram of the cohort indicator with the average marked.

**Why:** a mean of 50 is produced equally by everyone sitting on 50 and by half the
squad at 30 and half at 70. Those are different squads and different decisions, and
every other panel on the page renders them identically. The indicator is relative
by construction so the centre always sits at 50 — the SPREAD is the entire point,
and the panel says so rather than letting the flat centre read as a finding.

### 25d. Still no charting library

Same conclusion as §23d, re-examined for these three shapes: a scatter is absolute
positioning, a histogram is flex children with heights, and the body map already
exists. Chart.js would have added a dependency to draw two of the three worse and
could not draw the third at all.

**Cost, stated:** the analytics response now carries one row per athlete
(`points`) rather than only aggregates — 58 rows here. Server-side binning would
have been smaller but would fix the bucket edges, and the client legitimately
wants to move them.


## 26. Two periods and one period get their own chart types (2026-08-11)

> **Partly superseded by §38 (2026-08-25).** The *reasoning* below stands and the
> change chart still exists — but it is no longer drawn INSTEAD of the columns,
> and the three-period row layout is gone. Switching chart type on the number of
> periods a filter happened to produce turned out to be the defect, not the fix:
> one card rendered four different graphics. Read §38 for what is on screen now.

JC: *"Just find a better way to present the quarterly and yearly part of this."*

§24 made the sparse grains HONEST — a continuous axis, a summary instead of a lone
bar, grain buttons that declare their own thinness. It did not make them USEFUL.
Two throughput columns still showed one number each and left the reader to do the
subtraction; a single period still showed one number and an apology.

The fix is that two periods and one period are different chart problems, and
neither of them is a time series.

### 26a. Exactly two periods → the CHANGES, not the values

With two points there is no trend to trace; there is a BEFORE and an AFTER, and
the comparison is the entire content. So the chart inverts: instead of one metric
(headcount) across two columns, it draws every metric as a line between the two
periods.

On the current data that immediately says something the columns could not:

| metric | Q2 → Q3 | |
|---|---|---|
| ROM | 77.6 → 72.4 | **−5.2 declining** |
| Stability | 75.4 → 78.0 | **+2.6 improving** |
| Overall indicator | 50.8 → 48.6 | −2.2 declining |
| Exercise risks | 18.2 → 20.5 | +2.3 declining |

Range of motion fell while stability rose. Two headcount bars cannot express that
at all, and it is the only thing on the panel a programme lead could act on.

**First attempt, and why it failed.** This shipped as a SLOPEGRAPH — every metric
as a line between the two periods on one shared vertical scale, so the steeper
line would be the bigger move.

It was unusable, and JC sent a screenshot saying so. A shared scale only works
when the metrics are COMMENSURABLE, and these are not: Total Score, ROM,
Stability and Symmetry cluster at 72–78, the overall indicator sits at ~50 by
construction, and exercise risks live at ~18 on a scale that runs the other way.
Forced onto one axis the four movement scores collapsed into a few pixels of
overlapping lines with labels printed on top of each other.

**That is the same mistake already documented in §23** — a 0–100 track flattening
four values that differ by 2.8 points — reintroduced two sections later by the
same reasoning ("one scale so magnitudes compare") applied where it does not hold.

**Decided instead:** plot the CHANGES on a shared delta axis with zero in the
middle, and print before → after as text.

**Why this works where the slopegraph did not:** the values are incommensurable
but the changes are not — every delta here falls between −5.2 and +2.6 points, the
same unit and the same order of magnitude. A shared scale is legitimate for the
deltas precisely because it was illegitimate for the levels.

**Decided:** bar direction is the ORIENTED gain — right is always better, on every
row — while the printed number keeps its true sign.

**Why:** exercise risks rose 18.2 → 20.5, which is worse. A sign-driven bar would
draw that to the right alongside the genuine improvements. The bar answers "better
or worse", the number answers "by how much", and neither has to lie for the
other.

**Decided:** colour also comes from the API's `direction`, never from the sign of
the delta.

**Why:** exercise risks improve by going DOWN. A sign-based colour paints that
decline green and the genuine improvement red — the same trap already documented
for the delta arrows (see the `Move` component's comment on the activity page).
The API also classifies small moves as "steady", so noise does not get painted as
a finding.

~~Rows are sorted biggest-mover-first, because the reader wants what changed
rather than the metric list in schema order.~~ **Superseded 2026-09-12 — see §83.**
Rows are drawn in the fixed order declared by `utils/periodScores.js`, headline
first. The throughput rows stay underneath as context: the changes say WHAT
moved, the rows say how many athletes it was measured on, and 22 athletes is a
materially weaker basis than 43.

### 26b. Exactly one period → what it is made of

A year of four months of screening is one number. Nothing rescues one number —
but that year is MADE of quarters, and those are real content.

**Decided:** `screeningPeriods` returns a `composition` — the same rows bucketed
one grain finer (year → quarters, quarter → months). A single-period view shows
its own breakdown.

**Why:** the previous version told the reader to go and change the grain
themselves. Showing the finer buckets in place is the same information, one click
earlier, and turns a dead panel into the answer they were leaving to find.

Suppressed when the finer breakdown is also a single bucket, since a "breakdown"
of one row is the same dead panel with an extra heading.

---

## 27. A detectable-change threshold, or an admission that there isn't one (2026-08-12)

Every direction-of-travel verdict in AIRMS ran off one constant. `directionOf()`
took `noise = 2`: a score that moved 2 points or more had changed, less than 2
was "steady". The change chart, the between-tests panel, seasonality's
worst-quarter ranking and the coach's arrows all consumed it. Nothing derived
it. On a 0-100 scale, 2 was a guess - and it silently decided which athletes a
clinician is asked to look at.

**This is the standing criticism of the entire category, not a local oversight.**
Robertson, Bartlett & Gastin (*IJSPP* 12(s2), 2017), reviewing traffic-light
decision-support systems in team sport, put "establishment of evidence-based
guidelines related to the determination of benchmarks and baselines and the
subsequent boundaries used for categories" on their future-work list. A viva
question of the form "where did that threshold come from?" was unanswerable.

### What replaced it

`utils/reliability.js` computes, per score, from the repeat screenings already
in the database:

```
typical error   TE    = SD of the within-athlete differences / sqrt(2)
minimal detectable change
                MDC95 = 1.96 x sqrt(2) x TE   ( = 2.77 x TE )
```

MDC95 becomes the dead band. A change smaller than it cannot be told apart from
measurement noise at 95% confidence, which is the standard construction in the
musculoskeletal reliability literature (published MSK examples land around
4.8-6.1 points on comparable scales - i.e. potentially double the old guess).

### Two properties that are deliberate, not limitations

**It is an upper bound and says so.** A true test-retest needs two measurements
close enough together that nothing real changed. AIRMS only has screenings
months apart, which contain genuine change *on top of* measurement error. That
inflates the SD, so the resulting MDC95 over-estimates the instrument's error.
That errs toward calling real changes "steady" - under-claiming, not
over-claiming - which is the right direction for a threshold that decides
whether someone gets assessed. Every surface that shows it prints the caveat
rather than presenting a bound as a measurement.

**It declines.** Below `MIN_PAIRS` (20), or when a score never moved across any
pair, it reports `sufficient: false`, falls back to the documented 2, and labels
it *"an assumption, not a measurement"* on screen and in the PDF. Same
discipline as `seasonality()` refusing to name a quarter under two years of data
(section 20i): a confidently wrong threshold here quietly changes who gets seen.

On the seeded data it **correctly declines** - 19 repeat pairs against a floor of
20, and four of the six scores identical in every pair. The floor is not to be
lowered to make a demo produce a number; that would be the original sin with
extra steps.

An SD of zero is refused rather than believed, because a dead band of 0 would
make every rounding wobble a "change". A score identical in every repeat is not
a perfectly reliable instrument - it is an instrument that was not re-measured,
which is the ingestion gap section 26's panel already reports.

### Rejected

- **Lowering `MIN_PAIRS` to 15** so the seeded data derives a threshold. The
  decline *is* the honest output; manufacturing a number from 19 pairs to make a
  demo look better is exactly the failure mode being fixed.
- **Per-athlete direction verdicts on the trend sparklines.** The threshold is
  computed cohort-wide and is not on the athlete-scoped payload, so the
  sparklines show movement and deliberately name no direction. Showing movement
  without labelling it is honest; labelling it from a threshold that is not
  there would not be.

### Smaller decisions in the same pass

- **Rescreen recall** (`rescreenRecall`). Coverage answers "did we test them";
  recall answers "is what we hold still current", which is the question a
  screening programme runs on. Read across **all time**, never the report's
  window - when an athlete was last seen is a fact about the athlete, and
  windowing it would report a screened athlete as never screened. `never` is
  counted apart from `overdue` because it calls for a first assessment, not a
  call-back.
- **Percentile beside rank.** Derived from the rank already computed, so the two
  cannot disagree. Mid-rank `(r - 0.5)/n`, so the best and worst members of a
  group never read as a meaningless 100th or 0th percentile.

---

## 28. The app had no narrow layout, and one line was most of it (2026-08-12)

Driving every route as every role at 360-1280px found the same defect nearly
everywhere: the page scrolled sideways, 245-692px on a phone and up to 277px on
a tablet. ISN's clinicians and coaches are exactly the people who would open
this on a tablet.

Two causes, one structural and one subtle:

1. **No breakpoint for the shell.** `.sidebar` is a fixed 256px column and
   `.main-area` is offset by exactly that margin. The fourteen media queries in
   `globals.css` all governed inner grids; none touched the shell. A 390px phone
   gave the content 134px of usable width.
2. **`min-width: auto` on a flex item.** `.main-area` is a flex child, and the
   CSS default means "never shrink below my content's intrinsic width". It
   measured **671px inside a 390px viewport**. This produced most of the
   overflow - the first round of `flex-wrap` and control-width fixes barely
   moved the numbers, because they were treating symptoms of it.

`min-width: 0` on that column is the fix; below 900px the sidebar becomes a
drawer (menu button, scrim, Escape, closes on navigate) and the margin goes
away. **Desktop is untouched** - the Figma-derived layout is a locked decision
(`MASTER_CLARIFICATIONS section 12`), and this adds a narrow behaviour rather
than changing the wide one. Same reasoning for the login card, which stacks
below 700px instead of shrinking its two panels to ~143px and clipping the
product name mid-word.

Also found: only controls wrapped in `.form-group` were ever styled, so bare
`<select>`s on Reports and Settings rendered at the browser default of 19px next
to styled inputs - visually inconsistent and under the 24px touch-target
guidance. There is an element-level baseline now, which component classes still
override.

**A note on method, because it is the transferable part.** The first three
fixes were guesses at which page was at fault and achieved almost nothing. What
worked was walking the DOM from the widest element up through its ancestors,
printing each one's width and computed `min-width` - the cause was visible
immediately and was two levels above anything the symptom list named. The same
technique found the remaining 9px: a row declaring `flexWrap: 'wrap'` *and*
`flexShrink: 0`, which is self-contradictory.


---

## 29. One type scale, one radius scale, one spacing scale (2026-08-16)

The interface had drifted. Not in any way a reader could name, but measurably:

| | before | after |
|---|---|---|
| distinct `font-size` literals in `globals.css` | **31** | 7 tokens |
| of those, values between 0.62 and 0.95rem | 18 | 4 steps |
| distinct `border-radius` values (excl. pills) | **11** | 4 tokens |
| inline `fontSize` literals in TSX | **160** | 0 |

Eighteen font sizes inside a third of a rem is not a set of decisions. The
difference between `0.74rem`, `0.75rem` and `0.76rem` is invisible to anyone
reading the page, and radii of 2, 3, 4 and 5px are the same non-difference — but
together they guarantee that two cards written a week apart never quite agree,
and that a new component has no size to reach for except whatever looked right
that afternoon.

### The scales

Seven type steps and four radii, both named for **role** rather than measurement
(`--fs-md`, not `--fs-14`), so a component asks for "the caption size" and
inherits any later change to what that means. Spacing follows the same pattern.
Every existing literal was mapped to its nearest step, so nothing on screen
moved by more than a hair — the point was not to restyle anything, it was to
make the next change possible to make consistently.

`--radius` is kept as an alias of `--r-md` rather than deleted: it was already
in use, and two names for 8px is exactly the kind of drift being removed.

### Why the markup mattered more than the stylesheet

The stylesheet was the easy half. The 160 inline `fontSize` literals in the
pages were the real disunity — several of them (`0.85rem`, `0.78rem`) are not
even steps on the scale, so a design system existed in the CSS while the markup
quietly ignored it. A system the markup does not use is not a system.

### Compaction, honestly measured

Card padding, the gap under a card title and the gap between cards were
20/16/20px by habit. They are now `--sp-lg` / `--sp-md`, a step tighter. On a
12-card dashboard that reclaims roughly 70px of a 4,300px page — **about 1.7%**,
which is not the win. The win is that the three numbers now agree and there is
one place to change them. Any real density gain would need a deliberate call
about how tight is too tight, which is a judgement for JC rather than a cleanup.

Nine genuinely dead rule blocks were removed (`.grid-4`, `.grid-2-1`,
`.posture-list`, `.region-chip`, `.seg-btn--minor/moderate/severe` and friends —
mostly leftovers of the injury module deleted in August).

### The mistake this pass made, and the lesson

The dead-rule sweep deleted a rule it should not have. `@media (max-width:
980px) { .grid-1-2, .grid-2, .grid-2-1, .grid-3, .grid-4 { ... } }` collapses
every multi-column page grid to one column on a tablet. Two of its five
selectors were dead, and matching a rule by **any one member of a grouped
selector** took the whole rule with it — so `.grid-3` stayed three columns wide
on a phone and put 115px of sideways scroll back on the Reports page, undoing
part of section 28.

It was caught by re-running the responsive sweep, not by reading the diff. The
lesson is the one that keeps recurring in this file: **a mechanical edit across a
whole file needs a mechanical check afterwards.** An automated audit found the
drift, an automated rewrite fixed it, and only an automated re-measurement
caught what the rewrite broke.

Verified afterwards across five roles and six widths (360-1280px) with controls
exercised: no sideways scroll, no exceptions, no error banners; tap-target
findings unchanged at 11, all of them inline text at its natural line height.


## 30. The reports were read on paper, and three things only paper shows (2026-08-18)

Six generated PDFs were printed and read as documents rather than diffed as code.
Three defects surfaced that every unit test passed straight through, because each
is a property of the *rendered page*, not of the values on it.

### 30a. A bar chart whose longest bar meant "ignore this"

`changeBars` scaled every bar to the largest absolute change on the figure. On
the Programme Activity report every one of the six deltas sat inside the +-2
dead band - so the biggest of them, an overall-indicator move of **-1.8**, was
drawn at the **full half-width of the track** and labelled `steady`.

The most visually dominant element on the page asserted a change that §27 exists
to say is indistinguishable from measurement error. §27 computes the threshold
honestly, declines when the data cannot support one, and prints the caveat - and
then the chart beside that caveat contradicted it.

The fix makes the dead band part of the geometry rather than a footnote:

- the scale includes the dead band (`max = max(|gain|..., deadBand...)`), so a
  sub-threshold change can never reach the end of the track;
- the band is **drawn** as a shaded zone either side of centre, so a bar inside
  it is *seen* to be inside it;
- a bar whose magnitude is below its own dead band is stroked as an **outline**
  instead of filled - present and measured, visibly not claiming to be a move.

When nothing clears the threshold the shading now fills the whole track, which
is the correct reading: this chart found no detectable change anywhere. The
alternative considered and rejected was suppressing sub-threshold bars entirely;
that hides the measurement, and a reader cannot tell "small" from "missing".

### 30b. A value column sized by guess, on a report whose values grew

`bar()` reserved a fixed 50pt for its value text. `58 of 62 (94%)` needs about
70pt at 9pt bold, so on the Programme Activity cover the value wrapped and its
second line landed **on top of the row beneath it** - two KPI rows overprinted.
The value column is now measured with `doc.widthOfString()` and the bar takes
what is left, so a long value shortens the bar instead of colliding with the
next row.

### 30c. The squad had no body

The team report described the group's body twice - a muscle-flag hotspot bullet
list and a numeric heatmap - and drew it never. In a product whose entire
vocabulary is body regions, whose individual report opens with a front/back
figure, and whose Screening Analytics page (§25) added a squad body map for
precisely this reason, the team PDF was the one place a squad had no anatomy.

`squadMuscleFigure` reuses the individual report's licensed figure, fed the
group's **mean** subitem readings. The means come from `aggregateSubitems` - the
same function behind the heatmap printed beside it and behind the analytics page
- so the figure cannot quote a different average from the grid it sits above.
The tier key was extracted out of `squadSubitemHeatmap` into `tierLegend` rather
than written a second time, for the same reason.

On the seeded Badminton squad this immediately reads as a finding the bullet
list did not carry: the squad is "Good" almost everywhere and **amber at the
pelvis/gluteal region**, visible without reading a number.

The caveat is drawn with it, because a group mean is not a group: a region can
read amber because a few athletes score badly, so the caption sends the reader
to the attention table rather than letting the figure stand as a squad verdict.

### 30d. The flagship report was the least drawn one

Asked afterwards whether the reports were "optimised", the honest answer needed
a measurement rather than a memory — so each report was audited for which of the
17 drawing primitives it actually calls.

The **holistic** report used four. It is the institution-wide document, the one
an executive opens and the one the monthly digest **attaches** — and it printed
the period series as a table where the Programme Activity report draws a
throughput chart, and the between-tests averages as a list of signed numbers
where that report draws the change chart. Same data, same toolkit, two
presentations, and the weaker one on the more widely-read document.

Both are now drawn there, chart-then-table, in the pairing the sibling report
already justified in a comment: the chart answers "is this going up" at a
glance, the table is what someone quotes in a meeting, and neither replaces the
other.

The general lesson is the §19 one wearing different clothes. Two report
generators drawing the same data will drift, and the drift is invisible from
inside either one — it shows up only when something compares them. Here that
something was a per-report inventory of toolkit calls, which is cheap and worth
repeating whenever a drawing primitive is added.

### 30e. Two more, found only by opening the files in a real viewer

The five reports were finally read as rendered documents rather than through a
headless harness (which cannot rasterise fonts, so it had never shown a composed
page). Both fixes above held. Two further defects appeared, and both are the
same shape as 30a — **a non-event presented as an event**:

**Zero reported as an improvement.** The individual report's *Progress Between
Reports* row printed `+3 +0 +0 +0 +0`, with every `+0` coloured green. The cause
is that `0` satisfies both `d >= 0` and `d <= 0`, so a score that did not move
passed the "improved" test in either orientation. On the most clinically-read
document AIRMS produces, four of the five columns were claiming an improvement
that did not happen. Zero now prints as `0` and is drawn neutral. This table
deliberately still applies **no** detectable-change threshold: the dead band is
cohort-derived and is not on an athlete-scoped payload — the same reason the
trend sparklines printed directly beneath it assert no verdict.

**A count of zero rendered as a dash.** In the Activity Log's *Activity by
account* table, one row showed three different treatments of the same value —
`actions 0`, `downloads -`, `screenings 0` — because `0` is falsy and the
downloads cell tested truthiness. On an accountability document that is not
cosmetic: `-` reads as *not tracked*, and "we hold no record" is a different
claim from "we hold a record of none", particularly for `coach` and `executive`
whose downloads are the only auditable thing they do. The `vs prev` column keeps
its dash, where a zero genuinely means *no change* rather than a count.

**The pattern across 30a, 30e and the dashboard work is now explicit enough to
state as a rule:** anywhere AIRMS renders a delta, the code must distinguish
*moved down*, *moved up* and *did not move* as three cases, not two. Every defect
in this section came from collapsing the third into one of the first two.

### 30f. Why each athlete is flagged, and the glyph that could not be printed

**The flagged list gave a verdict and no reason.** The holistic report's
*Athletes Flagged for Assessment* named each athlete, their indicator and their
band - and stopped. But the band comes from the escalation COUNT, not from the
indicator value, so an athlete above the cohort average can still be flagged: on
the seeded data the highest-scoring name on that list reads **58 against an
average of 50**. A reader had to take that on trust, and "why is your
best-scoring flagged athlete flagged?" is the first question anyone asks of it.

Each entry now carries a muted second line with the escalations that set the
band, drawn from the `factors` already persisted on the screening - the same
strings the dashboards show, so the page and the report cannot give different
reasons. Three presentations were considered: appending to the primary line
(rejected - it is already ~70 characters and the factors contain their own
em-dashes, which would collide with any separator), showing only the first
factor (rejected - red athletes carry three, and the third, the per-indicator
outlier, is usually the actionable one), and a muted indented sub-line, which is
the pattern `staffTable` already uses in this same toolkit. The sub-line is
measured with `heightOfString` before the page-break check, so a three-factor
athlete cannot overrun. The list also now says so when it truncates: one headed
"Athletes Flagged for Assessment" that silently drops names is worse than a
shorter one that admits it.

This incidentally fixed the near-empty final page noted earlier - the longer
entries fill it rather than leaving five bullets in white space.

**A character that does not render, does not warn, and does not throw.**
Printing the reasons immediately exposed `over threshold ("e25)`. pdfkit's
built-in Helvetica is **WinAnsi**-encoded, and a character outside that set
measures **zero width** and prints as mojibake - silently. The toolkit already
knew this: `periodTable` carries a comment explaining why it uses a signed
number rather than an arrow glyph. What that note could not protect is text
arriving from the **database**. `screenings.factors` contains a real U+2265, and
the audit summary written when a coach's sport changes contains a real U+2192 -
both correct on the web, both unreadable the moment a report prints them. The
second is still latent: it appears the first time anyone changes a coach's sport.

A scan of every non-comment line in the backend, measuring each non-ASCII
character with `widthOfString`, separated the genuinely dangerous from the
harmless: em-dash, middot, multiplication sign, plus-minus and en-dash all render
(non-zero widths) and carry meaning in these reports; U+2265, the arrows,
true-minus and the box-drawing characters do not.

The fix is a substitution applied at **drawing** time, not at the producers.
Three reasons it belongs there: the constraint is a property of pdfkit's
encoding, not of the data; the same strings render correctly on the dashboards,
so editing them would degrade a working surface to repair a broken one; and
sanitising at the boundary repairs rows **already stored**, which editing the
producers could not do without a full rescore. `doc.text` is wrapped once in
`startDoc` and `bufferDoc`, so every draw is covered - including code written
later that never hears about any of this.

**A note on how this nearly shipped broken.** The wiring was applied by a script
that asserted its first edit and not its other two. The file is CRLF; the
replacement strings were LF; the two multi-line edits silently matched nothing.
`guardText` was defined, exported, unit-tested and **never called**, and the
tests still passed because they tested the function rather than its
installation. It was caught only by rendering the report again and seeing the
same mojibake. Assert every edit, and verify at the output rather than at the
unit.

### 30g. Testing the installation, not the function

The `guardText` near-miss in 30f was a test-suite failure as much as a wiring
failure, so the suite was rebuilt around the property it had been missing: **a
test must fail when the thing it describes is not connected.**

**Why the original tests could not fail.** `winAnsiSafe(input) === expected`
asserts a pure function, and a pure function is correct whether or not anybody
calls it. The one test that looked like an integration test attached a spy to the
document *after* construction — but `guardText` replaces `text` on the
**instance**, so a spy added afterwards sits *above* the guard and records the raw
string either way. It asserted that the raw string was still raw, which is true in
both the working and the broken build.

**What replaced them.** `tests/helpers/capturePdfText.js` patches
`PDFDocument.prototype.text` *before* the document is constructed, which puts the
recorder **underneath** any instance guard. What it captures is what pdfkit was
actually asked to draw. A second helper, `capturePaintOps`, does the same for
`fill` / `stroke` / `fillAndStroke`, because some decisions here are geometric and
leave no trace in the page text at all.

**Every new assertion was verified by breaking the code.** This is the part that
matters, and it is cheap:

| Mutation applied | Tests that failed |
|---|---|
| `guardText` removed from `startDoc` and `bufferDoc` | 3 in `pdfDraw`, 2 in `holisticReport` |
| the sub-threshold outline changed back to a fill | 1 (`outlines rather than fills`) |
| the flagged list's reason sub-line deleted | 3 in `holisticReport` |
| `changeCell`'s zero case removed | 1 (`zero as neutral`) |

The old tests passed under every one of those mutations. A test nobody has seen
fail is a guess about what it covers.

**Counting paint operations was itself a trap.** The first version of the
dead-band assertion compared how many `fill` calls each variant performed and
failed immediately: the dead-band **zone** is a filled rect, so a chart that
outlines two bars and shades two zones performs exactly as many fills (4) as one
that fills two bars and shades nothing. The counts coincide while the meaning is
opposite. `fill(tone)` carries the colour, so the honest question — *is any fill
painted in the bar tone?* — is answerable, and the tone is **derived** by drawing
the same magnitudes with the dead band removed rather than hardcoded in the test.

**`changeCell` was extracted so it could be tested at all.** The zero-as-a-gain
defect lived in a route handler, and this repo only tests route logic once it has
been lifted into a util. The rule now sits in `pdfDraw.js` beside the other
tone decisions, the route calls it, and the extraction was confirmed
behaviour-preserving by re-rendering the report over HTTP (`Change +3 0 0 0 0`).

**One honest gap.** The route's *use* of `changeCell` is still not covered by
jest — only the function and the drawn output are. That installation is verified
by rendering the report over HTTP, which is exactly the manual step 30f says to
prefer over a unit assertion. It is recorded here rather than papered over.

**Finishing the job: the three fixes that were still only smoke-tested.** 30g
rebuilt the method; applying it to the rest of section 30 found three fixes with
no assertion behind them at all.

- **30b, the measured value column.** `bar()` reserved a fixed 50pt, so
  "58 of 62 (94%)" overran its slot. Nothing in the page text records the
  geometry, so `capturePaintOps` now also records `rect` / `roundedRect`
  coordinates, and the test asserts the property the fix actually establishes:
  whatever the value says, its right edge stays inside the page margin — checked
  across four value lengths, and separately that a longer value *shortens the
  bar* rather than overlapping it.
- **30c, the squad body map.** "Returns true and produces a PDF" passes equally
  well if the figure never draws a single muscle. `muscleFigure` paints each
  region with `fillAndStroke`, so counting those separates a drawn figure (dozens
  of paths, both views) from an empty frame (zero).
- **30d, the holistic report's two charts.** Each is pinned by the caption its
  own helper writes — "Column height is tests performed" and
  "worse <- change -> better" — so deleting either call fails a test rather than
  silently returning the report to tables. Writing these exposed a thin fixture:
  the mocked history had one date and no repeat screenings, so neither chart
  *could* draw. A throughput chart needs more than one period and a change chart
  needs within-athlete pairs; the fixture now supplies both, which is a more
  honest model of the data anyway.

All four were confirmed by mutation, then confirmed *again* after the test file
was refactored — a refactor that quietly neuters an assertion is exactly the
failure this section is about.

**The harness was the root cause, so it was fixed too.** The document lifecycle
(`fakeRes` -> `startDoc` -> draw -> `finish` -> await) stood in **twelve** copies.
That is why the original test was written badly: the correct thing was tedious to
write and the wrong thing was easy. It is now one `lifecycle()` factory with two
capture modes, `paintOf` and `textOf`, both routed through `startDoc` **on
purpose** — a helper that constructed a bare `PDFDocument` would skip the very
guard installation these tests exist to verify, recreating the hole from the
inside.

The collapse itself misfired first, and instructively: the substitution was run
over the whole file *after* the new helper was inserted, so the pattern matched
**the helper's own body** and produced `const paintOf = (draw) => paintOf(...)`
— infinite recursion, caught immediately by the suite. Same family as the CRLF
mismatch in 30f: a mechanical edit applied without asking what else it might
match. Insert-then-substitute is the wrong order; substitute first.

**And a note on the tooling that caused it.** The failed wiring edit came from a
script whose replacement strings used LF against a working-tree file that
checks out CRLF. `.gitattributes` declares `* text=auto eol=lf`, so the
repository stores LF and the mismatch is invisible in a diff — it only breaks
in-place edits. Scripts that patch source here should normalise to LF in memory,
edit, and write LF; and they should assert **every** replacement, not the first.

**What this says about testing here.** All three defects lived in code with
passing tests, and none was a wrong number - a collision, a scale and an absence.
`pdfDraw.test.js` renders headlessly and asserts bytes, which catches crashes and
regressions but cannot see a layout. Reading the printed artifact remains the
only way these are found, and it is worth doing before the viva rather than
during it.

## 31. Optimising by measuring first, and finding the duplication instead (2026-08-18)

Asked to "optimize all the code", the honest first step was to find out whether
there was anything to optimise. There largely was not - and saying so is part of
the result.

**What was measured, and found healthy.** A scan for sequential `await`s inside
loops returned eight, of which seven are deliberately serial: SMTP pacing in
`alerts.js`, pdfjs page rendering, and the documented batch import
(`screeningUploadStore`). No N+1 query exists anywhere - `recomputeCohorts`
already preloads its rows in one `findAll` with a comment saying why. Every model
already declares `indexes`. And the live dataset is **62 athletes and 77
screenings**: micro-optimising array passes over 62 rows would have been theatre,
producing churn in a graded artifact and defending nothing at a viva.

So no performance work was done, because none was warranted.

**What was actually wrong: one clinical decision, written out eight times.**

The seven shown exercise-risk indicators were declared independently in five
backend files (`cohorts.js`, `overallIndicator.js`, `cohortFocus.js`,
`routes/athletes.js`, `pdfDraw.js`) and three frontend ones
(`screeningAlerts.ts` twice, `ScreeningPreview.tsx`). `routes/athletes.js` was
the clearest symptom: it held an inline copy *and* imported the shared list, and
used one in each of two handlers.

This is not a display detail. The list encodes Dr Thung's instruction that
`spinalDiscHerniation` (Lumbar Disc Herniation) is stored but never scored,
charted, printed or named - ISN cannot perform that assessment. "Which
indicators are shown" and "LDH is excluded" are the same decision, so it had
eight independent chances to go wrong, and its failure mode is silent: a leaked
indicator renders as an ordinary row.

Every copy carried a comment pointing at the others - *"Mirrors SHOWN_RISK_KEYS
in cohorts.js"*, *"the keys and their order are identical ... so INDICATORS
remains the one place deciding WHICH indicators are shown"*. The second is from
`RADAR_AXES`, and it was false precisely because `RADAR_AXES` existed. The
comments documented the hazard; they could not prevent it.

`utils/riskIndicators.js` (backend) and the extended `INDICATORS` (frontend) are
now the single definitions, one per package - the same shape as `bands.js` /
`bands.ts`, because there is still no shared types package. Two label
vocabularies are preserved deliberately, since they are not synonyms: the terse
UI wording ("Knee") and HoloMotion's own printed wording ("Ligament Strain"),
which exists so a clinician can check a printed line against the report in their
hand. `EXCLUDED_RISK_KEYS` names the exclusion as a value, so the constraint can
be asserted rather than left as an absence nobody checks.

**Verification.** The team report was regenerated and diffed against the
pre-refactor bytes: identical apart from the 66 bytes of embedded creation
timestamp. `riskIndicators.test.js` and `screeningAlerts.indicators.test.ts` pin
the two packages to each other and assert the LDH exclusion across every derived
view.

### 31a. The branding panel that was four addresses

The ISN panel of the split auth card - logo, tagline, institute name, postal
address - stood as identical markup in all four auth pages. Identical is the
problem: the address was hardcoded four times, so changing it would have updated
one page and left three stale, on the only screens an outside visitor sees.

Extracted to `components/auth/LoginBrand.tsx`. The split login card is a locked
Figma-derived design, so this had to be provably invisible: all four pages were
screenshotted at 1280px before and after and compared byte-for-byte - **all four
pixel-identical**. One copy instead of four, not a redesign.

**What was left alone, deliberately.** 31 exported-but-unreferenced symbols were
found; most are internal-only exports whose functions are live (`runDigestOnce`
and `runReminderOnce` are called by the scheduler's own tick - deleting them on
the strength of a usage scan would have silently killed the digest and the
rescreen reminder), and several are named in `CLAUDE.md`. Trimming them is
cosmetic and carries more risk than value. `AcwrGauge` and `WorkloadChart` show
as unimported and are retained on purpose for the ACWR rebuild path.

## 32. The norm floors stay off, and the norms are pinned (2026-08-19)

Two governance decisions taken before assessment, recorded because both are
positions rather than defaults nobody got round to changing.

### 32a. `norm_min_total` stays 0 - the gate is deliberately off

`isEligibleForNorms` supports three floors (`norm_min_total`, `norm_min_rom`,
`norm_min_stability`) that drop an athlete out of norm COMPUTATION when a score
falls below them. Each fires only above 0, and all three are 0.

They stay off, because the criterion is **the very quantity being normed**.
Excluding low Total Scores from the calculation of a Total Score norm is
selection on the dependent variable: it censors the left tail, which biases the
mean upward and shrinks the SD, which inflates every z-score and therefore
**over-flags the athletes who remain**. That is the opposite of what a reference
population is for. With cohorts as small as n=5-9 in this data, dropping even one
athlete moves the norm materially.

Excluding the **injured** is a different act and stays: injury is an external
fact about whether a screening represents the athlete's capacity at all. A low
score is the signal itself, not a data-quality problem - and finding it is the
whole purpose of a cohort norm.

The floors remain in the code for genuine data-quality use (a garbage
extraction), but on real HoloMotion data Total Score runs roughly 52-98, so any
floor low enough to be safe would never fire. The honest answer is that the gate
exists, is off on purpose, and turning it on would bias the norm.

### 32b. The norms in force are now a named, pinned set

Until now the norms were whatever the last import produced, and there were **zero
saved versions** - so the versioning and pinning built in section 22 had nothing
to demonstrate against, and worse, an import during assessment would have moved
the reference every athlete is scored against, mid-demonstration.

`Pre-viva baseline 2026-08-19` snapshots all 50 cohorts and is **pinned**.
Verified by recomputing while the pin is in force: **50 of 50 cohorts held, none
moved**, and all 50 parked their recomputed figures in `fresh_stats` so
`pinDrift()` can still report how far the live data has travelled from the frozen
norm - a frozen norm with no staleness signal would be worse than none, which is
why that half exists. The band distribution is unchanged at 43 green / 10 amber /
5 red of 58 screened (the pin installed the norms that were already live), the
`norm.pin` audit row is written, and all five reports still render with the pin
in place.

The pin is releasable from the same page, so this constrains nothing permanently
- it makes the reference explicit instead of incidental.

> **Figures superseded the same day — the argument is not.** The reseed recorded
> in §34c rebuilt the database, so the version now pinned holds **49** cohorts
> (49 live rows, 0 `added_since_pin`) and the band split is **38/9/9 of 56**, per
> §34b. The 50-of-50 verification above describes the pin operation as it ran on
> the pre-reseed data and is left as the record of that check.

## 33. What a sports-medicine review of the dashboards changed (2026-08-19)

All five role dashboards were reviewed against the screening literature rather
than against the FDD. Four changes followed, one review finding was **wrong**, and
one outcome is a rule about how to present a result rather than a code change.

The framing that survived scrutiny, and is the right viva answer: **AIRMS does not
claim to predict injury.** Validating a screen for prediction needs a prospective
association, adequate test properties in the population, and evidence that
intervening on screen-identified athletes beats intervening on everyone (Bahr,
*BJSM* 2016) — and no published screening test has cleared all three. The best
known threshold in the field, an FMS composite of 14 or below, is not
significantly associated with injury risk once studies are pooled.

> **Which reference to cite for this (2026-09-09).** The three-step argument
> above is Bahr's, and it is named here because it is the argument's origin. But
> the project cites **post-2022 sources only**, so the reference for the report
> and the viva is **Velarde-Sotres et al. (2025)** — a systematic review of this
> exact instrument class reaching the same conclusion on current evidence, and
> reporting FMS's "limited prognostic ability" directly. Full entry and the
> reasoning: `docs/fyp/REFERENCES.md` A1 and §6.

Scoring against
a real peer cohort rather than a published cut-off avoids inheriting that failure,
and the escalation COUNT (requiring two independent rules to agree before red) is
the standard defence against the false-positive rates that make flagging systems
unusable in practice.

### 33a. Green is no longer "Safe"

A screen that cannot predict injury cannot certify its absence either, and because
most athletes are low-risk, the green band is precisely where a false reassurance
would land — 43 of 58 athletes carried it when this was written on 2026-08-19,
and **38 of 56 when re-measured on 2026-09-09** (`npm run measure:facts`). The
roster and the seeder have both changed since; the proportion has not, which is
the point. The label now describes the FINDING
(`No indicators flagged`, `None flagged` in legends) rather than the ATHLETE.

**The citation for this, added 2026-09-09** (`docs/fyp/REFERENCES.md` A1) — the
premise was argued from first principles here for three weeks without one, and it
is the most defensible position in the project, so it should be sourced:

> Velarde-Sotres, Á., Bores-Cerezal, A., Alemany-Iturriaga, J., &
> Calleja-González, J. (2025). Tensiomyography, functional movement screen and
> counter movement jump for the assessment of injury risk in sport: a systematic
> review of original studies of diagnostic tests. *Frontiers in Sports and Active
> Living*, 7, 1565900. doi:10.3389/fspor.2025.1565900

A 2025 systematic review of the exact instrument class HoloMotion belongs to,
whose conclusion reads almost as a specification for AIRMS: such tools "should be
considered as assessment tests and technologies to individualize training
programs and identify injury risk **factors**", not standalone predictors — and
FMS specifically showed "limited prognostic ability to accurately identify
athletes who might be at risk of injury".

This decision is that finding expressed as an interface rule, and it is the
answer to the hardest question available in the viva — *"does your system predict
injury?"* It does not, and the wording of the green band is where that honesty is
most visible.

Implementing it found something worse than the wording. `BAND_LABEL` in
`utils/bands.js` — the file whose entire purpose is to be the single band
vocabulary — **had no green key at all**. `utils/pdfDraw.js` had quietly grown a
private full map saying "Safe", and `app/athlete/squad/page.tsx` another. So
renaming green in the "single source" would have left the PDFs and the squad table
still saying Safe. Three definitions are now one, and the test asserts that
neither the full nor the compact form can contain "safe".

The clinician override card keeps `Cleared to train as programmed` as its ACTION:
a clinician examining an athlete is entitled to clear them. That is a human
judgement, which is a different kind of claim from a screen output.

### 33b. The screening's age is stated where the decision is made

The band renders in the present tense. The system already computed each athlete's
recall state (`rescreen_due_days` → current / due-soon / overdue / never) and
emailed it monthly to administrators — but surfaced it **only** as an aggregate on
the admin Programme Activity page. On the athlete, medical and coach dashboards
the assessment date appeared only inside the date dropdown, so an athlete last
screened eight months ago presented exactly like one screened last week.

The hero now states the age and the recall state whenever it is not current. The
classifier was **extracted, not copied**, into `utils/recall.js`: the hero and the
recall email read one rule, so they cannot disagree about who is overdue — the
same argument the reminder itself is built on. `recall.test.js` pins the boundary
at `>=` rather than `>`, because that off-by-one would silently have moved every
athlete sitting exactly on the interval.

### 33c. Small cohorts now say they are small

The fallback ladder resolves to the most specific cohort meeting
`min_cohort_n = 5`, and in practice **every scored athlete is compared against
fewer than eleven peers** — 49 of 58 when this was written, and re-measured on
2026-09-09 it is **all 56 of 56**, min 5, median 7, max 10, so the caveat fires
for everyone. (`npm run measure:facts` reports *55* of 56 for the same roster
because it counts "below 10" while this counts "fewer than 11"; both are correct
and the difference is the athlete whose cohort is exactly 10.) An SD estimated
from five observations is unstable, and the
below-mean escalation fires at −0.5 SD, which sits inside the sampling error of
such an estimate. The comparison header now carries `n=`, and below ten peers a
caveat states that the group mean and spread are themselves uncertain — the same
"say what the data can support" rule as the detectable-change threshold and
seasonality.

> **The sharpest form of this objection, added 2026-09-09 — volunteer it rather
> than defend it.** The normative-testing literature holds that comparing an
> individual against a normative sample by **z-score** becomes unreliable at
> small n, and that below roughly n=50 the correct instrument is a **t-based
> comparison** (Crawford & Howell's method) rather than a z. AIRMS computes
> `cohortZ` against a median of **seven** peers.
>
> This is not a defect and the mitigation is already in place and visible: every
> cohort in the database sits at or below `SMALL_COHORT`, so the caveat fires on
> **every** athlete's hero, and the indicator drives triage rather than a
> diagnosis. But it is the strongest methodological challenge an examiner with a
> statistics background can make, and the honest answer is the short one — the z
> is computed against seven peers, every cohort says so on screen, and a t-based
> comparison is the correct refinement if the roster does not grow. See
> `docs/fyp/REFERENCES.md` §7.2.

`min_cohort_n` is deliberately unchanged. Raising it trades an unstable comparison
for a less specific one, and that is an institutional judgement about whether ISN
would rather compare an athlete with four closely matched peers or thirty roughly
matched ones. **Still open for JC.**

### 33d. Asymmetry is expressed as a percentage, where it is a threshold

Left–right difference was a raw point gap, so 80 vs 70 (a 12.5% deficit in a
strong limb) and 40 vs 30 (25% in a weak one) counted identically. The inter-limb
asymmetry literature states the measure as a percentage, and return-to-sport
criteria are given as a limb symmetry index of 85–90%. `NOTABLE_GAP = 10` points
became `NOTABLE_GAP_PCT = 10` percent of the better side, with the raw points kept
beside it so a clinician can still reconcile against the printed HoloMotion table.

The 10 figure was retained deliberately: it is the most commonly cited value, and
it is *not* a hard boundary — asymmetry above 10% is common in uninjured athletes
and the threshold is itself debated. What changed is how the quantity is
**expressed**, not a claim about where the cut belongs.

Not applied to the composite's `balance` term, and the reason matters: that value
is z-scored against the athlete's cohort, and z-scoring already removes the scale,
so normalising it would move nobody's band while making the code harder to follow.
The un-normalised form only did damage at the **absolute** cut-off.

### 33e. A finding that was wrong, kept visible

The review claimed the bottom-*k* escalation flagged a fixed count out of a
variable squad — 60% of an n=5 cohort against 10% of an n=31 one. **It does not.**
`effectiveK()` caps *k* at `BOTTOM_SHARE = 0.2` of the cohort (minimum 1), so the
applied share is 10–20% at every size, which is exactly what the review went on to
recommend. The code comment already described the 60% problem and recorded that it
once banded 42% of the squad red.

The error was arithmetic on the wrong number: `bottom_k / n` computed from the raw
setting without reading how the setting is consumed. It is the same mistake as the
permissions catalogue earlier in the month — asserting from a stored value instead
of the code path that reads it. **Before reporting a defect derived from a setting,
read the consumer.** The retraction is left in the published review rather than
deleted, and it doubles as the answer if a panel raises the small-cohort objection.

### 33f. The seeded distribution is not evidence of calibration

The composite averages six z-scored components, four of which (Total Score, ROM,
stability, symmetry) are functions of the same 25 subitem cells — Total Score *is*
their mean. They should therefore be strongly correlated, weighting movement
quality far above injury burden. Measured across all 58 athletes, every pairwise
correlation is near zero (|r| ≤ 0.21).

That independence is an artefact of the seeder, which draws `stability` and
`symmetry` as independent randoms and generates `subitems` separately, so Total
Score is not the mean of anything. **The collinearity concern is therefore still
live for real HoloMotion data — it is merely invisible in this database.**

Consequence for how results are presented: 43 / 10 / 5 is evidence the pipeline
runs end to end, which is a real claim. It is not evidence the model is calibrated,
and it should not be offered as such.

### 33g. The boundary, stated rather than apologised for

The literature's own recommendation is to start from movement quality and then add
context — injury history, pain, load. AIRMS has the movement quality and, by
deliberate decision (the HoloMotion-only cut), none of the context. Prior injury
is the strongest known single predictor and AIRMS does not hold it.

This is a scope decision and should be volunteered as one. Adding load and history
would not clear Bahr's three steps either; it would be a larger untested claim.
The defensible position is the one the interface now takes throughout: report
indicators, triage them for assessment, name the uncertainty, and leave the
verdict with a clinician who can override it.

## 34. The seeded data now obeys the instrument's own arithmetic (2026-08-19)

### 34a. min_cohort_n stays at 5, and the reason is bias, not variance

The open question from §33c. Raising the floor looks like the statistically
careful move — 15 athletes are scored against five peers or fewer, where an SD
carries four degrees of freedom.

It loses, because of where the fallback ladder actually sends them. Athletes
currently resolve at `sport · gender` (n = 5–9) or `sport · programme · gender`
(n = 7). Raising `min_cohort_n` pushes those cohorts up to **sport alone**, which
means comparing a female athlete's ROM and stability against a squad of men. Sex
differences in those measures are real and substantial.

So the alternative to a small, specific cohort is not the same comparison with
more people — it is **a different and less valid comparison**. Raising the floor
trades *sampling variance* for *systematic bias*, and bias does not shrink with n.
A noisy like-for-like comparison beats a stable unlike one, and the §33c caveat
makes the noise visible where it matters.

Left as future work rather than done: scaling the escalation cutoff with cohort
size (the standard error of a z widens as n falls) would address the variance
directly without touching the tier. It is a change to a locked escalation rule and
was judged not worth introducing days before assessment.

### 34b. Total Score is now DERIVED in the seeder, and the collinearity appeared

§33f recorded that the composite's four movement components ought to be strongly
correlated on real data — Total Score *is* the mean of the 25-cell subitem table —
while measuring near-zero correlation in the seeded database, and concluded with a
presentation rule: do not offer the seeded band split as evidence of calibration.

Measuring the actual fidelity turned that into a defect worth fixing:

```
|totalScore − mean(subitems)|   mean 9.9   median 10.0   max 34.9
documented residual on three real HoloMotion reports:  ≤ 1.2
athletes obeying the instrument's own arithmetic:      11 of 58
```

The cause was one line. `genSubitems` builds its cells around `mobility`,
`stability` and `symmetry`, so those three and the subitems were consistent — but
`overallActivityScore`, which becomes `totalScore`, was drawn independently with
`range(55, 95)`. One value in the whole model was connected to nothing.

Since the table is 10 ROM cells, 10 stability and 5 symmetry, its mean is
`0.4·mob + 0.4·stab + 0.2·sym`. Deriving Total Score that way reproduces the real
instrument's relationship, with residual left over only from the per-cell jitter:

```
after:  mean 0.94   median 0.88   max 2.52      (documented: ≤ 1.2)
```

And the predicted collinearity duly appeared:

```
                 before      after
totalScore × rom        0.05  →   0.70
totalScore × stability  0.01  →   0.73
totalScore × symmetry  −0.03  →   0.21     (weight 0.2, so lower — as expected)
riskGood   × totalScore 0.07  →   0.11     (still independent — correctly so)
```

Three of the six components now share roughly half their variance, so the
composite does weight movement quality above injury burden, exactly as §33f
argued. That injury risk stays independent of movement quality is not a flaw — it
is the premise of the risk-vs-movement scatter in §25, and this is the first
measurement confirming it on data shaped like the real thing.

The band split moved from 43/10/5 of 58 to **38 green / 9 amber / 9 red of 56**.
The §33f presentation rule still holds and is now better founded: this is a
distribution produced by correlated components, which is what real imports will
produce, but it remains evidence that the pipeline runs rather than evidence the
model is calibrated.

### 34c. How this was found, and a mistake worth recording

`node -e "require('./src/utils/seeder')"` was run to check that the edited file
parsed. **`seeder.js` executes on import** — it dropped and recreated the schema
and reseeded the database. That was an unrequested destructive action and it cost
the pinned norm version and the whole audit trail, both created earlier the same
day.

Everything else regenerated identically, because the seed is deterministic
(PRNG seed 42): the same 62 athletes, the same ICs, the same eight demo logins.
The norm version was re-saved and re-pinned (49 cohorts), and all five reports and
all four demo logins were verified afterwards. The audit rows are genuinely gone
and were not recoverable; they were development traffic, not institutional record.

**The lesson is about the check, not the seeder** — but the seeder was fixed
anyway, because relying on everyone remembering is not a fix. `seed()` is now
called only behind `if (require.main === module)`, so `npm run seed` (which runs
the file directly) works exactly as before while `require()` is inert. Nothing can
trigger it by accident any more, including a test that happens to pull in a module
which requires this one. `node --check <file>` remains the right way to ask whether
a file parses.

**The audit trail was restored by DOING things, not by writing rows.** An
append-only accountability log is worth exactly as much as its correspondence to
what happened, so backdating invented entries to repair it would have destroyed
the property the feature exists to provide — and would have been far worse under
questioning than an empty table. Instead the operations were performed again for
real: eleven report downloads spread across admin, medical, coach and executive, a
clinician injury flag set and cleared, a norm membership excluded and re-included,
and a settings change. Twenty-one genuine rows across five action types.

That happens to demonstrate §20a better than the lost traffic did, because the
rollup now shows the shape the design is *for*:

```
Admin User (admin)            4 changes   10 downloads
Medical Demo 01 (medical)     2 changes    1 download
Coach Demo 01 (coach)         0 changes    2 downloads
Datuk Executive (executive)   0 changes    2 downloads
```

> The executive fixture was renamed to **Executive Demo 01** on 2026-09-14
> (§102). This block is left exactly as it printed, because it is a record of
> what the rollup showed on the day — and editing a recorded output to match a
> later rename is the same mistake as rewriting an audit row, which §20 exists
> to refuse. The audit rows from that session still carry the old name for the
> identical reason.

The two read-only roles appear with downloads and no changes, which is the whole
argument for counting reads separately: for an account that cannot write, reading
is the only auditable act it has.


### 34d. The same fix was missing from the other half of the seeder

§34b derived Total Score from the movement components in `buildScreenings`. The
seeder has a **second** screening producer — the prior-snapshot block that gives
about a third of athletes an earlier test, so the coach's trend arrows and the
between-tests panel have something to compare — and it was not touched.

That block nudged `totalScore` by ±3 and copied `rom`, `stability` and
`symmetry` across **unchanged**. So on those 18 rows the instrument's own
arithmetic was violated by exactly the nudge:

```
|totalScore − (0.4·rom + 0.4·stab + 0.2·sym)|
  latest rows   mean 0.27   max 1.60
  prior rows    mean 2.94   max 3.40      <- the ±3 nudge, showing through
```

A retest whose Total Score moved while ROM, stability and symmetry stayed
bit-identical is arithmetic HoloMotion cannot produce, and it is visible in the
product: the between-tests panel would report movement in Total Score beside
three components that never budged.

The fix applies the nudge to the **components** and derives Total Score from
them. Because `0.4n + 0.4n + 0.2n = n`, the demonstrated trend is arithmetically
unchanged — 17 of 18 Total Scores are identical afterwards, the eighteenth moving
by one point from clamping — while a retest now differs in the things a retest
measures. Prior-row residual fell **2.94 → 0.21**.

Two consequences worth recording:

- **The 18 existing rows were patched in place rather than reseeded.** Re-running
  the seeder would have cost the pinned norm version and the audit trail a second
  time (§34c). Norms and indicators read each athlete's **latest** screening only
  — verified in `cohorts.js` and `overallIndicator.js` before touching anything —
  so rewriting prior rows cannot move a band, a norm or the pin, and none moved.
- **`reliability()` now sees movement in five of six scores instead of two.**
  Before, `rom`, `stability`, `symmetry` and `exerciseRisks` were identical across
  all 18 pairs, so even at 20 pairs four of the six would have been refused as
  "identical in every repeat — not re-measured". Now only `exerciseRisks` is,
  which is honest: the prior snapshot genuinely does copy injury risk unchanged.

**What was deliberately NOT done: seeding more repeats.** At 18 pairs against a
`MIN_PAIRS` of 20, the detectable-change threshold still declines. Adding two
more athletes' worth of history would make it compute — from fabricated jitter.
That is the same error as lowering the floor, which `CLAUDE.md` already forbids,
approached from the other side: the threshold would then exist because it was
manufactured to, not because it was earned. The decline is the output.

**How it was found:** compiling the numbers table for `docs/fyp/VIVA_FYP2.md`
against the live database instead of quoting the docs. Three figures in the docs
were stale in the same pass. Measuring a claim is not the same as having written
it down.

## 35. The mail nobody could see (2026-08-19)

Every scheduled email in AIRMS worked. None of them could be **observed**, which
for a background process is nearly the same as not working.

### 35a. A failed send reached only `console.error`

The scheduler's error handling was already right in the part that matters: a
failed send does **not** mark the month, so the attempt retries next hour instead
of losing the report. What was missing is that nobody is told. The failure
printed to `console.error` — on a host that, by this feature's own design
argument, is expected to run unattended for a month at a time.

So the outcome of the last attempt is now persisted (`digest_last_result`,
`rescreen_reminder_last_result`) and rendered on the admin Settings tile, in red
when it failed. **A month that quietly stopped arriving is otherwise
indistinguishable from a month with nothing to say** — and of the two, the
second is the one an administrator will assume.

The write is fire-and-forget for the same reason the audit writes are: recording
an outcome must never be the reason a send is reported as failed.

### 35b. "Send now", because an hour is not a wait

The page already offered *"send again at the next hourly check"*, which clears
the month marker and lets the tick pick it up. That is the correct control for
one case — correcting a month that was missed — and useless for the two that
actually arise: demonstrating that the feature works, and an administrator who
wants this month's report today. An hour is not a wait; it is a reason not to
use the button.

`force` skips the **due** check and nothing else. It deliberately does *not*
override `digest_enabled` / `rescreen_reminder_enabled`: those switches are the
institution's answer to whether AIRMS sends this kind of mail at all, and a
button that ignored them would be a second gate contradicting the first — the
same two-gates-in-order rule the per-user opt-out follows (§20h).

Audited as **`mail.send`**, not as `settings.update`. It changes no setting, and
it is the one control on that page that puts athlete-derived content into
somebody's inbox; filing that under a settings label would misdescribe the most
consequential action available there. The audit row is written whatever the
outcome — including `disabled` and `no recipients` — because "I pressed send and
nothing arrived" is exactly the event somebody later needs explained.

### 35c. Two email paths could never be shown arriving

Five of the eight seeded accounts use `@isn.gov.my` addresses, which bounce. Two
consequences were invisible rather than broken: the digest's **executive** copy,
and the **coach's sport-scoped slice** of the rescreen recall. Both are slices of
emails other recipients do receive, so the code ran — nobody could see the result.

Fixed the way the project already fixed it once, for `Medical Demo 02`: the
canonical `@isn.gov.my` logins are **left alone** — they are documented, and
churning credentials days before assessment buys nothing — and a second account
with a deliverable inbox is added beside them. Plus-addressing
(`poseidonapollo11+coach@`, `+exec@`) delivers to one mailbox while remaining
distinct addresses, so a single inbox can verify every role and each message
still shows which role it was addressed to.

`Coach Demo 02` shares Badminton with `Coach Demo 01` **on purpose**: the
reminder sends one email per *sport*, not per coach, so the pair demonstrates
that rule rather than merely asserting it — two coaches, one message, delivered
somewhere checkable.

### 35d. What was verified, and what still is not

Verified by running it: a forced reminder produced two emails (institution-wide
to 4, Badminton to 2) and a forced digest reached 4 recipients with the holistic
PDF attached; a send against an unreachable SMTP host recorded
`{ok:false, detail:"getaddrinfo ENOTFOUND ..."}` and **left the month marker
empty**, so the retry survives. Three mutations of the guarded behaviour were
each confirmed to fail the new suite.

**Still not solved, and it is the real one:** the scheduler is a `setInterval`
inside the API process. The marker design means a process that is down when the
digest falls due sends *late* rather than never — but "late" means "when the
backend next runs". On a development laptop, monthly reporting is therefore
aspirational. That is a deployment gap, not a code gap, and it is the same gate
as the ISN sign-off. The other standing limitation: mail sends from a personal
Gmail with an app password, which is fine for a demo and wrong for clinical
alerts at an institution — an env change, no code.

## 36. The schedule leaves the web process (2026-08-19)

§35d closed by naming what was still unsolved: the digest and the rescreen
recall are monthly obligations, and both were driven by a `setInterval` inside
Express. The marker design means a process that is down when the mail falls due
sends **late** rather than never — but "late" means "whenever the backend next
runs", which on a workstation means "whenever somebody opens the project". A
feature nobody has to open is precisely what these two were built to be.

### 36a. One tick, three places it can come from

`backend/src/mailTick.js` runs exactly one pass and exits (`npm run mail:tick`).
It calls the **same** `tick()` the interval calls — which had to be lifted out of
the `startScheduler` closure to module level for the purpose. Two definitions of
"what a tick does" is how a deployment comes to send the digest and silently
never the reminder; the digest already follows that rule for the holistic report
it attaches (§20g).

- **Development:** the in-process ticker, unchanged and still the default.
- **A workstation that must really send:** `backend/scripts/install-mail-task.ps1`
  registers a per-user Windows scheduled task — no elevation, no SYSTEM account,
  `-Uninstall` removes it — with `StartWhenAvailable`, so a machine asleep when
  the digest fell due runs the missed tick on wake.
- **The institution:** an hourly cron line, with `MAIL_SCHEDULER=off` so the web
  process stops ticking too. Default is **on**: the failure mode of a default-off
  switch is silence, the one failure this feature exists to prevent.

Operational detail is in [`docs/DEPLOY.md`](DEPLOY.md).

### 36b. "Safe to run twice" was asserted, and was false

The scheduler's own header explained its concurrency safety as *"two instances
race on the same marker, and the loser's send is skipped because the month is
already recorded."* That holds for a **restart** and fails for genuine
concurrency: `setSetting` is a read-then-write, and the marker is deliberately
written only AFTER a successful send (so a failure retries rather than losing the
month) — so two processes ticking together both read it unset, both send, and
both then record the month. Two identical monthly reports, and the trail says one.

It cost nothing while exactly one process ever ticked. Adding an OS task makes
two tickers the normal case, so the property had to become true rather than
merely stated: both sends now run under a compare-and-swap lock
(`utils/lock.js`), namespaced `lock:*` in the settings table — invisible to
`getSettings()`, which ignores keys absent from DEFAULTS, so no new table and no
migration. Verified with six simultaneous ticks: **one sent, five blocked, lock
released**.

The lock expires (10 minutes). Without expiry a process that dies mid-send
deadlocks the digest for ever — the exact failure this module exists to prevent,
reintroduced by its own safety mechanism. Takeover of a stale lock is itself
conditional on the stale value, so two processes finding the same one still
produce exactly one winner.

### 36c. Two bugs written while writing the fix, both invisible to the obvious test

Recorded because the pattern is the point, not the bugs.

**The release never released.** `Setting.value` is a **JSON** column, so
`destroy({ where: { value: token } })` binds a plain string against JSON and
matches nothing. Locks were acquired correctly and never freed, leaving a row
that blocked the next send until the TTL expired. **The race test passed anyway**
— exactly one process sent, which is what it asserted. What caught it was
checking the lock row was gone afterwards. Comparisons now go through
`JSON_UNQUOTE`, written as explicit SQL so the atomicity is reviewable rather
than inferred from an ORM's behaviour.

**A bare `catch` disguised a broken INSERT as contention.** `settings` has NOT
NULL `created_at` / `updated_at` with no database default, so a hand-written
INSERT threw `ER_NO_DEFAULT_FOR_FIELD` — which `catch { return null }` read as
"somebody else holds the lock". Every acquire would have failed for ever and the
digest would have silently stopped sending, with the lock that exists to protect
it as the cause. The insert goes through the model (which supplies timestamps),
and only `UniqueConstraintError` counts as losing the race; anything else is
re-thrown so it surfaces as a failed tick and lands in `*_last_result`.

Both are now pinned by `tests/lock.test.js`, which asserts on the **SQL issued**
and on the **error that comes back out** rather than on the happy path, and all
four guards were confirmed by mutation. A fifth mutation removed the `withLock`
wrapper from the scheduler entirely, to check that deleting the protection breaks
a test rather than nothing.

### 36d. Verified end to end, with the backend not running

The Windows task was registered, `npm run dev` confirmed not running, the month
marker cleared, and the task triggered by hand. It sent — `digest_last_sent`
became `2026-08` and the outcome row recorded *"sent to 4 recipient(s) with the
holistic report attached"*. The mailer was in dry-run for that pass, so the chain
(task → node → database → due check → render → send → mark → record) is proven
without a second real email.

**What is still not solved, and cannot be here:** the Windows task runs only
while that user is logged on, and the cron line needs a host ISN provides. Where
the app runs, how MySQL is hosted, TLS and backups remain the institution's
decisions and are not made in this repo. What has changed is that the schedule is
no longer tied to a developer opening a laptop.

## 37. A whole-project audit that mostly found nothing (2026-08-20)

A sweep for dead code, responsive defects and useless content. Recorded because
the **negative** result is the finding: after §29 (design scale) and §31
(single-definition sweep), there is very little left to cut, and a report that
invented work would have been the wrong answer.

### 37a. What was measured

| Checked | Result |
|---|---|
| Backend files nothing requires | **0** |
| Frontend files nothing imports | **2** — `AcwrGauge`, `WorkloadChart`, both deliberately dormant and protected |
| Unused npm dependencies | **0** of 20 deps + 10 devDeps |
| CSS classes defined but never used | **8** of 479 |
| Empty rule blocks | **1** |
| Tables without a horizontal-scroll parent | **1**, and it does not need one |
| Fixed widths that cannot shrink | **0** |

Removed: `.cohort-bar-seg--*`, `.muscle-chip-title--*`, `.muscle-rank-bar--*`
(orphaned colour modifiers whose base classes exist in neither the CSS nor the
markup) and `.posture-finding--normal`, left over from the Posture Evaluation
removed on 2026-08-01. Plus an empty `@media (max-width: 980px) { }`. Ten lines.

### 37b. Five false positives, and what they teach about this kind of scan

Every automated finding in this audit had to be checked by hand, because the
first pass of each scanner was wrong:

1. **`RiskRadar` reported as orphaned** — it is loaded through
   `dynamic(() => import(...))`, which a `from '...'` regex does not see.
2. **`.screening-strip-legend` reported as an uncollapsing grid** — it is a
   wrapping flexbox; the selector-tracking mis-attributed a rule inside a media
   block.
3. **Seventeen `.bodymap-*` classes reported dead** — built as
   `` `${base}--${state}` `` where `base` is a *variable*, so neither a literal
   search nor a `prefix--${` search finds them.
4. **`.page-content` reported as `flex: 1` without `min-width: 0`** — the
   `min-width: 0` is there, in a separate rule 120 lines earlier (the §28 fix).
5. **`BodyMap` reported missing from the clinician view** — it is at
   `medical/dashboard/page.tsx:729`; a `head -14` on the scan output truncated it.

The pattern is the one §33e already named: **a finding derived from a scan is a
hypothesis, not a defect.** Four of the five would have produced a confidently
wrong claim, and the fifth would have deleted live styling from Module 1. The
rule that caught them all was checking the consumer before reporting.

### 37c. Responsive layout: no defects found

Verified rather than assumed: Next 14 injects
`width=device-width, initial-scale=1` by default (confirmed in
`next/dist/lib/metadata/default-metadata.js`), so the breakpoints do apply on a
phone — with no `viewport` export in `app/layout.tsx`, that was worth checking
rather than trusting.

The two fixed dimensions found are both correct: `.login-card` is
`width: 760px; max-width: 100%`, and `.heatmap`'s `min-width: 520px` sits inside
`.heatmap-wrap { overflow-x: auto }`, which is the right pattern for a wide
table. 15 of 16 tables sit in a scroll container; the sixteenth
(`.cohort-profile-table`) is four columns of short values at `width: 100%` and
wraps rather than overflowing.

**What this audit cannot tell you.** Layout is an emergent property of a
rendering engine, and there is no browser in this toolchain. Everything above is
structural: it establishes that the known overflow *causes* are absent, not that
every page looks right at 360px. That still needs a person with a device.

### 37d. Content: one panel had two names

The dashboards and the PDFs were read for redundancy. The admin dashboard's
thirteen panels survive scrutiny — the three that sound alike are different
grains (top-level score averages, the 25-cell subitem heatmap, and the licensed
body figure fed those same means), and the histogram earns its place for the
reason §25 gives.

What did not survive: the admin dashboard and the holistic report drew the **same
two panels under different names**. "Where the risk sits" on screen is "Exercise
Risk Hotspots" in the PDF; "Where the Squad Sits" on screen is "Indicator
Distribution" in the PDF. §19's single-source rule was applied to *values*, and
the vocabulary drifted the same way — an administrator reading both cannot tell
they are looking at one thing. The dashboard adopts the report's names, which
were the clearer pair.

**The fix was one surface short.** The finding named two surfaces and there are
three: `docs/USER_MANUAL.md` is what an administrator reads to learn the panels,
and it still listed `Where the Squad Sits` after the screen had stopped saying
it. A rename that reconciles the screen with the report but leaves the manual
behind has not removed the second name — it has moved it somewhere nobody looks.
The manual now carries the report’s names, and the two panels it had never
documented at all (`Physical Quality — which is weakest?`, `Exercise Risk
Hotspots`) were written up while the list was open.

The dashboard subtitle briefly explained the rename to the reader — “the same
panel the holistic report prints under this name” — and that clause was removed.
Every other subtitle on that page describes the DATA: units, ordering, the
caveat. This one described AIRMS. It is also self-defeating (a rename that
worked needs no announcement) and it is a prose assertion about another file’s
headings, which is the drift this very section exists to close, restated in copy
nobody greps. The cross-reference is a fact about the product, so it lives in
the manual, where it now is.

Reordering the manual’s panel list to **page order** — the only order in which
“the third card down” and “the third bullet” are the same thing — turned up two
more instances of the same defect, which is why the reorder was worth doing
rather than cosmetic:

- **`Direction of travel`**, the trend strip drawn at the top of every load, was
  not in the manual at all. The one panel on the page that says which *way*
  things are moving was the one panel undocumented.
- **`By sport / gender / age group / programme`** was a manual heading that
  exists nowhere on screen. It is the four slice tables *inside*
  `Where ⟨indicator⟩ concentrates`, which renders **only while a region focus is
  set** — so the manual named a panel that does not exist, and omitted the
  condition under which the real one appears. Now folded into the real heading,
  with the focus-conditional trio marked as conditional.

Left alone deliberately: heading capitalisation across that page is inconsistent
(`Where the squad stands` beside `Most-Flagged Weak Muscles`). It is cosmetic,
it is subjective, and it is not worth a thirteen-heading rewrite of a showcase
page days before assessment.

### 38. The squad page shipped two teammates' worth of somebody else's identity

`/athlete/squad` (C3, 2026-08-04) was built to a decision recorded with a viva
note: **same-sport readiness only — programme, band, indicator — and no peer
clinical detail**. The page honours it. Its API did not.

`GET /athletes/teammates` returned an `athleteId` per teammate. When C3 shipped
that was a roster serial. **Two days earlier, A2 had made the athlete key the IC
number** — so from 2026-08-04 the endpoint sent every squad member's national
identity number, which encodes date of birth, birth state and sex, to every other
athlete's browser. Sixteen of them, in one response, used by the page as a React
`key`. Neither change was wrong on its own; the defect lives in the seam, which
is why no review of either caught it.

It is worth being blunt about the shape of this: §18 renders the athlete's **name**
unreadable on-device before a screening image may leave the machine, and is
described in the report as the strongest defensible contribution in the system.
The same system handed out NRICs to draw a table. **A privacy control is a
property of the whole surface, not of the one place you were thinking about
privacy.** Teammate rows now carry no id; the caller's own row keeps one, since
identifying yourself to yourself discloses nothing. `gender` went too — nothing
rendered it.

**Also fixed: the amber band was drawn with a colour that does not exist.** The
file declared a private band map — the seventh — whose amber read
`var(--risk-med)`. The token is `--risk-moderate`. Green and red were right, so
the map looked correct in review and only the middle band rendered from an
invalid custom property. Now `BAND_COLOR` from `lib/bands`, which is what that
module was created for (§19 / §33).

**And the number nobody could read correctly.** The table lists the whole SPORT;
the Indicator column beside each name is normed against a much narrower cohort
(sport + programme + gender — five people, for the demo athlete, against a squad
of sixteen). Nothing said so, so "I am 3rd of 16" is the natural and wrong
reading of a column that ranked 3 of 5. The page now states its own cohort, its
size, and the small-group caveat when it is under ten (§33).

**What was added instead, once the leak was closed: the squad's SHAPE.** The
page answered "how many are in each band" with three tiles and "who" with a
table, and nothing in between — the §25 gap exactly, where three counts are
produced equally by a squad clustered in the middle and by one split between two
tails. It now draws the same `Histogram` the admin view uses, over every scored
indicator in the sport, with a **neutral** marker at the reader's own position
(a coloured vertical rule on a chart reads as a threshold, and this one is a
position). Aggregate, and strictly less identifying than the named table beneath
it.

One thing is deliberately NOT copied from the admin version: its note says the
centre sits at 50 by construction. **Here it does not.** That page draws a single
filtered cohort; a squad is a whole sport spanning several cohorts, and each
athlete is normed against their own — so the middle of this shape is the squad's
spread, not a guaranteed 50 (measured: median 48.5 across 14 scored Badminton
athletes, near 50 by overlap rather than by arithmetic). Copying the sentence
would have reintroduced, one panel later, the same conflation the context line
above it exists to prevent. Below five scored athletes the chart is skipped, on
§24's reasoning: a histogram of three is single-athlete spikes inviting noise to
be read as shape.

The marker's POSITION is now tested (`Charts.test.tsx`), not just its existence.
The pre-existing test asserted a marker renders and its label appears, which
passes with every marker pinned to the left edge — verified by pinning it there
and watching the two new cases fail while the old one stayed green. For a mark
that tells an athlete where they stand among their squad, where it lands is the
entire message.

**What was deliberately NOT added:** teammates' per-component scores, muscle
flags or trends. That is the C3 decision, it is recorded with the viva note
attached, and reversing it is a stakeholder call rather than a UI improvement.
The norms themselves needed nothing built — the athlete's own dashboard hero has
carried a `Measure / Score / Group / Difference (SD)` table since §21.

---


## 38. One card, four charts — and the two readings of a column (2026-08-25)

JC, on the Direction of travel card: *"this ... is the old design, and if you
apply certain filters it will not be this one, which is concerning."* Then, of
the replacement: *"whatever this coarse shit is."* Then the shape of the answer:
*"combine them, make a toggle ... maybe every 10 seconds it would change unless
the user made a toggle click, then there should be grids to make the bars more
obvious."*

Three defects, found in that order, each hidden by the one before it.

### 38a. The card rendered FOUR different graphics

`PeriodChart` branched on how many periods the selection produced:

| periods | what rendered |
|---|---|
| 1 | a text summary plus a composition breakdown |
| 2 | the metric change chart with throughput rows under it |
| 3 | full-width rows, and no chart at all |
| 4+ | stacked columns with a score line |

On the seeded data those map exactly onto the three grain buttons — Monthly 4,
Quarterly 2, Yearly 1 — so each click produced a different-looking panel under
one heading. Switching chart idiom is a strong signal and it was firing on a
property of the FILTER, not on anything about the data.

The threshold also contradicted its own comment. `COLUMN_MIN_POINTS = 4` was
justified for "one or two periods", but 1 and 2 both returned earlier, so it only
ever caught **3** — a case its rationale never argued for.

§26's reasoning survives: with two periods the comparison IS the content, and two
columns leave the reader to do the subtraction. So the change chart is still
drawn — BENEATH the columns rather than instead of them. The card keeps one
primary graphic across every grain and the comparison is an addition. One period
is still a summary, because that is not a threshold: there is nothing to compare.

### 38b. Bar height encoded headcount, which buried the mix

Throughput swings hard on a real screening calendar — 33 athletes one month, 4
the next. With height as the count, the band MIX (the point of the card) was an
unreadable sliver exactly in the periods where a small group most needs reading,
and a quiet month drew a *small* bar, which reads like a good one. It also spent
the vertical axis answering a programme question ("how many did we test") that
belongs to a different reader than the clinical one ("how are they doing").

Making every column equal fixed that and broke the opposite thing: volume
disappeared. **Each scaling hides precisely what the other shows**, which is the
argument for drawing both rather than choosing:

- a toggle — *Athletes tested* / *Band mix %*
- rotating every 10s until the reader clicks, then held. Content that keeps
  moving under somebody who has already chosen is the failure mode of every
  rotating panel
- the rotation announces itself and the toggle is the stop (WCAG 2.2.2), and it
  does not run at all under `prefers-reduced-motion`
- the headcount stays on the x-axis in BOTH views, because it is exactly what the
  share view cannot encode

### 38c. The score line had no axis

This was the original fault, and splitting the line into its own strip was the
wrong fix for it — it repaired the scale and threw away the comparison.

The line had been overlaid on the count axis, padded by 60%, with unlabelled
gridlines and its range never printed. Its slope was therefore an artefact of a
scale the reader could not see, which is the one thing a trend line must never
be. Nothing on the chart could be read without hovering, which is why it carried
a three-line footnote.

Both series now share one plot with **two labelled axes** — columns left, score
right, the right axis inked in the line's own navy so two identical-looking axes
do not leave the reader guessing which series reads which. Gridlines come from a
round-number step rather than `max/4` (33 athletes over four gives ticks at
8.25). The zoom is declared, as `DotPlot` already declares its own. The footnote
dropped to one line, which is the real measure of the change: the chart says what
it is instead of being explained.

### What it cost to get here

Three redesigns in one day, two of them wrong, and the corrections came from JC
rather than from the tests — every version passed. A chart's defects are
properties of the rendered page, the same lesson as §30.

Two tests were also found **passing by accident**: one asserted the string
`periodchart-score`, which is a prefix of `periodchart-scoredot`, so it held
whether or not an axis was ever labelled; another asserted a score value that the
SVG's own `aria-label` also contained. Both now assert the markup they mean.
Every guard was mutation-tested — restoring height-as-count, removing the
gridlines, `max/4` ticks, deleting the rotation notice, dropping the headcount,
removing the right axis, unwiring the change chart.

### Also on 2026-08-25

- **A prescription row halved by a page break.** HoloMotion's text layer emits a
  row's numeric cells BEFORE the tail of a name that wrapped across a page, so
  one row in 48 lost three words from its name (dropping the side it applies to)
  and the stranded `-2` suffix became the next row's number. Fixed by anchoring
  the row number to a whitespace boundary and appending text bounded by two rows
  to the preceding name — that fragment can only be the cell it follows.
  Strictness here means not LOSING printed text as much as not inventing it.
- **Lateral symmetry had been dropping Lower Limbs for every athlete.** The
  region list was retyped during the §33 extraction with `lower` for
  `lowerLimbs`. Silent by construction: `symmetryFindings` omits a region with no
  symmetry score, so a mistyped key is indistinguishable from a region the
  screening never captured. Four of the five call sites are in `pdfDraw`, so the
  printed table lost the row too — the extraction existed so the screen and the
  report could not name different sides, and they did not: they agreed, and both
  omitted the region that matters most in most sports. Three copies of that list
  existed; `symmetry.js` now owns it. `tests/symmetry.test.js` is new and pins
  the KEYS against the extraction schema, because the values were never wrong.
- **The API root returns a service descriptor** instead of `Cannot GET /`. It
  deliberately does not report health — `/api/health` earns that by running
  `SELECT 1`.
- **Git deploys work again**, with the trap that comes with them: reconnecting
  the repository re-registers the webhook AND silently resets Production Branch
  to the repo default, which here is the pre-MySQL `main`. See `docs/DEPLOY.md`.


## 39. A cleanup pass, and what measuring first protected (2026-08-25)

JC: *"optimize the code, the website css, the layout, the code comments to clear
up space."*

§31 and §37 had both already looked, so the honest expectation was that little
would be found. That held — but the search was worth running, because two of the
four findings were defects rather than fat, and one of them was mine from the
same morning.

### 39a. The CSS scan is mostly false positives, again

509 class selectors are defined; 51 are never written literally in the source.
Deleting those 51 would have broken thirteen features. All but two families are
composed at runtime — `bodymap-region--${tier}`, `risk-hero--${band}`,
`pdf-status--${state}` and so on — which is exactly the trap §37 recorded when an
automated pass nearly deleted live Module 1 styling.

Verifying each prefix against the source left **two** genuine finds:

- `.bodymap-muscle--{weak,tight,both}` — three rules nothing has ever used. The
  body map paints flags through `.bodymap-region*`; the string `bodymap-muscle`
  appears nowhere in the app.
- `.chart-hostable` — named in a CSS comment as though it were a rule. It has
  never been defined. The comment was the bug, not a missing rule.

**The lesson is the ratio, not the rules.** 51 flagged, 2 real. An automated CSS
scan on a codebase with dynamic class names is a list of suspects, never a list
of deletions.

### 39b. Two things this morning's chart work left behind

- `.slope-throughput` was orphaned when the change chart moved beneath the
  columns instead of sitting over throughput rows (§38a).
- Its test assertion, `expect(html).not.toContain('slope-throughput')`, had
  become **unfailable**: the class no longer exists anywhere, so nothing could
  make it appear. It now asserts the property it stood for — that a two-period
  selection draws no rows — which a mutation can still break.

That is the third assertion this week found passing for the wrong reason. The
pattern is always the same: a test that names a *string* rather than a
*behaviour* survives the change that made it meaningless.

### 39c. A layout defect, six hours old

`.periodchart-xaxis` reserved a 38px gutter on BOTH sides so each period label
sits under its own column. The left gutter matches the count axis, the right one
matches the score axis — but the score axis is conditional, and the gutter was
not. With no line to draw, every label sat 38px away from the column it names.

Invisible to all 136 tests, because it is a property of the rendered page rather
than of any value — the same class of defect as §30 and §38. Now a modifier
class, guarded by a test, confirmed by mutation.

### 39d. What was measured and found clean

Recorded because "we checked" is worth as much as "we fixed":

| checked | result |
|---|---|
| backend exported symbols | 232, **0** referenced only at their own definition |
| font-size literals bypassing the scale | 3, and all three are correct |
| border-radius literals in new CSS | 2, moved onto `--r-xs` |

The three surviving font-size literals are not drift. `html { font-size: 15px }`
is the root the entire rem scale is built on and must stay a literal. `.ring-value`
and `.ring-total` are SVG `<text>` inside a `viewBox`, so their units are user
units, not CSS pixels — a rem token there would scale against the wrong thing.
§29 collapsed 31 literals to 7 tokens and these three are the correct remainder.

---

## 40. The column and the segments inside it counted different things (2026-08-25)

Found by rendering the chart against payloads pulled from the PRODUCTION API
rather than test fixtures — the substance of a click-through, since no browser
automation is installed and adding it is a stack change.

The column height was the ATHLETE count. The bands stacked inside it were
counted per SCREENING. They agree only when nobody is screened twice inside one
bucket:

| grain | column said | segments summed to |
|---|---|---|
| Monthly (Jun) | 33 athletes | 33 |
| Quarterly (Q2) | 34 athletes | **42** |
| Yearly (2026) | 56 athletes | **74** |

Monthly agreed by luck, which is why it survived review: the seeded calendar
rarely re-screens anybody inside one month.

### Why per-athlete wins, and it is not a matter of taste

The decisive argument is internal. AIRMS already has a canonical meaning for
"band": `latestScreeningsByAthlete()`, used by the cohort scorer, the admin
distribution and the viva dossier, whose headline is **38 green / 9 amber /
9 red**. The yearly column drew **53 / 11 / 10** for the same population in the
same year. Two admin screens, one squad, two answers — and the one nobody quotes
was the one being charted.

The external literature says the same thing for the same reason. Clinical
reporting uses **patient-level rather than encounter-level denominators**
precisely because an encounter denominator counts the frequently-seen twice;
prevalence estimates shift by more than 20% on that choice alone
([Denominators Matter, PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6659575/)).
Our own gap was +24% at quarter and +32% at year.

### Is the HoloMotion report compatible with counting this way?

The objection deserves stating: HoloMotion issues one report per session, so a
quarter containing two sessions genuinely holds two assessments, and collapsing
them discards one.

It resolves. The band is not HoloMotion's — it is AIRMS's cohort-normed
escalation count, and "which band is this athlete in" is a claim about the
ATHLETE, not about a document. Every report carries a timestamp, so "their most
recent assessment inside this period" is always well defined, and a historical
period still reflects what was true then rather than what is true now. Nothing
in the source PDF resists it, and nothing is lost: the screening count survives
as `tests`, which is what Programme Activity plots.

### What was built

`bucketByPeriod` now returns TWO tallies and the difference is documented at the
point of divergence:

- `bands` — one per SCREENING. `seasonality()` ranks quarters by the share of
  flagged screenings, which is a statement about throughput; changing it would
  have moved a second feature to fix a first.
- `athleteBands` — one per ATHLETE, from their latest screening in that period.
  The only tally that sums to `athletes`, and therefore the only one that may be
  drawn inside a column whose height is the athlete count.

The chart, its in-slice counts and the legend row beneath it all read
`athleteBands`; the frontend falls back to `bands` if an older API response
lacks the field, so a stale deploy degrades rather than crashes.

### One definition of counting a band

The two tallies differ only in what they are handed — every screening, or one row
per athlete — so the counting itself is written once as `tallyBands`, and
`seasonality()` was migrated onto it as well. It had grown its own copy. Three
places applying `effectiveBand` by hand is three places for the clinical override
to be dropped, which is the failure `utils/bands.js` exists to prevent; a
mutation replacing `effectiveBand(r)` with `r.overallBand` in the shared helper
fails two tests, where before it would have had to be made three times.

Deliberately NOT done: fusing the three passes over `rows` into one. There are 74
screenings. §31's rule stands — measure before optimising, and three named loops
read better than one that does everything.

**Verified on the hosted database**: every bucket at every grain now satisfies
`sum(athleteBands) === athletes`, and the yearly column reads 38 / 9 / 9 —
identical to the dossier headline it used to contradict. Three mutations run:
counting every screening, keeping the earliest rather than the latest, and
making `bands` per-athlete too (which breaks seasonality's denominator). Each
caught.

---

## 41. Where the code lives (2026-08-26)

A structural review rather than a hunt for dead code. What was checked and found
sound, because "we looked" is worth recording:

| checked | result |
|---|---|
| frontend modules never imported | 0 of 80 |
| npm dependencies never referenced | 0 (4 frontend, 16 backend) |
| utils claiming purity that touch the DB | 0 — the one flagged case scopes its claim to a single function, correctly |
| logic living in route files | none; the module-level helpers there are data-fetching and route plumbing, which is what a route file is for |

The one real finding was **private reimplementations of things that already have
a canonical home** — the pattern this codebase has now hit five times (band
labels, risk indicators, symmetry regions, the region list, and here).

- `ScreeningPreview` carried its own `riskBand` with the thresholds INLINED
  (`v > 25`, `v > 15`) and its own colour table. That is the same value shown
  twice in one workflow: the operator checks a report in the preview, commits
  it, and sees it again on the panel — from two definitions nothing kept in
  step. `BAND_META`, `INSTRUMENT_BANDS` and `riskBand` now live in
  `lib/screeningAlerts.ts` beside the thresholds they read, and both consumers
  import them. Proven by mutation: changing `HIGH_THRESHOLD` in the lib now
  moves the preview, which it could not before.
- `ScreeningHistory` formatted dates as `toISOString().slice(0, 10)`. Wrong
  twice, on the one screen where it matters most: day-only, when the shared
  `fmtScreeningDate` goes to the minute precisely because **two screenings can
  share a day**; and in UTC, so a late-evening local assessment displayed as the
  following day.
- `DataBackupCard` read `localStorage.getItem('airms_token')` directly. A rename
  in `lib/auth.ts` would have left the backup export silently unauthenticated.

Three helper names still appear in more than one file and are correct: they are
local aliases of a canonical import (`const tier = tierMeta`), not second
implementations.

### Deliberately dead, and it must stay that way

A dead-code scan flags four things that are retained on purpose, so they are
listed here rather than rediscovered every audit: `lib/risk.ts` (the composite
model — no live callers since ACWR left the dashboards, locked and citable),
`WorkloadChart.tsx` and `AcwrGauge` (the ACWR rebuild path),
`archive/excel-upload/`, and `airms-prototype/`.

---

*Last updated: 2026-08-26 - **41** added: a structural review. 0 unimported modules of 80, 0 unused dependencies, 0 false purity claims, no logic stranded in route files - and one real finding, three private reimplementations of things that already had a canonical home, including an import preview that banded risk against its own inlined thresholds and a screening history that printed day-only UTC dates on the one screen where two screenings can share a day. Previous: 2026-08-25 (bands) - **40** added: the Direction of travel column counted ATHLETES while the bands stacked inside it counted SCREENINGS, so the yearly column drew 53/11/10 where every other surface in AIRMS says 38/9/9 for the same squad. Fixed by counting each athlete once per period from their latest screening there - the patient-level denominator clinical reporting uses for exactly this reason - while leaving the per-screening tally for seasonality, which legitimately needs it. Found by rendering the chart against production payloads rather than fixtures. Previous: 2026-08-25 (cleanup) - **39** added: a cleanup pass that mostly confirmed there is nothing to clean - 51 CSS classes flagged as unused, 49 of them composed at runtime, and 0 unused backend exports of 232 - but which found two real defects instead of fat: a test assertion that had become unfailable because the class it named no longer exists, and an x-axis gutter reserved unconditionally for a conditional axis, so every period label sat 38px from its own column whenever there was no score line. Both were six hours old. Previous: 2026-08-25 - **38** added: the Direction of travel card rendered FOUR different graphics depending on how many periods the active filter produced, and the fix took three attempts - two of which JC rejected on sight, because a chart's defects are properties of the rendered page and every version passed its tests. Columns now serve every grain, with the change chart beneath rather than instead; height offers BOTH readings (headcount and band mix) on a 10s rotation that stops the moment the reader chooses, because each scaling hides exactly what the other shows; and the score line is back over the columns with a labelled right-hand axis, the original fault having been the missing axis rather than the shared plot. Two tests were found passing by accident. Also: a prescription row halved by a page break, and lateral symmetry that had been silently dropping Lower Limbs for every athlete on screen and on paper alike. Previous: 2026-08-20 - **37** added: a whole-project audit for dead code, responsive defects and useless content, whose main finding is that there is almost nothing left to cut - 0 unused dependencies, 0 orphaned backend files, 8 dead CSS rules of 479. Five automated findings were FALSE and are recorded as such, including one that would have deleted live Module 1 styling. The one real content defect: the dashboard and the holistic PDF drew the same two panels under different names - and the first fix was one surface short, reconciling the screen with the report while the user manual went on using the old names. Putting the manual into PAGE order then found two more: the trend strip drawn on every load was undocumented, and one manual heading named a panel that exists nowhere on screen (it is four tables inside a focus-conditional one). Previous: 2026-08-19 (deploy) - **36** added: the schedule left the web process. `npm run mail:tick` runs one pass and exits for an OS scheduler to drive (a Windows task script, a cron line, MAIL_SCHEDULER=off), sharing ONE `tick()` with the interval. Making two tickers normal exposed that "safe to run twice" was asserted and false - the marker is written after the send, so both processes send - now enforced by a compare-and-swap lock, proven with six simultaneous ticks. Two bugs were written while writing that lock, both invisible to a passing race test: a release that never matched (JSON column) and a bare catch that disguised a broken INSERT as permanent contention. Previous: 2026-08-19 (mail) - **35** added: every scheduled email worked and none could be OBSERVED. A failed send reached only console.error on a host designed to run unattended, so the outcome of the last attempt is now persisted and shown in red when it failed; "send now" was added because the existing control waits an hour, and it skips the DUE check only - never the institution's on/off switch; audited as `mail.send` rather than `settings.update`, because it is the one control there that puts athlete data in an inbox. Two accounts with deliverable inboxes were added (not swapped) so the executive digest copy and the coach's sport slice can be seen ARRIVING. Verified against a real send and a real failure, and by mutation. Previous: 2026-08-19 (last) - **34d** added: the §34b Total Score derivation was missing from the seeder's OTHER screening producer, so 18 prior snapshots nudged Total Score while copying ROM, stability and symmetry unchanged - arithmetic the instrument cannot produce (residual 2.94 vs 0.27 on the latest rows). Fixed by nudging the components instead, which leaves the trend identical; the existing rows were patched in place rather than reseeded, because a reseed would have cost the pin and the audit trail again. Seeding more repeats to make the detectable-change threshold compute was deliberately refused. Found while measuring the numbers for the new FYP II viva dossier. Previous: 2026-08-19 (later still) - **34** added: min_cohort_n stays at 5 because raising it trades sampling variance for systematic bias (the ladder's next rung compares women against men), and the seeder now DERIVES Total Score from the subitem table as the instrument does - residual fell from 9.9 to 0.94 against a documented <=1.2, and the predicted collinearity duly appeared (totalScore x rom 0.05 -> 0.70). Includes a mistake worth recording: `require()` on seeder.js reseeds the database, because the module executes on import. Previous: 2026-08-19 (later) - **33** added: a sports-medicine review of all five role dashboards. Green stopped being "Safe" (a screen that cannot predict injury cannot certify its absence, and green is where false reassurance lands) - which exposed that green was missing from the single band map entirely, so two files had grown private copies; the screening's AGE and recall state now appear on the hero, classified by one extracted rule the recall email also reads; small cohorts declare themselves (49 of 58 athletes are scored against fewer than 11 peers); asymmetry became a percentage where it is a threshold, deliberately not where it is z-scored; one review finding was WRONG and is kept visible with the correction. Previous: 2026-08-19 - **32** added: the norm floors stay off (excluding low scores from a norm computed on those very scores is selection on the dependent variable - it biases the mean up, shrinks the SD and over-flags everyone left in), and the norms in force are now a named, PINNED set, verified by recomputing while pinned with 50 of 50 cohorts holding. Previous: 2026-08-18 (later) - **31** added: an optimisation pass that measured first and found no performance problem to fix (no N+1, indexes present, 62 athletes and 77 screenings), then fixed the real one - a single clinical decision, the seven shown indicators and the LDH exclusion that rides with them, hand-maintained in eight places whose comments pointed at each other; now one definition per package, pinned by tests, verified byte-identical output. Plus the auth branding panel that was four copies of the institute's address, extracted and proven pixel-identical. Previous: 2026-08-18 - **30** added: six reports were printed and read as documents, finding three defects no unit test could see - a change chart whose longest bar was a sub-threshold move labelled "steady" (the dead band is now drawn, and bars inside it are outlined rather than filled), a fixed-width value column that overprinted the row beneath it, and a team report that described the squad's body twice in words and drew it never (the squad body map, fed the same means as the heatmap beside it). Previous: 2026-08-16 - **29** added: the interface was put on one type, radius and spacing scale - 31 font-size literals and 11 radii collapsed to 7 and 4 tokens, and the 160 inline font sizes in the markup that had been bypassing the stylesheet entirely; nine dead rule blocks removed; and a note on the grouped-selector regex that deleted a live responsive rule in the process. Previous: 2026-08-12 - **27** and **28** added: the improving/steady/declining dead band is now a DERIVED minimal detectable change (typical error from repeat screenings) that declines and says so when the data cannot support one, plus rescreen recall, per-athlete trend sparklines and percentile framing; and the app gained a narrow layout at all, the bulk of the sideways scroll tracing to `min-width:auto` on one flex column. Previous: 2026-08-11 (really final) — **§26** added: two periods draw a CHANGE CHART, one diverging bar per metric on a shared DELTA axis (this shipped first as a slopegraph and was scrapped the same day: a shared VALUE scale across non-commensurable metrics collapsed the lines into overlapping pixels) — which is how "ROM fell 5.2 while stability rose 2.6" became visible at all) and one period shows the finer buckets it is composed of instead of a number and an apology. Previous: 2026-08-11 (final) — **§25** added: three new graphics on Screening Analytics — a cohort-level squad body map reusing the licensed figure, a risk-vs-movement scatter with median-split quadrants (which finds 13 athletes who move well AND score risky, invisible to every averaged panel), and an indicator distribution histogram. Previous: 2026-08-11 (last of the day) — **§24** added: the period chart now draws a CONTINUOUS calendar axis (an unscreened period is the finding, not an absence), renders a single period as a summary rather than a lone bar, and labels each grain with how many periods it would draw so quarterly/yearly announce their own thinness before being clicked. Previous: 2026-08-11 (later again) — **§23** added: the admin dashboard now charts the 25-cell subitem table as a matrix and, for the first time anywhere in AIRMS, surfaces LEFT–RIGHT asymmetry — the only bilateral data the report carries, previously collapsed three different ways. Counts rather than mean gaps, because the means are flat and the counts are not. Previous: 2026-08-11 (later still) — **§22** added: cohort norms can now be PINNED, not merely saved — a pinned version is held against imports, reports its own drift from what the data would say, and cannot be deleted or restored over while in force; a NOT NULL settings column that would have made release impossible was found and fixed by live verification. Previous: 2026-08-11 (later same day) — **§21** added: the hero now shows HoloMotion's printed Total Score with a signed per-component cohort comparison and a two-sided reason list, the derived 0-100 indicator having been the thing nobody could explain; the below-mean escalation became a -0.5 SD cutoff rather than a sign test; one shared indicator payload. Previous: 2026-08-11 — **§20j** added: the shared dashboard components now take `historical` (so the history views stop speaking in the present tense) and the risk hero takes `audience` — the latter fixing a live bug in which the medical and coach dashboards addressed the clinician as the at-risk athlete. Previous: 2026-08-10 (later same day) — **§20g–i** added: the digest attaches the holistic report by sharing its code rather than rebuilding it (fetch/draw extracted, verified byte-identical), per-user email opt-out under the institution switch, and seasonality that declines to name a season below two years of data. **§20f** revised — the 14 remaining inline band-precedence reads were migrated after all. Earlier same day: **§20** added: accountability (audit trail that copies the actor, fire-and-forget writes), immediate norm eligibility with one-time disclosure, deep muscles marked rather than drawn, alerts grouped per recipient, the monthly digest's marker-not-cron design, and one band vocabulary in `utils/bands.js`. Previous: 2026-08-06 (later same day) — **§19** added: one status palette across CSS, inline styles, Chart.js and the PDF reports. An audit found the PDF had a second band palette (and disagreed with its own tier colours), the radar's threshold red was a non-theme-aware literal, the 60/75/85 tier was defined five times with two different words for its lowest band, and eight CSS-variable fallbacks still carried the retired PDF palette. Earlier same day: **§4a** added: the body map's Muscle Flags mode now draws HoloMotion's 22 individual muscles by re-slicing the same MIT-licensed geometry (16 recovered from existing sub-paths, 6 deep ones as measured insets, selection by geometry not index, test-guarded); supersedes the aggregation half of §4 while leaving the asset and its attribution locked. Previous: 2026-08-03 — §18 on-device name redaction before vision extraction (Tesseract-located, page-1-only, fail-closed; verified against both HoloMotion layouts). Previous: 2026-07-20 — Activity Tracking (the FYP I Module 1) fully removed at JC's request; §1, §2, §3, §10 and §16 annotated to mark their decisions as locked-but-dormant (no live caller) rather than actively running. The six-module set was restructured the same day to fill the gap this left — see `MASTER_CLARIFICATIONS.md §4` for the current numbering. Previous: 2026-07-19 (§16 gains the per-indicator escalation — threshold + peer-outlier, z ≥ 1.5, admin toggle, persisted factors), 2026-07-18 (§17 coach one-sport + athlete detail view + event disciplines), 2026-07-13 (§16 FYP II cohort-normed overall indicator + ACWR demotion), 2026-07-06 (§15 dashboard-embedded screening), 2026-06-28 (§13–14).*

## 42. The account lifecycle, and two ways an institution locks itself out (2026-09-01)

Adding `admin` and `executive` to the Personnel page was a two-line change to a
`<select>`. Everything that broke around it was code written when there were
only ever two roles, and none of it announced itself.

**The endpoint had accepted four roles for weeks; the form offered two.**
`INVITABLE_ROLES` in `routes/users.js` has listed `medical, coach, admin,
executive` since it was written, but the page had its own narrowed
`type Role = 'coach' | 'medical'`. So Dr Thung — who *is* the administrator —
could not create a colleague or an executive at all without somebody editing the
database. Nothing failed; the roles were simply absent from a dropdown.

**Three controls assumed a binary.** The submit button read "Create medical
staff" while Administrator was selected. The "Full clinical access" box was the
*else* branch of "is this a coach?", so it promised clinical access to an
executive — the role defined by writing nothing. And the Active/Inactive badge
was **dead**: `PATCH /users/:id` returned early for anything that was not
medical or coach, so `isActive` never ran. An executive who left ISN could not
be switched off.

All three were found by rendering the page and looking at it, not by reading the
diff. The diff was correct; the page was wrong.

### The two guards

Deactivation is the one action here an institution cannot undo through its own
interface — the way back is the database. Two guards:

* **You cannot deactivate your own account.** Verified live: 409.
* **The last active administrator cannot be switched off.**

The second is **unreachable today**, and is kept anyway. An actor must be active
(the auth middleware re-reads the row on every request) and must be an admin, so
if the target is the last active admin then the target *is* the actor, whom the
self-check has already refused. It stays because the two protect different
things: one says you may not remove your own access, the other that the
institution must keep an administrator — and only the second still holds if a
later route lets anything other than the owner switch an admin off. The route
comment and the test both say this, rather than implying a live path. That
distinction matters here: `winAnsiSafe` once shipped defined, exported,
unit-tested and never called (§30f), and the lesson was that a test passing
tells you nothing about whether the code runs.

### Deactivation is immediate

`middleware/auth.js` loads the user row on every request and rejects an inactive
one, so switching an account off ends its session on the next click rather than
when the 7-day token expires. This was already true; it was not written down,
and it is the property an administrator needs when somebody leaves.

### Least privilege you can see

The role picker now lists what the chosen role can and cannot reach, updating as
it is chosen, with the administrator option marked. `admin` sits directly under
`medical` in the list and the mistake between them is silent — one of the two
can create accounts and move the cohort norms. Least privilege only means
something if the person granting it can see what they are granting.

The restrictions read "Cannot …" in words. The `+` / `–` markers are `::before`
pseudo-elements and the colour is decorative, so a screen reader heard a
restriction as a capability — the same WCAG 1.4.1 rule the band vocabulary
follows (§33).

### The pin

`tests/accountLifecycle.test.js` pins the two packages' role lists to each
other, in the direction that fails silently: a role the endpoint accepts but the
form does not offer is uncreatable with no error anywhere. The reverse crashes
loudly (`ROLE_INFO[role]` undefined), so it needs no guard. Mutation-tested —
removing the executive option, and adding a role to the backend alone, each fail
it. This is the same remedy as §31, for the same reason: a comment pointing at
the other file documents the hazard without preventing it.

---

## 43. What a scoped role may LEARN, which is not what it may call (2026-09-02)

`rbac()` answers "may you call this". It says nothing about what comes back, or
about what a refusal itself tells you. Auditing the four non-admin roles by
calling every endpoint as each of them (46 at the time) - rather than by reading the guards -
found the role model sound and two disclosures underneath it.

**The role model itself held.** Every write is refused for coach, executive and
athlete (21 write probes, all 403). `executive` has no write reach anywhere,
which is the property that names it. Coach is refused every athlete outside
their sport across detail, history, individual PDF and team PDF; athlete is
refused every record but their own. Each of the three medical capabilities has a
matching `requiredPermission` on both the page and the route, so a revoked one
hides the nav entry, blocks the page and 403s the API — no dead controls, and
`/admin/thresholds` correctly withholds pin/restore/delete from medical and says
so in its own copy.

### A refusal is an answer

A coach could tell a real IC number from an invented one:

```
/athletes/030109371036          (real, other sport)  -> 403
/athletes/000000000000          (not real)           -> 404
```

`isForeignAthleteRequest` already reasons about exactly this and refuses
**before** the lookup, because "a 404 for an unknown id and a 403 for a known one
would tell an athlete probing IC numbers which ones are on the roster". The
coach's scope compares `sport`, so it *cannot* run before the row is loaded —
and every route that loaded first answered 404 for a stranger and 403 for a
foreigner. The care taken for one scoped role was structurally unavailable to
the other.

`notFoundStatusFor(user)` returns 403 for coach and athlete and 404 for everyone
else, so a missing row and a forbidden one are one answer. Three sites use it:
`/athletes/:id`, `/screening-reports/individual/:id.pdf`, `/screenings/:id/full`.
It fails **closed** on a missing user. This matters because the IC encodes date
of birth, birth state and sex — the stated reason `/teammates` withholds it — so
confirming one is on the ISN roster discloses something real.

A bare 404 elsewhere in those files is correct and deliberately left: nothing
`PATCH /:id/injury` looks up is scoped, because the route is medical-only.

### Granting by omission

`serializeAthlete` and `serializeAthleteList` build their result by spreading the
row, so every column on the model shipped to every role that could read one.
That put `injuryNote`, `injuryBy` and `injuryAt` — the clinician's free-text
working record — on coach and executive payloads. Nothing renders them outside
the medical dashboard and the admin cohort-members panel, and the seed holds
zero injured athletes, so it was invisible and would have appeared the first
time a clinician used the flag.

Both serialisers now take a `viewer` and strip those three unless the caller is
`medical` or `admin`. **`isInjured` deliberately stays for everyone** — it is a
roster fact a coach needs and the institution's coverage figures rest on, and
stripping it would be the opposite mistake.

The structural half matters more than the field: an allow-by-omission serialiser
means the *next* column added to `Athlete` ships to every role automatically.
`users.js` already does the opposite, with an explicit `attributes:` list and a
comment about this exact property. `viewer` is optional in the signature and the
omitted case **withholds**, so a call site that forgets to say who is asking
under-discloses rather than over-discloses.

### Why the tests read the route source

`tests/athleteDisclosure.test.js` is 20 cases, and the last four read
`routes/*.js` as text. The predicates are pure, so they pass whether or not
anything calls them — the `winAnsiSafe` failure, and the one that left
`isForeignAthleteRequest` correct and unreachable for weeks. All seven guards
were mutation-tested: un-scoping the coach, failing open on a missing user,
adding `executive` to the note allow-list, dropping either strip, reverting the
route to a bare 404, and dropping `req.user` from a serialiser call each fail
between 1 and 5 cases. Re-probed live afterwards: all eight enumeration probes
uniformly 403, and the roster field diff shows medical retaining exactly the
three fields executive lost.

### Left alone, on purpose

`medical` cannot reach Screening Analytics (`/athletes/analytics/screening`,
403). Consistent with the sidebar and deliberate — those two endpoints are
institutional oversight — but Screening Analytics is squad *shape*, which is
arguably more a physiologist's tool than an administrator's. Recorded here
because it is a judgement worth defending rather than a gap to close quietly.

`coachSport` is on neither `/auth/login` nor `/auth/me`, and that is harmless:
the coach pages read their sport from `/coach/readiness` and handle the null case
explicitly, and `SessionUser` does not declare the field, so nothing can reach
for it.

---

## 44. The defect class, swept deliberately (2026-09-02)

Nearly every real defect in AIRMS has been the same shape — *a wrong answer that
looks like a right one* — and after the fourth in a fortnight it was worth
hunting rather than stumbling over. [`docs/SILENT_FAILURES.md`](SILENT_FAILURES.md)
names the six sub-patterns, the hypotheses that sweep for each, and the standing
guards. This section records what the first sweep changed.

**Five fixes.** Three CSS custom properties were used and defined nowhere, which
does not warn or throw — the declaration is invalid at computed-value time and
the property silently falls back. `--primary` on `.bm-card-item:focus-visible`
computed `outline: none`, and because that rule is *more specific* than the
global `button:focus-visible` gold ring it removed the keyboard focus indicator
from six body-map rows; measured in Chrome, `outlineStyle: "none"` there against
`solid 2px rgb(245,197,24)` on every other button. `--text-primary` left the
active muscle inheriting its parent's `stroke`; `--bg-secondary` left the audit
page's JSON block with no panel.

`getSettings()` caught its own database error and returned `[]`, so every caller
received a complete, plausible settings object assembled from DEFAULTS. The
dangerous key is `pinned_norm_version_id`: unset, **a pinned norm silently
releases** and those athletes are scored against live norms rather than the
approved snapshot — different clinical numbers, nothing on screen. The catch was
incidental to the file's creation, not a diagnosed need, and `getSettings` is not
called at boot, so it now throws. If that table cannot be read the database is
down and the rest of the request is about to fail regardless.

The coach's readiness tiles summed to **88%**. Three band tiles were denominated
over the whole squad while two of sixteen athletes had no screening at all, so
they appeared in no tile and no bar segment and the stacked bar stopped short of
its track — reading as a rendering artefact rather than as two missing people.
The card immediately beneath already used the right denominator ("10 of 14
*screened* athletes"). Percentages are now over `coverage.scored`, and the
unscreened are stated in their own line: a band is a claim about a screening, so
an athlete without one is not "not cleared", they are unknown, and what they need
is a first assessment rather than a review.

`serializeGeneric`, `serializeMany` and `withStringId` had zero callers anywhere
including the tests, under a header comment asserting "every route emits its rows
through one of these helpers". Removed, and the header corrected — a comment
asserting a convention nothing follows is worse than no comment, because the next
person extends the dead branch.

**Four hypotheses came back clean**, which is recorded rather than discarded so
the next sweep does not re-tread them: no aggregation util produces `NaN` or
`Infinity` on empty or degenerate input (20 cases; `!st.sd` guards every z-score
site and `compositeZ` guards the empty case), all 16 nav links resolve, no
`x || fallback` swallows a legitimate zero, and the cross-package vocabularies
have not drifted.

**The new guard is `frontend/src/lib/cssTokens.test.ts`**, which asserts every
`var(--x)` used without a fallback is defined, and reports `token used at
file:line`. It guards a class rather than an instance — this is the third time an
undefined token has shipped. It carries a corpus assertion so that neutering the
file walker cannot make it pass vacuously, and it was mutation-tested by
reintroducing `--text-primary`.

---

## 45. The three sweeps that were left open (2026-09-02)

§44 named three areas as unswept rather than implying they were clean. These are
their results. Two produced real defects; both were latent, and one is aimed
squarely at the stakeholder demo.

### The calendar a screening belongs to

`periodKeyOf()` bucketed with `getUTC*()`; `fmtScreeningDate()` rendered with
`toLocaleString(undefined, …)`, the viewer's zone. Hosted, the API runs in UTC
and a clinician's browser runs in MYT, so a screening between 00:00 and 07:59
local sits on the previous UTC day — and across a month end the trend chart drew
it in one column while the row beneath carried a date in the next month.
Seasonality is where that matters most (§24).

Both packages now name one `INSTITUTION_TZ = 'Asia/Kuala_Lumpur'`. A screening
belongs to the day it happened at ISN, and a coach opening the dashboard abroad
should read what their colleague in Bukit Jalil reads. Verified before shipping
that re-bucketing all 74 rows in that zone moves none of them at any grain — a
fix for data not yet collected, not a restatement of published numbers. One
existing assertion legitimately changed: `2026-03-31T23:59:59Z` is Q2 at ISN,
and the test now says which calendar it is asserting.

### A duplicate commit was counted as a retest

The screening commit was an unconditional `INSERT` and `(athlete_id,
assessed_at)` is not a unique index, so the same report committed twice appended
an identical row — which `consecutivePairs()` then paired as a retest with a
difference of zero on every score.

Two such commits take the engine from 18 pairs (declining, dead band 2, labelled
an assumption) to 20 pairs and a **derived** dead band of 5.7–11.5. That is the
failure `reliability.js` exists to prevent, reached by inflating the numerator
rather than lowering the floor — the direction nobody was guarding. And it is the
expected path, not an edge case: the demo hands the same three reports to two
people.

Fixed at both layers. The commit is idempotent on `(athleteId, assessedAt)`,
matching the intent already stated for the muscle-flag and event replaces; and
`consecutivePairs` collapses readings sharing an instant, because two rows at the
same moment are not a retest whatever produced them. Verified by driving the live
endpoint — same payload twice gives one row, a later session still appends.

A unique index would additionally close the TOCTOU window between the `findOne`
and the `create`. It needs an `ALTER TABLE` on two databases and the realistic
case is two people minutes apart; recorded in `SILENT_FAILURES.md` rather than
forced through during demo preparation.

### The documents

The viva dossier and `MODULES_STATUS.md` were already correct.
`PROJECT_GUIDE.md` carried the same stale "19 pairs", and `JC_CHECKLIST.md`
claimed 19 of 62 athletes carry an active injury — describing the `Injury` model
deleted on 2026-08-02, where the surviving flag is set on **none** of them.
Marked superseded in the file's own convention, since the entry records
something that was once true.

### On the guards themselves

A mutation run caught a test of mine that was not doing its job: asserting the
`Screening.update` call *exists* passes when it sits inside `if (false)`. The
assertion now pins the branch. The mutation harness had the matching flaw — it
counted any non-zero exit as "caught", so a test file that failed to **parse**
scored as a pass; it now requires the suite to have actually run. Both are the
same shape as the defects being hunted, which is the argument for mutation
testing rather than a reason to distrust it.

---

## 46. Closing the last two, and the index that had to wait (2026-09-02)

§45 left three things open. All are now closed.

### One recompute at a time, across processes

`postImport.js` serialised recomputes **within** a process with an `inFlight`
promise. §36 made a second process normal, and the hosted API can run several
instances. Rebuilding rewrites `cohort_thresholds` while rescoring reads them
back, so two overlapping passes can publish an indicator assembled from part of
one norm set and part of another.

Ten call sites ran that sequence directly. They now go through one
`utils/recompute.js` taking the same cross-process lock as the scheduled mail —
a function rather than a lock repeated ten times, because ten call sites is how
`riskIndicators` came to live in eight places (§31) and a recompute that forgets
the lock looks exactly like one that takes it.

The two entry points differ on purpose. `recomputeAll()` **queues** for the lock
and **throws** on timeout: every caller reports a count to somebody watching a
screen, and returning zeros would say "recomputed nothing" where the truth is
"did not recompute". `tryRecomputeAll()` yields immediately for background work,
and the import queue **re-queues its batch** — the winning pass refreshes the
norms institution-wide but knows nothing about this batch's alerts, so dropping
it would mean a flagged athlete silently never gets emailed.

Verified against the real database: six simultaneous attempts gave one run and
five refusals at max concurrency 1; six queueing attempts gave six runs, still
at concurrency 1; no lock row survived.

### The unique index, applied

`(athlete_id, assessed_at)` is now UNIQUE. The application check added in §45
handles the real case — two operators minutes apart — but its `findOne` and
`create` are separate statements, so simultaneous commits can both find nothing
and both insert. Only the engine closes that. Confirmed to reject a duplicate,
to allow multiple **undated** screenings (MySQL treats NULLs as distinct, which
is wanted: an undated row matches nothing so it always inserts), and to allow a
genuinely later session.

**The hosted database still needs it.** `.env` here points at localhost and
there are no Aiven credentials on this machine, so the statement and its
duplicate pre-check are recorded in `CLAUDE.md` gotcha 3 rather than run. The
seeder needs no change: the existing 74 rows came from it and contain zero
duplicates, which is the evidence — reseeding to prove it would have destroyed
the pinned norm version, exactly as it did once before (§32).

### The report figures had drifted

The ERD and FDD are figures in a graded document that no test reads.

`erd-corrected.html` (Fig 4.9) said **eight tables**; there are nine.
`audit_logs` has existed since 2026-08-10 and had never reached it. It is drawn
with **no relationship line**, deliberately: there is no foreign key to `users`
because the actor's name and role are copied onto the row, and a trail that
re-reads its actor through a join changes when somebody is renamed or deleted.

`fdd-updated.html` (Fig 4.1) was missing two Module 5 leaves — UC-54 *View
Activity Log* and UC-55 *Generate Programme Activity Report*, both already in
`REPORT_TABLE_4-1.md`, the authority for Chapter 4. 46 leaves became 48.

Both were caught by **rendering the page and looking at it**, and the habit paid
immediately: the first ERD edit fixed the footer to "Nine tables" and left the
*subtitle* saying eight. Reading the diff would not have found that.

`panel_slides.html` and `risk-algebra-slide.html` are ACWR-era FYP I artefacts
and are left alone — `REPORT_EDIT_PACK.md` already records what is stale in
them, and rewriting frozen history is not correcting a current figure.

---

## 47. The use-case diagrams, reconciled against Chapter 4 (2026-09-02)

The last figures nobody had checked. `REPORT_TABLE_4-1.md` holds 60 use cases and
is the authority for Chapter 4; diffing the diagrams against it by label found
**seven** use cases present in the table and in no diagram — UC-48/49/50
(invitation onboarding and notification preferences) missing from the General
Module diagram, and UC-51/52/53/56 (norm pinning, scheduled mail, forcing a mail
run, prescription extraction) missing from the data-management one. Every one is
a feature added after its diagram was drawn.

`uc-general` was also missing the **Executive actor** entirely, though UC-49 and
UC-50 both name it and the role has existed since 2026-08-08. Its caption still
said "all four roles" and described personnel management as "creating a coach or
medical account", both superseded by §42.

The activity diagram was invalidated by *this session's own work*: it said the
commit "appends immutable screening snapshot", which stopped being true when the
commit became idempotent (§45). It now says the snapshot is keyed on
(athlete, assessed-at) and that a re-import updates rather than duplicates. A
figure can be made stale by the commit that fixes the code — an argument for
reconciling the two together rather than leaving the diagram for later.

All corrected, re-diffed to zero unmatched, and rendered and read.

**Two notes worth keeping.** The first attempt at the data-management fix
anchored on the string `"divider"`, which also appears in that file's header
prose, so it shifted Module 3 along with Module 4 — and *still rendered
plausibly*, as a taller box with its contents sitting lower. Only comparing the
coordinates against their expected values caught it, which is the same lesson as
everything else in `SILENT_FAILURES.md`.

And an inconsistency **inside** the authority is left for JC rather than
patched: UC-1 to UC-4 list four actors and omit Executive, while UC-49 and UC-50
include it. An executive must log in to activate their account, so the omission
reads as an oversight — but `REPORT_TABLE_4-1.md` is the authority, and editing
an authority to agree with a diagram is the wrong direction of travel.

---

## 48. What a failure says, and what a parameter is allowed to be (2026-09-02)

Three hardening fixes and one retraction.

### One place decides what a failed request reveals

49 route handlers ended `catch (err) { res.status(500).json({ message: err.message }) }`,
which hands the driver's own words to whoever asked. Measured against the running
server: `?from=not-a-date` answered *"Incorrect DATETIME value: 'Invalid date'"*,
and `?gender[$ne]=Male` answered *"Invalid value { '$ne': 'Male' }"*. Neither
matters alone. Together they confirm the engine, the ORM, and that a parameter
reached a query unexamined; a unique constraint would have volunteered its index
name.

`utils/httpError.js` decides once, and the rule is about **intent, not status**:
a 4xx keeps its message because a 4xx is a statement about the request and was
shaped deliberately; anything marked `expose` keeps its message, for operational
failures that are genuinely the caller's business; everything else is our fault,
so the caller gets one generic sentence and the server gets the real error with
the route that produced it.

The opposite mistake would have been worse, and this project has made it before:
a blanket "something went wrong" would also have swallowed *"Could not render any
pages from the PDF"* — which is precisely what the operator uploading it needs to
read. Those three extraction errors and the two vision-provider failures are
marked exposable for that reason.

### A query parameter is a string, or it is a 400

Express turns `?sport[]=x` into an array and `?sport[$ne]=y` into an object, and
both reached Sequelize unexamined. The array form quietly produced an
**undocumented multi-select** — 28 rows from a filter nobody designed, tested or
described in Chapter 4. The object form was refused by Sequelize (so: no operator
injection) but reported as a *server* fault. `utils/queryParams.js` asserts the
shape and answers 400, which is the truthful status.

Separately, `Op.like` was interpolating the raw search term, so `%` matched the
entire roster and `_` matched any character. A correctness bug rather than a
security one, and invisible: more rows than expected reads as a generous search.

### The retraction: there was already a rate limiter

I reported "no login rate limiting — 25 wrong passwords in 5.6s, no lockout" and
built a per-account throttle for it. The finding was wrong and the fix was worse.

`server.js` already mounts `express-rate-limit` across `/api/auth`: 30 failed
attempts per 15 minutes per IP, `skipSuccessfulRequests: true`, commented with
the reasoning that a demo signs in and out repeatedly and successfully and must
never be throttled. (That option was **removed on 2026-09-11** — it un-counts
from a post-response hook a serverless host never runs, so the deployed limiter
was counting successes. The policy is unchanged; a successful sign-in now
forgives the failures before it, awaited inside the request. See
`SILENT_FAILURES.md` 3r. The account below is left as it was written.) **My probe made 25 attempts against a limit of 30** — it was
incapable of producing a positive result, and I read its silence as a finding.

The throttle I wrote then demonstrated the hazard it was supposed to avoid: its
first version locked an address for fifteen minutes after five failures, and the
probe proving it worked locked the demo administrator out of their own account —
the denial-of-service lever NIST SP 800-63B §5.2.2 warns about, met head-on. It
was reverted in full, because a second limiter with a different threshold and a
different message is precisely the drift §31 and §42 exist to prevent.

Two real limitations of the existing limiter are recorded rather than fixed: the
default store is in-memory, so several instances keep several counters; and it is
keyed by IP, so it does not bound guesses against one account from many
addresses. Both want a shared store; neither justifies a second control days
before a stakeholder demo.

---

## 49. Optimisation: one duplicated constant, and a lot of measurement (2026-09-02)

Asked to optimise, the honest first step was to find out whether anything was
slow. Mostly it is not, and the numbers are recorded here so the question does
not have to be re-opened — and so "did you consider performance?" has an answer
better than an opinion.

### What was actually wrong: a constant written three times

`SMALL_COHORT = 10` — the peer count below which a cohort caveats itself — was
declared in the risk badge, in the individual PDF route, and in the measurement
script. Each carried a comment naming the others, which is the §31 pattern:
a comment documents the hazard without preventing it. One of those comments had
already drifted into a **falsehood**, claiming the value was "read from the
component rather than retyped" in a file that retyped it.

There is now one backend definition in `utils/cohorts.js`, imported by both
backend callers. The frontend keeps its own because there is no shared types
package, and `cohorts.test.js` pins the two — mutation-tested by drifting each
side and by making the report restate it. `median()` was likewise
re-implemented in the measurement script and now comes from
`screeningPeriods.js`: a script that computes its own median will eventually
report a number the screens do not, which is precisely what it exists to detect.

### What was measured and left alone

| | |
|---|---|
| Queries per endpoint | **2–9, independent of roster size.** No N+1 anywhere — the batching helpers do their job |
| Endpoint latency | 3–75 ms (heaviest: holistic PDF at 75 ms) |
| Payloads | 12–79 KB (heaviest: `/cohorts`, which carries both pinned and fresh stats by design) |
| `latestScreeningsByAthlete()` | 3 ms at 62 athletes; ~90 ms extrapolated to a 30× roster |
| Frontend build | Succeeds, 29 static pages, 87.4 KB shared, heaviest route 136 KB |

`latestScreeningsByAthlete()` does load every athlete and every screening to
compute peer means for a cohort of five to ten, which is wasteful by
construction. It is left alone deliberately: 3 ms now and ~90 ms at thirty times
ISN's current roster is not a problem, and it sits on the clinical path that
produces the per-cell peer means built on JC's explicit instruction. Rewriting a
working clinical query on a speculative scaling argument, days before a
stakeholder demo, would be the wrong trade. The measurement is here so a future
decision starts from numbers.

`AcwrGauge.tsx` and `WorkloadChart.tsx` have no importer. They are the
documented ACWR rebuild path and are **kept**; Next tree-shakes them, so they
cost nothing in the bundle. Six test suites construct their own source-reading
scaffolding, and that is left too — boilerplate is not a duplicated *fact*, and
this codebase's real hazard is semantic duplication, not repeated `path.join`.

---

## 50. The recall list names people, and the dashboards open on the two scores (2026-09-04)

Four requests from JC. Three shipped; the fourth is a discussion opened rather
than a change made.

### A count is a finding; a name is an action

Programme Activity reported that six athletes had never been screened, and did
not say who. `rescreenRecall` had carried a per-athlete array all along, but with
only the `athleteId` on it — which is the IC number, and nobody reads an IC
number as a person. The roster query behind it selected `athleteId` alone, so
adding `name` to the row without widening that query would have produced `null`
on every line: present, plausible, useless.

Both the report and the dashboard now carry **Athletes needing a screening** — a
named checklist, never-screened first, because those need a first assessment
rather than a recall. That is the same distinction the counts already drew; it
just had nowhere to land. The PDF draws tick boxes, since it is used on paper.

### People screened, not screenings run

The period buckets already carried both `tests` and distinct `athletes`, and the
throughput chart already drew the second as a darker inner column — but printed
only the first as a number, so the people figure was visible and unlabelled. The
report now prints a per-period table of people, screenings and retests.

**On the dashboard the fix was smaller than it first looked, and the first
attempt was wrong.** A new "People screened over time" card was added, and the
table directly beneath it already had an `Athletes` column carrying exactly those
numbers. That is a second definition of one fact — this codebase's signature
defect — introduced while fixing a request about clarity. The new card was
removed and the existing columns renamed to **Screenings** and **People
screened**, which is what the request actually needed: the figure was there and
unreadable, not missing.

### The two scores lead every dashboard

`HeadlineScores` puts HoloMotion's Total Score and Exercise Risks at the top of
the admin, medical and coach dashboards. The admin page previously opened on a
per-region Focus card, so the two figures a clinician can check against the
printed report in their hand sat several scrolls down under a heading about
something else. §21 had already decided Total Score is the headline *because* it
is the verifiable one; this is the layout catching up with the reasoning.

One component, not three copies — three dashboards rendering "the same" pair from
three implementations is how the band vocabulary came to say "Safe" on two
screens and something else on a third (§33). The card states that the two point
in opposite directions (higher is better; lower is better), because printing 74.9
beside 16.4 without saying so invites reading them the same way. Both averages
are taken over **screened** athletes only, since an athlete with no screening has
no score and counting them as zero would drag both toward a number nobody
measured — the §44 denominator rule, applied on the way in.

### Permissions: the picture before the change

JC asked to rediscuss what an administrator grants. The answer is
[`docs/PERMISSIONS.md`](PERMISSIONS.md), which changes nothing: a measured table
of what all five roles actually reach, produced by calling every endpoint rather
than by reading these documents, plus four decisions worth taking deliberately —
medical reaching every athlete in the institute, executive reaching named
athletes rather than only aggregates, per-account capabilities existing for
medical alone, and those three capabilities being coarse. Each is defensible as
it stands, which is why none was changed on my own judgement.

---

## 51. Reading is an act (2026-09-04)

Four permission questions were left open in §50 for JC to decide. Asked to argue
them out and act, I did — two produced changes, two did not, and the two that
did turned out to be the same decision seen from opposite ends.

### The question underneath all four

*Should medical staff be scoped by sport, the way a coach is?*

The case for scoping is least privilege: a physiotherapist who only ever works
with swimmers can read every badminton athlete's clinical record. The case
against is that clinical cover is not organised by sport — whoever is on duty may
be asked about anybody, and an athlete arriving at a clinician who cannot see
their history is a worse failure than a colleague reading one they did not need.

The second argument wins, but **only if the reading is accountable** — and it was
not. The trail logged report *downloads*, for the explicit reason that "for a
read-only role reading is the only auditable act". Opening the same athlete's
full record on screen left no trace whatsoever. A clinician could read every
record in the institute invisibly, while downloading one PDF was permanent.

So the answer "accountability rather than restriction" was being given for a
system that did not have the accountability. `GET /athletes/:id` now writes an
**`athlete.view`** row.

Three properties, each deliberate. It is written after every permission check, so
a **refused** request logs nothing — a trail recording reads that never happened
is worse than none. An athlete opening their **own** record is skipped: that is
not an access anybody needs to review, and logging it would bury the ones that
are. And it is counted as a **read** in the staff rollup, because summing views
with changes would let an account that only ever looked outrank the clinicians
doing the work — the same reasoning that separated downloads originally.

### The same decision, from the other end

`executive` reached every athlete's raw record and screening history. No
executive screen ever called those endpoints; it was reach nobody used.

They are now refused. The individual **report** stays open, because following a
figure down to the case genuinely is oversight — and that is the point rather
than a concession. The PDF download is audited; the JSON endpoint was not.
Funnelling an executive through the logged door means oversight of the
institution is itself visible.

`athlete` remains on every one of those `rbac()` lists and must: the self-scope
check lives inside the handler, and a list that omitted athlete would leave it
correct and unreachable — exactly how `isForeignAthleteRequest` sat dead for
weeks.

### The two that did not change

Per-account capabilities stay medical-only. Coach and executive are each narrow
enough that there is nothing meaningful to tune, and a permission surface nobody
has asked for is complexity that must then be tested, explained and kept correct.
**The capability model exists where capabilities vary.**

The three medical capabilities stay coarse. The tempting fourth switch was "read
but not export" — but exports were already audited and views now are too, so the
distinction that switch would have drawn is drawn in the trail instead.

### Verification

Five mutations, all caught: un-auditing the view, logging refused and self views,
demoting `athlete.view` from a read to a change, readmitting executive, and
dropping athlete from an rbac list. The live matrix confirms executive refused on
all three record endpoints and still reaching the analytics, the activity log and
all three reports. A probe of the audit itself confirmed a clinician's view is
recorded with actor and sport, a self-view is not, and a refused view is not.

One test of mine was wrong first time and a failure caught it: it anchored on
`const isSelf`, which also appears in `/teammates`, so it inspected the wrong
function — the same ambiguous-anchor mistake that once shifted half an SVG.

---

## 52. Optimising for maintenance: the check that finds the next one (2026-09-04)

Asked to optimise the whole codebase for maintainability, the first job was
deciding what NOT to do. Performance was already measured and is not the problem
(§49: 2–9 queries per endpoint regardless of roster size, 3–75 ms, healthy
bundles). The largest files are `pdfDraw.js` at 1,575 lines and `Charts.tsx` at
1,135 — both cohesive toolkits, both heavily tested, and splitting either days
before a stakeholder demo would trade real risk for a feeling of tidiness.

So the question became: where does this codebase actually cost maintenance? The
answer is written all over its own history. There is **no shared types package**,
so every fact that must agree across the frontend/backend boundary agrees by
discipline. That has failed repeatedly and identically — `BAND_LABEL` (§33),
`INVITABLE_ROLES` (§42), `SMALL_COHORT` (§49) — and each time the remedy was a
new pin in whichever file the fault surfaced in.

Measured: **nine** names are declared in both packages. Five were pinned. Four
were not — `BANDS`, `GENDERS`, `RISK_AXIS_MAX` and `AGE_GROUPS` — and three of
those four carried a comment *pointing at the other file*, which is the §31
pattern: documents the hazard, prevents nothing. `AGE_GROUPS` even said
"Boundaries and labels MUST match backend/src/utils/cohortFocus.js".

### Why a tenth pin was not the answer

Writing four more assertions would have closed four instances of a class that has
now recurred four times. The useful change is the part that has been missing
every time: **nothing noticed when a new shared fact appeared.**

`crossPackage.test.js` therefore does two things. It pins the four unpinned facts
— with `AGE_GROUPS` comparing only the shared tail, since the frontend carries an
extra "All ages" entry that is a filter option rather than a band. And it
**enumerates** the SCREAMING_CASE constants declared in each package, intersects
them, and fails if any shared name is neither pinned here, nor listed as pinned
elsewhere (naming the file, which is itself asserted to exist and to contain the
name), nor explicitly recorded as a coincidental collision with a reason.

Adding a constant to both packages tomorrow now forces a choice: pin it, or write
down why it does not need pinning. That is the maintenance property worth having.

### Verified by breaking it

Five mutations, all caught: reversing the band order, offering a gender the
database enum rejects, scaling the risk axis differently on screen, drifting an
age boundary — and, the one that matters, **adding a new constant to both
packages with no pin**, which nothing in the repository would previously have
noticed.

The literal reader was wrong first time and the suite caught it: it required a
newline before the closing bracket, so every single-line literal like
`const GENDERS = ['Male', 'Female'];` returned a fragment that failed to parse. A
reader that quietly returns the wrong span is precisely the defect this file
exists to catch, so it is now bracket-counted rather than regex-matched.

---

## 53. One source for the shared facts, generated rather than imported (2026-09-04)

JC asked for a real shared types package. I argued for deferring it until after
the demo; he reaffirmed, so it was built. He was right to, and the reason is in
§53.4 — it found a live defect on its first run that four rounds of hand-written
pinning had walked past.

### 53.1 Why not a workspace, which is the textbook answer

The obvious implementation is an npm workspace at the repository root that both
packages import. It cannot be used here, and the reason is deployment rather
than taste.

Vercel builds `airms-api` with Root Directory `backend` and `airms-web` with
Root Directory `frontend`. Each build sees only its own subtree. A package at
the repository root is in **neither build context**: it would resolve locally,
pass every test on this machine, and fail on deploy — taking the live instance
down in the week the stakeholder demo runs on it.

That is not hypothetical. `DEPLOY.md` records four platform faults that all
present as the same opaque `FUNCTION_INVOCATION_FAILED`, and one of them —
`mysql2` traced out of the bundle — is exactly this shape: a dependency plainly
present in the repository and absent from what actually ran.

So the constraint is fixed and the design has to fit it: **the two packages must
stay self-contained.**

### 53.2 What was built

`shared/facts.js` at the repository root is the single source. `npm run
sync:shared` generates two committed files from it:

    shared/facts.js  --->  backend/src/shared/facts.js       (CommonJS)
                     \-->  frontend/src/lib/shared/facts.ts  (TypeScript, typed)

Each package imports its own copy. Nothing at build or run time reaches outside
its Root Directory, so the deployment is untouched.

**Confirmed against the hosted instance** (commit `b5527c4`, 2026-09-04). A
local green suite cannot establish that a deploy is safe, and protecting the
deploy is the entire reason for this design, so it was checked rather than
assumed:

- **The frontend build that is being served is the new one.** Established by a
  string that differs precisely between the two versions — the served bundle
  carries `" — clinician override by "` and does NOT carry the old
  `"Clinician override by"` or the colour-word map `{green:"Green",…}`. The
  probe was itself checked against a fixture containing both old markers, so
  "absent" is evidence rather than a grep that matches nothing. An earlier
  attempt to read the Next `buildId` returned empty on every poll and was a
  probe fault (the value is backslash-escaped inside the RSC payload), not a
  finding — the same trap §44 records.
- **The API boots**, which is the check that matters for the enum change: the
  models are defined with `DataTypes.ENUM(...GENDERS)` and friends, so a bad
  import would be a dead function, not a wrong value. Login succeeds and the
  roster returns 62 athletes whose genders are exactly `Male` / `Female` and
  whose programmes are exactly `PODIUM` / `PELAPIS` / `OTHERS`.
- **The shared lists drive real responses.** The focus breakdown slices by
  `['Male','Female']`, `['PODIUM','PELAPIS','OTHERS']` and the four age-band
  labels, in the shared order; all three period grains return; and the band
  distribution comes back keyed `green` / `amber` / `red` at 38/9/9, the
  measured split.

A clean local `next build` (29 pages) was run before pushing, with the dev
server stopped first — see gotcha 8, where building over a running dev server
breaks both.

Twelve facts moved in: `INSTITUTION_TZ`, `BANDS`, `BAND_RANK`, `BAND_LABEL`,
`GENDERS`, `PROGRAMMES`, `AGE_GROUPS`, `GRAINS`, `RISK_AXIS_MAX`,
`EXCLUDED_RISK_KEYS`, `RISK_INDICATORS` and `SMALL_COHORT`.

`BAND_RANK` is **derived** from the order of `BANDS` rather than restated. It is
the one value here that could be written backwards and still look right, and a
hand-written rank map is how "worse than" silently inverts.

### 53.3 What deliberately did NOT move

Facts, not presentation. The indicator list is a fact — its keys, their order,
their body region, HoloMotion's own printed wording, and which key is excluded.
The wording each package puts on its own screens is not: the backend labels an
indicator `Joint Pain` and the frontend labels it `Joint pain`, and the frontend
additionally needs a terser `axisLabel` for a chart axis. Those differ on
purpose, and unifying them would be erasing a difference rather than removing a
duplication.

So each package composes the shared list with its own wording, and **throws at
require time if a shared indicator has no local label**. An indicator added to
`shared/facts.js` without a label would otherwise render as `undefined` on a
clinical report and in an email subject line. A dead process is the correct
outcome; the error names the key and the file to fix.

`AGE_GROUPS` shows the same line drawn the other way. The shared list holds the
four age BANDS the report prints; `CohortFilters` prepends its own `All ages`
entry, because that is a filter option and not a band.

### 53.4 What it found

The guard that replaced the old literal comparisons asks a different question:
*is one of these names re-typed in a file that has never heard of the shared
source?* On its first run it named `ScreeningHistory.tsx`, which carried a
**fourth** band vocabulary — green as `Green`, amber as `Amber`, red as `Red` —
and a private `BAND_BADGE` beside it.

That is §33 walking back in through a side door. A bare colour word says nothing
clinical, and "Green" on an athlete's screening history reads as *you are fine*,
which is precisely the reassurance a screening test cannot give. Every unit test
passed over it, because the wording was internally consistent within that one
file. Four previous rounds of hand-written pins had not found it either — each
pin was written after a drift was discovered, and could only ever cover the
drift that had already been discovered.

It now renders `BAND_SHORT` with `BAND_LABEL` as the accessible name, and
`npm run e2e` asserts in the browser that no dashboard names a band by colour
alone. That check was confirmed by restoring the colour words and watching it
fail — on `/athlete/dashboard` specifically, which is the only route in the
check that mounts `ScreeningHistory` unconditionally.

### 53.5 The hazard this trades for, and what covers it

Generating into committed files buys deployment safety at the cost of exactly
one new failure mode: **somebody edits `shared/facts.js` and forgets to run
`npm run sync:shared`**, so the packages quietly disagree — which is the whole
class of defect the change was made to remove.

Both packages therefore regenerate in memory and fail if what is committed
disagrees, and **each checks BOTH files**, because a developer working on the
frontend runs the frontend suite and a stale copy in either package is the same
bug. Editing a generated file by hand fails the same way.

The generated values are also checked against the SOURCE — a renderer that
dropped an escape would produce a file that is perfectly in sync and carries the
wrong values — and the facts are checked against their own invariants: age bands
with no gap and no overlap, no duplicate indicator keys, LDH absent from the
shown list, and every string restricted to characters pdfkit can actually print
(§30f: an en-dash typed into a label measures zero width and prints as mojibake
in three documents, silently).

Thirteen mutations were run and all thirteen were caught: source edited without
syncing, a generated file hand-edited, only one package synced, a private
literal returning to `overallIndicator.js`, the colour words returning to
`ScreeningHistory.tsx`, a missing label in either package, an en-dash in a
label, a gap in the age bands, LDH added to the shown indicators, and a new
shared constant appearing in both packages unaccounted for.

Two of those thirteen initially reported as misses. They were not: the module
refuses to load, so the suite correctly never runs, and the harness's "did the
suite run" check — added earlier precisely so a parse failure could not count as
a catch — produced a false negative in the opposite direction. Those two cases
now assert the diagnostic MESSAGE instead, so a plain syntax error in the same
file still cannot pass.

### 53.6 The schema reads the same lists

The strongest version of this is that the database columns are now defined from
it: `Athlete.gender`, `Athlete.program` and both `Screening` band columns take
their enum values from `shared/facts.js`, and the import validator checks
against the same arrays it will insert into. A filter offering a value the
column rejects returns nothing and looks like an empty cohort — loud at the
bottom of the stack, silent at the top, which is this project's signature shape.

### 53.7 What `crossPackage.test.js` is for now

The per-fact comparisons it used to make would now be asserting that a file
equals itself, so they are gone. What survives is the half that was always the
valuable one: it enumerates every SCREAMING_CASE name declared in both packages
and demands an answer for each — generated from the single source, pinned in a
named test, or explained as a collision. The recurring problem was never a
missing assertion. It was that nobody noticed a new shared fact had appeared.

`BAND_LABEL` is the one live collision, and it is recorded as one: the shared
`BAND_LABEL` is the green/amber/red clinical wording, while
`lib/screeningAlerts.ts` exports its own for the ok/watch/high risk-strip bands,
which is a different axis entirely.

### 53.8 What this does NOT solve

The facts agree by construction; the LOGIC that reads them still does not. Both
packages compute a band, and nothing here makes those two computations the same
— only the vocabulary they express the answer in. That is the right boundary for
a generator (values are trivially portable, behaviour is not), but it should be
stated rather than left for somebody to assume.

---

## 54. Seventeen coercions, three contracts, and the zero that isn't a blank (2026-09-04)

Found by asking the §53 question — *what else is written out more than once?* —
rather than by a bug report. The answer was `num()`, the helper that turns a
stored value into a number, and it existed **seventeen times**.

MySQL DECIMAL columns arrive as strings (`'72.50'`), JSON columns carry whatever
the extractor wrote, and either can be null, so nearly every module doing
arithmetic on a screening needed one. Repetition alone would be untidy. The
problem is that they did not agree:

| input | 10 files | bodymap / pdfDraw / symmetry | screenings.js | reliability / ScreeningHistory |
|---|---|---|---|---|
| `''` | `null` | **`0`** | **`0`** | `null` |
| `null` | `null` | `null` | **`0`** | `null` |
| `'abc'` | `null` | `null` | **`NaN`** | `null` |
| `'Infinity'` | `Infinity` | `Infinity` | `Infinity` | `null` |

### 54.1 Why a zero is worse than a blank

The divergence matters because **a missing reading that becomes 0 is not a
blank — it is a number, and it gets drawn.**

- On a printed exercise-risk gauge, 0 is the best possible score. An absent
  reading renders as *no risk found*.
- On lateral symmetry, 0 is *perfectly balanced*.
- On a movement score, 0 is the worst possible result.
- On the body map, 0 paints the region at one extreme of the scale.

Three of those four surfaces are in `pdfDraw.js` and `symmetry.js` — the printed
report, which is the copy that gets filed and the copy a clinician holds while
checking a line. None of it looks like an error. It looks like a finding.

`NaN` is worse still, and `screenings.js` produced it for any non-numeric
string: `NaN < 15` is `false`, so a threshold check silently passes, the bar
draws at zero width, and `JSON.stringify` turns it into `null` on the way out so
the frontend never sees what happened either.

### 54.2 One rule, resolving every divergence the same way

`backend/src/utils/num.js` and `frontend/src/lib/num.ts` now hold `toNum`, and
the rule is: **an unknown value stays unknown.** Null, undefined, empty or blank
string, a non-number type, and anything not finite all give `null`, so a caller
has to decide what to draw for "we do not have this" instead of being handed a
plausible zero.

Non-finite is included deliberately — ten copies returned `Infinity` unchanged,
which draws off the end of any axis it reaches; the two that already used
`Number.isFinite` were right.

`numOr(v, fallback)` covers the few places that genuinely need a number. It is
named so the fabrication is **visible at the call site**: `numOr(v, 0)` says a
zero may be invented here, which a bare `num(v)` did not.

### 54.3 The one that was allowed to keep differing

`GET /screenings/:id/full` reshapes a Screening into the athlete payload the
dashboard components take, and that type is all-numeric — so a null genuinely
has to become a number there. It now calls `numOr(v, 0)` explicitly.

Behaviour unchanged, intent now stated. This is §53's rule applied again: *if a
value must differ locally, give it a different NAME.* An accidental divergence
became a deliberate one, and the next reader can see which it is.

### 54.4 The test found a fabricated zero in the fix itself

`num.test.ts` runs one table through **both** packages' implementations, since
`toNum` is behaviour rather than a fact and so is deliberately not generated
from `shared/facts.js` (§53.8).

On its first run it failed on `[]`. `Number([])` is `0`, so the first version of
`toNum` — which only guarded null, undefined and blank strings — turned an empty
array into a score of zero: exactly the defect the function was written to
remove, reintroduced inside the removal. Both implementations now reject any
type that is not `number`, `string` or `bigint` rather than coercing it, because
JS invents zeros from `[]`, `null` and `false` alike.

Six mutations, all caught: either package dropping the empty-string guard,
either dropping the type guard, `Number.isFinite` weakened to `Number.isNaN`,
and `numOr` swallowing a real `0` as though it were missing.

### 54.5 What it did not change

Nothing on the seeded data moves: all five PDFs render, 63/63 browser checks
pass, and the access matrix is unchanged. That is expected — DECIMAL columns
return `null` or a numeric string, never `''`, so the divergent branch is
reachable mainly from the **vision extractor**, whose output is a model's JSON
and can carry anything. The fix is for data not yet collected, like §45's
timezone fix before it, and it is worth having for the same reason: the failure
it prevents is one nobody would see.

### 54.6 Confirmed on the hosted instance

Deploy `c6c8c3e`, 2026-09-04. `num()` feeds every score on every surface, so
"nothing moved" had to be checked rather than asserted.

Establishing that the new build was actually being served took two attempts, and
the first was wrong in the way this document keeps recording. A probe for
`bigint` — a token that appears in `toNum`'s new type guard — reported the new
build live on its first poll, which was too fast to be true. It was a **false
positive**: `bigint` also occurs in the vendor chunks, so the probe could not
have produced a negative. The sound discriminator is the **chunk hash filenames**,
compared against a set captured from the previous deploy: they are content
addressed, so they change if and only if the bundle did.

With that settled: all five PDFs render (`%PDF-` magic on each), the analytics
endpoint returns 56 scatter points with **none missing a score**, and the band
distribution is 38/9/9 — unchanged, which is the expected result and the one
worth confirming.

---

## 55. Compacting CLAUDE.md: what the measurement actually said (2026-09-04)

Attempted on request, and reported here mainly so nobody spends the effort twice
on the assumption that there is a lot of fat to cut.

`CLAUDE.md` is loaded into context every session, so its size is a real running
cost: 744 lines, 12,520 words, 86 KB, of which the single "Architecture
overview" section is 42 KB — half the file.

Seven of the largest bullets were rewritten, cutting the historical narrative
and the measurements (both of which this document already holds in full) and
keeping the rule, the file locations and the section pointer. The result:

**86,185 → 83,417 chars, a 3.2% reduction across the seven biggest bullets.**

Extrapolated across the remaining ~35 bullets that is roughly 12–15%, for a
large amount of careful prose surgery on the one file whose job is preventing
regressions. That is a poor trade, and the reason is worth stating: **the bulk
of CLAUDE.md is not padding.** Nearly every long bullet exists because something
broke, and the sentence that looks redundant is usually the one naming the
failure mode. Compressing it does not remove words so much as remove the reason
a rule exists, which is what makes the rule survivable.

The compaction that *was* worth doing is the kind in §53 and §54: not shorter
prose, but fewer definitions. Twelve facts and one coercion helper moved from
seventeen scattered copies to one source each, which shrinks the thing a reader
has to hold in their head rather than the thing they have to scroll past.

**How the seven rewrites were checked.** All 55 directive sentences ("do not",
"never", "must", "stays", "is not negotiable") were extracted before the edit
and matched against the file after. Fifty-four survived verbatim. The one that
did not was a *rationale* clause, not a rule — the explanation of why read-only
roles would otherwise never appear in the audit trail, which the rewrite states
more briefly; the rule it justifies (reads are logged, and counted apart from
changes) is intact. That check is the reason this was safe to do at all, and any
future attempt should start by rerunning it.

---

## 56. Three medians, and a map that reads itself (2026-09-04)

Two pieces of the same request: make the code simpler, and make the system
legible to whoever maintains it next.

### 56.1 The median that moved a quadrant boundary

Sweeping for the §54 shape again — *what else is one concept written more than
once?* — turned up `median`. Three implementations, and they disagreed on the
even case:

| set | `screeningPeriods.js`, `scheduler.js` | `Charts.tsx` |
|---|---|---|
| `[70, 75]` | **73** (rounded) | **72.5** |
| `[71, 72]` | **72** | **71.5** |

The backend copies rounded; the chart's did not. That matters because **the
risk-vs-movement scatter splits its quadrants on the median** (§25), so an
athlete sitting between 72.5 and 73 was drawn in a different quadrant depending
on which implementation produced the boundary. The docs had already recorded the
symptom — "15 to 17 do, depending on how ties on the median are counted" — for
weeks, without anybody connecting it to a cause.

One `median` now, in `utils/num.js` / `lib/num.ts` beside `toNum`, and it is
**exact**. Rounding moved to the two call sites that want a whole number of
days, which is where somebody can see it — the same reasoning as `numOr`.

**No published figure moved, and that was checked rather than assumed.** The
retest interval is 35 days with min = max = 35, so every implementation agrees
on it. The recall median was recomputed against the live database both ways: 58
either way, because the new code is `Math.round(median(ages))` and the old was
`Math.round` of the same average — the arithmetic relocated, not changed.

`mean` came along for the ride, with one deliberate property: **unreadable
values are dropped, not counted as zero.** A zero in the set drags the average
down and looks like a reading.

Nine mutations, all caught, including the two that matter most — either package
re-introducing the rounding, and `median` forgetting to sort.

**`pct` was left alone**, deliberately. It appears in ten files and looked like
the same duplication; reading them showed ten *different* local things — a
fraction, a percentage, a clamp to an axis. They are correctly named locally,
and unifying them would have invented a shared concept that does not exist. The
check was worth running to find that out.

### 56.2 docs/SYSTEM_MAP.md — every attribute, read from the code

`cd backend; npm run map`. One document listing what the system *is*: **9
models with all 138 columns** (types, nullability and enum VALUES), **59
endpoints** with their `rbac` allow-list and permission gate, **25 pages** with
their `allowedRoles`, every institution setting and its default, every audited
action, every shared fact, every environment variable the backend reads, and
every npm script.

Generated, not written, and the reason is the one this project keeps relearning:
a hand-maintained inventory is wrong the first time somebody adds a column, and
*slightly* wrong is worse than absent — you trust it, and it lies about the one
row you did not check. Models are introspected; routes, pages and settings are
parsed from source. It needs **no database**, so it runs on a clean clone.

It is deliberately only the *what*. The why is this file; the measured figures
are `npm run measure:facts`, which needs the database and changes with it; the
access model argued in prose is `PERMISSIONS.md`.

### 56.3 The generator's own first draft was quietly wrong

Worth recording, because it is this document's whole thesis in one example.

The first route parser matched middleware with `[^)]*?`, which cannot span
`rbac('medical', 'admin')`. It found **15 of 59 endpoints** — and rendered a
clean, plausible, well-formatted table of those fifteen. Nothing in the output
suggested anything was missing. The only reason it was caught is that 15 looked
too low against a number I already knew.

So the freshness test does not stop at "the committed file matches the
generator". Each section is checked against an **independent count of the thing
it describes**: endpoints against a raw count of `router.<verb>(` across the
route files, models and columns against the introspected models, pages against
a filesystem walk. Every row must also name at least one role, since a row whose
`rbac` failed to parse renders an empty cell that reads as *unrestricted*.

That last test was itself wrong first: it asserted the enum values appeared as
`PODIUM | PELAPIS | OTHERS`, which fails against a CORRECT document, because
pipes inside a markdown table cell must be escaped or they split the row. It now
asserts the escaped form — matching the bare one would have passed against a
broken table and failed against a good one.

---

## 57. What escaped the last sweep, and two mistakes made fixing it (2026-09-04)

The §54/§56 sweeps searched for `num` and `median` **by name**. This one
enumerated every function and const defined in more than one non-test file, and
asked of each whether it is one concept or several. Fourteen names; most were
the deliberate per-package pairs. Three were not.

### 57.1 `numOrNull` — the same defect, spelled differently

`indicatorPayload.js` and `BodyMap.tsx` each carried a `numOrNull`:

| input | `indicatorPayload.js` | `BodyMap.tsx` | `toNum` |
|---|---|---|---|
| `''` | **`0`** | **`0`** | `null` |
| `'abc'` | **`NaN`** | `null` | `null` |
| `'Infinity'` | **`Infinity`** | **`Infinity`** | `null` |

This is §54 exactly, and §54 did not find it, because §54 searched for the name
`num`. Renaming a helper is all it takes to escape a name-based sweep — which is
why the guard for these asserts on **behaviour** (`toNum('')` is null) and on
the absence of the old function BODY, not on the identifier.

It matters where it sat. `indicatorPayload.js` shapes `totalScore` and
`cohortZ` — the two figures every dashboard hero leads with — so an unread total
score would have rendered as **0** on the hero, and a non-numeric one as `NaN`,
which `JSON.stringify` turns into `null` on the way out so the frontend cannot
tell what happened either. `BodyMap` paints regions, where a fabricated 0 paints
one end of the scale as though it had been measured.

### 57.2 `mean` — three copies of my own leaving-behind

§56 added `mean` to `utils/num.js` and did not remove the three local copies in
`cohortFocus.js`, `screeningPeriods.js` and `subitemAggregate.js`, which then
**shadowed** it. Each was `(vals.length ? +(…).toFixed(1) : null)` — "the mean,
to one decimal".

Split into `round(mean(vals), 1)`: one mean, which drops unreadable values
rather than counting them as zero, and the presentation choice visible at the
call site.

### 57.3 The two mistakes, which are the point of this section

**`round` was very nearly the wrong function.** The obvious body is
`Math.round(n * 10 ** dp) / (10 ** dp)`. That is *not* `toFixed(dp)`: 77.85 is
held as 77.8499…, so `toFixed(1)` gives 77.8 and multiplying first gives 77.9.
Brute-forced over 300,000 random sets, they disagreed on **1.1%** of them.

Every cohort average, period average and subitem cell on every dashboard and
printed report is rounded here. Shipping that would have moved published numbers
across the whole system with nothing to attribute the change to — the §45
class of defect, introduced by a refactor whose entire purpose was to change
nothing. `round` now uses `toFixed`, and a test runs 20,000 random values
through both to pin it.

**Unifying `loadCanvas` created a require cycle.** `pdfRender.js` and
`redactName.js` both loaded the native canvas binding, and `pdfRender` already
requires `redactName` — so pointing `redactName` at `pdfRender` made a cycle,
under which the second module receives a half-built exports object,
`loadCanvas` is `undefined`, and redaction fails with *"loadCanvas is not a
function"*, which says nothing about canvas. Caught by a Node warning on the
first `require`, not by any test.

It now lives in `utils/canvasLoader.js`, its own module for the same reason
`periodScores.js` is one. The shared message names which half of the system
stops working (screening import) and which does not, and is marked `expose` so
`httpError` keeps the sentence on a 500.

### 57.4 Proving the refactor changed nothing

An A/B against the hosted instance — still running the old code — showed the
focus breakdown identical but the period payloads **differing**. That looked
like a regression for about a minute. It was not: the counts differed
(`athleteBands` headcounts, which no arithmetic here touches), the totals
matched at 74 tests and 62 athletes, and the two databases were seeded at
different times, so screenings fall in different months. **The A/B was
contaminated by the comparison, not by the change.**

The clean test is old code versus new code against the **same** database, run
in-process with no server: all three period grains, the focus breakdown and the
subitem aggregates, 27,945 bytes of JSON, **byte-identical**.

Six mutations, all caught — including the two mistakes above, so both are now
things the suite refuses rather than things somebody has to remember.

---

## 58. The guard that was missing from the tool that guards everything (2026-09-05)

Five small jobs, done together because four of them turned out to be the same
job: **a claim that nothing recomputes**.

### 58.1 `npm run measure:facts` was broken, and it is the anti-drift tool

The §56 sweep moved `median` out of `screeningPeriods.js` into `utils/num.js`.
Fourteen call sites were updated. `scripts/measure-facts.js` was not, and kept:

```js
const { median } = require('../src/utils/screeningPeriods');
```

That line is **not a resolution error.** The module resolves, the destructure
binds `undefined`, and nothing complains until something *calls* it — at which
point the script dies with `median is not a function`, naming neither the
function that moved nor the file that lost it.

It survived 565 passing tests for a fortnight, and the reasons matter more than
the bug:

- `node --check` checks **syntax**; a dangling named import is valid syntax
- a `require()` smoke test would have loaded the module **fine**
- nothing under `scripts/` is covered by any suite

And the script it broke is the one whose entire job is to stop stale numbers
being quoted in the viva (SILENT_FAILURES H7). The guard was absent from exactly
the tool that guards everything else — and the failure was silent in the way that
matters, because *nobody runs a measurement script except when they need a
number*, which is the worst possible moment to discover it does not run.

`tests/scriptImports.test.js` now checks every `const { … } = require('./x')` in
`src/` and `scripts/` against what `x` actually exports. It works **statically**,
reading both files as text: several modules here build a Sequelize instance at
import time and `seeder.js` used to reseed the database on import (§34), so a
test that executes arbitrary modules to inspect them is a worse hazard than the
one it detects. Modules whose export shape cannot be read statically are
**skipped rather than guessed at**, and the number of pairs actually checked is
asserted against a floor — the §56.3 lesson, where the first route parser found
15 of 59 endpoints and rendered a plausible table.

Verified by reintroducing the exact bug and watching it fail with a message that
names the file, the symbol and the module.

### 58.2 A re-measurement instruction only protects what it re-measures

`VIVA_FYP2.md` §2 tells its own reader to re-measure before quoting. Four of its
rows were stale anyway:

| Row | Said | Measured 2026-09-05 |
|---|---:|---:|
| Audit rows | 11 hosted / 1 local | **324** |
| Commits | 291 | **386** |
| Backend tests | 382 (24 suites) | **572 (36)** |
| Frontend tests | 137 (8) | **261 (15)** |

The pattern is exact and worth stating plainly: **the rows `measure:facts`
covered stayed right, and the rows it did not cover drifted.** Bands, cohort
sizes, reliability pairs and the roster were all still correct, because a command
recomputed them. Audit rows, commits and test counts had no command, so they
aged into prose. An instruction to re-measure is only as good as the coverage of
the tool it points at.

`measure:facts` now prints every row of that table a database or the repository
can answer. It deliberately does **not** compute per-test totals by counting
`it(` — only a run knows how many cases a suite holds, and a plausible number
obtained by counting call sites is precisely the kind of figure this script
exists to stop anyone quoting. It declines and says how to get the real one,
which is the `reliability.js` rule applied to the tooling.

It also does not call `recomputeCohorts()` to check the pin, though that is the
directest evidence: **a measurement script must not write to the thing it is
measuring.** It reports the live rows, the snapshot they were installed from and
how many park `fresh_stats` — read-only evidence of the same property.

### 58.3 Two numbers that were internally contradictory

**CLAUDE.md** claimed the pinned baseline "snapshots all **49** cohorts … verified
by recomputing while pinned — **50 of 50** held, all 50 parked `fresh_stats`."
Both halves were true when written and they were never true together: the 50
belonged to the 2026-08-19 version, which a reseed destroyed. Re-verified:
`pinnedHeld: true`, **49 of 49**, 49 parking. A sentence that contradicts itself
in a document a panel may read is worse than a sentence that is simply out of
date, because it invites the question of which half to trust.

**Five documents** said the permission matrix came from "calling all **52**
endpoints as every role". `scripts/audit-access.js` has a `ROUTES` list with
**46** entries. Corrected everywhere. The neighbouring figure — 59 endpoints in
`SYSTEM_MAP.md` — is a *different* measurement (every route the system defines,
against the subset the access audit drives) and is correct; the two were never
in conflict, but nothing said so, which is how a panel finds a contradiction that
is not one.

### 58.4 The hero got the first test above `lib/`

`OverallRiskBadge` is the panel every role reads first, and it had no test.
Everything it *displays* was covered only by `npm run e2e`, which needs both
servers running and so cannot gate a commit — the wrong shape of coverage for
this component in particular, because several locked clinical decisions are
properties of the rendered page rather than of any function:

- a **missing** Total Score prints as a dash; a **real zero** prints as `0`
  (§54/§57 — this is the exact screen a fabricated zero would have reached, and
  it is why `??` is right here and `||` is not: swapping them passes the first
  assertion and fails the second)
- green never reads **"Safe"** (§33), and no band is named by **colour** alone
  (SILENT_FAILURES 3i)
- the compact badge differs by **glyph**, not hue — the encoding red/green
  deficiency destroys, and one a `title` tooltip rescues for neither a screen
  reader nor a touch device
- a clinician **override** beats the computed band
- a **stale** screening states its age; a **historical** one does not, because a
  past screening is settled rather than overdue
- the **staff** copy never addresses the reader as the at-risk athlete — a real
  shipped bug, in which the medical dashboard told a clinician to arrange an
  assessment with their own medical team

All **nine** mutations were caught, including the `??` → `||` swap and the
boundary flip on the small-cohort caveat.

### 58.5 The two tests that were wrong, and what they taught

Both failed on the first run, and **both were the test's fault** — worth
recording, because the reasoning in each looked sound.

**The small-cohort fixture was impossible.** It passed an empty delta list and a
rank of *12 out of 9*. The caveat renders inside the comparison table, so with no
deltas there is no table and no caveat; the assertion failed for two reasons,
neither of which was the property under test.

**The LDH assertion tested an input that cannot exist.** It handed the hero a
`cohortDelta` for `spinalDiscHerniation`, expecting the component to filter it.
But `cohortDeltas` is not the indicator list: it is built in
`overallIndicator.js` from a closed set of **six aggregate components**
(`totalScore, rom, stability, symmetry, riskGood, balance`), so an indicator
cannot appear in it at all. Asserting against an impossible payload would have
added a green tick and no coverage.

That one is left in the file **as a comment explaining why there is no test
there**, with a pointer to where the exclusion genuinely is pinned
(`riskIndicators.test.js`, `screeningAlerts.indicators.test.ts`). A test deleted
in silence teaches nobody; the next person to notice the hero "does not check for
LDH" deserves to find the reason rather than repeat the work.

### 58.6 A retired guard that was skipping quietly

`httpHardening.test.js` carries four checks on the temporary migration endpoint
removed on 2026-09-04. Three now early-return — which is the desired end state,
but **an early return is invisible in a green run**, and four quietly-skipping
tests look exactly like four passing ones.

The block now **asserts** the end state (`present: false`) rather than merely
reaching it. The other three are kept rather than deleted: they are dormant, and
they re-arm the moment the file reappears, so whoever adds it back inherits
admin-only on every verb, the shared migration util instead of inline SQL, and a
deadline. That is worth more than four fewer lines.

---

## 59. The prop whose default is the bug (2026-09-06)

`OverallRiskBadge` and `ScreeningAlertBanner` are shared by the athlete, coach
and medical pages. They were once second-person only, so the medical dashboard
told a clinician that **they** were among the athletes most in need of attention
and should arrange an assessment with their own medical team (§20j). Nobody
reported it; it reads perfectly until you notice who is holding the screen.

The `audience` prop fixed that, and moved the failure rather than removing it.
The prop **defaults to `'staff'`** — a sensible default for a component used
mostly by staff — which means **forgetting it on an athlete page reproduces the
original bug exactly**, in the one direction where the sentences still scan as
English. A default that is correct for the majority of call sites is a trap for
the minority, and the minority here is the athlete's own dashboard.

`OverallRiskBadge.test.tsx` (§58.4) pins what each *value* renders. Nothing
pinned that the pages pass the right one, and that is a different property: one
is about the component, the other about eight call sites in four files.

`frontend/src/app/pageWiring.test.ts` now reads the pages as text and requires
that every render of either component declares the `audience` its role directory
implies. Three details are load-bearing:

- **The missing case is tested separately from the wrong case.** Because of the
  default, absence *is* a failure and not merely an omission. Both mutations were
  run; both fail.
- **`compact` is exempt.** The compact badge returns a glyph, a number and an
  accessible name — no sentence addressed to anybody — so requiring `audience`
  there would be a false positive on a correct line
  (`coach/dashboard/page.tsx:829`). Checking the real call sites first is what
  found that; a rule written from the principle alone would have flagged it.
- **The tag scan is brace-aware.** These props span lines and carry expressions:
  `historical={!!picked}` contains no `>`, but an arrow function would, and a
  naive scan to the next `>` truncates the tag and loses the prop it is looking
  for — a check that silently examines half a tag and reports all clear.

**Why source and not a mounted page.** Mounting `medical/dashboard` means
standing up `next/navigation`, `@/lib/api` and a dozen fetches for a 900-line
page, to assert one prop. Reading the source is what
`backend/tests/athleteDisclosure.test.js` already does for route wiring, for the
same reason: this is a fact about how the call site is *written*.

**What it does not do**, stated because the gap is easy to overclaim away: it
cannot see a prop computed at runtime, it covers one prop on two components, and
it is **not** the page-mounting test CLAUDE.md says is still missing. That
blind spot is narrower now, not closed.

---

## 60. Six copies of one clinical boundary, and the hole in the mechanism meant to prevent that (2026-09-06)

An optimisation pass that started as consolidation and turned into a defect
report about the consolidation machinery itself.

### 60.1 The duplication

Where an exercise-risk indicator stops being **Low** and stops being **Watch**
— the two numbers that decide what a clinician is told, on screen and on paper —
was written out six times:

| Site | Form |
|---|---|
| `routes/athletes.js` | `const WATCH = 15; const HIGH = 25;` |
| `utils/cohortFocus.js` | the same pair again |
| `utils/pdfDraw.js` | inside `RISK_ZONES`, **and** again inline at the hotspot list |
| `utils/holisticReport.js` | bare `> 15 && <= 25` / `> 25` |
| `routes/screeningReports.js` | bare `> 15` |
| `lib/screeningAlerts.ts` | its own exported pair |

Three carried comments naming the others and asserting they must not
contradict — a comment doing a test's job, which is §31 exactly.

**The bare-literal copies are the dangerous ones.** A search for the NAME finds
five of six; `holisticReport.js` and `screeningReports.js` are invisible to it.
That is precisely how `numOrNull` survived the §54 sweep, and it is why these are
now guarded by comparing the ANSWERS both packages give rather than by grepping
for identifiers.

All six were checked before changing anything and all six **agreed** — strictly
greater-than at both edges, so a value on a boundary takes the lower band. So
this fixes no live bug. What it removes is the standing opportunity for the
seventh copy to use `>=` and move a boundary athlete a whole band on one surface
and not the other.

**What was deliberately NOT unified:** the frontend's sport-tightened thresholds
(12/20 for a region a sport loads heavily). The dashboards apply them, the PDFs
print the standard bands and say so on the page, and that divergence is a
recorded decision awaiting sign-off — duplicating the sport-to-region map
server-side would drift, which the checklist entry already says. The shared
constants are the *instrument baseline* that tightening starts from.

### 60.2 The real finding: a single source that silently is not one

Adding the constants to `shared/facts.js` and running `npm run sync:shared`
printed **`shared: already in sync`**, and neither generated file changed.

`shared/generate.js` renders each package from a **hand-written template that
names every constant**. Adding a fact to the source and forgetting the template
is a no-op, and the "in sync" check compares the committed file against that same
template — so it is comparing the renderer with itself and can never notice.

The backend half was guarded: `backend/tests/sharedFacts.test.js` walks the
source key by key, so dropping a constant from the backend template fails at
once. **The frontend half was not.** Its tests import a FIXED list of names, so a
fact nobody thought to import is a fact nobody checks. Verified by mutation
rather than by reading:

| Mutation | Result before the fix |
|---|---|
| backend template drops `HIGH_THRESHOLD` | **caught** (1 failed) |
| frontend template drops `HIGH_THRESHOLD` | **caught by nothing** — backend 11/11 green, frontend 19/19 green, constant absent from `facts.ts` |

So a fact could be added to the single source, reach one package, never reach the
other, and leave every signal a developer looks at — the generator's own message
and both suites — saying it had worked. **The asymmetry is what made it
dangerous**: two runtimes disagreeing about a shared value is the one thing the
mechanism exists to prevent (§53), and this is the mechanism's own blind spot.

`frontend/src/lib/shared/facts.test.ts` now enumerates the source's keys against
a **namespace import** of the generated module — not a written-down list, which
is the whole point — and checks name, value, and that nothing extra appears. The
frontend mutation is caught twice over.

### 60.3 Proving it changed nothing

Every integer from 0 to 45 banded through `bandOf`, `riskZone` and `tally`,
hashed, on the refactored tree and then on the stashed pre-refactor tree via the
identical probe: **`1768fadc…` both times**, same tally
(`ok 16 / watch 10 / high 20`), same boundary answers (15 → Low, 25 → Watch).
Old code versus new code against one input set, which is the §57.4 method — the
first A/B in that section was contaminated by comparing two *databases* instead.

---

## 61. A launch checklist, triaged against what this system actually is (2026-09-06)

JC passed over a generic "20 things before you launch a website" list. Most of it
does not apply, and saying which and why is the useful part — AIRMS is an
invitation-only clinical tool for one institute, not a public site with an
audience to win.

**Already true, verified rather than assumed:** HTTPS is forced (the hosted
instance answers `http://` with a 308 to `https://`); no secrets reach the
frontend (the only `NEXT_PUBLIC_*` is the API base URL, which is public by
design); every `<img>` carries `alt`; images are 50-60 KB, so there is nothing to
compress; no broken internal links (all five `href="/…"` targets resolve to real
routes); page load was measured in §49; mobile layout in §28; colour contrast in
§19 and §33; form validation and the `/api/auth` rate limiter already exist.

**Does not apply.** Terms & conditions, a social preview image, and "one clear
call to action" are all for a site persuading strangers. There are no strangers:
there is no self-registration and never will be, and every route is behind a
login. A cookie consent banner has nothing to consent to — the session token
lives in `localStorage` and there is no tracking cookie.

**Deliberately refused: analytics.** A third-party script on a page that renders
a named athlete's clinical scores would send athlete-associated data to a party
with no relationship to ISN, to answer a question nobody has asked. The audit
trail (§20) already records who read what, and it does so inside the institution.
This is a non-goal, not an omission.

**A privacy policy is a real question and it is not mine to answer.** The system
does hold personal health data under an identifier that encodes date of birth,
birth state and sex (§43). But the controller is ISN, the lawful basis is theirs,
and a policy page written by a student and pasted into their system would be
worse than none. Raised for Dr Thung; the §18 redaction design and the §43
disclosure work are the parts that were in scope.

**Two were genuinely missing, and one of them inverts.**

1. **`robots.txt` — to BLOCK, not to promote.** Measured: the hosted instance
   served no robots.txt (404) and no `X-Robots-Tag`, so it was crawlable. The
   practical exposure is small — protected routes bounce to sign-in and the API
   answers 401 — but "small" is not the standard for a system holding clinical
   records. `app/robots.ts` disallows everything, and `metadata.robots` adds
   `noindex, nofollow` so a crawler that fetched anyway still will not index.
   The two fail independently; neither is a security control, and the API's auth
   remains the actual boundary. **No `sitemap.ts`** — a sitemap advertises
   routes, which is the opposite of the intent here.

2. **A custom 404.** Next's stock page is unstyled, speaks in the framework's
   voice and names the framework. It is also one of the few AIRMS screens
   reachable *without a session*, so it must say nothing about what exists behind
   the login: it reads identically for a typo, a stale bookmark and a probe. It
   links to `/` and nowhere else, because an unauthenticated visitor has no role
   and guessing a dashboard would be wrong. Verified to return a real **404
   status**, not a 200 with 404-shaped content.

**And one I got wrong, recorded because the mistake is instructive.** I reported
a missing favicon and "added" one by copying `logo1.png` to `app/icon.png`. That
file was already committed in `03dcd3f`, byte-identical — same blob hash — so
the copy produced no diff at all. The check that misled me was `find . -name
"favicon*"`, which looks for the OLD convention; Next's App Router uses the
`app/icon.png` file convention instead, and the name never contains "favicon".
Searching for the implementation's name rather than the capability is the same
error as §54's sweep for `num`, in a smaller key: **ask what the system DOES, not
what a file is called.** The correct check is the one that would have settled it
in one line — request `/icon.png` and look at the status.

Verified after: 268 frontend tests, tsc and lint clean, and **63/63 e2e**, which
matters here because `not-found.tsx` is app-level routing and the auth-boundary
checks are exactly what a bad interaction would break.

---

## 62. The half of §45 that was never applied, and a test that passed for the wrong reason (2026-09-06)

Asked to optimise the whole system, the first job was deciding whether there was
anything left worth doing. §31, §49, §52, §54, §56, §57 and §60 have each swept
for duplication and the returns are visibly diminishing. So this pass looked for
a different thing: a decision the codebase has already MADE and only partly
applied.

### 62.1 §45 fixed bucketing and left display alone

§45 established that a screening belongs to ISN's calendar, named
`INSTITUTION_TZ`, and fixed period **bucketing**. Date **display** is a separate
code path and was never converted:

| Path | Zone |
|---|---|
| `screeningPeriods.js` bucketing | `Asia/Kuala_Lumpur` ✓ |
| `lib/periods.ts` labels | `Asia/Kuala_Lumpur` ✓ |
| `pdfDraw.js` `fmtDate` / `todayStamp` | **UTC**, via `toISOString()` |
| 8 frontend display sites | **the viewer's zone**, via bare `toLocaleDateString()` |

`fmtDate` prints the assessment date on the individual report — the document a
clinician files and checks against the HoloMotion PDF — and names the downloaded
file. On the hosted instance the API runs UTC, so any screening between 00:00 and
07:59 Malaysian time printed the previous day, while the period chart placed it
correctly. That is the same window §45 identified, left open on the display half.

### 62.2 The measurement corrected the claim

The prediction was that this was latent: all 74 `assessedAt` values sit at 19:10
MYT, the same date in both zones, so **0 of 74** screenings are affected. That
part held.

Rendering *every* stored instant through both rules told a different story:
**45 of 537 differ**. The movers are `createdAt`, `injuryAt` and audit
timestamps — real clock events in the Malaysian evening. `2026-08-24T19:31:02Z`
is 03:31 on the **25th** in Kuala Lumpur, and was displayed as the 24th.

So the defect was **live, not latent**, on exactly the columns nobody had
checked, and the "no impact" conclusion came from measuring one column and
generalising. The 45 differences are the fix working: the audit trail now dates
an action to the institution day on which it happened.

### 62.3 The test passed for the wrong reason, and mutation said so

`utils/dates.js` + `lib/dates.ts` render in `INSTITUTION_TZ`, with one table run
through both packages (the `num.test.ts` shape). Sixteen assertions, all green.

Mutation testing then showed three of six mutations **uncaught** — including the
two that matter most, deleting `timeZone: INSTITUTION_TZ` from either formatter,
which is the precise defect the module exists to prevent.

The reason is the sharpest thing in this section: **the development machine's own
zone is `Asia/Kuala_Lumpur`.** A formatter that falls back to the system default
produces byte-identical output there. "The zone is stated explicitly" and "the
zone happens to match" are indistinguishable on that machine, so every assertion
was green for a reason unrelated to what it claimed to check — and would have
stayed green until the code ran on a UTC host, which is where it runs.

Two attempts to fix the harness, and the first failed instructively:

- Setting `process.env.TZ` **inside the test file** does nothing. Jest resolves
  the environment before the test module is evaluated, so the assignment lands
  too late. This looked correct and was not.
- `jest.globalSetup.js` runs in the main process before the workers fork, so the
  variable is inherited. All 17 frontend suites pass under UTC, which also
  establishes that nothing else depended on the developer's location.

The suite now carries a **meta-assertion** — that it is running in a zone which
is *not* the institution's, and that the ambient formatter genuinely disagrees
with the explicit one on the boundary case. Without it the file is theatre. It is
what caught the failed first attempt. All six mutations are now caught.

**The general rule this earns:** a test for environment-dependent behaviour must
first prove the environment can expose the bug. Otherwise it is asserting that
the machine is configured the way the code hopes — which is not a property of the
code at all.

---

## 63. The eighteenth coercion, the nineteenth, and the guard that was inert (2026-09-06)

§54 unified seventeen private `num()` helpers. §57 found an eighteenth spelled
`numOrNull` and concluded that guards must assert on behaviour rather than on
names. This pass applied that conclusion and found it had not been applied.

### 63.1 Two more, both found by shape rather than by name

`routes/coach.js` declared `numOrZero = (v) => (v == null ? 0 : Number(v))` and
shipped the eight risk indicators and five headline scores through it.
`utils/seeder.js` had `bump`, the same shape.

The contracts diverged where it matters: `'abc'` gave **NaN**, `'Infinity'` gave
**Infinity**, and both get DRAWN — the §54 clinical argument exactly. Measured,
those inputs are unreachable today (MySQL DECIMAL yields null or a numeric
string), so this is **preventive like §60, not a live bug**, and the coach payload
was verified byte-identical across all 806 values on real data.

One thing the measurement did change: 30 real NULLs exist, all five headline
scores on the 6 never-screened athletes. Those already took a `?? undefined`
path, so they were correct — but it is worth stating that the null case here is
live while the coercion divergence is not.

### 63.2 The guard against this was itself the defect

The obvious fix is a scan for the SHAPE of a private coercion anywhere in either
package, replacing the previous guard that named two files — which was §54's
name-based mistake one level up, and had duly missed both of the above.

The scan was written, ran over all 159 source files, and reported **no
offenders** while two sat in the tree.

Its pattern was a regex literal whose `\b` word boundaries had become literal
**BACKSPACE bytes (0x08)** during editing. A regex containing a raw backspace
matches a literal backspace, which never appears in source, so it could not match
anything. `grep`, `sed` and an editor all render 0x08 identically to the intended
`\b`; the file parsed and linted. `od -c` on one line was what showed it.

What actually produced the diagnosis was a contradiction: the same pattern built
via `new RegExp(<string>)` in a scratch file matched, while the literal did not,
on identical-looking source. Two results that cannot both be right are worth more
than any amount of re-reading.

### 63.3 The fix is a canary, and it generalises

The scan now proves it works before it is trusted: it must flag a synthetic
offending line, and must NOT flag an innocuous one, before scanning anything.
A pattern broken by any means fails there rather than reporting all-clear.

Three mutations, all caught — reintroducing each private coercion, and corrupting
the pattern itself.

Together with §62's timezone meta-assertion this gives the general rule, and it
is the most portable thing in these two sections:

> **A check must first demonstrate that it can fail.** Files scanned, tests
> passed and rules written are not evidence of coverage. The only evidence is
> having watched the check catch something.

Both §62 and §63 were found by asking the same question — *which decisions has
this codebase already made and only partly applied?* — which has now outperformed
searching for duplication three times running.

---

## 64. A broad survey: seven dimensions measured, two worth acting on (2026-09-06)

Asked to look for improvements beyond the seam the last several passes worked,
this one deliberately measured dimensions that had never been examined together,
rather than sweeping for duplication a ninth time. **Most of it found nothing**,
and that is recorded here in full — an audit whose negative results are discarded
is an audit that gets repeated.

### 64.1 What was measured, and what it said

| Dimension | Result |
|---|---|
| Security middleware | `helmet`, `cors` with an origin allow-list, `express-rate-limit` on `/api/auth`, `express.json()` at its 100 KB default — **complete** |
| Upload hardening | `multer` with `fileSize: 20 MB` **and** a `fileFilter` — bounded |
| API latency | **4–38 ms** across nine representative endpoints; payloads 1.0–79.2 KB. §49's conclusion holds: there is no performance problem to fix |
| Database indexes | 22 indexes; every filtered column covered. One redundancy (§64.3) |
| Error / empty / loading states | Handled. Four pages initially looked bare and all four were false positives — two thin compositions, one six-line re-export, one delegating to `ProfileShell`, which has `statsError`, `prefsError` and catch blocks |
| Accessibility of the heatmap | Already exemplary: every cell carries its VALUE as text beside its colour, `scope` on both header axes, a `title` with full context, and a comment stating the colour-blind rationale |
| Guard coverage | One real gap (§64.2) |

Five of seven dimensions needed no change. That is consistent with §37 and §39,
which reached the same conclusion about dead code and CSS — and the useful part
of saying so is that it stops the next person paying for the same measurement.

**The four false positives are the point of the row about them.** A crude probe
counted `loading`/`error`/`empty` keywords per page and flagged four pages with
zero of each. Reading them showed all four were correct. Fixing what a probe
reports without opening the file is how a cleanup pass breaks working code (§37,
where five automated findings were false and one would have deleted live Module 1
styling).

### 64.2 The one guard gap: colour-word coverage was 4 routes of 12

SILENT_FAILURES 3i established that no surface may name a band by its colour —
"Green" reads to an athlete as reassurance a screening test cannot give. The
browser check enforced it on **four** routes, and its own comment said so
honestly, explaining that `/athlete/dashboard` is the one that actually guards
`ScreeningHistory`.

Section 6 of the same suite already visits **twelve** routes for the
non-answer check. Folding the colour check into that existing loop triples
coverage for **no extra page loads and no extra runtime** — the cheapest coverage
increase available anywhere in this project. 63 checks became 75.

Proven by planting `Amber` on `/admin/personnel`, a page the old four-route pass
could not see: the run fails at 74/75 and names it. The narrow 6b pass is KEPT
rather than replaced, for the reason its comment gives, and both now read one
shared `COLOUR_WORDS` — two lists of band colours would be the fifth private band
map, which is exactly what 3i is about.

### 64.3 The one thing found and deliberately NOT done

`screenings` carries two indexes on identical columns in identical order:

```
UNIQ screenings_athlete_assessed_unique   athlete_id, assessed_at
idx  screenings_athlete_id_assessed_at    athlete_id, assessed_at
```

The unique index fully subsumes the non-unique one; the second is dead weight on
every insert. It is a leftover: the model declares **only** the unique index, so
`npm run seed` produces a clean schema and any fresh database is already correct.
`sequelize.sync()` does not drop indexes, so existing databases kept it when §45
added the unique key.

**Not dropped, on purpose.** The gain at 74 rows is unmeasurable; the change would
have to be applied to BOTH the local and the hosted database to avoid a schema
divergence; and the hosted credentials are write-only in Vercel and not readable
from this machine (DEPLOY.md), so "both" cannot be done in one sitting from here.
Making a schema change to the demo system days before it is shown, for no
measurable benefit, is a bad trade. Recorded so it is a decision rather than an
oversight:

```sql
-- when convenient, on BOTH databases:
ALTER TABLE screenings DROP INDEX screenings_athlete_id_assessed_at;
```

### 64.4 What this pass suggests about where value now is

Three consecutive passes (§62, §63, §64) found more by asking *"which decisions
has this codebase made and only partly applied?"* than by asking *"what is
duplicated?"*. The duplication seam is close to exhausted — nineteen coercions,
six band boundaries, four band maps, three medians and one indicator list have
all been unified — while half-applied decisions keep turning up: a timezone fixed
for bucketing but not display, a behaviour-not-names rule stated but implemented
as a file list, a colour rule enforced on a third of the pages it applies to.

The lens generalises: **find a decision the codebase already believes in, then
check every surface it should reach.** The gap is never in the decision; it is in
the surfaces nobody enumerated.

---

## 65. The roster could not answer the question the role exists to ask (2026-09-06)

Asked to find what the system LACKS rather than what could be tidied, the honest
place to start was the project's own record of it. `MODULES_STATUS.md` lists
three deferred items; this is the one worth building.

### 65.1 What was actually missing

The medical landing pane already had more than the deferred note suggested:
roster size, screened, never-screened, **flagged injured**, institute averages, a
by-sport breakdown, and a "Highest exercise risk" shortlist. The "3 with active
injuries" half of the deferred example existed.

What was missing is sharper than "a summary card", and the existing code said so
itself. The shortlist ranks by HoloMotion's printed Exercise Risks score, and its
subtitle reads:

> the instrument's reading, not the cohort verdict. **Open an athlete for that.**

That is an accurate disclaimer and a description of the gap. The only roster-wide
view was the instrument's raw reading, and the system's own verdict — the
cohort-normed band, which is what §21 made the headline everywhere else — was
reachable only one athlete at a time. For the role whose entire job is deciding
who to see next, that is the wrong way round.

**Not a duplicate of the coach's readiness tiles.** Coach is sport-scoped and
reads readiness (Full-Go / Observation / Restricted); medical is unscoped and
reads the clinical band across the whole institute. Different population,
different vocabulary, same underlying screening.

### 65.2 How it was built, and what it cost

`GET /athletes` now returns `latestBand` and `lastScreenedAt` per row.
`latestBand` is the **effective** band — a clinician's override beats the computed
one — resolved server-side, so this list cannot disagree with the athlete's own
dashboard, the coach's table or the printed report. That is the whole reason it
is not derived in the browser from `injuryRiskIndex`: a second surface computing
the band slightly differently is this codebase's defect class.

One extra query, deliberately not `latestScreeningsByAthlete()` — that helper
re-fetches every athlete and every screening including heavy columns, duplicating
the query the endpoint already makes. Four columns, ordered, first row per
athlete wins. **Measured over 8 runs: min 7 ms, median 8 ms, max 13 ms; payload
40.4 KB → 44.2 KB.** The same steady state as before.

The serialiser's third argument is optional and absent by default, so the only
endpoint that pays for the band is the one that needs it.

### 65.3 The clinical decisions it inherits rather than reinvents

- **Never screened is not a band.** It is counted apart, because "no screening"
  and "nothing flagged" are different facts and collapsing them is the §33
  reassurance failure. An e2e check asserts no athlete carries a band without a
  screening; the mutation that defaults them to green fails it with "6 with a
  band but no screening".
- **Counts are read by GLYPH and word, never hue.** ■ / ▲ / ● beside the count
  and the band's clinical wording, so the row survives greyscale and a red-green
  deficiency — the compact badge's rule (SILENT_FAILURES 3i) applied to a
  summary.
- **Empty is not "all clear".** With nothing above the low band the card says
  *"No athlete is currently above the low band. This says nothing was flagged,
  not that nobody is at risk."*
- **The vocabulary comes from the generated source**, so this pane cannot spell a
  band differently from the page it links to.

### 65.4 Verification, including one harness fault

The band split from the new payload is **38 green / 9 amber / 9 red**, identical
to `npm run measure:facts` and to every other surface. 62 = 56 banded + 6 never.

Three e2e checks were added (78 total) and the mutation above proves they catch.

One diagnostic detour worth recording, because it looked like a product bug: a
scratch probe reported the card missing and the page at 586 characters. The cause
was the probe loading the page from `127.0.0.1:3000` while CORS allows
`localhost:3000`, so the browser blocked every API call and the pane rendered
zeros. The page was correct; the harness was not — the same shape as the hosted
e2e settle-time fault, and the second time in two days that a "failure" was the
measurement.

---

## 66. The watchlist, and two decisions it forced (2026-09-06)

Module 6's last deferred item: "Watchlist / starred athletes — designed in
prototype, not built." Built. Two things about it were harder than the feature.

### 66.1 Where per-user state lives, when the database cannot be migrated

The natural home is a `users.watchlist` JSON column beside `permissions` and
`notify_prefs` — same shape, same idea, and the project has done this three times
before.

It is not there, for a deployment reason. Adding an attribute to the User model
makes Sequelize select it on **every** user query, including the one behind
`/auth/login`. Until the column exists, every login on that database fails with
`Unknown column`. The hosted credentials are Sensitive in Vercel and **write-only
— they cannot be read from this machine** (DEPLOY.md), so the migration cannot be
applied in the same change that needs it. Shipping the column would break the
deployed instance between the deploy and a migration nobody here can run, days
before it is demonstrated.

So the rows live in the existing `settings` table, keyed `watchlist:<userId>`.
That table already exists everywhere, is key/value with a JSON value, and — the
property that makes this safe rather than merely convenient — **the institution's
settings reader ignores unknown keys by construction**: `getSettings()` keeps only
keys present in `DEFAULTS`, and `setSetting()` refuses to write anything else. The
admin Settings page therefore cannot see or edit these, which is correct, because
they are not institution settings.

The trade is recorded rather than hidden: a key/value table is holding per-user
data. If the schema is ever migrated with access to both databases,
`users.watchlist` is the better home and `utils/watchlist.js` is the only file
that changes.

### 66.2 The coach was removed from it, by the audit, on purpose

`coach` was in the allowed roles — it is the squad-monitoring role, so a
watchlist seems to belong there. `npm run audit:access` failed:

```
1 WRITE REACHED BY A READ-ONLY ROLE:
  coach reached DELETE /watchlist/__nope__ — expected 403, got 200
```

The distinction is real: a watchlist writes to the caller's own preference, not
to institutional data — the same category as a notification opt-out, which coach
already has. The audit script has no such category, because it has never needed
one.

**Adding the category was the wrong call and the feature lost instead.** Coach is
read-only by a **locked decision** (`MASTER_CLARIFICATIONS §12`), and the audit's
headline property — *no read-only role completed a write* — is worth more than
the convenience. It is one unqualified sentence in a viva; introducing its first
exemption would replace it with a paragraph about which writes count. That is a
bad trade for a shortcut list, made days before the system is shown.

Medical and admin have it. Extending to coach is one line in `routes/watchlist.js`
plus a preference-write category in the audit script — left as a decision for JC,
because it changes what a locked role means, which is not a change to make while
implementing something else.

### 66.3 The smaller decisions, which are all the same decision

- **It is not audited.** `AuditLog` records acts on the institution's data (§20).
  Starring changes nothing an athlete or the institute would recognise. Opening
  the record is still logged (`athlete.view`, §51), unchanged — the watchlist is a
  shortcut to records whose opening is audited exactly as before.
- **No account can read or edit another's**, exactly like `notify_prefs`. An
  administrator editing a clinician's list would change what that clinician sees
  without telling them.
- **Scope is filtered on the way OUT, not only on the way in.** A coach
  reassigned to another sport would otherwise keep rows naming athletes they may
  no longer see. (Moot while coach has no watchlist, and kept because the
  filtering is the correct shape regardless of who is currently allowed.)
- **DELETE checks nothing.** Removing an id from your own list cannot disclose
  anything, and someone who can no longer see an entry must still be able to
  clear it.
- **An absent or malformed list reads as empty, never as a failure.** A personal
  shortcut must never be why a clinician's dashboard fails to load.
- **The UI says what it is not**: "Your own shortcut list — private to you, and
  not part of the athlete's record." A star on a clinical record otherwise
  invites the reading that it means something about the athlete.

### 66.4 Verification

18 unit tests on the list logic with `Setting` mocked (no database): duplicates,
order preservation, the cap refusing rather than silently dropping, malformed
storage, and per-user separation. Five e2e checks covering the boundaries rather
than the rendering — coach and athlete refused, double-starring adding one row,
another account not seeing it, unstarring leaving no residue. 78 → **83 checks**.
`npm run audit:access` passes with the matrix showing every refusal. Endpoints
46 → 49 in the audit, 59 → **62** in the system map.

The star was also driven in a real browser: toggle, reload, and the athlete
appears in the landing group. Test rows were then removed from `settings`, since
the seeder creates none and a reseed would otherwise silently change what the
demo shows.

---

## 67. Checking the things today's own changes could have broken (2026-09-06)

Asked what had not been checked, the honest answer was: the surfaces most exposed
to the changes made hours earlier. Two were unexamined, and one of them was a
fix I had half-applied to myself.

### 67.1 §62 reached the screens and stopped short of the mail

§62 moved date DISPLAY onto `INSTITUTION_TZ` — `pdfDraw`, the audit summary and
eight frontend sites. It did not reach four producers, found by asking the same
question a second time rather than trusting that the first sweep was complete:

| Site | Was | Consequence |
|---|---|---|
| `scheduler.js` ×2 | `now.toLocaleString('en-GB', { month, year })` | the monthly digest's **subject line** |
| `scheduler.js` | same | the rescreen reminder's opening sentence |
| `export.js` | `toISOString().slice(0, 10)` | the backup filename's date |

The digest one is the one that matters. It ticks hourly and sends when the month
marker turns over, so the send lands whenever that happens to be — and 03:00 on 1
September in Kuala Lumpur is 19:00 on 31 August in UTC, which is what the hosted
process runs. **A monthly summary was subject-lined with the previous month**:
wrong in the one field a reader files it by, wrong exactly once a month, and
therefore in the pattern least likely to be noticed and most likely to confuse
the record later.

`isnMonth()` now renders it in ISN's calendar. Verified against the boundary —
`2026-08-31T19:00:00Z` gives *September 2026* where the server clock gives
*August 2026* — and against a year boundary. It returns an empty string for an
unparseable value rather than `Invalid Date`, because this lands in an email
**subject**.

**The general point, and the reason this section exists:** §62 was a sweep, it
was careful, and it still stopped at the surfaces I happened to be looking at.
"I already fixed that" is not a measurement. The same question asked twice found
four more sites.

### 67.2 The reports, which the same change could have broken

`fmtDate` is used by every PDF and by every downloaded filename, and §62 changed
it. The unit tests passed, but they assert on drawing primitives, not on a
rendered document — and §30 established that a report's defects are properties of
the page rather than of the values.

All five were rendered against the live database and read back through pdfjs:

| Report | Pages | Dates | Junk |
|---|---:|---|---|
| Individual | 3 | 2026-06-14 | none |
| Holistic | 4 | 2026-09-07 | none |
| Team | 3 | 2026-09-07 | none |
| Activity log | 13 | a real range | none |
| Programme activity | 3 | 2026-09-07 | none |

No `NaN`, no `undefined`, no `Invalid Date`, no U+FFFD. Filenames carry the
institution's date.

That last row is worth stating plainly: the run happened while UTC was still
2026-09-06 and Malaysia was already the 7th, so **the filenames demonstrate the
fix rather than merely passing a test**. Before §62 they would have said the 6th.

### 67.3 What this pass did not do

`npm run mail:tick` was deliberately NOT run. It is marker-based and would
usually be a no-op, but "usually" is doing real work in that sentence, and the
recipients are live inboxes including the stakeholder-facing ones. Sending an
unexpected monthly digest to demonstrate that a subject line is correct is not a
trade worth making; the boundary is covered by tests, and `scheduler.test.js`
covers the tick.

---

## 68. The last deferred item, and the scan that was too narrow to find its neighbours (2026-09-06)

Module 5's "PODIUM vs PELAPIS comparison view" was the last deferred item across
all six modules. Building it required one field on the analytics payload, and
adding that field is where the more interesting finding was.

### 68.1 The guard from §63 was narrower than it claimed

§63 replaced a file-list guard with a shape scan and said a nineteenth private
coercion "fails here without anyone having to think of the name first". That was
overstated, and asking the question a second time — the §67 habit — showed why.

The pattern required an `=>` and stopped at `{`, so it matched a private HELPER
and missed the identical coercion written **inline**: in an object literal, or
inside a block-bodied arrow. `routes/athletes.js` had four and `routes/cohorts.js`
a fifth, sitting in the tree while the guard reported clear. Three of them shape
`totalScore`, `exerciseRisks` and `indicator` — **the three values the scatter and
the histogram plot**.

Widening it naively produced three FALSE positives, and they are the useful part:

| Idiom | Verdict |
|---|---|
| `Number.isNaN(Number(d))` in a guard clause | correct — tests, does not produce |
| `Number.isFinite(Number(p))` | correct — same |
| `while ((m = RE.exec(s)) !== null) … Number(m[1])` | correct — the exec-loop idiom |

So the shape is now what a defect actually **is**: a null/undefined guard that
*produces* a value through `? … : Number(…)`. The test carries both halves of the
calibration — two strings it must catch, four it must not — so a pattern widened
until it flags correct code fails just as loudly as one broken until it flags
nothing. Verified by restoring an inline coercion and watching it fail.

**The pattern:** each of §57, §63 and this section found the same defect one
level further out, and each time the previous guard was written against the
example rather than the class. A scan that matches the instance you just fixed is
not yet a scan.

### 68.2 A pair that had silently drifted

`round()` was added to `backend/src/utils/num.js` in §57 and never to
`frontend/src/lib/num.ts`, a pair this project keeps deliberately in step and
tests with one shared table. Nothing noticed for two days because nothing on the
frontend had needed it — this panel is the first thing that did.

Added, matching `toFixed` exactly, and `num.test.ts` now runs `round` through
both packages. Had it been written locally instead, a panel would have rounded
77.85 to 77.9 while every figure it sits beside rounds to 77.8 (§57).

### 68.3 The panel, and the sentence that makes it defensible

Computed from `points`, which the payload already carried for the scatter and the
histogram, so the comparison costs **no extra request** — one field (`programme`)
was added to each point.

**The caveat is the feature.** Athletes are *selected* into PODIUM, so any gap
between programmes reflects who was chosen at least as much as anything the
programmes did. "PODIUM scores better, therefore PODIUM works" is a causal claim
this data cannot support — the same selection error §32 refuses when it keeps the
norm floors off. It is printed **above** the table, because a caveat underneath is
read after the conclusion has formed.

The seeded data makes the point unusually well: **PODIUM 74.8, PELAPIS 74.4** —
close enough that anyone hoping for a programme effect would have to argue for a
0.4-point difference across 34 and 19 athletes. `OTHERS` (n=3) self-caveats as
indicative, below `SMALL_COHORT`.

Averages cover athletes with a screening; never-screened are not counted as
zeros, the rule the institute headline already follows.

### 68.4 Verification, and a mistake in the middle of it

The split reconciles with the figure printed beside it: the institute mean
recomputed from the same points is **74.9**, identical to the headline's
`overallActivityScore`, and the groups sum to 56 = the screened count. Three e2e
checks assert exactly that (83 → **86**), because a split that does not add up to
its own headline is the two-surfaces disagreement this codebase keeps finding.

The mistake: a scripted edit sliced the file between two marker strings, and the
second marker also appeared **inside a comment in the text being inserted**, so
the indices inverted and the slice deleted a span of JSX. `tsc` caught it
immediately, the file was restored from git, and the edit was redone with the
editor rather than index arithmetic. Recorded because it is the fourth
string-manipulation failure of the day and they share one cause: **editing code
by matching text is fragile in exactly the cases where the text is about the
code.**

---

## 69. Making the day's own failure mode impossible to repeat (2026-09-06)

Four defects on one day shared a single cause: editing code by matching or
slicing text through a shell heredoc. Each produced a file that parsed, linted
and passed its tests.

| What was written | What landed | How it surfaced |
|---|---|---|
| `\n` in a pattern | a real newline, splitting the regex | test suite failed to parse |
| `\n` again | same | same |
| `\b` word boundary | **literal BACKSPACE (0x08)** | nothing — the guard went green while two defects sat in the tree |
| a slice between two markers | the second marker occurred inside the inserted text, so the indices inverted and JSX was deleted | `tsc` |
| quotes in `git commit -m` | the shell ended the argument and git read prose as pathspecs | git errored |

Only one of those was caught by a tool. The backspace was found by noticing that
the same pattern, built with `new RegExp(<string>)`, matched where the literal
did not — a contradiction, not an inspection.

**The durable fixes are two.**

`backend/tests/sourceHygiene.test.js` scans both packages for characters that
should never appear in source and fails in under a second naming file, line and
character. It carries its own canary, because a scanner that cannot find what it
looks for is exactly what 3l was about. Verified by planting a backspace in
`utils/recall.js`: the file still parses, and the test still fails.

CLAUDE.md **gotcha 9** states the rule — use the editor tools, hold patterns in a
string rather than a literal when a script really is the right shape, never
anchor a slice on text that also appears in what is being inserted, and
`git commit -F` rather than `-m` with prose.

**What the first run found**, which is the argument for having written it: four
stray BOMs in `middleware/auth.js`, `models/Athlete.js`, `models/MuscleFlag.js`
and `models/User.js` — invisible, inconsistent with 227 other files, and
pre-dating today entirely.

**And what it did not find**, which is the argument for measuring before ruling:
`pdfDraw.js` contains a no-break space and a BOM on purpose, as regex literals in
`WIN_ANSI_SUBS` — the table that strips exactly these characters before they
reach pdfkit (§30f). The file that solves the problem is the one file allowed to
contain it, and the exemption asserts that table still exists so it cannot
outlive its reason.

## 70. The instrument's own words, and the three cards that had no data (2026-09-09)

JC: *"Find things to upgrade on the dashboards. MAKE THE MOST OF THE DATA FROM
THE HOLOMOTION PDF."*

### 70.1 What the PDF holds that the dashboards did not show

Swept every field the extractor asks for against every surface that renders it.
Exactly one was dark: **`summaryText`** — the numbered comment HoloMotion writes
under "Summary" on page 1, in its own words, about this athlete.

It was extracted (`utils/holomotionExtract.js` asks for it verbatim), asserted by
the ground-truth script (`summary read`, non-empty, >20 chars), stored in
`screenings.summary_text` — and rendered on **one** surface: the individual PDF
report. So the only way to read the instrument's own verdict was to download a
PDF, which contradicts the mission statement directly: *turn these reports into
something each role can act on **without any of them needing to read a PDF**.*

Everything else checked out. Posture is **not** a gap — it was deliberately cut
on 2026-08-01 and sits in the `MASTER_CLARIFICATIONS` non-goals table ("do not
revive without discussion"), so it stays cut.

### 70.2 Carried on the detail payload only

`DETAIL_ATTRS = [...INDICATOR_ATTRS, 'summaryText']`, used by the single-athlete
paths. The roster query keeps `INDICATOR_ATTRS`: it fetches one screening **per
athlete**, and `summary_text` is a TEXT column no roster renders.

`toIndicator` omits the key entirely when the row does not carry the column, so
a roster payload is **byte-identical** to before — verified against the live
database, not assumed. Three states are kept distinct because they are different
facts: absent (this payload does not carry summaries), `null` (the report had no
Summary section — true of the compact layout), a string (the instrument's words).

### 70.3 Reproduced, never paraphrased

The card names HoloMotion as the author, exactly as the Training Prescription
card does. Restating somebody else's clinical hedge in our own words would make
it ours.

`lib/reportSummary.ts` splits the joined text back into the printed numbered
points, under one rule: **if the pieces do not rejoin to the original, we did not
understand the text and it is rendered whole instead.** The marker pattern
requires whitespace after the period, which is what keeps "12.5 degrees" and
"1.5 months" intact — a decimal has no space after its point.

**No new disclosure.** Every role that sees this panel — athlete (own record),
coach (own sport), medical, admin — can already download the individual report,
which has always printed this text. What changes is that reading it no longer
requires opening a PDF.

**The seeder does not fabricate one.** All 74 seeded screenings have `null`, and
that is deliberate: inventing clinical prose for demo data is the silent-failure
class itself. The card appears when a real report is imported — which is the
demo, and the three ISN reports carry it.

### 70.4 What the browser check found, which no test could

The card did not render. Every unit test was green and the payload was correct.

The four pages each hand-lifted **one** field from `.screening` — `subitems`,
the one field this panel does not read — so `prescription` and
`lateralSymmetry` had been arriving `undefined` **on every dashboard since they
were built on 2026-08-23**. Two cards described in `CLAUDE.md` as shipped
clinical surfaces had never once rendered, and Lateral Symmetry's own comment
claimed it had fixed the very "PDF-only" problem it was still suffering from.

Nothing caught it because every field is optional (no type error), the
components are correct in isolation (component tests pass), the payload is
correct (backend tests pass), and e2e asserts the *absence of wrongness* — a
card that renders nothing produces no `NaN`, no `undefined`, no missing
geometry. Full analysis: `SILENT_FAILURES.md` **3n**.

Fixed structurally: the panel resolves the three fields from `.screening`
itself, so a field cannot go dark by somebody forgetting one of four call sites.
An explicit top-level value still wins, so the coach page's deliberately
narrowed object keeps working — and that page now passes `screening` through,
adding no reach it did not already have via its sport-scoped PDF download.

**Do not "tidy" the resolution back to reading only the flat props.** That is
the defect, and reverting it turns 5 of `ScreeningPanel.test.tsx`'s 10 red.

### 70.5 Guards added

- `frontend/src/lib/reportSummary.test.ts` — 16 cases, mostly about what the
  splitter must **refuse**. Mutation-checked: relaxing the marker's trailing
  `\s+` fails the decimal cases; dropping the ordered or rejoin checks each
  fails one.
- Three of the first draft's four guards proved **individually unreachable** —
  disabling any one changed no result. They were deleted rather than kept as
  reassurance, which left the rejoin check genuinely load-bearing. A guard that
  cannot fire still reads as protection, and this project has already been
  bitten by one that matched nothing (`SILENT_FAILURES` 3l). One test was also
  renamed: it claimed to cover an empty point, and an empty point turned out to
  be unreachable.
- `backend/tests/reportSummaryPayload.test.js` — 9 cases pinning both halves of
  the contract, including that the roster JSON never contains the string
  `summaryText`. Mutation: always emitting the key fails 3.
- `frontend/src/components/dashboard/ScreeningPanel.test.tsx` — 10 cases
  asserting each card renders **from the shape the API actually sends**. This is
  the assertion the whole stack was missing.

## 71. The same sweep, run over the rest of the site (2026-09-09)

JC: *"Now do the same for the other parts of the website as well."*

§70 found three cards drawing nothing. This is that hunt generalised: what else
is computed, sent or built, and never reaches a reader?

### 71.1 The scan that had to be checked before it was believed

The first version reported **364 of 379** payload keys as never used by the
frontend — including `cohortZ` and `effectiveBand`, which the hero obviously
reads. That was the tell. Its matcher was ``new RegExp(`\b${k}\b`)``: inside a
template literal `\b` is a **backspace character**, not a word boundary, so the
pattern matched nothing and everything looked dark.

**That is SILENT_FAILURES 3l reproduced exactly, in the sweep written to find
silent failures** — and by the same mechanism CLAUDE.md gotcha 9 warns about,
since `\b` typed into a shell heredoc arrives as `\b`. Rewritten with the
editor tool, holding the pattern as a string, and given a **canary**: the script
now refuses to report anything until it has found four keys known to be present.
Every scan in this project should carry one.

Corrected, it reported 24 candidates against 284 keys.

### 71.2 What was actually dark: seasonality

`seasonality` is computed by `utils/screeningPeriods.js`, shipped on
`GET /athletes/analytics/periods`, and drawn **only by the PDF** (`seasonTable`).
The Programme Activity page received it on every load and rendered nothing.

That contradicts this project's own stated property, which CLAUDE.md puts in
writing: the KPI report is *"drawn from the same `utils/programmeActivity.js`
the page reads **so the screen and the document cannot quote different KPIs**"*.
They did. The document had a section the screen did not.

It also answers a **named stakeholder question** — Dr Thung's "which quarter is
the risky one" — which made it the most expensive thing on the list to leave
hidden.

**The refusal is the feature, and it is drawn more prominently than any finding
the card can produce.** On the current data the panel declines twice over:
`sufficient: false` (all 74 screenings fall in 2026), and the two quarters with
data sit 0.4 points apart, well inside the dead band. So it says *"Not yet a
seasonal reading"*, explains that a worst quarter here is indistinguishable from
the quarter the weaker squads happened to be screened in, and names nothing.

Three properties mirror `seasonTable` deliberately, because the two must not
read differently: ranked by **share** not count (throughput differs by quarter);
the caveat printed **above** the numbers (§68's rule — underneath, it is read
after the reader has already picked a quarter); and a quarter with no screening
shown as **"not screened"**, never as 0%, which would invent a reassuring
reading out of an absence.

Bars are never band-coloured. A red bar would read as a verdict on that quarter,
which is the exact claim the card refuses to make without two years of data.

### 71.3 The one-time code stated its own expiry from memory

`/verify-otp` printed *"The code expires in 10 minutes"* as a literal, while the
server was already sending `expiresInMinutes` on the response nobody read. The
two agreed on the day — `RESET_CODE_TTL_MIN` is 10 — so this is a latent defect,
not a live one: a number stated in two places, in the one flow where being wrong
locks a clinician out of their own account.

Now carried from the server and refreshed by a resend, which issues a new code
with a fresh clock. When it was not told a TTL (a direct navigation), the page
**makes no claim at all** rather than falling back to a second hardcoded 10.

### 71.4 What the sweep cleared, and why that is worth recording

Reported honestly, because "we looked and it was fine" is a result:

- **No dead components.** The four with no JSX call site are a hook
  (`NormChangeNotice`), a module of named exports (`Charts`), and the two ACWR
  components retained by a documented decision.
- **`notifyPrefs`, `freshStats`, `minN`, `fallbackEnabled`** — false positives.
  The first two reach the UI under different wire names (`preferences`,
  `drift`); the last two are function arguments, not payload.
- **`BodyMap.interaction`** — flagged as never passed, and it is: BodyMap builds
  it internally and passes it as a positional argument. The focus ring works and
  its e2e check is honest.
- **`autoRotate`** — never passed because it **defaults to true**, which is the
  documented §38 behaviour. Absence is correct here.
- **`Charts.reference` / `referenceLabel`** — a genuine unused capability: a
  chart can draw a reference marker and nothing asks it to. Left alone. It
  withholds no data, so adding a caller would be a new feature rather than a
  fix, and that is JC's call.

### 71.5 Guard

`npm run e2e` gained section **4e** (86 → 93 checks): the card is on the page,
it states the refusal while insufficient, it names no quarter, the caveat is
**above** the table, empty quarters read "not screened", and every share the
util computed appears on screen. Mutation-verified — hiding the card fails 5 of
the 7.

This is §70's standing rule applied rather than restated: **presence is asserted
where a reader would notice its absence, because a suite that only looks for
wrongness cannot see a missing panel.**

## 72. Hunting fodder, and finding almost none (2026-09-09)

JC: *"remove the fodder code and elements throughout the website"*.

The result is mostly a **negative** one, and it is worth recording as such: after
scanning five categories, two things were removed. A codebase that has shed the
Excel import, the injury model, ACWR, Activity Tracking and Posture Evaluation
could reasonably be full of stumps. It is not — those cuts were made properly,
with code archived or deliberately retained and labelled.

### 72.1 The scan nearly deleted 25 live CSS classes

The first dead-CSS run reported 28 unused selectors. **Twenty-five were live**,
in two distinct ways the scanner could not see:

1. **Modifiers built from a variable.** `const base = 'bodymap-region'` then
   `` `${base}--${state}` ``. The literal `bodymap-region--weak` appears nowhere,
   and all 17 body-map state classes were listed as dead. Deleting them would
   have broken the body map — Module 1, the component CLAUDE.md calls audit-fixed
   and asks to be touched with the smallest possible surface.
2. **A class followed by a template interpolation.** `` `app-shell${navOpen ? ' nav-open' : ''}` ``
   — the trailing delimiter set omitted `$`, so 8 more live classes read as dead,
   including `.sidebar-link` and `.upload-dropzone`.

Both were caught by checking candidates against the source by hand *before*
deleting anything, which is the only reason this section is not a bug report.
Corrected, the answer is **0 dead classes out of 534**.

The scanner was then **mutation-tested**: a planted `.zzz-definitely-dead-canary`
is found. A planted `.card--zzz-dead-modifier` is **not** — the base-is-used rule
excuses it. So the honest claim is not "the stylesheet is provably clean" but
"no plain dead class remains, and 47 modifier classes are excused by a rule that
cannot distinguish a live modifier from a dead one." That blind spot is stated
rather than hidden.

### 72.2 What was actually removed

- **`DotPlot`'s `reference` / `referenceLabel`** — a comparison-line capability
  no caller ever used: two props, the marker span, a sentence of legend copy, and
  the `.dotplot-ref` rule. Removed rather than wired, because wiring it would be
  a new feature and this instruction was to remove, not to add.
- **`alertIfNeeded(id)`** — a one-athlete wrapper whose comment said it was
  "kept for direct callers/scripts". Nothing in `src`, `tests` or `scripts` ever
  called it: the callers it was kept for were never written. `alertMany([id])`
  returns the same object.

### 72.3 What was deliberately NOT removed

- **`AcwrGauge.tsx`, `WorkloadChart.tsx`, `risk.ts`** — unrendered and
  unimported, and **locked**. CLAUDE.md: *"do not delete `risk.ts` either."* The
  ACWR rebuild path (`docs/fyp/ACWR_REBUILD.md`) depends on them. Their CSS
  (`.acwr-gauge-band--*`) stays with them: removing the styles of a retained
  component leaves it broken on the day it is restored, which is worse than an
  unused rule.
- **`ScreeningData.subitems`** — the panel never reads it and four call sites
  pass it (the cargo noted in §70.4). Removing it forces every caller to strip a
  field it legitimately holds, and broke the coach page's narrowed object at the
  type level. The comment explaining the quirk is worth more than the deletion.
- **`fs.realpath`** — the one backend dependency nothing imports, and it is the
  documented transitive `npm run coverage` needs to run at all.
- **57 unreferenced exports** — almost all TypeScript `interface`/`type`
  exports, which are a component's public surface whether or not this repo
  consumes them, plus constants used inside their own module. Churn, not fodder.

### 72.4 Everything else came back clean

0 dead CSS classes, 0 orphan source files (the four candidates are a directory
import, an ambient `.d.ts`, and the two locked ACWR components), 0 unused
dependencies, and no commented-out code — the `^\s*// *(const|return|if…)` sweep
returned six hits, all of them prose beginning with a keyword.

**A third heredoc-escaping failure happened during this pass** (`\$&` arriving
as `\$&`, an invalid regex), which is now three in two days from the same
shortcut. Gotcha 9 is not advice; scripts get written with the editor tool.

## 73. Operational readiness, and a finding I got wrong (2026-09-09)

An assessment of whether AIRMS would hold up in a large sport enterprise named
five gaps. Acting on them found that **one of the five did not exist**, and the
correction matters more than the work.

### 73.1 The health endpoint was already there, and better than the one proposed

`GET /api/health` has existed at `server.js` throughout: `SELECT 1` rather than a
model query, **503 rather than 500** so an uptime monitor reads a sleeping
database as down, and the driver error deliberately logged rather than returned
because the endpoint is unauthenticated. It exists because Aiven's free tier
powers the database off when idle.

The scan reported it missing because it grepped for `'/health'`, `'/healthz'`
and `'/readyz'` — and the route is registered as `'/api/health'`. **A scan is a
claim about the code, and it inherits the blind spots of its pattern.** Third
time this week: `\b` becoming a backspace, the CSS scan calling 25 live classes
dead, and now a route missed by a prefix. Recorded rather than quietly dropped.

### 73.2 Structured logging — `utils/logger.js`

63 `console.*` calls and no logger. On a laptop a human reads the terminal; on
the hosted instance the API is serverless and its output lands in a platform
viewer where nothing can be filtered by severity, grouped by route, or alerted
on. The failure mode is not a missing message, it is a message nobody can find.

**No new dependency** — pino or winston would each add a tree to a project whose
shape is deliberately self-contained packages. One JSON line per event is the
part that matters and it is forty lines.

**The important part is what it refuses to write.** A log is not an audit row:
the audit trail is deliberate and access-controlled, a log lands in a third-party
viewer with weaker access control and longer retention. So `redact()` drops
athlete names, IC numbers, clinician notes, bands, scores, tokens and request
bodies — by key, and by value shape for anything credential-looking — and **fails
closed**: an object it does not positively recognise becomes `[object]` rather
than being serialised, so `logger.error('failed', { athlete })` cannot leak a
roster row. Nine tests, and the two guards that carry the weight were checked by
mutation: serialising nested objects fails the "handed a row whole" case, and
dropping the key filter fails three.

Wired at the **error boundary** (`sendError`) rather than mass-replacing 63
calls: that is where every unshareable failure in every route converges, so
`level:"error"` there is the alert condition for the whole API.

Timestamps are **UTC**, deliberately diverging from `INSTITUTION_TZ` — logs
correlate against platform timestamps, screening *dates* belong to ISN's calendar.

### 73.3 Server-side paging on the roster — opt-in on purpose

`GET /athletes` was unbounded, and the roster UIs filter client-side, so the
whole active roster travels on every load. Measured: **45.3 KB for 62 athletes**,
730 bytes each — about 3.5 MB at 5,000 and 14 MB at 20,000. Fine for ISN, and
the first wall this API meets at institutional scale.

`limit` / `offset` are now accepted, validated (400 outside 1–`MAX_PAGE`=500),
and `X-Total-Count` **always** carries the unpaged total so a caller cannot be
paged without being told what it did not receive.

**The default is deliberately unchanged.** Four pages consume this endpoint as a
plain array and filter it themselves; silently returning the first N would show a
physiotherapist a roster that looks complete and is not — this project's whole
defect class, applied to the list a clinician decides from. So the capability
exists and is tested, and **migrating the UI to use it is a separate, visible
step that has not been taken.** Do not "finish" this by adding a default cap
without also moving the filtering server-side.

Verified live: default 62 rows uncapped, `limit=10` returns a true **prefix** of
the default ordering (so paging cannot drop or repeat an athlete), filters
compose, tail pages work, and a page is 7.3 KB against 45.3 KB. Six e2e checks
(section 4f, 93 → 99).

### 73.4 What was assessed and deliberately not built

Named so the omissions are decisions. **No multi-tenancy** — no `orgId` on any
model, and cohort norms are institution-governed by design, so this is one
institution by construction rather than by oversight. **No SSO/OIDC or MFA.**
**Audit writes remain fire-and-forget**, which the project already records as the
right trade for transparency logging and the wrong one for anything that must be
proven. **The rate limiter is still in-memory and per-IP.** Each is an addition
rather than a fix, and each is JC's call — the first two are the difference
between a strong single-institution tool and an enterprise product.

## 74. The four enterprise gaps, argued and settled (2026-09-10)

§73 named four things AIRMS lacks for enterprise use. JC: *"debate yourself then
do them."* Two were built. Two are refusals with reasons, because building them
would have damaged the artefact rather than improved it.

### 74.1 Multi-tenancy — REFUSED

**For:** it is the single blocker to serving more than one institution, and §73
named it first.

**Against, and decisive:** three separate reasons, any one sufficient.

1. It contradicts a locked decision. Cohort norms are **institution-governed** —
   approved, versioned, pinned as one set (`MASTER_CLARIFICATIONS §12`). AIRMS is
   one institution *by construction*, not by omission. Tenancy is not a column,
   it is a different governance model.
2. **The hosted database cannot be migrated from here.** The Aiven credentials
   are write-only in Vercel (`DEPLOY.md`, 2026-09-04). An `orgId` on nine models
   is an `ALTER TABLE` on both databases, and one of them is unreachable — so the
   change would deploy code the hosted schema cannot satisfy.
3. It is outside the six-module FDD, which CLAUDE.md sets as the scope ceiling.

**What is honest instead:** say in the viva that AIRMS is single-institution by
design, and that tenancy is the first thing a second customer would require.

### 74.2 SSO / OIDC and MFA — REFUSED

**For:** enterprise procurement usually mandates both.

**Against:** there is no identity provider to integrate with. ISN has not offered
one, so an OIDC client would be written against a hypothetical endpoint and
**could not be tested against anything** — untested integration code in a graded
artefact is worse than a documented absence. MFA is more tractable (TOTP), but is
a whole enrolment, recovery-code and reset surface, and is equally outside the
FDD.

**What was done instead:** the adjacent thing that *is* testable — the login
throttle it shares a threat model with (§74.4).

### 74.3 Audit durability — BUILT, but not the way it was framed

The obvious move is to await the audit write inside the caller's transaction.
**Rejected.** A broken audit table would then take down the clinical read it
describes, and refusing a physiotherapist an athlete's record because a logging
table is full is a worse failure than an incomplete trail — and it is the one
that happens at 8am before a session.

But the *silence* was indefensible, because `athlete.view` logging is the stated
justification for leaving medical staff unscoped (§51): "any clinician may open
any record because every open is recorded" only holds if the recording happens.

So the non-blocking property stays and the silence goes. Failures are counted
in-process (the only counter that still works when the database is what broke),
persisted best-effort, logged as `audit.write_failed` so they can be alerted on,
and surfaced on the admin settings payload as `auditHealth` — **null unless
something has actually failed**, because a permanently-green badge teaches people
not to read it. Same shape as §35's scheduled-mail outcomes.

Seven tests. The dead-export guard (`codebaseHygiene` H2) caught the first
attempt: `auditFailures` was exported and wired to nothing, which is the
`winAnsiSafe` pattern exactly — a guard nobody installed. It is now on a route.

### 74.4 Rate limiting — BUILT, and it exposed an older fault

`express-rate-limit`'s default store is a Map in the process. Hosted, the API is
serverless: concurrent invocations each get their own memory and every cold start
empties the counter, so "30 failures / 15 min / IP" was really a limit on how
fast one instance could be hit. Now backed by the `settings` table — the same
place `utils/lock.js` already keeps cross-process state. **The address is hashed
with an HMAC keyed on `JWT_SECRET`**, because an IP is personal data under the
PDPA and a limiter needs to know only that it is the *same* address.

It **fails open** with a loud log: a settings-table hiccup must not become
"nobody at ISN can sign in".

**THE OLDER FAULT.** Making the counter shared exposed that `trust proxy` was
never set, so `req.ip` is the socket address — which on Vercel is the platform's
proxy, *the same for every user*. The in-memory store hid this by rarely filling.
A shared persistent counter would have turned it into **"30 failed logins by
anyone locks out the whole institution"**. Fixed with `app.set('trust proxy', 1)`
— one hop, not `true`, because trusting every hop lets a caller forge
`X-Forwarded-For` and skip the limiter.

Verified against the running server, which is the only way this could have been
caught: 30 failures from one forwarded client return 429 at the 31st, **a second
forwarded client is unaffected** (the property that was broken), and loopback is
exempt.

**Loopback is skipped deliberately.** `npm run audit:access` calls every endpoint
as four roles and *expects* refusals; `npm run e2e` signs in repeatedly. With a
persistent store those accumulate across runs, so the two commands that gate a
commit locked the developer out of the API — which is exactly what happened
mid-verification. Hosted, requests arrive through the proxy and never appear as
loopback, so this exempts nothing in production.

Expired counters are pruned on the scheduler's existing hourly tick, in its own
try-block: housekeeping must not cost the digest its month.

## 75. Dependency audit — one upgrade removed five of seven (2026-09-10)

A whole-project scan for upgrades found the genuinely unexamined area:
**`npm audit` had never been run this session, and the production tree carried a
critical.**

### 75.1 The finding, and its single root

Backend: **13 vulnerabilities — 6 moderate, 6 high, 1 critical.** Five of the
seven high/critical traced to **one** package:

```
pdfjs-dist@4.0.379
  └── canvas@2.11.2            ← the REAL node-canvas
      └── @mapbox/node-pre-gyp
          └── tar@6.2.1        ← the critical
```

The irony is worth stating: `package.json` aliases `"canvas":
"npm:@napi-rs/canvas"` precisely so AIRMS never builds node-canvas (gotcha 6) —
but `pdfjs-dist` declared its own nested copy, so it was in the tree anyway,
dragging a critical `tar` behind it.

**`pdfjs-dist@4.10.38` has no dependencies at all** — upstream dropped both
`canvas` and `path2d`. And it sits **inside the existing `^4.0.379` range**, so
this is a lockfile move, not a version-range decision.

Result: **13 → 8, and 6 high + 1 critical → 2 high + 0 critical.** Real
node-canvas is gone from the tree; only the `@napi-rs` alias remains, which is
what the design always intended.

### 75.2 Verified by rendering, not by the suite passing

PDF rendering is the one thing this upgrade could plausibly break, and no unit
test covers the pdfjs path (`pdfDraw.test.js` exercises **pdfkit**, the writing
side). So it was checked against both real HoloMotion layouts, before and after:

| | before | after |
|---|---|---|
| thung.pdf p1 / p2 / p3 | 459650 / 527924 / 460831 bytes | **identical** |
| nazwan.pdf (38pp, expanded) | — | pages 1, 4, 6 render; `renderForExtraction` returns 1–6 |

**Byte-identical output on every page.** The `Cannot polyfill Path2D` warning is
also gone, because pdfjs no longer attempts it — one less alarming line in the
import log that was never actually a fault here.

### 75.3 The two that remain, and why neither is being fixed

- **`xlsx` (high, no fix available).** SheetJS prototype pollution and ReDoS.
  **Both are parsing-side**, and AIRMS never parses a spreadsheet: the only use
  is `XLSX.write` in `routes/export.js`, generating the backup from its own
  database. The Excel *import* was retired on 2026-07-12 and archived. So the
  advisory is real and **unreachable in this codebase** — which is the answer to
  give if an examiner greps the audit output, rather than a shrug.
- **`nodemailer` (high, fix is a MAJOR to 10.x).** Not taken. A major version of
  the mail client, days from a viva, against a documented SMTP setup that
  already has a stated deliverability caveat, is a poor trade for a
  vulnerability in a path that sends institution-authored text to fixed
  recipients. **JC's call**, recorded rather than silently skipped.

### 75.4 The frontend is deliberately untouched

3 vulnerabilities (2 high, 1 critical), all in **`postcss`**, and `npm audit`'s
only remedy is `next@16` — a **major** framework upgrade. `MASTER_CLARIFICATIONS`
locks the tech stack, `CLAUDE.md` forbids proposing a stack swap without
discussion, and Next 14 → 16 days before submission would put every page at risk
to fix a build-time CSS tool. **Not done, and not a close call.**

## 76. Best available fix for each remaining advisory (2026-09-10)

§75 left three problems marked "not fixed". Asked for the best solution to each,
the answer turned out to be different for all three — and two of them were
fixable without the breaking change npm proposed.

### 76.1 Frontend: override the transitive, do not upgrade the framework

`npm audit` offered exactly one remedy for all three frontend advisories:
`next@16`, a major framework upgrade. That is not the remedy for two of them.

`postcss` (high, 4 advisories) and `nanoid` (high) are **transitive** — Next
merely depends on them, and both have patched releases. An `overrides` block
pins them without touching Next:

```json
"overrides": { "postcss": "^8.5.28", "nanoid": "^3.3.18" }
```

postcss 8.4.31 → **8.5.28**, nanoid → **3.3.18**. Frontend went **3 → 1**, and
`npm run build` succeeds with the whole route table intact.

**The remaining critical is Next itself**, and it is worth knowing what it is
rather than carrying it as a number. The four advisories are: SSRF in **rewrites**,
disclosure of **Server Function** endpoints, RCE on **Windows-hosted** servers,
and RCE in the **Image Optimization API via AVIF**. Measured against this app:

| Advisory | Reachable here? |
|---|---|
| SSRF via rewrites | **No** — `next.config` defines no rewrites |
| Server Function disclosure | **No** — no `'use server'` anywhere |
| Windows-host RCE | **No** — production is Vercel (Linux) |
| Image Optimization AVIF RCE | **No** — the only two `next/image` uses are local PNGs, and no `remotePatterns`/`domains` is configured, so remote images are refused by default |

So the critical is real upstream and unreachable in this deployment. `next@16`
before submission would risk 25 pages to close it.

### 76.2 Backend: the major upgrade was safe, and testing said so

`nodemailer` needed a major (8 → 10). §75 declined it on risk. That was a guess,
and the empirical answer is better:

- AIRMS's entire surface is `createTransport` + `sendMail({to, subject, text, attachments})`.
- Node 22 here, nodemailer 10 requires ≥20.
- After upgrading: **653 tests pass**, the console-fallback transport renders a
  correct reset email, and — the decisive check — **a real Gmail SMTP handshake
  verifies** (`transport.verify()` against the live credentials).

Taken. Five advisories closed, including two highs.

The reachability analysis is kept because it is the viva answer if asked why it
mattered less than it looked: all five needed either an API AIRMS never calls
(`raw`, `resolveContent`, domain allow-lists) or an **attacker-controlled
recipient address** — and there is no such path. `forgot-password` accepts an
email but sends to `user.email`, the *stored* address, using the submitted one
only as a lookup key.

### 76.3 What remains, and the honest recommendation

**Backend 13 → 5** (4 moderate, 1 high). **Frontend 3 → 1.** Both criticals gone.

The last high is `xlsx`, still with no npm fix. Two real options, neither taken
unilaterally:

- **Swap to `exceljs`.** The surface is four calls — `book_new`,
  `json_to_sheet`, `book_append_sheet`, `write` — so the change is contained to
  `routes/export.js`. Removes the advisory outright, from npm, with no CDN.
- **Install SheetJS's own 0.20.x tarball** from `cdn.sheetjs.com`, which is the
  vendor's published fix. It works, but adds a **build-time dependency on a
  non-npm host** — and `DEPLOY.md` already records four separate deploy faults
  that each presented as one opaque error.

**Recommendation: the `exceljs` swap, but not this week.** The advisory is
parse-side and AIRMS only ever calls `XLSX.write` on its own database rows
(§75.3), so the gain is a clean audit rather than closed exposure — worth having
before an examiner runs `npm audit`, not worth churning a working export days
before a viva. **JC's call.**

## 77. The xlsx decision, argued three ways (2026-09-10)

§76.3 left this as JC's call with a recommendation. Asked to settle it, the
recommendation turned out to be **wrong**, and the evidence that overturned it
came from a question asked two messages earlier about Vercel storage.

### 77.1 Option A — swap to `exceljs`. REJECTED on measurement.

The plan in §76.3. Four call sites, contained to one file. Then the numbers:

| | unpacked | direct deps |
|---|---|---|
| `xlsx` | **7.5 MB** | bundled |
| `exceljs` | **21.8 MB** | **9** |

Those nine include `saxes@^5`, `archiver@^5` and `unzipper@^0.10` — all pinned to
majors behind current (6.x, 8.x, 0.12.x) — and `uuid@^8.3.0`, *the same uuid
already flagged moderate through Sequelize*. Swapping would import a fresh
advisory surface to close one.

And the decisive part: the Vercel free tier is at **75% of its 10 GB Function
Storage**, with roughly 44 deploys a week. Adding **+14 MB to every backend
deployment** to fix an advisory that cannot be reached would make a live problem
worse in exchange for a cosmetic one. Rejected.

### 77.2 Option B — SheetJS's own 0.20.3. TAKEN.

npm reports `xlsx` as `range: *, fixAvailable: false`, which reads as "nothing
can be done". That is an artefact of SheetJS having left npm at 0.18.5. The
**individual advisories have real boundaries**:

- Prototype Pollution — vulnerable `<0.19.3`
- ReDoS — vulnerable `<0.20.2`

So **0.20.3 is outside both**, and the vendor publishes it on their own CDN.
Installed from there, with **zero code change** — the four calls AIRMS makes
(`book_new`, `json_to_sheet`, `book_append_sheet`, `write`) are unchanged.

Verified rather than assumed, because a backup that writes without error and
does not open is precisely the §F failure: the real workbook was generated from
the live database **and read back** — 2 sheets, **62 athlete rows and 336 muscle
flags**, matching `measure:facts` exactly.

**Production audit: 4 moderate, 0 high, 0 critical.** From 13 (6 high, 1 critical)
at the start of this pass.

### 77.3 The cost, accepted with eyes open

This adds a **build-time dependency on a non-npm host**. It is documented in
`DEPLOY.md` as the fifth way a build can fail, with the one-line rollback.

Two things make it acceptable where the CDN risk would otherwise have decided it:

1. It fails **loudly and at build time**, with npm naming the URL — unlike the
   four faults in `DEPLOY.md`, which all present as one opaque runtime error.
2. `package-lock.json` pins the **integrity hash**, so the bytes are verified
   even though the registry is not npm's. A substituted tarball fails to install
   rather than shipping.

### 77.4 Option C — leave it. Rejected, but it was close.

The advisories are parse-side and unreachable here, so the security gain is
genuinely near zero; the gain is an examiner running `npm audit` and seeing no
high. That was not worth a 14 MB dependency swap (A), but it *is* worth a pinned
tarball that changes no code and no behaviour (B).

## 78. Next 15, not Next 16 — npm proposed the wrong upgrade (2026-09-10)

§76.1 declined the Next upgrade because npm said the only fix was `next@16`, two
majors ahead, and the advisories looked unreachable. **npm was proposing the
wrong version, and that changed the answer.**

### 78.1 The aggregate range hid the real boundaries

`npm audit` reports one aggregate — `9.5.0 - 15.5.23` — and one remedy,
`next@16.3.4`, because its resolver picks **latest**, not the minimum that fixes.
Broken out, all **seventeen** advisories have a 15.5.x boundary:

```
>=13.4.0  <15.5.24   RCE, Windows-hosted
>=10.0.0  <15.5.24   RCE, Image Optimization API (AVIF)
>=12.0.0  <15.5.21   SSRF in rewrites
>=13.4.0  <15.5.16   XSS in App Router
…and thirteen more, none above 15.5.24
```

**`15.5.24` clears every one.** One major, not two.

### 78.2 Three facts made the migration small

The reasons Next 14 → 15 is usually painful do not apply here, and each was
checked rather than assumed:

| Usual blocker | Here |
|---|---|
| Next 15 needs React 19 | **No** — its peer range is `^18.2.0 \|\| ^19.0.0`; React stays at 18.3.1 |
| `cookies()` / `headers()` / `params` became async | **No such call anywhere** in `src` |
| App Router server-component churn | **57 `use client` files across 25 pages** — the app is client-rendered |

### 78.3 Verified, in this order

`npm audit --omit=dev` → **found 0 vulnerabilities**. Then `tsc` clean, `next
lint` clean, **328 unit tests**, a full `next build` producing all 25 routes as
static — and finally the check that actually settles it: **`npm run e2e`, 99/99**,
a real Chrome driving every role through every page, including the body map
(155/156 regions) and the charts.

Frontend production advisories: **3 → 0**, including the critical.

### 78.4 Backend tail: override what is safe, refuse what is not

`qs` was still moderate at 6.15.3 — the top of its own vulnerable range — pinned
there by Express 4. An override to `^6.16.0` clears it and Express with it,
without an Express 5 major.

**`uuid` was deliberately left.** npm's proposed "fix" is
`sequelize@3.30.0` — a *downgrade* from 6.37.8, which is nonsense — and forcing
`uuid@11+` would hand Sequelize 6 an ESM-only package with a different API to
close a moderate in an internal id generator. Refused, and recorded rather than
carried silently.

**Backend production: 13 → 2 moderate, 0 high, 0 critical.**

---

## 79. Decision support, and how a read-only role got a stateful feature (2026-09-11)

Four things were asked for — name the next action, show what changed, work a
triage queue, compare athletes. They are **four views of one ranking**, so the
ranking lives once in `utils/decisionSupport.js` and every surface reads it.
Built separately they would each grow their own idea of "worst first", and this
project has already paid that bill twice: the band vocabulary ended up defined
four ways, `SMALL_COHORT` five.

### 79.1 The refusals, which are the load-bearing part

- **It does not predict injury. It ORDERS a worklist.** The wording throughout
  is *"see this athlete next"*, never *"this athlete will be injured"* — §33
  applied to a recommendation rather than to a badge.
- **It never invents a reason.** Every entry carries the rules that put it
  there, read from the screening's own persisted `factors`, so the worklist
  cannot disagree with the record it points at and a clinician can dispute the
  ordering on evidence rather than on faith.
- **Never-screened is ranked, but never AS A BAND.** `PRIORITY.never` sits
  *above* green: an athlete nobody has assessed is unknown, not low risk.
  Collapsing those is the §33 reassurance failure, and the mutation registry
  carries an entry that breaks this on purpose.
- **"Reviewed" means "I have looked at this", never "I have cleared this
  athlete."** Clearing an athlete is the band override, and that is audited.
  The tick is keyed on the **screening**, not the athlete, so a new import
  returns them to the worklist — a tick taken in July must not silence a
  September red.

### 79.2 The marker problem, and why the obvious answer was wrong

"What changed **since you last looked**" needs somebody to remember when that
was. The obvious home is a per-user row on the server — and it cannot be, because
storing it is a **write**, and `coach` is read-only by a locked decision
(`MASTER_CLARIFICATIONS §12`). The watchlist (§66) hit this exact wall:
`npm run audit:access` failed with *"a read-only role completed a write"*, and
the lock was kept in preference to the feature.

So the first version shipped a fixed 7-day window for everyone and said so
honestly. That was defensible and still wrong in effect: a server-side marker
would have worked for medical and admin and been silently absent for coach,
giving **the role that most needs a squad summary the worst version of it**.

The resolution is that the marker does not have to live on the server at all.
**The caller remembers it** — the browser holds the timestamp, keyed per user id
because a shared clinic terminal is the normal case at ISN — and sends it as
`?since=`. The server only *filters* by it. No write anywhere, so every role
gets the real feature, including the read-only one the compromise was penalising.

Accepting a timestamp from the client discloses nothing: it **narrows** a set the
caller can already request in full via `windowDays`, and the scope is still
derived from `req.user`, never from the query.

### 79.3 Every failure of the marker points the same way

A client-supplied value has failure modes, and each was resolved toward showing
**more** than necessary rather than less. A noisy panel is a nuisance; a quiet
one is a missed athlete, which is the single outcome this panel exists to
prevent.

| Input | Result | Why |
|---|---|---|
| Valid, recent | used as given (`basis: 'since'`) | the feature working |
| Older than 90 days | pulled forward to the floor (`'clamped'`) | an untouched store must not turn one request into a full-history scan |
| Unparseable | falls back to the window (`'window'`) | a corrupt store must not be able to **empty a clinical panel** |
| In the **future** | falls back to the window (`'window'`) | a shared terminal with a wrong clock would otherwise set the cutoff past every real screening and report *"nothing moved"* over an athlete who went red today |

The future-clock case was **not** in the first implementation. It was found by a
test whose name promised one behaviour while its assertion pinned the opposite —
the name was right and the code was wrong, so the code changed.

### 79.4 The server reports which rule it applied

`GET /api/decisions` returns `changesBasis` and `changesFrom`, and the panel
renders its heading from those — never from whether it happened to send a marker.
The two can differ (clamped, or rejected), and the difference is precisely what a
reader would be misled about: *"Moved since you last looked"* printed over a
7-day window converts **"I have not shown you five weeks"** into **"there was
nothing to show"**.

That is this project's defect class in one sentence, so it is guarded rather than
commented. `DecisionPanel.test.tsx` pins the three headings to the three bases,
and two mutation entries break them.

**Why a jsdom test and not an e2e check:** the change list only renders when
something moved, and on the seeded data nothing has moved inside the default
window — measured 2026-09-11, **0 changes at 7 days and 36 at 90**. `npm run e2e`
walks straight past the entire section and reports green. The one thing worth
guarding here is invisible to the suite that would otherwise cover it.

### 79.5 The marker advances on a click, not on render

Advancing it automatically is tidier code and worse behaviour: a reader who opens
the dashboard, is interrupted, and returns tomorrow would have "seen" a worsening
they never read, and it would never be shown again. **Mark these as read** is
explicit, and the list stays on screen after the click — clearing the panel under
the reader's cursor destroys the thing they just asked to keep a record of having
read.

The honest cost is in the manual (§22.4): the marker is **per device**, and
clearing browser data forgets it. Both of those degrade to the window, which
shows more.

---

## 80. The optimisation pass, and the two places it did NOT find anything (2026-09-11)

Measured before changed, and most of what was measured turned out to be fine.
Recording the negatives matters as much as the fix: a future pass should not
re-audit these from scratch, and "we looked and it was already good" is a
finding.

### 80.1 Latency told us nothing, and query COUNT was the right question

Every endpoint answers in 3–10 ms locally:

| endpoint | median | payload |
|---|---|---|
| `/coach/readiness` | 10 ms | 42.8 KB |
| `/decisions` | 9 ms | 15.0 KB |
| `/athletes?limit=100` | 9 ms | 44.2 KB |
| `/cohorts` | 7 ms | 79.2 KB |
| `/audit?limit=50` | 5 ms | 16.9 KB |

That figure is close to meaningless: MySQL is on loopback here. Hosted, the
database is Aiven across a network and the API is serverless, so what a request
costs is roughly **how many round trips it makes**, not how fast each runs on
this machine — and a stopwatch on a laptop cannot see it.

Counted by hooking Sequelize's own `query` rather than by reading the code,
because an N+1 hides in a loop nobody reads as a loop:

```
5  /api/decisions          5  /api/coach/readiness
5  /api/athletes           4  /api/cohorts
```

**No N+1 anywhere.** Every route already batches: one roster query, one ordered
screening fetch keyed by `IN (...)`, settings, and the auth middleware's user
re-read. Nothing to fix, and that is the answer.

**A false positive, caught by being suspicious of the instrument.** The first
run truncated each statement to 90 characters and reported `/api/decisions`
reading the settings table **twice**. It does not: one is `getSettings()`'s
`findAll`, the other is `reviewed.js`'s `findByPk` for a single key, and the
`WHERE` clause that distinguishes them sat past the cut. Re-run at 240
characters they are plainly different queries. A measurement tool has a
resolution, and a duplicate that only exists below it is the same silent failure
this project keeps finding, one level up in the toolchain.

### 80.2 The real finding was on the client, and dev could not show it

A browser probe against the **dev** server showed four identical `/decisions`
requests per dashboard load. That number is an artefact: React StrictMode
double-invokes effects in development on purpose and not in a production build.
Optimising against it would have been chasing the tooling.

Measured properly against `next start` — a real production bundle, following
gotcha 8's stop-dev → clear `.next` → build order — `/decisions` fires **once**.
But something else did not:

```
                     BEFORE            AFTER
/medical/dashboard   7 calls, me x3    5 calls, no repeats
/athlete/dashboard   6 calls, me x3    4 calls, no repeats
/coach/dashboard     4 calls, me x2    3 calls, no repeats
```

`DashboardLayout`'s session check listed **`allowedRoles` — an array prop — in
its effect dependencies**. Every page passes it as a literal
(`allowedRoles={['medical', 'admin']}`), so React builds a fresh array on each
render and the effect re-ran on every parent re-render; a dashboard re-renders
several times as its panels' data arrives. Three identical round trips to
confirm one session, on a serverless API where each can be a cold start — and on
the very endpoint whose budget ordinary navigation was spending (§3r in
`SILENT_FAILURES.md`).

Fixed by comparing the roles **by value** (`allowedRoles.join('|')`) and
deriving the array back inside the effect, so it has no dependency on the prop's
identity at all. The gate is not weakened: if a page genuinely changes which
roles it admits, the string changes and the check re-runs — pinned by a test
that asserts exactly that, alongside one asserting an equal-but-new array does
not.

**This is the same trap `DashboardLayout.test.tsx` already warned about at the
top of the file** — "a router stub returning a fresh object each render loops
for ever" — reached through an ordinary prop instead of a mock. The mock version
was caught immediately because it hung the test suite; the prop version was
invisible, because its symptom was merely *doing the work three times*. A
correctness bug announces itself. A waste bug does not, which is why it needs
measuring rather than reviewing.

Registered in `npm run mutate` (21 guards): restoring the array dependency fails
the test.

---

## 81. Future-proofing: guarding a defect CLASS, and backing claims that only a deployed system can settle (2026-09-11)

Two problems, and they are the same problem seen from either end.

§79 and §80 fixed specific things. `SILENT_FAILURES` 3r was not really a specific
thing: it was **a correct component wired to a lifecycle hook the platform does
not promise to run**. Unit tests assert the component, integration tests assert
the wiring, and *neither asserts the host is still alive when the callback
fires*. Nothing in this repository could have caught it, because everything in
this repository reads the code or runs it locally.

### 81.1 The line between safe and unsafe, measured rather than reasoned

Two pieces of unawaited work, both looking equally careless in a review, behave
differently on the hosted API:

| scheduled from | lands on Vercel? | when |
|---|---|---|
| during the handler, unawaited (`recordAudit`) | **yes** | immediately — already in flight |
| `res.on('finish')` | **yes** | **3 ms** after the request |
| `setTimeout(…, 1500).unref()` | **yes** | **7.25 s** later, on the *next* request |

**Corrected 2026-09-11.** This section first said the instance is *frozen and
the work discarded*. Measured with a temporary diagnostic (added, measured,
reverted), that is wrong: post-response work is **deferred until the instance is
thawed by another request**, not lost. See `SILENT_FAILURES.md` 3r (continued).

Deferred is the worse failure, because it looks healthy. Anything that must be
ready **before the next request** is reliably too late — that request reads the
old value first, and the store's read-modify-write then writes over the late
update. Reproduced in isolation on the host, six successful requests through a
`skipSuccessfulRequests` limiter three seconds apart:

```
local    999 999 999 999 999 999     decrement always in time
hosted   999 998 997 997 996 995     mostly too late
```

Same code, same store; the only variable is the host.

`tests/serverlessLifecycle.test.js` now guards the class: no `res.on('finish')`
anywhere, `skipSuccessfulRequests` not re-enabled, and `recordAudit` not
"made reliable" by converting it into a post-response hook.

### 81.2 The one the sweep found, and its evidence status

`utils/postImport.js` queues the cohort recompute *and* the at-risk alert email
behind `setTimeout(flush, 1500)` — **`.unref()`ed**, which explicitly asks Node
not to stay alive for it — while the commit route responds immediately. On a
serverless host that is strictly more exposed than the thing that already failed.
If it never runs, an import reports success having refreshed no norms and
emailed nobody.

**It was unmeasured when first written, and is now measured.** The original note
said so honestly — no import has ever run on the hosted instance (0
`screening.import` audit rows), there is no forensic trace either way, and
committing one of the three demo reports to find out would spend an athlete's
first-screening moment belonging to Dr Thung and Dr Hoo.

The temporary diagnostic settled it without touching clinical data. An unref'd
`setTimeout(…, 1500)` scheduled during a hosted request landed **7.25 seconds
later, on the next request** — so the timer is not discarded, it is *deferred
until something else thaws the instance*.

**That makes the case stronger, not weaker.** "The work is lost" would at least
be consistent; "the work happens whenever somebody next calls the API" is a
queue whose latency is set by unrelated traffic. After the last import of a
Friday afternoon, the next call may be Monday — and the alert email about a red
athlete waits with it, while the import reports success.

Fixed for that reason, and the cost is small and measured: awaiting is
**50–200 ms** (a full local recompute, three runs). Where deferring is unsafe the work runs inside the request; on a
long-lived process the debounce survives untouched, so N commits are still ONE
recompute. Both halves are asserted by **behaviour under both platforms**, not by
grepping for the constant, and the in-request path is **bounded**: `flush()`
re-queues when another process holds the recompute lock, so an unbounded drain
loop would hang an HTTP request for as long as somebody else's recompute lasted.

### 81.3 `npm run verify:claims`

Every other guard here checks the code. This one asks a **running instance** and
prints the number it got:

```
cd backend; npm run verify:claims              # local  (8/8, 1 not measurable)
cd backend; npm run verify:claims -- --hosted  # deployed (10/10, 2026-09-11)
```

It covers exactly the claims that a code reading cannot settle: the throttle
counts failures and a success forgives them; `/auth/me` is outside it; an
`athlete.view` row actually lands; the change marker is honoured, clamped, falls
back on garbage, and cannot be hidden by a wrong clock; and `coach` gets the
feature while still being refused the write.

Two properties are deliberate. It **skips** the throttle claims locally rather
than passing them — loopback is exempt from the limiter by design, so a green
tick there would be meaningless, and a guard that reports success where it cannot
measure is the exact failure this document is about. And it is **paced**:
verifying a rate limiter by hammering the host is how this machine tripped
Vercel's bot protection and locked itself out for twenty minutes.

### 81.4 The scanner that was silently inert, again

The new lifecycle scanner stripped comments with `^\s*//.*$` per line. In
JavaScript `.` does not match `\r`, and this repository holds **mixed line
endings** — files committed earlier are CRLF, files written this session are LF.
So the stripper matched nothing on every pre-existing file, and the scan reported
`routes/auth.js` as an offender for a line that is a *comment about* the hazard.

The canary did not catch it. The canary checked `utils/authThrottle.js` — a file
written that same day, in LF, the single format where the stripper worked. **A
control that only exercises the happy path is not a control**, which is
`SILENT_FAILURES` 3l one layer out: the guard was fine, its *verification* picked
the wrong subject. The control now checks one CRLF file and one LF file, and
asserts the stripper still leaves real code behind.

The three pre-existing strippers (`codebaseHygiene`, `scriptImports`,
`recompute`) were checked against a CRLF sample and are all safe — they do not
anchor with `$`. Recorded as a checked negative so nobody re-audits them.

---

## 82. The dependency upgrade pass — and the four refusals it earned (2026-09-12)

Every package was considered. What shipped is everything that could be **shown
still to work**; what did not ship is recorded here with the measurement that
stopped it, because "we are on an old version of X" is a viva question and
"nobody tried" is a bad answer.

### 82.1 The fingerprint that made the risky half decidable

The PDF pipeline has no unit test that can see it — it needs a real report, a
real canvas and a real OCR pass. So a baseline was taken **before** anything
moved, from two genuine HoloMotion reports:

| | render | OCR redaction box | prescription |
|---|---|---|---|
| `thung.pdf` | 1191×1684 @2 | `ocr {144, 258, 96, 20}` | `null` (compact layout) |
| `nazwan.pdf` | 1192×1686 @2 | `ocr {233, 576, 415, 29}` | 48 exercises |

Those numbers are the instrument. Every upgrade below was judged by whether they
came back identical — and the prescription figures match the ground truth
CLAUDE.md has carried since the parser was written.

### 82.2 Upgraded

**In-range across all three packages** (`npm update`), then these majors:

| package | from → to | what it cost |
|---|---|---|
| `express` | 4.22 → **5.2** | nothing. Every route pattern here is simple — no wildcards, optionals or regex — which is where Express 5 breaks. Both query-shape guards (§48) still answer 400. |
| `multer` | 1.4.5-lts → **2.3** | nothing. Verified with a real multipart upload of a 12-page report. |
| `pdfjs-dist` | 4.10 → **6.3** | one API change, below. |
| `@napi-rs/canvas` | 0.1.100 → **1.0.9** | see the coupling, below. |
| `bcryptjs` | 2.4 → **3.0** | nothing. New hashes are `$2b$`; **6/6 existing `$2a$` hashes in the database still verify**, which is the only question that mattered — a failure there locks out every account. |
| `pdfkit` | 0.18 → **0.20** | one resolution fix, below. |
| `dotenv` | 16 → **17** | a promotional banner on every load, silenced with `quiet: true` at all seven call sites. |
| `concurrently` | 8 → **10** | one path fix, below. |

**pdfjs and canvas are COUPLED, and neither can move alone.** Upgrading either
one by itself **segfaults** the render path — a hard native crash, not an
exception. Together they work and reproduce the baseline exactly. Anyone
bisecting these must move both.

pdfjs 6 also removed `doc.destroy()`; teardown is now `loadingTask.destroy()`.
Fixed at all three call sites and wrapped in `try/finally`, which the old code
was not — `prescriptionFromPdf` released nothing at all, so every import leaked a
document, and under 6 that is a worker process each time.

**The end-to-end proof.** A real report through the live API on the new stack:
the name comes back `██████`, every value matches, and
`npm run verify:vision` reports **GROUND TRUTH REPRODUCED** — all scalars, all
25 subitem cells, muscle flags and the summary.

### 82.3 Refused, with the measurement

- **`tesseract.js` 5 → 6 or 7.** Breaks name redaction. The OCR stops finding the
  name and the code falls back to blanking a large region:
  `method "ocr" box {144,258,96,20}` becomes
  `method "fallback:name-not-found" box {0,101,691,758}`.
  It still reports `redacted: true` — a naive check passes — but a 691×758
  blackout covers the gauges the vision model reads, so extraction would degrade
  while redaction *looked* fine. Both 6 and 7 do it; 5.1.1 is exact.

- **`@napi-rs/canvas` 1.0.9 alone** and **`pdfjs-dist` 6 alone** — segfault, as
  above. Only the pair is viable, and the pair shipped.

- **Next 15 → 16** (and the `eslint` 9 + flat-config migration it forces).
  Next 16 builds, type-checks and passes all 339 frontend tests. It was still
  refused, on what comes next: `eslint-config-next@16` requires ESLint ≥9, and
  its new `react-hooks` rules report **38 errors across 19 files** — 24
  `set-state-in-effect`, 14 `refs`. These are new opinions, not newly found bugs,
  and the prescribed fix does not fit this app: the flagged effects read
  `localStorage`, which is unavailable during SSR, so the lazy-initialiser form
  the rule wants would break hydration. **14 of the 38 are in `BodyMap.tsx`** —
  Module 1, audit-fixed, "touch with the smallest possible surface". Refactoring
  it for a style rule, days before a viva, against a version that fixes no
  vulnerability and adds no feature we need, is a bad trade.
  Next 15.5.25 is current, supported and clean on `npm audit`.
  *If it is ever revisited:* Next 15.5 already warns that `images.qualities` must
  be configured for 16 — that is a real prerequisite, not a guess.

- **`uuid` 11 / `sequelize`'s 2 moderate advisories** — unchanged and still
  refused for the reason in §76: it would hand Sequelize 6 an ESM-only package
  with a different API, to close a moderate in an internal id generator.

### 82.4 Two breakages that looked like corrupt installs

Both were absolute paths into `node_modules`, and both failed with a bare
`MODULE_NOT_FOUND` naming a file that plainly exists — which reads as a broken
install rather than a moved entry point, and costs ten minutes each time.

- `guide-to-pdf.js` required pdfkit by **absolute directory path**. pdfkit 0.20
  dropped `main` for `exports`, and Node does not consult `exports` for absolute
  paths. Now the bare specifier.
- `scripts/dev.js` hardcoded `concurrently/dist/bin/concurrently.js`;
  concurrently 10 renamed it to `index.js`. Now read from the package's own `bin`
  field, which survives a rename.

The `npm ci` that followed also re-triggered **gotcha 7** — OneDrive dehydrating
`node_modules` into reparse points, presenting as `errno -4094 UNKNOWN read` from
the ESM loader. The documented fix (`npm ci` in the affected package) cleared it.

### 82.5 Where it ended

```
backend 47 suites / 700 tests · frontend 20 / 339 · 23 mutations caught
audit:access clean · verify:claims 8/8 · e2e 110/110 · guide:pdf clean
verify:vision GROUND TRUTH REPRODUCED · npm audit: frontend 0, backend 2 moderate (§76)
```

---

## 83. One reading order for the six scores (2026-09-12)

JC, on seeing the Q2 → Q3 change chart: *"I thought I asked for different
prioritization for this bar no? Total score on top, the supporting elements on
the bottom"*.

He had. **§50, "The two scores lead every dashboard"**, put HoloMotion's Total
Score and Exercise Risks at the top of the admin, medical and coach dashboards,
for the reason §21 gives: Total Score is the headline *because* it is the one
figure a clinician can check against the printed report in their hand. The change
chart had not been included in that change, and §26 had independently decided to
sort it **biggest-mover-first**.

### What that produced

On the seeded Q2 → Q3 pair, ordering by magnitude read:

```
Symmetry +4.8 · ROM +4.6 · Stability -2.7 · Total Score +1.6 · Exercise risks -1.4 · Indicator -0.8
```

Total Score fourth of six, underneath three of its own components — because on a
real report Total Score **is** the mean of the subitem table (§34), so ROM,
Stability and Symmetry are not peers of it, they are what it is made of. The
layout said the opposite of the arithmetic, and of every other panel in the app.

### The decision

**The order is a property of the measure, not of this period's arithmetic.**
`backend/src/utils/periodScores.js` declares it once:

| | | why |
|---|---|---|
| 1 | `totalScore` | HoloMotion's printed headline — checkable against the PDF (§21) |
| 2 | `exerciseRisks` | the report's other printed score; the pair that leads every dashboard (§50) |
| 3-5 | `rom`, `stability`, `symmetry` | what Total Score is the mean of — they explain the line above them |
| 6 | `overallIndicator` | AIRMS's own derived, cohort-normed score — last, precisely because §21 demoted it from the headline: it is the one score nobody can check against anything |

Both renderers stopped sorting: `MetricDeltas` (`frontend/src/components/charts/Charts.tsx`)
and `changeBars` (`backend/src/utils/pdfDraw.js`). The screen and the document
must not order the same six rows differently — the same rule that put the
holistic report's charts and the dashboard's on one util (§30).

### What the old sort was actually buying, and whether it is lost

Nothing that the chart does not still give. **Bars share one scale**, so the
biggest move is still the longest bar and is found at a glance — magnitude was
never carried by position. What sorting *cost* was a stable reading order: the
list rearranged itself every time the filter changed, so a reader looking for one
score had to re-find it in a new place each time.

### The same list, in three more places

`PERIOD_SCORES` could not simply be imported by the frontend — the two packages
are deliberately self-contained because Vercel builds them from different roots
(the reason `shared/facts.js` is a generator and not a workspace, §53). So the
order existed as copies: `COMPARED_METRICS` in `TrendStrip.tsx` and `TREND_COLS`
in `ScreeningHistory.tsx`, **both of which led with the indicator** — putting
AIRMS's unverifiable score first on the athlete's own history, above the Total
Score printed on the report in their hand. Both reordered.

The labels stay per-package and are deliberately different — `Total score` /
`Total Score` / `Total`, the last because that column is narrow. That is
CLAUDE.md's standing rule that *what is shared is FACTS, not presentation*, so
only the **keys** are pinned.

`backend/tests/scoreOrder.test.js` reads each copy as text and pins its key order
to the backend's. It asserts the number of keys it found **before** comparing the
order, because a scan that matches nothing otherwise reports a perfect empty
agreement — SILENT_FAILURES 3l, the defect this project keeps producing.

### Three guards, all mutation-checked

| guard | mutation | result |
|---|---|---|
| `changeBars` draws in caller order | reinstate the `.sort` | caught |
| `MetricDeltas` renders in caller order | reinstate the `.sort` | caught |
| the frontend copies cannot drift | move the indicator to third in `TrendStrip` | caught |

The PDF guard asserts on the **drawn page** — it reads the row labels back off
the document through `textOf` rather than grepping `pdfDraw.js` for `.sort(`,
because what the reader sees is the only thing worth pinning. The frontend one
reads them out of the rendered markup for the same reason.

Registering the frontend mutation **failed first**, usefully: `Charts.tsx` is
CRLF, so a two-line `find` matched nothing. `applyMutation` reported *"the
registry is stale"* and exited non-zero rather than reporting a healthy guard —
which is exactly the behaviour that entry was given after SILENT_FAILURES 3s. The
anchors are single-line now.

### 83b. And then the same six rows said different words

Reading the order off both rendered pages to confirm the fix showed the next
thing:

```
/admin/dashboard   Total Score  Exercise risks  ROM  Stability  Symmetry  Indicator
/admin/activity    Total score  Exercise Risks  ROM  Stability  Symmetry  Overall indicator
```

Two admin screens, the same six rows, the same six numbers, **four different
words**. Counted across both packages, `Total Score` appears 69 times and
`Exercise Risks` 33, against 2 and 8 for the lower-case forms — so this was two
outlying definitions, not a house style.

**Decided:** the two printed scores are spelled **as HoloMotion prints them** —
`Total Score`, `Exercise Risks`. They are proper nouns off the report, not
descriptions AIRMS invented, and §21's entire argument is that a clinician can
lay the screen beside the PDF and check them; renaming the line weakens exactly
that. `Overall indicator` keeps sentence case because it **is** ours and appears
on no printed report.

**ScreeningHistory keeps its compact labels** — `Total`, `Ex. Risks`,
`Indicator` — for the reason `BAND_SHORT` exists alongside `BAND_LABEL`: the
sparkline cells are narrow. That exception is now **asserted rather than
assumed**, and named string by string. The obvious rule — *a compact label must
be shorter than the full one* — was written first and then rejected: it waves
through `Injury Risk`, which is shorter than `Exercise Risks` **and a different
measure**. The mutation proving the guard uses precisely that string.

| guard | mutation | result |
|---|---|---|
| one measure, one name across the two admin screens | `Exercise Risks` → `Exercise risks` in TrendStrip | caught |
| a compact label may abbreviate, never rename | `Ex. Risks` → `Injury Risk` | caught |
| the printed scores keep HoloMotion's spelling | `Total Score` → `Total score` | caught |

Confirmed the same way the ordering was — off the rendered page, both screens now
reading `Total Score · Exercise Risks · ROM · Stability · Symmetry · Overall
indicator`.

```
backend 48 suites / 708 tests · frontend 20 / 339 · 29 mutations caught
```

---

## 84. A security review and an optimisation pass, both measured (2026-09-12)

JC: *"NNow check the stuff if it is secure and if it can be further optimized"*.

Two passes. The security one found one gap worth closing and two worth hardening;
the optimisation one found **no performance problem to fix**, and the most useful
thing it produced was a measurement that stopped me reporting a defect that was
not there.

### 84a. What was checked, and what held

Checked by measurement, not by reading: no secrets or key material in tracked
files; no `eval` / `new Function` / `dangerouslySetInnerHTML` / raw `innerHTML`
anywhere in either package; every `sequelize.query` either a constant or
parameterised through `replacements`; `helmet` on with HSTS, noSniff and
frameguard at their defaults; CORS an explicit origin list rather than a
reflector; `trust proxy` set to **1** hop, so `X-Forwarded-For` cannot be spoofed
past the limiter; uploads capped at 20 MB through `memoryStorage` with a
`fileFilter`; **every** `Content-Disposition` filename passing through
`fileSlug`, which strips to `[\w.-]` and so cannot carry a quote or a CRLF;
`bcrypt` at cost 12; the `User` default scope excluding `password`,
`resetTokenHash`, `resetTokenExpiresAt` and `resetCodeAttempts`; login and
forgot-password both non-enumerating by construction; the one-time code stored
only as a hash, single-use, five attempts; and no route performing a mass
assignment from `req.body`.

`npm audit`: **frontend 0**, backend **2 moderate** - the recorded `uuid`-via-
`sequelize` finding (§76), which affects v3/v5/v6 with a caller-supplied buffer;
Sequelize uses v4.

### 84b. The gap: nobody had asked the questions as *nobody*

`npm run audit:access` calls all 65 endpoints as four roles and prints
*"coverage: every endpoint in the route table is probed"*. **Every one of those
probes sends a token.** So the matrix answered "what may each ROLE reach" and
made no claim at all about the unauthenticated caller - while its own coverage
line reads like it covers everything.

That is this project's defect class aimed at its own guard. A route registered
without `auth` would appear in the matrix working for all four roles, exactly as
designed, and nothing anywhere would say it was also open to the internet.

Measured: **all 65 endpoints answer 401 with no `Authorization` header**, except
the four sign-in routes that are unauthenticated by design. So nothing was wrong
- the finding is that nothing was *checking*.

`audit:access` now has an anonymous phase. Two details are deliberate:

- **The open-by-design set is derived from the existing `EXEMPT` map's reason
  string**, not written out a second time. Two lists drift, and this pair would
  drift in the dangerous direction: a new unauthenticated route added to a second
  list would be excused from the check by the very edit that created it.
- **It has a floor.** The phase is an absence check, so if that filter ever
  matched nothing every route would be expected to 401 and the sign-in endpoints
  would be reported as findings; if it matched everything the phase would pass
  while asserting nothing. The count is pinned to a handful and the run fails
  loudly outside that.

**Proven by breaking it**: `auth` was stripped from `GET /athletes/meta/sports`,
the audit reported `GET /api/athletes/meta/sports -> 200` and exited 1, and the
route was restored (`git status` clean).

### 84c. Two hardening items, neither a live hole

**The verifier now pins its algorithm.** `jwt.verify(token, secret)` with no
`algorithms` accepts whatever the token's header claims, filtered by key type -
and because the secret here is a *string*, jsonwebtoken 9 already restricts that
to HMAC, so `alg: none` and the RS256-public-key-as-HMAC-secret confusion are not
reachable today. The reason to name it anyway is that the protection is a
property of the **key type**, not of this code: move `JWT_SECRET` to a PEM or a
KMS handle and the implicit restriction changes underneath a file that never
mentioned it. `signToken` names the same algorithm, so the pair cannot drift into
"signed one way, also accepted another way".

**The process refuses to start without `JWT_SECRET`.** Without it the app failed
*closed* - `jwt.verify(token, undefined)` throws so every request 401s, and
`jwt.sign` throws so login 500s - which is the right direction and the wrong
diagnosis: a deployment that lost the variable presents as a database fault on one
endpoint. It is the one env var whose absence is both fatal and invisible
(`MYSQL_*` is diagnosed by `connectDB`, `SMTP_*` has a documented console
fallback, `VISION_*` self-disables the uploader with a message on the page). The
check sits at module scope so it fires under `npm run dev`, `mail:tick` and the
serverless import alike - not inside `listen()`, which Vercel never calls.

`tests/authHardening.test.js` guards both, and the second test spawns a process
rather than requiring the module, because the behaviour under test is
`process.exit`. It runs from `tests/` rather than `backend/`: `server.js` calls
`dotenv.config()`, which resolves relative to CWD, so running it from `backend/`
would restore the variable from the developer's own `.env` and the test would
assert nothing. **The first version did exactly that and passed.**

### 84d. Optimisation: the measurement that prevented a false report

Every page was opened in a real browser with the network recorded. In **dev**,
almost every page fetched something twice - `/athletes/analytics/periods` twice
on the admin dashboard (32 KB where 16 would do), `/decisions` twice on medical
and coach, `/screenings/reliability` and `/screenings/athlete/:id` twice on the
athlete dashboard.

None of it is real. `reactStrictMode` is on, so React double-invokes effects in
development on purpose. Re-measured against a **production build** (stop dev ->
`rm -rf .next` -> build -> `next start`, per CLAUDE.md gotcha 8), **every
duplicate disappears**. This is the same trap §80 already documented for
`/auth/me`, which is why the production re-measure happened before anything was
written down.

| page | production | |
|---|---|---|
| `/admin/thresholds`, `/medical/cohort-norms` | 4 calls · 81.5 KB | `/cohorts` is 79.2 of it |
| `/admin/audit` | 4 calls · 78.4 KB | roster 44.2 + trail 32.2 |
| `/medical/dashboard` | 5 calls · 59.5 KB | |
| `/coach/dashboard` | 3 calls · 47.0 KB | |
| `/admin/dashboard` | 5 calls · 30.2 KB | |
| `/athlete/dashboard` | 4 calls · 5.9 KB | |

Server side, timed five times each: everything answers in **3-21 ms** except
`/athletes/analytics/periods` at **38-70 ms**. Query counts per request, taken
with `SQL_LOG=1`: `/coach/readiness` 1, `/audit` 3, `/athletes` 4, `/cohorts` 4,
both analytics endpoints 4, `/decisions` 5, `/athletes/:id` 10 (it re-reads the
user, writes the `athlete.view` row and resolves cohorts). **Four queries for 56
athletes is the absence of an N+1**, which is the thing worth stating. Bundle:
103 kB shared, heaviest route 152 kB.

**Conclusion: there is no performance problem here to fix**, which is the same
answer §31's optimisation pass reached and for the same reason - it was measured
rather than assumed. The one inefficiency that survives a production build is
`/admin/personnel` issuing four `GET /users?role=...` calls where a multi-role
query would do one; they are already in a `Promise.all`, so the wall cost is
roughly one round trip and the saving is three auth-middleware user reads.
**Not done**: it adds query-parameter surface to an endpoint for no measurable
gain, and §48 has already ruled once on this endpoint family that a query
parameter has a SHAPE. It is recorded here so the next person measures rather
than rediscovers.

```
backend 49 suites / 714 tests · frontend 20 / 339 · 31 mutations caught
audit:access clean incl. the new anonymous phase · e2e 110/110 against a
PRODUCTION build · npm audit: frontend 0, backend 2 moderate (§76)
```

---

## 85. Four open items, argued out and settled (2026-09-12)

JC: *"Debate yourself and build it along with the others"* — the four things
listed as what was left once the module scope closed. Taking §51's precedent
(*"Asked to argue them out and act, I did — two produced changes, two did
not"*), each is argued here rather than merely done. One of the four reversed
the recommendation the docs had been carrying.

### 85a. Which of the four is worth doing first, and why the order is not obvious

**The case for the page-mount test going first** is that it closes a *class* of
defect, while Chapter 4 is a document nobody's code depends on. This repo's
whole method is that a class-level guard beats an instance-level fix, and the
frontend blind spot has been named in CLAUDE.md for weeks.

**The case for Chapter 4 going first, which wins**, is that the artefact being
graded is not the system. Every module is functional and has been since
2026-09-06; what a panel reads is the report. A use-case table five weeks behind
the build does not merely omit the four decision aids — it actively misdescribes
the system under examination, and the strongest single thing here (the worklist)
is the thing missing. A test gap costs a defect that might exist; a document gap
costs marks that certainly do.

That argument only holds because the system is finished. Six weeks ago it would
have been the wrong way round, and the reason to write it down is that the
correct order changed without anybody announcing it.

### 85b. The invitation TTL: the recommendation the docs carried was wrong

`REFERENCES.md §4` set out two options and **recommended keeping 7 days and
citing the deviation honestly**. That recommendation is now reversed, and the
reason is a measurement rather than a re-reading.

**The case for keeping 7 days** rested on one usability claim: an expired code
means asking an administrator, and a clinician invited on a Friday should be
able to act on Monday. `/activate` said exactly that — *"Ask the administrator
who set up your account"* — and only `POST /users/:id/invite`, admin-only, can
re-send.

**Measured 2026-09-12, and it is false.** An invited account exists and is
`isActive`; it simply holds a random password that was hashed and discarded
unread. So the ordinary forgot-password flow works on it. Probed end to end —
create with `invite: true`, `POST /auth/forgot-password`, then a deliberately
wrong OTP, which came back *"4 attempts remaining"*, a message only reachable
when a live code is actually on the row. The remedy for an expired invitation is
self-service, already built, already hardened at ten minutes and five attempts,
and needs no administrator at all.

**And the standard's figure cuts the other way from how it was read.** SP
800-63-4 Vol. A §3.8's 24 hours applies to a code sent to a **validated** email
address. AIRMS's address is typed by an administrator and validated by nothing,
so a typo puts a credential-establishing code in a stranger's inbox — and the
TTL is precisely how long it sits there unattended. An unvalidated address
argues for the **shorter** window. The deviation was resting on the weaker half
of the comparison.

**Settled: 24 hours.** The code is still single-use, still grants no access by
itself (until it is used the account has no working password, so this is an
enrolment risk rather than an authentication one), and still burns after five
wrong guesses. Reverting is one constant plus the `/activate` copy.

Three things travelled with it:

- `/activate` now **links to Forgot password** first. The old copy was not wrong
  about what an administrator can do; it was the wrong *first* answer, and
  sending a clinician to go and find a person when a link would have done it is
  a dead end nobody reports.
- The invitation email **names the self-service path**, because the short window
  is only reasonable given that path and the invitee is the one person who
  cannot be told about it afterwards.
- A wording bug was found on the way. The call site passed
  `expiresInDays: Math.round(TTL / 1440)`, which at 24 hours prints **"expires
  in 1 days"** and at anything shorter prints **"0 days"** — an email telling
  its reader that a live code is already dead. `humaniseWindow()` now takes
  minutes and words them, using days only from two days up: *"expires in 1 day"*
  reads as "some time tomorrow", while *"24 hours"* is the same fact told
  usefully. Asserted across the range, not against the one string.

### 85c. Chapter 4 was five weeks behind, and contradicting itself twice

`REPORT_TABLE_4-1.md` — *the authority for Chapter 4* — stopped at UC-60 and was
last revised 2026-08-06. Everything since had no use case: the four decision
aids (§79), the clinician watchlist (§66), the roster triage pane (§65), the
instrument's written summary (§70), on-screen seasonality (§71), programme-tier
comparison (§68), read-auditing (§51), and the named recall checklist. Eleven
capabilities. **UC-61–71 added.**

Two contradictions were already inside the document:

| | said | was |
|---|---|---|
| the sentence that counts the use cases | 47 | 60 rows |
| the note listing the roles that ship | "Four roles ship" | Executive is the actor on four rows, and has been since 2026-08-08 |

Both were introduced the same way: UC-48–60 were appended without returning to
the prose that describes them.

**`tests/reportTable.test.js` is the tripwire.** It pins the stated count to the
row count, demands contiguous UC numbering with no gap or duplicate, requires a
title on every row, and checks that every shipped role is the actor somewhere.
It cannot know what has been built but not written up — no guard can — which is
exactly why the *count* is the thing to guard: it is what makes somebody look.

Its first version matched **93 rows against a 71-row table**, because the
provenance table above and Appendix C below both carry `| UC-n |` cells. A count
assembled from three tables is not a count of anything; it is now sliced to one
section, with the section heading asserted unique (§68.4).

### 85d. The first test that mounts a page.tsx

`frontend/src/app/athlete/dashboard/page.test.tsx`. The athlete dashboard over
`medical/dashboard` deliberately: 218 lines against 1043, and it is the page
whose reader **is** the at-risk person, so the audience wiring matters most
there. Module 1 is audit-fixed — this reads it and changes nothing.

**What it covers that nothing else can.** `pageWiring.test.ts` reads page source
and says of itself that it cannot see a prop computed at runtime. `npm run e2e`
sees everything — but only against the **seeded** database, where every field is
populated because the seeder populates it. A record from ISN is not obliged to
be that tidy. So the new coverage is the **sparse payload**: an athlete added
from the ISN directory, screened once on a compact report, with `screening:
null`, empty `risks` and no optional fields at all. That is where §54's rule
bites, and no existing suite can reach it.

**Mounting it immediately taught two things.**

*A page is not one fetch.* The first version answered every `api.get` with the
athlete payload and failed with `rows.map is not a function` from inside
`ScreeningHistory` — because the page renders a **tree** of components that each
fetch their own data once mounted. The stub is now a router whose default
**throws**, so a page that grows a fifth fetch fails loudly instead of handing
that component a plausible wrong shape.

*`\b` anchors are wrong on a `textContent` assertion.* `textContent` concatenates
across element boundaries with no separator, so the page genuinely reads
`...No indicators flaggedYour latest screening is...`. There is no word boundary
between `d` and `Y`. That surfaced loudly on a positive assertion — and the same
anchor on a **negative** one fails silently in the dangerous direction:
`not.toMatch(/\bthis athlete\b/)` passes against a page reading
`flaggedthis athlete`, i.e. against the exact bug it exists to catch. Every
negative in the file is unanchored now.

It runs in **0.87 s**. Left un-stubbed, the two canvas/geometry components took
it to **25 seconds** with a wall of `HTMLCanvasElement.prototype.getContext`
errors — and a 25-second suite in front of a commit gets skipped, while a wall
of expected errors is where a real one hides. Both are still mounted, just
stubbed; e2e asserts in a real browser that they draw 155 regions and 2 SVGs on
this same route.

Registering its mutations found that the prop value is `audience="self"`, not
`"athlete"` as assumed — and the registry reported *"the registry is stale"* and
exited non-zero rather than reporting a healthy guard.

### 85e. The Gmail sender, and a tile that was reporting into a void

The known limitation — invitations send from a personal Gmail, which to a
clinician reads as phishing — had been documented since the invitation flow
shipped and appeared on **no screen**. It survived three weeks for a specific
reason: it is *configuration, not code*. No test fails, no build breaks, nothing
renders wrong. The first person to notice is the invitee, and deleting an
unexplained six-digit code from a `gmail.com` address is the **correct**
response, so the observable failure is an account that is never activated and a
clinician who never says why.

`senderIdentity()` reports it on the admin Settings payload, with a `concern`
that is null when there is nothing to say.

**And that exposed something worse sitting beside it.** `auditHealth` was
already on that same payload, with a comment explaining that the tile *"stays
absent rather than showing a permanently-green badge nobody reads"* — and
**nothing in the frontend read it.** `grep -rn auditHealth frontend/src` returned
nothing. Audit writes are deliberately fire-and-forget so logging can never fail
the operation it describes, which makes a dropped row silent; this panel was the
one place it stopped being silent, and it was reporting into a void. The trail is
the stated justification for leaving medical staff unscoped (§51), so its health
is a governance fact, not a diagnostic. That is §70 in miniature — a fact the
system held and never showed — and finding it while building the fix for the
same failure one field along is the argument for doing these sweeps at all.

Both now render in one **"Needs your attention"** card, and only when there is
something to say. Verified off the rendered page:

```
Needs your attention
Mail is sent as AIRMS <poseidonapollo11@gmail.com>
Mail is sent from a personal gmail.com mailbox. An invitation or a clinical
alert arriving from a consumer address reads as phishing to a clinician; ISN's
own relay, or a controlled domain with SPF and DKIM, is what real use needs.
This is configuration, not code.
```

### 85f. Checking my own work found three wrong rows, two of them mine

JC: *"rIGHT, CHECK EM FOR ME"*. The eleven use-case descriptions were verified
claim by claim against the code rather than re-read. Most held —
`PRIORITY.never: 2` really does sit above `green: 3`; `ACCESS_ACTIONS` really
does count `athlete.view` as a read; the `isSelf` skip is really there; the
summary panel really is `{summaryText && …}`; the tick boxes really are in the
programme-activity route. **Three were wrong.**

**UC-65 named an Administrator as an actor on the watchlist, and an
administrator cannot reach it.** `routes/watchlist.js` permits `['medical',
'admin']`, so I read the rbac call and wrote both down. The only UI is on
`medical/dashboard`, gated `allowedRoles={['medical']}`. The capability is real,
permitted, and unreachable for one of the two roles I credited — in a graded
document.

That is **§42's shape exactly**: `POST /api/users` accepted four roles while the
Personnel form offered two, so an administrator could not create a colleague
without editing the database. The asymmetry is the whole point — *accepted but
not offered* is invisible, while the reverse crashes.

**UC-49 said the code "expires after seven days"** — in the same commit that
changed the window to 24 hours (§85b). The table was revised and the one row
describing the thing being revised was not.

**UC-49 also listed "Athlete" as able to activate an account.** No athlete
account can ever be invited: `INVITABLE_ROLES` excludes it deliberately (JC,
2026-08-23), because an athlete account also needs a roster record to attach to.
That error predates this revision by five weeks; it is fixed here because it is
the same shape as the one I made a row away.

**Three guards, because all three are machine-checkable and I had just proved a
human misses them.** `reportTable.test.js` now pins the window stated in the
table to `INVITE_CODE_TTL_MIN`, and UC-49's actors to `INVITABLE_ROLES` in both
directions. `surfaceReach.test.js` resolves, per capability, the roles an
endpoint permits against the roles that can open a page reaching it — with every
gap **declared and given a reason**, so the next person writing an actor column
reads the list instead of the rbac call.

It is not an argument that every permitted role needs a screen. Three gaps stand
and are now written down: `admin` and `athlete` on the worklist, `admin` on
mark-reviewed, `admin` on the watchlist. **The worklist one is JC's call** — the
endpoint would serve an admin worklist today, and whether Dr Thung's
institutional role should carry a clinical queue is a scope question, not a
layout accident. The athlete one is almost certainly correct as it stands: an
athlete's worklist is a list containing themselves, which their dashboard
already is.

**Two things went wrong while writing that guard, both caught by the project's
own machinery rather than by me.**

The first version resolved a surface by looking for a `<Watchlist>` component
tag. There is no such component — the watchlist is written inline on the medical
dashboard. The per-capability floor (`hosts.length > 0`) fired instead of the
scan silently reporting every permitted role as a declared gap. It resolves by
**endpoint path** now, one level through components.

Then `guardCanaries.test.js` failed it. That meta-guard derives the set of
corpus scanners rather than keeping a list — *"a corpus scanner that has never
been shown finding an offender is indistinguishable from one that cannot"* — so
a scanner written today is covered today, by nobody remembering anything. It was
right: the file walked a corpus, asserted an empty offender list, and had no
positive control. There is now a canary that runs the real resolver over a
planted corpus and requires it to name the two roles that cannot get there.

Both mutations registered and caught: widening the watchlist's role list
produces an undeclared gap, and each of the two Chapter 4 claims fails when
broken.

```
backend 52 suites / 745 tests · frontend 21 / 346 · 39 mutations caught
```

```
backend 52 suites / 745 tests · frontend 21 / 346 · 39 mutations caught
audit:access clean incl. the anonymous phase · e2e 110/110 · tsc + lint clean
```

---

## 86. A tidying pass on the dashboards, measured rather than eyeballed (2026-09-12)

JC: *"mAKE THE DASHBOARDS LOOK CLEANER"*. "Cleaner" is the kind of request that
invites redecorating, so the four dashboards were screenshotted and then
**audited in the browser** — distinct rendered font sizes, radii, card paddings
and inter-card gaps per page — and only measured inconsistencies were changed.
§29 put the interface on a type/radius/spacing scale; this asked what had since
drifted off it.

### What the audit found

| | before | after |
|---|---|---|
| distinct radii, admin | **9** (incl. `2px`) | 8 |
| distinct radii, medical | 5 | **5, none off-scale** |
| distinct radii, coach | 7 (incl. `7px`) | **6, none off-scale** |
| off-scale card paddings | `12px 16px`, `24px` | on the spacing scale |
| medical page height | 2726px | **2577px** |

The radius scale is 3/6/8/12px plus the pill, so `2px` (two legend swatches) and
`7px` (the coach readiness bar) were the only strays. `7px` was half of a
hard-coded 14px height written out as a literal — it stops being a pill the
moment the height changes, so it is `999px` now.

**What was deliberately LEFT.** `46.5px` on the two headline scores is
`clamp(2.2rem, 5vw, 3.1rem)` — a responsive hero, consistent on all three staff
pages, not a stray. The partial radii (`3px 3px 0 0` on chart columns,
`6px 0 0 6px` on the athlete threshold strips) are one-sided corners built from
tokens on the sides that matter. `15px` on an `.sr-only` paragraph is never
painted. An audit that "fixed" those would be redecorating.

### Three visible changes on the medical pane

**The orphan stat tile.** Four tiles in `repeat(auto-fit, minmax(220px, 1fr))`
rendered three across and one alone on the next row. The first fix assumed the
pane was about 640px and set a 260px floor; **measured, it is 840px**, so that
still gave three columns and still orphaned the fourth. Auto-fit on an even
count is always one width away from going ragged, and guessing the breakpoint is
what produced the bug — it is a fixed two-column grid now, balanced at every
width, collapsing to one below 700px. Scoped to a modifier class so no other
`.stat-grid` in the app moves.

**"Pick an athlete to begin" was a hero and is now a hint.** A full card at 24px
padding — the only 24px card among six at 18px — with a bare `<h2>` at 22.5px, a
size that is not on the scale at all. It also sat BELOW the worklist, so the page
explained how to begin *after* showing where to start. Same words, a slim strip,
on the scale.

**The compare picker was 27 buttons.** It rendered up to 40 chips and the seeded
institution-wide worklist has 24 — four rows of buttons, the busiest block on the
pane, sitting directly above the table they feed. Collapsed to ten with a
**"Show all 24"** worded and shaped exactly like the worklist's own control a few
pixels above, so the page has one idiom for "there is more of this". Entries are
already worst-first, so the ones behind the fold are the least urgent. Anything
PICKED stays visible whatever the cap — a chip that vanished while still counting
toward the five would be unexplainable.

### What was NOT touched, and why

**The coach's three "who to look at" chip rows**, about 26 buttons and the
obvious next target. Those names ARE the content: the card exists to say who to
look at, and each chip opens that athlete. Hiding them would be a content
regression dressed as a cleanup. The coach page was also already the tidiest of
the three staff pages by every measure above.

**The admin dashboard's 14-card stack** (5290px). Every card is internally
consistent; what it lacks is grouping, and adding section hierarchy to the
flagship analytics page is a design change rather than a tidy — JC's call, not a
side effect of this pass.

**One thing found and deliberately not fixed:** the medical dashboard's topbar
and sidebar both read **"Athlete Dashboard"**. CLAUDE.md describes the medical
view as "the athlete dashboard with a clinician's affordances added", so this may
be intended — but as the title of a clinician's roster pane it reads like the
wrong page. Renaming a navigation item is a naming decision.

```
frontend 21 suites / 346 tests · backend 52 / 745 · e2e 110/110 · tsc + lint clean
```

---

## 87. One name per page, everywhere it is written (2026-09-13)

JC: *"Fix it. On that thought, go through the entire website and provide more
consistent and professional naming"* — "it" being the medical dashboard titled
"Athlete Dashboard", flagged at the end of §86.

All twenty authenticated pages were inventoried across the three places a page
name is written: the **sidebar entry**, the **topbar title**, and the **user
manual's per-role navigation table**. All three disagreed.

### The rules, and what each one caught

**1. Every entry is headed by a noun.** "Data Uploading" was the only gerund
among fourteen labels, and it named a mechanism rather than a subject. The page
imports HoloMotion screening reports → **Screening Import**.

**2. One concept, one name.** Report downloading was **"PDF Reports"** for admin
and executive and **"Reports"** for coach. One feature, two names, and "PDF" is a
file format rather than a subject → **Reports** everywhere. This is §33's
band-vocabulary rule applied to navigation.

**3. A label names its own audience's view.** `/medical/dashboard` was **"Athlete
Dashboard"**. The athlete's own page is "My Dashboard", so the clinician's
worklist-and-roster pane was named after somebody else's screen.

Rule 3's first fix was *"Clinical Dashboard"* — and that **broke rule 2**. This
role is "Medical Staff" in the topbar, in Chapter 4's actor column and in the
role enum, and the user manual already had a "Medical Dashboard" section for
this page. A third word for one role is the defect, not the cure. It is
**Medical Dashboard**, which is what the manual had been calling it all along.

**Not renamed, deliberately:** "Athlete Dashboard & Overall Risk Indicator" is
**Module 1's** name in the FDD and Chapter 4. Modules are not renamed here
(CLAUDE.md). Only the page label changed.

### The manual's navigation table described the FYP I system

The worst of it was not a wording choice. The per-role table listed **Injury
Reporting, Injury Logging, Self-Report Review, Injury Analytics** and **Staff
Permissions** — five features deleted by the HoloMotion-only cut on 2026-08-02 —
and had **three columns**, omitting coach and executive entirely, though coach
became first-class on 2026-07-19 and executive was added on 2026-08-08.

A table a month stale is not a typo; it is a copy with nothing holding it to the
original. `backend/tests/navigationNames.test.js` now pins all three copies
together: every sidebar entry's head word is a noun, a route reached from two
roles carries one label, report and norm labels are each single-valued, the
topbar title equals the sidebar entry on every page, the manual's table equals
the sidebar role for role, and the five deleted features are named so they
cannot return.

Two of its own assertions were wrong first and are worth recording:

- **The gerund rule matched the whole label**, so it rejected "Screening
  History", "Screening Analytics" and "Screening Import", where *screening* is an
  ordinary noun modifying the head. A rule that rejects three correct labels to
  catch one wrong one is not the rule; it tests the **head word** now.
- **The manual-table parser ran past the table**, sliced to end of file and
  filtered for lines starting with `|` — sweeping in every later table and
  reporting 16 entries for a 3-entry role.

### A generated inventory that was confidently wrong

Regenerating `SYSTEM_MAP.md` to pick up the renames showed
**`/medical/cohort-norms | public`**. That page is one line — `export { default }
from '../../admin/thresholds/page'` — so its gate and title live in the file it
points at, and the parser, reading only the local source, found no
`allowedRoles` and published a norms-editing screen as reachable by anybody in
the document whose entire job is to say who reaches what.

Nothing was open: the re-exported component carries its own gate. **The map was
wrong**, which is §56.3 for the third time — a plausible table rendered by a
parser that quietly matched nothing. It follows one re-export hop now and reports
`admin, medical`. One hop, deliberately: that is the depth this codebase uses,
and a page re-exporting a re-export still reports `public`, which is visibly odd
rather than confidently wrong.

### The browser tab title: attempted, measured, removed

All twenty pages share one tab title from the root `metadata`, so three tabs open
on the roster, an athlete's record and the norms are indistinguishable.

The obvious fix — `document.title = ...` in an effect in `DashboardLayout`, where
the title prop already is — **does not work, and it was measured rather than
assumed.** The effect body runs (it logged) and `document.title` still reads the
metadata value at 0, 500, 1500 and 3000ms afterwards: Next's App Router renders
metadata as part of the tree and re-applies it after client effects commit. A
manual `document.title = 'PROBE'` from the console sticks, which is what proves
it is the framework and not the page. A clean dev restart with `.next` deleted
ruled out staleness.

**It was removed rather than left in.** An effect that runs, reviews as correct
and changes nothing is this project's signature defect — `winAnsiSafe` shipped
defined, exported, unit-tested and never called. A commented-out intention is
worth more than a silent no-op.

Doing it properly needs a server `layout.tsx` beside each client page exporting
`metadata: { title }`, since a client component cannot export metadata at all.
That is about twenty small files and a second copy of every page name — **JC's
call**, not a side effect of a naming pass.

```
backend 53 suites / 752 tests · frontend 21 / 346 · 43 mutations caught
e2e 110/110 · guide:pdf clean · npm run map current · tsc + lint clean
```

## 88. Athletes could not be given a login at all (2026-09-13)

Found by answering a question, not by a bug report: *"how do we make new
accounts right now?"*

### The gap

`POST /api/users` is the **only** route in the codebase that creates a `User`,
and `INVITABLE_ROLES` excluded `athlete`. The only other place an athlete
account has ever come from is `utils/seeder.js`. So on the hosted instance,
every athlete login that exists is one the seeder made — and an athlete added
by importing their HoloMotion report gets a dashboard nobody can ever sign into.

Measured on the dev database before the fix: **60 of 62 roster athletes had no
account.** The two that did are the seeded demos. The three reports handed to
Dr Thung and Dr Hoo all land in the 60.

`tests/accountLifecycle.test.js` asserted the exclusion and passed, describing
the gap as a deliberate design — which it was, right up until the roster became
a thing real people are added to.

### Why adding `'athlete'` to the array would NOT have fixed it

`users.athleteId` is the column binding an account to its roster row, and
`POST /users` neither accepts nor sets it. The account would authenticate
normally and then be refused from **every** record including its own, by the
self-scope check at `routes/athletes.js`:

```js
if (req.user.role === 'athlete' && req.user.athleteId !== req.params.id) …
```

A login that works, attached to a dashboard that resolves nothing. That is the
silent-failure shape, not a loud error — and it is what a one-word fix produces.

### What was built

`POST /api/athletes/:id/invite` (admin), because the binding must come from the
roster row rather than from a typed field. On the Personnel page it is a
separate **Athlete logins** card driving `AthleteSearchSelect`, so the IC number
is picked and never keyed.

`utils/invite.js` holds `sendInvite` / `inviteBlockedReason` /
`unusablePassword`, extracted from `routes/users.js`. Two routes minting
invitations from two copies is how one of them ends up with a longer TTL or an
uncleared attempt counter — the same reasoning that put the one-time code into
`utils/resetCodes.js` (§85) and the band vocabulary into `utils/bands.js`.

**The address is echoed back before anything is sent.** §85 shortened the invite
TTL to 24 hours precisely because an administrator-typed address is validated by
nobody, so a typo drops a password-setting code into a stranger's inbox for the
whole window. Shortening the window was half the remedy; catching the typo is
the other half, and it was never built. The confirm step names the athlete
beside the address.

### Verified end to end, against a running instance

The mailer is live on this machine, so verification ran against a second backend
on :5099 with `MAILER_DRY_RUN=true` — same database, no outbound mail.

| Step | Result |
|---|---|
| invite a roster athlete | 201, account bound to `000525531052` |
| stored password | bcrypt hash, **not** the random hex — unrecoverable by anyone |
| code | 24h TTL (1439 min remaining), 0 attempts, hashed |
| email copy | "expires in 24 hours", 5 attempts, correct `/activate` URL |
| activate → sign in | works |
| **read own record** | **200** — `Nurul Raj · Swimming` |
| read another athlete | **403** — self-scope holds |
| re-invite after activation | 409 |
| unknown athlete / no email | 404 / 400 |
| as coach / medical / executive / athlete | **403** |
| with no token | 401 |

Test account and its audit row removed afterwards; roster back to 2 athlete
accounts.

### Two defects found on the way

1. **The Personnel page told administrators the code "expires in 7 days".** The
   TTL became 24 hours on 2026-09-12 (§85); the backend constant, the email
   body and `REPORT_TABLE_4-1.md` were all updated and this string was not. It
   is the copy the person *granting* access reads, and it was wrong by a factor
   of seven in the direction that makes an expired code look like a broken
   system. Now also names the self-service remedy.

2. **The first version of the new guard passed against its own mutation.**
   `npm run mutate` reported SURVIVED: the test sliced from the route to
   end-of-file and matched `athleteId: athlete.athleteId` in the lookup and the
   two audit-meta objects, none of which is what gets written to the row. Scoped
   to the `User.create` call it fails correctly. This is the fifth instance of a
   check and its own test agreeing while both were wrong, and the first one the
   runner caught rather than a person.

```
backend 53 suites / 754 tests · frontend 21 / 346 · 45 mutations caught
audit:access 66 endpoints, no read-only role reaches a write · map current
tsc + lint clean
```

## 89. The second upgrade pass — what §82 left, and the one it could not reach (2026-09-13)

§82 (2026-09-12) moved everything it could show still working. This is the
remainder, measured the same way: what shipped is what reproduced the
fingerprint, and what did not ship is recorded with the measurement that stopped
it.

### 89.1 Shipped

| package | from → to | evidence |
|---|---|---|
| `nodemailer` | 10.0.7 → **10.0.9** | patch. 754 backend tests; invite mail still renders its 24-hour window |
| `react` + `react-dom` | 18.3.1 → **19.3.0** | the big one — see below |
| `@types/react` / `@types/react-dom` | 18 → **19** | required by React 19 |
| `@types/node` | 20 → **22.20.2** | the types were two majors **behind the runtime** — this machine runs Node v22.14.0, so they were describing a Node nobody here uses |
| `typescript` | 5.9.3 → **6.0.3** | see 89.3 |

**React 19 is clean on every instrument this repo has.** `tsc` clean, `next
lint` clean, 21 suites / 346 tests, production build compiles 30/30 static
pages, and **e2e 110/110** — including the body-map geometry, which is the check
that would actually catch a React-19 rendering regression: 155 regions on the
athlete dashboard, 156 on both coach and medical detail, identical to React 18.
Next 15.5.25 declares `react: ^18.2.0 || ^19.0.0`, so this is a supported pairing
and not a version-range dodge.

### 89.2 The PDF fingerprint is unchanged

Nothing in this pass touches `pdfjs-dist`, `@napi-rs/canvas` or `tesseract.js`,
but §82.1's instrument was re-run anyway, because "should not be affected" is
the sentence that precedes every silent regression:

| | expected (§82.1) | measured |
|---|---|---|
| `thung.pdf` | `ocr {144, 258, 96, 20}` | **identical** |
| `nazwan.pdf` | `ocr {233, 576, 415, 29}` | **identical** |

Both report `method: "ocr"`, not `fallback:name-not-found` — which is the
distinction §82.3 turns on, and the one a `redacted: true` check cannot see.

### 89.3 TypeScript 7 is refused; TypeScript 6 is the upgrade

`npm outdated` names 7.0.2 as latest, and it does not work here. Next 15.5 does
not merely warn — it **fails the build**:

> TypeScript 7.0.2 is not supported by this version of Next.js. The TypeScript 7
> native compiler does not provide the JavaScript compiler API that Next.js
> requires. Install TypeScript 6 … or upgrade to a Next.js v16.2.11 or later.

So TS 7 is chained to Next 16, which §82.3 refused with its own measurement, and
the chain does not stop there: every `@typescript-eslint` package under
`eslint-config-next@15` declares `typescript: ">=4.8.4 <6.1.0"`, and npm installs
TS 7 as `invalid` against all of them — the type-aware lint rules would run on an
unsupported compiler.

**TypeScript 6.0.3 satisfies both constraints**: it is what Next's own error
message asks for, and 6.0.x is inside `@typescript-eslint`'s `<6.1.0` range. It
is the upgrade; 7 is not available to this project until Next 16 is, which is a
separate decision with its own recorded cost.

**One real change came with it.** TS 6 checks side-effect imports for a
declaration and raises `TS2882` on `import '@/styles/globals.css'`; 5.9 did not
look. Next's generated `next-env.d.ts` declares CSS *modules* but not a bare
stylesheet, and carries "should not be edited" — so the declaration lives in
`src/types/css.d.ts` rather than being patched into a file `next dev` rewrites.
Declared bare (`declare module '*.css';`) rather than as `any`, so
`import styles from './x.css'` does not start type-checking against a bundler
setup that returns nothing for a plain stylesheet.

### 89.4 Still refused, unchanged

- **`tesseract.js` 5 → 6/7** — §82.3. Breaks name redaction into a 691×758
  blackout that still reports `redacted: true`. Re-confirmed above that 5.1.1 is
  exact.
- **Next 15 → 16**, and the `eslint` 9/10 + flat-config migration it forces —
  §82.3. 38 `react-hooks` errors, 14 of them in `BodyMap.tsx` (Module 1,
  audit-fixed). Now also blocks TypeScript 7.
- **`uuid` 11 / Sequelize's 2 moderate advisories** — §76. `npm audit fix
  --force` still proposes **`sequelize@3.30.0`**, a downgrade of six majors, to
  close a moderate in an internal id generator. Frontend audit: **0**.

### 89.5 Where it ended

```
backend 53 suites / 754 tests · frontend 21 / 346 · 45 mutations caught
e2e 110/110 · build 30/30 static pages · tsc + lint clean
redaction fingerprint identical on both sample reports
npm audit: frontend 0, backend 2 moderate (§76, refused)
```

Stack now: **Next 15.5.25 · React 19.3 · TypeScript 6.0.3 · Node 22**.

## 90. A payload the pickers never needed, and a sweep for guards that cannot fail (2026-09-13)

### 90.1 Four pages downloading 44.2 KB to use five fields

`GET /athletes` returns the full roster row — 28 keys, clinical scores, effective
band, injury flag. **Four surfaces call it purely to fill an athlete picker** and
then filter client-side: Personnel, the Activity Log, admin Reports and the
import uploader. `GET /athletes`'s own paging comment already named those four;
what it did not say is that none of them displays a clinical value.

Measured on 62 athletes: **44.2 KB** to use `athleteId`, `name`, `sport`, and —
for the uploader only — `program` and `disciplines`.

`GET /athletes/meta/roster` serves exactly those five: **6.7 KB, 6.6× smaller**,
on the same rows. It sits beside `meta/sports` and `meta/disciplines`, which are
already the "vocabulary for pickers" endpoints, and carries **identical guards**
and the same `isActive: true` scope — a strict subset of what the same roles can
already fetch, which is the §43 question to ask of any new payload before asking
whether it is faster.

The per-athlete cost drops from ~713 to ~110 bytes. At the 5,000-athlete roster
`GET /athletes` projects, that is ~3.5 MB against ~0.55 MB, on four pages that
were each paying it in full.

**Not** a default cap on `GET /athletes`: §—the paging note explains why that
endpoint stays opt-in, and this changes nothing about it. The full roster is
still exactly one request away for anything that genuinely needs a roster row.

### 90.2 The guard that cannot fail, swept for as a class

`SILENT_FAILURES.md` 3t records a test that asserted an absence, passed forever,
and whose own comment argued the case for a defect. The prescribed sweep was then
actually run rather than left as advice: **948 test cases, 32 of which assert an
absence**, 12 in files with no mutation-registry entry.

Most are behavioural negatives — "never reports a negative age", "returns null
when the section is absent" — which a code change breaks, so they are safe. The
3t shape is narrower: *an absence that nothing else depends on*, where the world
can move around it. On this codebase it had occurred **once**.

The sweep's real catch was elsewhere, on the highest-stakes rule in the system.

### 90.3 Dr Thung's LDH exclusion was proven in one package out of two

`EXCLUDED_RISK_KEYS` was mutation-proven only on `backend/src/shared/facts.js`.
The **frontend** is the package that draws an indicator onto a clinician's
screen, and both copies are generated — so a bad `shared/generate.js` edit can
drop a value from one package while the other stays correct and green, which is
exactly the §60 failure that has already happened once.

Adding the frontend entry took three attempts, and each failure was informative:

1. **Registered against the wrong test** — `SURVIVED`. `screeningAlerts.indicators.test.ts`
   pins LDH by the literal string and is rightly blind to the constant emptying.
2. **Which exposed what the constant IS.** `EXCLUDED_RISK_KEYS` is an *assertion
   anchor, not a filter*: no production code in either package filters on it.
   LDH is excluded by being **absent from `RISK_INDICATORS`**. Emptying the list
   removes the ability to *state* the rule — a real loss, and a different one
   from rendering LDH.
3. **Which found a vacuous test.** `for (const k of EXCLUDED_RISK_KEYS)` over an
   empty array runs zero times, so `facts.test.ts` asserted **nothing** and
   passed. It now asserts `toContain` before the loop.

Both directions are now pinned in both packages: the list cannot be emptied, and
LDH cannot be put back into `RISK_INDICATORS`. **47 mutations, all caught.**

The transferable lesson is in `SILENT_FAILURES.md` 3u: *a surviving mutation is
not always a weak test — it is sometimes a mis-aimed mutation, and telling the
two apart is the work.* Assuming the test was weak and rewriting it would have
left the vacuous loop in place.

### 90.4 Documentation that had gone stale without anything failing

- **`USER_MANUAL.md` §15 never covered account creation at all** — the page it
  documents grew invitations on 2026-08-23 and the manual still described only
  the medical-permissions checkboxes. Now §15.1 (staff), §15.2 (athlete logins)
  and §15.3 (capabilities).
- **`PERMISSIONS.md` claimed "21 write endpoints"**, written 2026-09-04. It is
  **27** — the watchlist, the decision worklist and the two invitation routes
  arrived since. Now stated with its derivation, so the next pass re-counts
  rather than trusting it.
- **`VIVA_FYP2.md` Q13 is literally "how does a real person get an account?"**
  and its answer omitted the half where the answer was *"an athlete cannot"*.

### 90.5 The claim that was not allowed to stay a claim

This pass closed with a judgement rather than a measurement, stated as such:

> *"I did not mass-register mutations for the other nine absence-asserting
> tests. They're behavioural negatives that a code change breaks, so entries
> would be cost without coverage — but that's a judgement, not a measurement."*

**The argument for leaving it.** The registry is a gate, and a gate that gets
slow stops being run — which is a worse outcome than a few unregistered tests.
47 entries already spawn 47 jest runs. These nine are ordinary behavioural
negatives over pure functions, not 3t's shape, where an absence floats free of
everything that could contradict it.

**The argument against, which is stronger.** "A code change breaks them" was an
*inference*. §3r in `SILENT_FAILURES.md` is an entire section about a cause being
inferred and the inference propagating in the voice of a measurement — and two
guards in this same session were wrong in exactly that way (3u). The premise of
the runner is that *a test nobody has watched fail is a guess about what it
covers*. Nobody had watched these fail. The sentence was a guess wearing a
measurement's clothes, in the document whose subject is that mistake.

**Settled by running it, because the disagreement was decidable.** Deciding by
*category* was the error in both positions. All nine were registered temporarily
and run:

| | |
|---|---|
| caught | **8 of 9** |
| survived | 1 — `prescription: column headings are not exercises` |

**The survivor was a mis-aimed mutation, not a weak test**, and that was verified
rather than assumed: disabling the heading-strip line leaves the parsed output
**byte-identical** on the real Nazwan fixture, because the row matcher already
refuses a heading that lacks the `<num> <name> <reps> <sets> <rest>` shape. The
line is a second lock. It is kept — this output is a programme somebody may
follow, and one regex is cheap against a heading printed as a prescribed
movement — and `prescription.js` now says so, so nobody deletes it as dead code
or assumes it is independently covered.

**Decision: no standing entries for the nine, and the reason is now measured.**
Eight are demonstrably caught, so an entry would re-prove permanently what one
run proved once; the ninth's test is sound. What is worth keeping is *this
paragraph*, not the entries — §80's principle exactly: recording the negative
means the next pass does not re-audit it from scratch.

**What would change the answer:** any of these nine becoming a guard rather than
a behavioural assertion — i.e. if production code began *depending* on the
absence rather than merely exhibiting it. That is the 3t trigger, and it is the
thing to re-check, not the runtime.

```
backend 53 suites / 754 tests · frontend 21 / 346 · 47 mutations caught
audit:access 67 endpoints, no read-only role reaches a write
e2e 110/110 · tsc + lint clean · map current
```

---

## 91. An industry-standards pass, measured rather than opinioned (2026-09-13)

A sweep against ordinary Node/Express/Next practice rather than against this
project's own backlog. Most of it came back **already done** — and saying so
matters as much as the fixes, because "we checked and it was fine" is the half
of an audit that never gets written down and therefore gets re-run:

| checked | finding |
|---|---|
| `npm audit`, frontend | 0 vulnerabilities |
| `xlsx` (the usual offender) | already the patched **0.20.3 from the SheetJS CDN**, not the abandoned npm 0.18.5 |
| secret hygiene | no `.env` tracked; only `.env.example` / `.env.local.example` |
| API security headers | full helmet set live (HSTS, nosniff, frameguard, CSP, referrer) |
| CORS | explicit origin allow-list, not `*` |
| brute-force | database-backed limiter on `/api/auth` (§48) |
| graceful shutdown | SIGTERM/SIGINT drain + pool close, already present |
| fire-and-forget audit writes | **already `.catch()`-ed** on both paths — the unhandled-rejection crash this pass went looking for cannot fire |
| outdated packages | all four are **documented refusals** (tesseract 5 pinned, Next 16 §82.3, TS 7 §89), not drift |

What follows is what was actually wrong.

### 91.1 The last-resort error handler contradicted §48 in four ways

`server.js` ended in the handler every Express app ends in:

```js
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});
```

Measured against the real app with supertest:

| request | express threw | caller was told |
|---|---|---|
| malformed JSON body | `status: 400, expose: true, type: entity.parse.failed` | **500** `Internal server error` |
| 200 KB body | `PayloadTooLargeError, status: 413` | **500** `Internal server error` |

Four defects in six lines:

1. **A 4xx was reported as a 5xx.** §48's whole rule is that a 4xx keeps its
   message because it is a statement about the REQUEST. This handler told a
   caller who sent broken JSON that the *server* had failed. CLAUDE.md gotcha 9
   already records the cost of exactly this — "answers 500 before any of your
   code runs, which reads as a server bug you just introduced" — filed as a
   curl-quoting trap, when it was also this.
2. **A fourth message vocabulary.** `'Internal server error'` against
   httpError's `GENERIC`, which names what to do next. The same defect class as
   the four band maps (§53) and the three medians (§56): one meaning, several
   spellings, discovered when they disagree.
3. **Unstructured logging on the one path that most needs structure.**
   `utils/logger.js` calls `logger.error('request.failed')` "the alert condition
   for the whole API" — and this path skipped it for a raw stack. The single
   failure class that escapes every route handler was the single class nothing
   could alert on.
4. **No `headersSent` check.** A report PDF failing mid-render would have had a
   JSON body written after its headers, corrupting the download.

The fix is not new code. `sendError` already decides all of it, on intent rather
than status, and is where all 67 routes end. Handing it this error is what makes
"every failure converges here" true rather than nearly true.

**This matters more under Express 5 than it would have under 4.** Express 5
forwards a rejected promise from any `async` route handler to the error handler
automatically — so this is not merely body-parser's backstop, it is the catch-all
for every unhandled async failure in all 67 routes.

### 91.2 The field nobody thought to redact — caught before it shipped

The obvious context to pass `sendError` is `req.path`. It is wrong, and the
first version of the fix did it.

`logger.js` redacts by KEY name against
`/(name|athleteid|ic|note|token|password|secret|email|body|score|band)/i`.
`context` matches none of them, so `/api/athletes/890202021001` would have
written an **IC number** — a direct identifier encoding date of birth, birth
state and sex — straight into a third-party log viewer. That is the precise
disclosure `logger.js` exists to refuse, arriving through the one field its
regex does not cover, in a change whose stated purpose was better logging.

Two segments only (`GET /api/athletes`), which is also what every existing call
site passes (`'athletes.js'`). Verified by probe: IC absent from the log line,
driver text absent from the client response, stack still present for the
operator.

**The general lesson, and it is the §54 lesson again:** a redaction list keyed on
field NAMES protects the fields somebody thought of. It is a denylist, and the
next leak will be through whatever the next contributor names their new field.

### 91.3 An advisory npm wanted fixed by a seven-year downgrade

Two moderate advisories, both the same one: `uuid` <11.1.1,
[GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq),
a missing buffer bounds check **in v3/v5/v6 when a `buf` argument is passed**.
Reached through `sequelize@6.37.8 → uuid@8.3.2`.

npm's `fixAvailable` was `sequelize@3.30.0` — a major *downgrade* to a 2017
release, which would take the ORM out from under every model in the project to
patch a function nothing calls. Sequelize uses `uuid.v4()` only, with no
arguments; AIRMS declares no UUID columns.

So the vulnerable path is **unreachable**, and the honest options were to
document that or to remove it. It was removed, via `overrides: { "uuid":
"^11.1.1" }` alongside the existing `qs` pin — because the cost of leaving it is
not the advisory, it is that `npm audit` stays permanently red, and a permanently
red audit is one nobody reads on the day a reachable advisory appears in it.
Verified: `found 0 vulnerabilities`, uuid resolves to 11.1.1, CJS `require`
works (uuid 11 still ships it), and Sequelize instantiates and generates SQL.

### 91.4 The runtime nobody had declared

No `engines` field in any of the three `package.json` files. Ordinary hygiene
anywhere; specific here, because Vercel selects its Node runtime from it and
this backend carries a **native, version-coupled** PDF pipeline — §82 records
that moving `pdfjs-dist` or `@napi-rs/canvas` independently *segfaults*, a hard
crash with no stack. An undeclared runtime is that same coupling left to the
platform's default.

Pinned to the tested major, `>=22.0.0 <23.0.0`, in all three. **The upper bound
is deliberate and has a cost**: it must be raised when Node 22 goes
end-of-life, or Vercel will refuse the build. That is the intended failure —
loud, at a time of our choosing — rather than a silent jump to an untested major
underneath a native dependency.

### 91.5 The API was hardened; the half that renders the data was not

helmet has covered the API for months. `frontend/next.config.js` set **no
headers at all** — and that is the half a clinician's browser loads, and the half
that paints names, IC numbers and clinical notes.

Added, each checked against what AIRMS actually does rather than copied from a
checklist:

- **`frame-ancestors 'none'` + `X-Frame-Options: DENY`.** Verified first that
  the app contains no `<iframe>`, `<embed>` or `<object>` — PDFs are fetched
  with an auth header and saved through a blob URL, never framed. Clickjacking
  matters here beyond the usual, because the controls being baited include
  *declare an athlete injured* and *override a clinical band*.
- **`Referrer-Policy: strict-origin-when-cross-origin`.** Routes carry ICs
  (`/medical/athlete/<ic>`); a full-URL referer would leak the identifier
  `logger.js` refuses to log and `/teammates` withholds.
- **`X-Content-Type-Options: nosniff`**, and a **`Permissions-Policy`** denying
  camera/microphone/geolocation — verified unused today, so the cost is nil and
  the effect is that a future dependency cannot quietly begin asking.

**A full CSP was deliberately NOT added** — *superseded the same day by §92,
on JC's instruction.* The reasoning is kept because the deferral turned out to
be right about the mechanism and wrong about the conclusion: a `script-src`
policy on Next does need per-request nonces, and a wrong one does fail by
silently blocking hydration. What the deferral got wrong was treating "must be
verified in a real browser" as a reason to **postpone** rather than as a
**specification for the verification to build**. See §92.
`frame-ancestors` is safe precisely because it constrains no script.

Verified live against `next dev`: all five headers present on `/` and on a
nested route, page still rendering.

### 91.6 The guards that only ran when somebody remembered

The largest gap, and the one least visible from inside the code. This repo
carries ~1,100 unit tests, 47 mutation guards, and staleness checks that fail if
`docs/SYSTEM_MAP.md` or either generated `shared/facts` copy drifts — and every
one of them ran **only when a human chose to run it**. The commits likeliest to
skip that are the late pre-deadline ones, which are the commits the guards exist
for. A push to `feat/mysql-migration` deploys both Vercel projects, so "nobody
ran the tests" and "it is live" are the same instant.

`.github/workflows/ci.yml`: two jobs, `checks` (both suites, types, lint) and
`mutate` (separate because it exceeds two minutes — a developer waiting on lint
should not wait on it).

**No database service, deliberately.** Verified that nothing under `backend/tests/`
calls `connectDB` or `sequelize.authenticate`, so the suites need no MySQL
container and no secrets. The checks that *do* need a live instance —
`audit:access`, `verify:claims`, `e2e` — are **left out rather than half-wired**:
a green tick that quietly skipped them is a worse signal than no tick.

One step was wrong when written and caught before pushing: `npm --prefix
frontend exec -- tsc` does **not** change the working directory for `exec`
(only `run` honours `--prefix`), so it resolved `tsconfig.json` against the repo
root and died. Hence the new `typecheck` script — which also gives the check a
name locally. Every step was then run as spelled, from the root, and the
workflow parsed with a real YAML parser rather than eyeballed.

### 91.7 Next was guessing its own build root

`next lint`, `next build` and jest each printed a warning that Next had inferred
the workspace root as the **repo root**, having found three lockfiles.

It was right to doubt itself: the three lockfiles exist because the packages are
deliberately self-contained (a *deployment* constraint — Vercel builds `airms-web`
with Root Directory `frontend`, so the repo root is not in the build context at
all), and file tracing rooted one level too high traces against a tree the build
will never see. `outputFileTracingRoot: __dirname` states it.

The warning was also its own argument for fixing: a permanent warning nobody can
act on is how a *real* one goes unread later.

---

```
backend 53 suites / 754 tests · frontend 21 / 346 · 47 mutations caught
tsc + lint clean (lint now warning-free) · map current
npm audit: 0 vulnerabilities, both packages
error handler: 400 stays 400, 413 stays 413, 500 stays generic, IC never logged
web app: 5 security headers verified live; full CSP recorded as a stated gap
```

---

## 92. Both deferrals overruled — and the CSP one was wrong for an instructive reason (2026-09-13)

§91 closed with two judgement calls offered for reversal: the `engines` upper
bound, and a full CSP recorded as a stated gap. JC reversed both. One was a
one-line preference; the other was a mistake worth writing down.

### 92.1 `engines` — the upper bound came off

`>=22.0.0 <23.0.0` → `>=22.0.0` in all three packages. §91.4 argued the bound
made an untested-major jump fail loudly at a time of our choosing; against that,
it guarantees a build break on a date nobody has diarised, for a runtime that
would very likely have worked. JC's call, and it is the reversible direction:
the floor still states what the project is tested on, and re-adding the ceiling
is one edit if a future Node actually breaks the native PDF pipeline.

### 92.2 The CSP — deferring verification is not the same as deferring the work

§91.5 declined to ship a `script-src` policy, reasoning that a wrong one fails by
silently blocking hydration and so "must be verified in a real browser, not
asserted from a config file". Every clause of that is true. **The conclusion
drawn from it was wrong**, and the error is a general one worth naming:

> "This needs real verification" is a **specification for the verification**, not
> a licence to postpone the feature. The deferral treated the hard part as a
> reason to stop, when it was a description of what to build next.

The tell was already in the sentence: it named the exact failure mode, the exact
tool (`npm run e2e`, real Chrome, already in the repo) and the exact standard of
proof. That is a completed design, filed as a gap.

**What it required, measured rather than predicted.** `src/middleware.ts`
generates a per-request nonce (`crypto.getRandomValues` + `btoa` — the Edge
runtime has no `Buffer`) and builds the policy; the four static headers stay in
`next.config.js`. The full CSP is declared in ONE place: two
`Content-Security-Policy` headers are enforced as an *intersection*, which works
and means the effective policy is written in two files, where a later edit to
one silently changes the other.

`connect-src` is the directive that matters most here and is derived from
`NEXT_PUBLIC_API_URL`, the same value `lib/api.ts` reads. The web app and API are
different origins in *every* environment (`:3000` vs `:5000` local,
airms-web vs airms-api hosted). A CSP that forgets this does not fail loudly —
pages render and every panel silently fetches nothing.

### 92.3 The first attempt failed exactly as §91.5 predicted, and the verifier caught it

First production run: **10 of 19 checks**. Chrome blocked all 16 inline scripts
and every chunk. The decisive pair of results:

| check | result |
|---|---|
| `/` rendered real content | **ok** |
| `/` hydrated (React attached) | **FAIL** |

A full-length document, status 200, real text — and dead. `curl` could not have
told the difference, and neither could any assertion about the header.

**The cause was structural, not a typo.** Those routes were statically
prerendered (`○`), so their HTML is fixed at build time and cannot carry a
per-request nonce. Confirmed directly: the served HTML contained **zero** `nonce`
attributes against a policy demanding one. The choice was therefore never
"write the policy correctly" but:

| option | cost |
|---|---|
| `script-src 'unsafe-inline'` | keeps static rendering; barely a policy — inline XSS is the threat |
| nonce + `force-dynamic` | a real policy; pages render per request instead of from the CDN |

Taken: `export const dynamic = 'force-dynamic'` in the root layout, **one line,
commented as the rollback point**. The cost is small *here specifically* because
every AIRMS page is a client component fetching its own data with a localStorage
JWT — the shell was never personalised, so what stops being cached is an empty
frame. That is a real trade, stated rather than buried.

### 92.4 What the verification is, and the artefact that made it trustworthy

`frontend/scripts/verify-csp.js` (`npm run verify:csp`) asserts three
independent things, because **any one alone passes against a broken policy**:

1. **Zero `securitypolicyviolation` events**, with the listener registered via
   `evaluateOnNewDocument` — *before* navigation. A listener added on `load`
   misses every violation raised during parse, which is all the ones that matter,
   and would have reported this very failure as clean.
2. **The page hydrated.** React must actually have attached; server HTML proves
   nothing.
3. **The policy is the strict one** — nonce present, `'unsafe-inline'` and
   `'unsafe-eval'` absent, nonce *fresh per request*. A reused nonce is a
   nonce-shaped constant.

Against a **production build**, deliberately: `next dev` needs `'unsafe-eval'`,
so a dev run passes under a looser rule and proves nothing about what ships.

**This guard has been seen to fail**, which is the standing requirement here
(§90.5, SILENT_FAILURES 3u): the 10/19 run above was a genuine failure of the
real defect, not a synthetic mutation — better evidence than a registry entry.

**Then the authenticated half.** The three public routes are not the risk; the
dashboards with Chart.js canvases and the body map are. `npm run e2e` was run
against the CSP-hardened production build: **110/110**, with the body map drawing
155–156 regions and charts carrying geometry on every role's detail view.

One false alarm on the way, recorded because it would mislead the next person:
run against a production build on port **3210**, e2e reported authenticated pages
at 121–370 characters and every body map empty — which reads exactly like CSP
damage. It was CORS. `FRONTEND_URL` allows `:3000`, so the browser discarded
every API response. Gotcha 1 says never to edit CORS as a workaround; moving the
server to `:3000` gave 110/110. **A CSP failure and a CORS failure present
identically from the page's side** — both are "the document loaded and the panels
are empty". Check the allow-list before suspecting the policy.

CI runs `verify:csp` as its own job, because the thing most likely to
reintroduce this is a Next upgrade changing how the bootstrap is emitted —
silently.

---

```
CSP: 20/20 real-browser checks, production build (local AND hosted)
e2e against that same build: 110/110 (body map 155 regions, charts drawing)
backend 53 suites / 754 tests · frontend 21 / 346 · 47 mutations caught
typecheck + lint clean · map current · npm audit 0 both packages
```

---

## 93. An optimisation that was measured and then thrown away (2026-09-13)

A tidy-up pass over §91/§92's own new code. Two of the three findings were real;
the headline "optimisation" was not, and removing it is the point of this entry.

### 93.1 A verification that navigated four times to check three pages

`verify-csp.js` looped over its three routes, then called `inspect(browser, '/')`
**again** purely to read the CSP header — a full navigation, `networkidle2` plus
the settle, to re-fetch something the loop had already captured. One middleware
emits that header, so it is identical on every route.

Removed; the policy is now kept from the first route that answers. Three page
loads instead of four — negligible locally, seconds against the hosted instance
where the suite is now routinely run. A `a policy was served at all` check was
added while there, so a missing header reports *that* rather than six confusing
regex failures (20 checks, up from 19).

### 93.2 The middleware rebuilt a constant policy on every request

`apiOrigin()` re-parsed `NEXT_PUBLIC_API_URL`, `NODE_ENV` was re-tested, and
thirteen directive strings were rebuilt and joined — per document request, on the
Edge runtime, for a value that cannot differ between two requests of the same
deployment. Hoisted to module scope. The nonce is emphatically **not** hoisted: a
shared nonce is a nonce-shaped decoration, which is why `verify-csp.js` asserts
freshness *across* requests rather than mere presence.

### 93.3 The part that was written, benchmarked, and deleted

The obvious next step is to pre-split the finished policy around a placeholder so
each request is one string concatenation. It was implemented. Then it was
measured, interleaved across five runs of 200,000 calls each:

| variant | per request |
|---|---|
| original (parse + rebuild) | 2.668 µs |
| hoisted constants only | 1.888 µs |
| hoisted + placeholder split | 1.430 µs |

**The split buys 0.46 µs.** Against a page render measured in milliseconds that
is nothing — roughly one part in ten thousand of a request. Set against it: a
sentinel constant, a `HEAD`/`TAIL` indirection, and an invariant (the placeholder
must appear exactly once) that nothing checks.

It was removed. `buildPolicy(nonce)` is called per request again, and the comment
in `middleware.ts` records the measurement so the same idea is not re-had.
**The hoisting stayed** — it costs no cleverness and removes a URL parse.

This is §90's rule applied to my own work: *tidy what MEASURED as untidy, and
leave what only looked it.* The honest form of "optimise" includes reporting that
the optimisation did not earn its place. Correctness was pinned independently of
the benchmark: the served policy is **byte-identical** to the pre-refactor
header, diffed mechanically rather than eyeballed, through both variants.

### 93.4 And the cleverness had already cost something

The placeholder literal was written as `' nonce '` and reached disk as two
**NUL bytes** — `'\u0000nonce\u0000'`. It rendered as spaces everywhere: in the
editor, in a file read, in the diff. The tell was a contradiction between tools,
the same shape as 3l — an Edit failing with *"String to replace not found"*
against text plainly on screen, then `grep` refusing to search at all with
`Binary file src/middleware.ts matches`.

**CLAUDE.md gotcha 9 prescribes the Edit/Write tools as the remedy for this
class.** That remedy is still right and it is not a guarantee: this one arrived
through an ordinary editor write, not a heredoc. Recorded as `SILENT_FAILURES 3l
(continued)`.

**No new guard was written**, deliberately. `sourceHygiene.test.js` already lists
`0x00` first and already scans `frontend/src`; it did not fire only because the
suite had not been re-run since the edit. Verified by planting a canary, which it
named as `frontend\src\__nul_canary.ts:1 contains NUL (U+0000)`. A second guard
for a covered case is the §90.2 mistake.

### 93.5 What DID need widening — docs are inputs here

Writing 93.4 up put a NUL into `docs/SILENT_FAILURES.md`, inside the paragraph
describing the hazard. That is not merely funny: it is evidence the character is
invisible *at the moment of authoring*, so "be careful" is not a control.

And the guard did **not** cover it. `SCAN` listed source directories only — yet
in this repo docs are not decoration, they are **inputs**: `systemMap`,
`codebaseHygiene` and the naming suites all read `.md` files as text and match
patterns against them. A control byte in a doc reproduces 3l exactly, in a file
nothing was checking.

Extended to `docs/` and the root `*.md`. **Measured before extending** — all 39
markdown files were already clean, so it starts green and can only fire on new
contamination. Proven to fail by planting `docs/__canary.md`, which it named.

The generalisation worth keeping: **a hygiene guard should cover every file the
project READS, not every file it EXECUTES.**

### 93.6 Documentation drift found while checking the above

`PROJECT_GUIDE.md` had gone stale in the direction that matters. It was missing
`utils/httpError.js` and `utils/logger.js` (both predating this session),
`middleware.ts`, `verify-csp.js`, `types/css.d.ts` and the CI workflow — all now
added. Worse, its coverage section opened with:

> *"Jest covers the pure logic only. There is no linter for the backend and no
> route, page or end-to-end test anywhere."*

True when written; false for weeks. It predates `reportRoutes.test.js`, the 110
e2e checks, four jsdom suites, the first mounted `page.tsx`, and `verify-csp.js`.
It is **quoted rather than silently deleted**, because a coverage claim that
decays *downward* is the dangerous direction for a graded artefact: it invites a
viva question the project can in fact answer well.

---

```
verify:csp 20/20 (local + hosted) · e2e 110/110 against the hardened build
policy byte-identical across both refactors, diffed mechanically
backend 53 suites / 754 tests · frontend 21 / 346 · 47 mutations caught
sourceHygiene now scans 39 markdown files as well as both packages
typecheck + lint clean · npm audit 0 both packages
```

---

## 94. The schema, measured — and why the obvious "field optimisation" is the wrong one (2026-09-13)

A pass over the MySQL side: every table, every column type, every index, read
from the LIVE database rather than from the models.

**No column of `Athlete` or `Screening` was changed.** Those are locked
(`MASTER_CLARIFICATIONS §12`) and nothing here needed them touched. Two
redundant *indexes* were removed, one of which no model had ever declared.

### 94.1 The size of the thing, stated first

| table | rows | data | index |
|---|---|---|---|
| audit_logs | 1041 | 240 KB | 80 KB |
| screenings | 74 | 160 KB | 16 KB |
| athletes | 62 | 16 KB | 48 KB |
| muscle_flags | 336 | 48 KB | 16 KB |
| athlete_disciplines | 22 | 16 KB | 32 KB |

**At this size no index choice is measurable, and this section claims no
speed-up.** Stating that first is the point: the changes below are correctness
and honesty changes, not performance ones, and presenting them as performance
would be the §33 reassurance failure applied to a database.

`audit_logs` is the only table that grows without bound (append-only by
design). It already has indexes on `created_at`, `action` and `actor_id`, which
serve its filters. A composite `(action, created_at)` would serve "this action,
newest first" better — **not added**, because at 1,041 rows the benefit is
unmeasurable and adding an index on a guess is the thing this section is about.
Revisit if it passes ~100k rows.

### 94.2 Two redundant indexes — one of them invisible to every existing guard

```
screenings_athlete_assessed_unique   UNIQUE  (athlete_id, assessed_at)
screenings_athlete_id_assessed_at            (athlete_id, assessed_at)
```

Identical columns. **The model declares only the first.** The second is a
leftover from before §45 introduced the unique key, never dropped from databases
that already existed — so `npm run seed` on a fresh clone produced a *different
schema* from the one on this machine, and every screening insert here was
maintaining a second, pointless B-tree.

That is the interesting half: **the code was right and the database was wrong**,
and nothing in this repo could see it. Every other guard reads the source —
jest, `npm run map`, `npm run mutate`, `npm run audit:access`. Schema is state,
and it drifts silently. It is the §91 `verify:claims` argument one layer down.

The second was declared in the model itself:

```
athlete_disciplines_athlete_id             (athlete_id)
athlete_disciplines_athlete_id_discipline  UNIQUE (athlete_id, discipline)
```

`athlete_id` is the leftmost column of the unique key, so InnoDB already
satisfies `WHERE athlete_id = ?` from it. The separate index could never be the
better choice for any query, while still being written on every insert. Removed
from `AthleteDiscipline.js`, so fresh databases no longer get it.

### 94.3 Narrowing the VARCHARs is the wrong move, and the data says so

The obvious reading of "optimise the fields" is that `athletes.name
varchar(120)` holding at most 28 characters is 77% waste. It is not, twice over:

1. **InnoDB stores VARCHAR variable-length.** `varchar(120)` holding 28
   characters costs the same as `varchar(32)` holding 28. The "unused %" a naive
   audit prints is not space anybody can reclaim.
2. **The observed maxima are a property of FABRICATED data.** The longest seeded
   athlete name is 28 characters. The longest *real* name the project already
   holds — `src/mock/isnDirectory.js`, used by the three demo reports handed to
   Dr Thung — is **37**: "Mohamed Elffie Danish Bin Khir Johari". A full
   Malaysian name with bin/binti chains runs longer still.

So narrowing would trade nothing measurable for a truncation bug on the first
real roster ISN supplies — and a truncated name is a silent failure of exactly
this project's kind: it looks like a name. `verify-schema.js` deliberately does
**not** report wide columns, and says why in its header, so the next person
running it is not tempted.

### 94.4 What the audit found to be already right

Worth recording, because "we checked and it was fine" is the half nobody writes
down and therefore re-checks:

- **Scores are `decimal(5,2)`, not `float`** — 14 of them on `screenings`, plus
  one `decimal(6,3)`. Binary floating point would make the §57 rounding work
  meaningless.
- **Closed vocabularies are `enum`** (bands, tier, role, flag type, side), so the
  database refuses a value the application would have to validate.
- **Structured extras are `json`** (`subitems`, `cohort_deltas`, `prescription`,
  `factors`) rather than a wide column each.
- **`settings.key` is the primary key**, so a setting cannot be duplicated.
- The `(athlete_id, assessed_at)` unique key §45 argued for is present and
  correct on the local database.

### 94.5 The guard, and how it is verified

`npm run verify:schema` (read-only) compares live indexes against what the models
declare, in three sections: redundant indexes in the database, drift between
models and database, and redundancy declared in the models themselves. Takes the
same `--url` / `--ca` / `--insecure` arguments as the other migration scripts, so
it can be pointed at the hosted Aiven database.

One bug in it, worth recording because it is this project's own favourite shape:
the drift check first asked *"does some declared index have these columns?"* and
reported **`drift: none`** against a database holding two indexes over
`(athlete_id, assessed_at)` and a model declaring one — both live indexes matched
the same declaration, so neither looked extra. It now consumes declarations
**one-to-one**, and whatever is left over on either side is the drift. A
set-membership test cannot count duplicates.

`npm run migrate:drop-redundant-indexes` applies the fix and **re-derives
redundancy from `information_schema` rather than trusting the index names** — it
drops nothing unless the covering index exists AND its columns actually cover
the victim's. All branches were exercised against the real table, not just the
happy path:

| branch | result |
|---|---|
| both drops applied | dropped 2, `verify:schema` then 0 findings |
| run again (idempotent) | both skipped, nothing changed |
| cover exists but does NOT cover | **REFUSED**, nothing dropped |
| named cover does not exist at all | **REFUSED**, nothing dropped |

After the refusal probe, `athletes` still had all four of its indexes.

**And the model fix was proven on a FRESH database**, not argued: the models were
synced into a scratch database (`airms_schema_probe`, created and dropped in the
same run, dev data untouched — 74 screenings before and after), which came out
with **9 tables and 0 redundant or duplicate indexes**.

### 94.6 The hosted database was deliberately not touched

The migration was run against **local only**. There are no Aiven credentials on
this machine and the hosted database is a live deployment; dropping an index
there is the sort of thing to do deliberately, with the console open, not as a
side effect of a tidy-up. The script takes `--url` and `--ca` for exactly that,
and `--dry-run` prints the statements first.

The hosted database is expected to hold **both** redundant indexes (it was
migrated for §45 on 2026-09-04, which added the unique key without dropping the
older one). Check with:

```powershell
cd backend; npm run verify:schema -- --url "mysql://user:pass@host:12345/defaultdb" --ca ./ca.pem
```

Nothing is broken until it is run — the indexes are redundant, not wrong.

---

```
verify:schema 0 findings (local) · migration idempotent, both refusal branches fire
fresh-database probe: 9 tables, 0 redundant indexes · dev data untouched (74 screenings)
backend 53 suites / 754 tests · frontend 21 / 346 · map current
no Athlete or Screening COLUMN changed — the locked schema is untouched
```

---

## 95. Direction of travel: both readings at once, and the switch moved to the grain (2026-09-13)

**Supersedes the toggle half of §38.** Everything else in §38 stands — columns
still serve every selection, the change chart is still drawn beneath at two
periods, the score line still has its own labelled right-hand axis, and *"do not
simplify this back to one chart type per grain"* still holds. What changed is
how the two readings of a column are presented.

### 95.1 The toggle answered a real problem with the wrong shape

§38 identified the problem correctly: **counts** ("how much screening happened")
and **band mix %** ("how is the mix moving") each hide what the other shows. A
count stack squashes a 4-athlete month into a sliver where the mix cannot be
read; a share stack draws that same month exactly as tall as a 33-athlete one.

Its answer was two scalings of one set of columns, selected by a segmented
control that **rotated every 10 seconds** until the reader clicked.

That answer is wrong for a reason worth naming: **the two readings are not
alternatives.** The interesting thing is the relationship between them — *"Aug
had 5 athletes and 40% of them needed attention"* is one thought, and a card
that shows volume **or** mix can never carry it. At any instant the old card
showed one of them, and which one depended on when you happened to look.

A carousel is what you build when you have two things and one slot. The fix was
not a better carousel; it was a second slot.

### 95.2 What it looks like now

One graphic, two plots, **one shared x-axis**:

- **Above** — athletes tested, real heights against a real gridded axis, stacked
  by band, with the average-score line over it on its own right-hand axis.
- **Below** — the same periods, normalised: every column full height, so
  proportions are comparable between a 4-athlete month and a 33-athlete one.
  Deliberately **shorter** than the count plot, because it is the second
  question and equal height would claim equal billing.
- **One row of period labels** under both, carrying the headcount. That single
  axis is what makes the pair read as one chart rather than two.

Each plot carries a caption naming the question it answers (`Athletes tested ·
how many`, `Band mix · share of those tested · each column 100%`) — wording that
previously lived on the toggle buttons and would otherwise have been lost.

**The only switch on the card is now Monthly / Quarterly / Yearly**, which is
what JC asked for and is the right division: the grain changes *what data is
shown*, whereas the old toggle changed *which half of it you were allowed to
see*.

### 95.3 What removing the rotation bought

The auto-rotation carried real obligations, all now moot: a WCAG 2.2.2 pause
control (the toggle doubled as the stop), a `prefers-reduced-motion` branch, a
"switching every 10s · click to hold" hint, and the `held` state that stopped the
carousel moving under a reader who had chosen. All deleted — about 25 lines of
component, two props (`defaultMode`, `autoRotate`), a type (`PeriodMode`), a
constant, and a CSS rule (`.seg-group--sm`, whose only user this was).

**The accessible form of moving content is usually content that does not move.**
Auto-rotation was never the requirement; it was a consequence of the one-slot
layout, and it left with the layout.

### 95.4 Verified by looking at it

A layout change nobody has *seen* is a guess, so all three grains were driven in
real Chrome as a signed-in admin and photographed:

| grain | count columns | ribbon columns | x-axis labels | switches on card |
|---|---|---|---|---|
| Monthly | 4 | 4 | 4 | 1 |
| Quarterly | 2 | 2 | 2 | 1 |
| Yearly | single-period view | — | — | 1 |

Columns, ribbon and labels agree at every grain — that equality is the alignment
claim, checked rather than eyeballed — and exactly **one** `role="tablist"`
remains on the card, which is the grain selector.

Yearly has one period on the seeded data and still routes to `SinglePeriod`
(§38: one period is not a trend, and no chart makes a single point look like
one), where the composition one grain finer is shown instead. The ribbon is
correctly absent there.

`npm run e2e` 110/110 and `Charts.test.tsx` 59/59 against the new layout.

### 95.5 Two properties kept that are easy to lose in a redesign

- **A period with nobody in it is drawn, not skipped** (§24), and its ribbon cell
  is a **dashed outline rather than a filled block** — the same idiom the count
  plot's empty column already used. A grey fill would read as a band, and "no
  screening" is not a band (§33). Printing `0%` there would be a verdict it has
  not earned.
- **Colour is never the only carrier** (WCAG 1.4.1): ribbon segments print their
  percentage where there is room, the count plot prints its headcounts, and the
  legend beneath names every band in words with its count.

The ribbon only renders where `segments` actually carry a mix, so Programme
Activity — which plots test counts with no bands — is unaffected and gets no
empty grey row.

---

```
Charts 59/59 · frontend 21 suites / 346 tests · e2e 110/110
three grains photographed in real Chrome; columns = ribbon = labels at each
one switch on the card (grain); no auto-rotating content anywhere
```

---

## 96. The band trend was comparing rulers, not time (2026-09-13)

Found by answering a question, not by hunting a bug. JC asked what band mix % is
for and where it comes from in the HoloMotion PDF; checking the second half
turned up the first real defect in the trend.

**Unlocks part of `MASTER_CLARIFICATIONS §12`**: the `Screening` schema is
locked. Two nullable columns were added on JC's explicit instruction, which is
the discussion the lock requires. No existing column changed.

### 96.1 First, the answer to the question — the band is not in the PDF

Nothing HoloMotion prints is green/amber/red. From the real report used to check
this (Nur Batrisyia Binti Yusof, 2025-07-29):

| printed | value | HoloMotion's own label |
|---|---|---|
| Total Score | 68 | "Average" |
| Exercise Risks | 21 | "Medium Risk" (fixed 0–15 / 16–55 / 56–100) |
| ROM · Stability · Symmetry | 55 · 78 · 77 | "Below Average" · "Good" · "Good" |

AIRMS's band is **derived**: six oriented components → z-scores against the
athlete's peer cohort → escalation count → green/amber/red. HoloMotion says *"68
is average"* on a fixed scale; AIRMS says *"68 is unusual for this cohort"*, or
does not. §21 already records why the hero shows the printed Total Score and not
the derived indicator — this is the same distinction one layer down, and it is
the likeliest viva question about the colour.

### 96.2 The defect: history is never rescored, and nothing said so

`recomputeIndicators()` rescores **only each athlete's latest screening**
(`latestScreeningsByAthlete()`). An older row keeps the band it was given the
last time it *was* the latest.

For the athlete's own record that is right, and stays: a verdict formed in August
is a record of what was decided in August. For a chart that compares **periods**
it is wrong, because the periods may have been scored against different norms —
and the chart drew the difference as athlete change.

Measured on the live database before any change:

| period | when the band was last computed | n | green/amber/red |
|---|---|---|---|
| 2026 Q2 | **2026-08-23** | 18 | 15/2/1 |
| 2026 Q2 | **2026-09-10** | 21 | 13/4/4 |
| 2026 Q3 | 2026-09-10 | 35 | 25/5/5 |

The pinned norm version `Pre-viva baseline 2026-08-25` was created **2026-08-24**
— *between* the two Q2 groups.

**What is NOT claimed:** that the 83% → 62% green difference was caused by the
norms. Those are different athletes with different data, and that comparison
cannot separate the two. What is certain is the **mechanism**: any norm change,
pin, unpin or escalation-threshold edit silently makes the trend a mix of epochs,
with nothing anywhere saying so. Classic shape — the chart looks right and part
of the movement is an artefact.

### 96.3 The fix: provenance, not back-filling

Two nullable columns on `screenings`, written **with the band, never
separately**, so a band cannot exist without its provenance:

- `norm_version_id` — the pinned `CohortNormVersion` in force at scoring time.
  **NULL is not "missing"**, it means *scored against live, unpinned norms*,
  which is exactly the state that cannot be proven comparable to anything.
- `scored_at` — when. Disambiguates two different unpinned epochs, which would
  otherwise both read NULL.

`normEpochOf()` reduces those to one comparable key, with three states:
`pinned:<id>` (comparable to itself however far apart the scoring — a pin is a
frozen snapshot, §22), `live:<iso>` (only within one recompute), and `unknown`.

**Existing rows are deliberately NOT back-filled.** Inventing provenance for
verdicts whose provenance is genuinely unknown is precisely this project's defect
class: a fabricated value that looks like a real one. 18 rows stay unstamped and
make their window *unprovable*, which is the honest answer.

`screeningPeriods()` now returns `bandProvenance { epochs, unknown, comparable,
empty }`, tallied over **exactly the rows `athleteBands` counted** — so the
provenance can never describe a different set from the numbers drawn. `empty`
is distinguished from `comparable` because a window with no bands is vacuous,
not verified.

### 96.4 What it says, and where

A caveat on the card, shown **only when the answer is no** — one shown always is
one nobody reads. It states what is *unaffected*: the column heights are
headcounts and are true regardless.

Placed **above the mix row**, not at the foot of the card. The first version sat
at the bottom, below the change chart, and that violated §71's own rule learned
on the seasonality panel — *a caveat below the numbers is read after the reader
has already believed them*. Fixed by passing it into `PeriodChart` as `mixNote`.

Verified in real Chrome against the live data:

| grain | caveat | why |
|---|---|---|
| Monthly | **shown** | May 2026 is entirely unstamped |
| Quarterly | **shown** | Q2 mixes unstamped with `pinned:1` |
| Yearly | **not shown** | one row per athlete, all rescored → `pinned:1` alone |

That last row is the point: it is not a blanket warning. The yearly view *is*
comparable and says nothing.

### 96.5 A latent test bug found on the way

`screeningPeriods(rows, 'month')` takes an options **object**, so a bare string
contributes nothing and the grain silently falls back to `quarter`. 23 call sites
in `screeningPeriods.test.js` did this — tests named for months had been
exercising quarters.

Latent rather than wrong: every assertion still passed once fixed, because the
fixtures bucket the same way at both grains. But a test that does not exercise
what its name says is a test nobody can rely on later, and it is the same family
as the guards §90.2 swept for. Fixed at all 23 — and the first fix was too broad,
rewriting `periodKeyOf(date, 'month')`, which genuinely does take a bare string;
caught by three failures and reverted precisely.

### 96.6 What is still open

Only the **local** database is migrated. The hosted one needs
`npm run migrate:norm-stamp -- --url … --ca …`, and until then its trend will
report every window as `unknown` — which is correct and honest, not broken.

---

```
backend 53 suites / 761 tests (7 new provenance cases) · frontend 21 / 346
e2e 110/110 · verify:schema 0 findings · typecheck + lint clean · map current
caveat verified in real Chrome: shown at month and quarter, silent at year
```

---

## 97. Nine security questions, answered by probing rather than by reading (2026-09-13)

JC handed a checklist: rate limiting, API keys server-side, row-level security,
environment variables in GitHub, input validation, tables defaulting to public,
authenticated routes, stack traces in error messages, audit logs.

The full measured answer is **[`docs/SECURITY.md`](SECURITY.md)**, which is the
artefact — this section records only the two things that turned out to be
*wrong*, and the one that turned out to be the wrong question.

Seven of the nine already passed, and passed for reasons already written down
(§20 audit logs, §43 scoped refusals, §48 query shapes and error messages, §51
logged reads, §84b the anonymous probe, §91.1 the last-resort handler, §92 the
CSP). That is worth stating: the checklist mostly confirmed existing decisions
rather than finding new work, and a pass that was already argued out is a
stronger answer in a viva than one discovered on the day.

### 97.1 The email address was never validated — and two earlier fixes had already worked around it

`users.email` was `VARCHAR(160) NOT NULL UNIQUE` and nothing else. Measured
against the live model by building a `User` and calling `validate()`:

```
"not-an-email"     ACCEPTED
"jc@@isn"          ACCEPTED
"a b@c.d"          ACCEPTED
"<script>@x.com"   ACCEPTED
```

**What makes this more than a tidiness fix is where the field is used.** §85
shortened the invitation TTL from 7 days to 24 hours, and the argument it turned
on was precisely this: AIRMS's address is *"typed by an administrator and
validated by nothing — so a typo puts a credential-establishing code in a
stranger's inbox for exactly as long as the TTL says"*. §88 then added a confirm
step to the athlete invite for the same stated reason.

So two separate decisions had already identified the unvalidated address as the
hazard, and **both had mitigated around it rather than fixed it** — one by
shortening the exposure window, one by asking a human to re-read the value.
Neither checked the value. That is its own small lesson: a mitigation that names
the root cause in its own rationale is a signpost to unfinished work.

`utils/emailAddress.js` holds ONE definition, wired in two places for two
different reasons:

- **the model, as a backstop** — because the routes are not the only writers.
  `routes/athletes.js` reassigns `existing.email` on a re-invite, the seeder
  creates ten accounts, and the next writer has not been written yet. A rule
  that lives only in a handler is a rule the next handler will not have.
- **both invite routes, for the message** — so an administrator gets "check for
  a typo" rather than a Sequelize validation string.

**Sequelize's built-in `isEmail` was deliberately not used.** It is
validator.js's, which accepts `a@b` — no dot, no TLD. Deliverable in theory, a
typo in every case that matters here.

**RFC 5322 is deliberately not implemented.** The grammar admits quoted local
parts, comments and address literals; the canonical regex is ~6,000 characters
and every practical implementation either rejects real addresses or accepts
nonsense anyway. This is a **typo catcher, not an authenticity check** — only a
round trip proves an address, and AIRMS's round trip *is* the activation code.

The `+` tag is explicitly preserved and explicitly tested. Stripping it is a
common "normalisation" and it would have merged
`poseidonapollo11+coach@gmail.com` and `poseidonapollo11+exec@gmail.com` into
the personal account — silently breaking the one-email-per-sport demo those two
inboxes exist to show. It is registered as a mutation for that reason.

### 97.2 The one endpoint that consumes a third-party quota had no cap

`express-rate-limit` was mounted on `/api/auth` and nowhere else. For 63 of the
67 endpoints that remains right and §48's reasoning stands — they touch this
institution's own database, they are all behind `auth`, and rating them would
ration a clinician's ordinary navigation.

> **CORRECTED 2026-09-14 (JC).** This section originally said the endpoint
> "bills per call" and was "the only endpoint where a request costs real money".
> **That was wrong and was never checked against the configuration.** AIRMS runs
> on Gemini's FREE tier (`gemini-flash-lite-latest` through the
> OpenAI-compatible endpoint) — no call is billed. The cap is still right; the
> reason given for it was not. Corrected in place rather than appended, because a
> wrong factual claim left standing in the reference is worse than an untidy one.

`POST /upload/screening/pdf/preview` is not like the other 63. It ships up to
six rendered pages to the vision provider — ~11,400 tokens per report, measured.
A free tier is not an unlimited one: it carries per-minute and per-day request
quotas, and exhausting them does not produce a bill, it produces an **outage**.
Screening import stops working for everybody until the window resets, in the
middle of a clinic or a demo. It had no cap of any kind.

The cost is therefore **availability**, and it becomes money only if
`VISION_BASE_URL` and `VISION_MODEL` are pointed at a paid provider — one env
var, no code change, and nothing to remind anybody the cap was sized for a free
tier. Being in place before that happens is the point.

**It is not a brute-force hole and the fix is not pretending to be one.** The
route sits behind `auth` + `rbac('medical','admin')` + `requirePermission`. The
realistic failures are duller and likelier: a stuck retry in the batch uploader,
a backlog-import script run twice, one careless account emptying the quota and
taking the feature down for everybody until the quota window resets. All three
are indistinguishable from legitimate use at request level, which is exactly why
a cap is the only thing that bounds them — its job is to keep the feature ALIVE,
not to decide who was right.

**60 / hour, keyed per USER.** Per-user rather than per-IP is the §48 NAT lesson
applied on purpose: ISN's clinicians share one outbound address, so an IP key
would hand the whole institution one budget and refuse the second person to
import that afternoon. The endpoint is authenticated, so `req.user.id` exists by
the time the limiter runs and is the honest unit of accounting — and the limit
then follows the person rather than the desk.

The number is deliberately loose. A realistic batch is 15 PDFs; 60 allows four
of them in an hour. **A cap that fires during honest work is removed within a
week and then protects nothing**, so "generous" is the design rather than an
oversight, and a test asserts the headroom rather than the constant.

**Loopback is NOT exempt, unlike the auth throttle.** That exemption exists
because `audit:access` and `e2e` generate deliberate streams of failed logins
from this machine. Neither generates a stream here — and more to the point, a
development machine with `VISION_API_KEY` set draws on the *same shared quota* as
the deployed one. Exempting localhost would exempt the only place a runaway loop is
actually written.

**Mounted after the permission gate and before multer**, both asserted. After,
so an unauthorised caller is refused on permission rather than having the
refusal charged to a quota they were never entitled to spend. Before, so an
over-quota caller is answered without this process first buffering 20 MB into
memory to reach the same answer.

The wiring is tested by reading `routes/upload.js` as TEXT, because a rate
limiter has the `winAnsiSafe` shape exactly: `visionThrottle` is a valid
middleware in isolation no matter which routes reference it, so every unit test
passes while the guard does nothing. Un-wiring it is a registered mutation.

### 97.3 "Row-level security" is the wrong question for MySQL, and saying so is the answer

RLS is a PostgreSQL feature — and, through it, what Supabase exposes. **MySQL
8.4 has no equivalent.** There is nothing to switch on and no policy to write,
so claiming AIRMS "has RLS" would be false, and quietly re-interpreting the
question as "do you have access control" would be worse: it would answer a
different question in the same words.

The honest framing is that **the trust boundary is the API process, not the
database** — which is a genuinely weaker guarantee than RLS, because a
SQL-injection hole or a direct database connection bypasses it entirely. That is
volunteered in SECURITY.md §3 rather than hidden, alongside the three things
that actually carry the weight: Sequelize parameterises (11 raw-query sites, none
interpolating a user value), the scoping is proven by *calling* every endpoint as
every role, and a refusal is itself scoped (§43).

### 97.4 What was found and deliberately NOT changed

**The application connects to MySQL as `root`.** Least privilege says it should
hold `SELECT/INSERT/UPDATE/DELETE` on `airms.*` and nothing else — no `DROP`, no
`GRANT`, no reach into other schemas. Not changed unilaterally: it alters JC's
local setup, and the seeder legitimately issues DDL (`npm run seed` drops and
recreates; `sequelize.sync()` under `SQL_SYNC=1`). The exact `CREATE USER` /
`GRANT` is written out in SECURITY.md §6.2 so it is a decision waiting to be
taken rather than a finding waiting to be re-discovered.

It is a **known deviation with a written remedy**, and the right move in a viva
is to say so plainly rather than hope it is not asked.

---

## 98. A visual pass that stayed inside the design system (2026-09-13)

JC asked for the site to be beautified and made to look professional. The
constraint that shaped the work: the Figma-derived UI is **locked**
(`MASTER_CLARIFICATIONS` §12), Module 1's components are audit-fixed, and §29
established a type/spacing/radius scale specifically to stop new literals being
invented. So this is a **refinement layer, not a redesign** — every change is in
`globals.css`, no component was touched, and no new font-size literal was added.

**Nothing here is a new idea; each item is a default that had never been
chosen.** That framing matters, because "make it prettier" is the kind of
instruction that produces a rewrite nobody asked for.

- **Elevation became layered.** A single `0 1px 3px` gives an element one hard
  grey edge and nothing else, which is what made every surface read as a
  rectangle drawn on paper rather than a panel above it. Two shadows per step —
  a tight contact shadow plus a wider ambient one — is how a real light source
  behaves. Alphas stay at or below .10: this is a clinical tool read for hours.
  Dark mode gets its own ramp, because a shadow on near-black is invisible and
  the separation has to come from the surface being lighter than its ground.
- **Nested radii.** `.card` moved from `--r-md` (8px) to `--r-lg` (12px) — at
  8px a 1400px panel is a square with the corners filed off. `.medical-rail`
  and `.screening-alert` followed because they sit *beside* cards at the same
  level; everything inside a card deliberately did **not**, because an inner
  corner must be tighter than the one containing it or the two curves fight.
- **`transition: opacity` was animating the one property no button changes.**
  Every `.btn` variant swaps `background` on hover, so the eased transition was
  decorative and the actual change snapped. A small bug, and the kind that only
  shows up when somebody looks.
- **Tabular figures on every table.** This is the one typographic change that
  alters what a reader can *do* rather than how it looks: nearly every table in
  AIRMS is a column of scores read downward, and in a proportional face `1` is
  narrower than `8`, so 74.9 and 16.4 do not align on the decimal.
- **A measure for the content column** (`max-width: 1680px`). Several cards are
  prose — the worklist reasons, every caveat, §96's provenance note — and on a
  2560px display those become single lines the eye cannot track back from.
  Deliberately generous: at the 1440px demo resolution the column is 1184px, so
  it changes **nothing** about how the system is presented.
- **Browser chrome**: scrollbars, `::selection`, `::placeholder`, `accent-color`.
  Left at their defaults these are Chrome's house style, not a decision — and
  the scrollbar is where a dark theme usually gives itself away, since Windows
  draws a 17px light-grey gutter through a dark card.
- **A print stylesheet.** AIRMS generates its own PDFs and they are the
  supported export, but a clinician *will* press Ctrl+P, and the default result
  burns a navy sidebar across page one. It hides the shell, flattens elevation
  and keeps a card whole across the fold — and deliberately does **not** try to
  reproduce the report layout, because a print stylesheet pretending to be a
  second report generator is the two-definitions problem this codebase keeps
  writing rules against.

**What was NOT done, on purpose.** The login card, the sidebar branding and the
topbar dropdown are locked and were not touched. No section headings were added
to the admin dashboard's twelve-card stack — that is a real hierarchy problem,
but fixing it means editing every page, and an aesthetic instruction is not
authority to restructure a graded artifact. Flagged for JC rather than taken.

**Verified**: frontend 21 suites / 346 tests, `npm run e2e` 110/110,
`npm run verify:csp` 20/20 in real Chrome against a production build, typecheck
and lint clean. `cssTokens.test.ts` pins every `var(--token)` to a definition,
so the six new tokens are declared in both themes or the suite fails.

### 98.2 Section headings — the thing §98 declined, then authorised (2026-09-13)

§98 above closed by saying the twelve-card stack was a real hierarchy problem
left untaken, because "an aesthetic instruction is not authority to restructure
a graded artifact". JC gave that authority. This is what was done with it.

**The problem, stated precisely.** `/admin/dashboard` renders **twelve
full-width cards in one column — 5,570px of page** — and every `.card-title` is
set at the same size and weight as the last. Nothing on the screen said that
*Left–Right Asymmetry* and *Squad Body Map* are two views of one question while
*Indicator Distribution* answers a different one. The grouping existed in the
author's head and in the source comments, and nowhere the reader could see it.

**The heading is an EYEBROW, and the rule does the work.** The instinct is to
set a section heading larger than the card titles under it. That works, and it
also means adding an eighth step to a type scale §29 deliberately cut to seven,
*and* re-weighting every card title against it. A short label sitting on a
horizontal rule is a section break in every reference book ever set and costs no
new step. The grouping is carried by **spacing asymmetry**: `--sp-xl` above a
section against the 20px between cards, so cards inside a group sit closer to
each other than any of them sits to the next group. A section break with the
same spacing as a card break separates nothing.

**Each heading carries a `note` saying why those panels are together.** A
grouping is an editorial claim, and a heading that only names a category
("Charts") makes the reader do the work the heading exists to do. The admin
page's fourth group is the clearest case — *"What an average hides · every panel
above is an average, these two show the spread underneath it"* is §25's own
argument for why the scatter and the histogram exist at all, so the heading
states the premise rather than labelling the shape.

**One heading is REQUIRED rather than decorative, and it is worth recording
why.** On `/athlete/dashboard` the body map draws the LATEST screening but sits
*after* the history panel. Adding "How you have changed" above the history
therefore put the body map under a heading that misdescribes it — a reader would
take the figure for a change view. Reordering was not on the table (Module 1 is
audit-fixed), so a third heading closes the group. **A grouping label is a claim
about what is beneath it, and an unclosed group is a false one** — which makes
this the same defect class as everything else in `SILENT_FAILURES`: a wrong
answer that looks like a right one, introduced by a change meant to help.

**Where it was NOT applied, and why that is not an inconsistency.**
`/medical/dashboard` already solves this its own way — its landing pane uses
`h3.quick-heading` groups ("Jump to a squad", "Who the cohort verdict flags",
"Highest exercise risk"). Adding a second grouping idiom over the top would give
one page two vocabularies for one concept, which is the §53/§56 defect written
in CSS. It was checked and deliberately left.

**Accessibility, stated as a limitation rather than claimed.** `SectionHeading`
renders an `<h2>`, and so do the card titles it groups — so the outline gains a
heading in the right place but not a true nesting level. The correct markup is
`<section aria-labelledby>`, which means wrapping every group's cards in a new
element: a structural edit across four pages to fix an outline nobody has
reported, and beyond what was asked. A screen-reader user still gets a heading
announcing each group, which is strictly better than twelve flat siblings. It is
written into the component's own comment so the next person finds it there
rather than assuming it was handled.

Applied to `/admin/dashboard` (4), `/athlete/dashboard` (3) and
`/coach/dashboard` (2). **Verified**: frontend 21 suites / 346 tests, e2e
110/110, `verify:csp` 20/20 against a production build, typecheck and lint
clean. The e2e content-length check is a floor (`> 400` chars), so added text
cannot make it pass for the wrong reason.

---

## 99. An optimisation pass that found nothing to optimise, and a comment cull that had to define "unnecessary" first (2026-09-13)

JC asked to optimise the code, document everything, and remove unnecessary
comments. Two of those three went differently than the instruction implies, and
the reason is worth recording because the same instruction will come again.

### 99.1 There was nothing to optimise, and that is the finding

Measured against the running instance rather than guessed at — median of five
calls each, local, 62 athletes and 75 screenings:

```
GET /athletes                                9 ms   45,261 bytes
GET /athletes/analytics/cohort               2 ms      168 bytes
GET /athletes/analytics/periods?grain=…     36 ms   16,805 bytes
GET /cohorts                                 9 ms   81,110 bytes
GET /audit?limit=50                          5 ms   17,191 bytes
GET /decisions/worklist                      1 ms      161 bytes
GET /screenings/reliability                  4 ms      981 bytes
```

Nothing here is slow, and nothing here will be slow at ISN's scale. **§93
already records what happens when this project optimises anyway** — an
optimisation that was measured and then thrown away because the measurement did
not support it. Writing a cache, a memo or an index against a 36 ms endpoint
would add a thing that can be wrong to a thing that is not.

**The one place a real hazard was suspected, it was timed rather than
reasoned about.** `emailAddress.js`'s `SHAPE` regex contains
`[X]+(?:\.[X]+)*` — the classic catastrophic-backtracking shape. Against
deliberate backtracking bait at the length cap it runs at **0.0003 ms/call**,
and the `MAX_LENGTH` check that precedes it is what bounds the input. That
ordering is now noted in the file as load-bearing rather than incidental.

**Dead CSS: none.** A scan of all 551 class selectors in `globals.css` against
every non-test source file reported 51 unused. All 51 are `--suffix` modifiers
composed at runtime (`` `${base}--${state}` ``), so the scan's literal-string
search could never see them; each of the 15 prefixes was then traced to the
component that builds it. `bodymap-region-group--` survived the first trace,
appearing only in the stylesheet — and turned out to be built from a *variable*
base in `BodyMap.groupClassForState`. **Nothing was deleted.** The scan is kept
in the scratchpad, not the repo: a dead-code detector with a known blind spot
this large is a liability as a committed guard, because the next person will
trust its output.

### 99.2 "Unnecessary comment" needed a definition before anything was deleted

This is the risk in the instruction. **This codebase's comments ARE the
artifact** — CLAUDE.md is built on them, `docs/SILENT_FAILURES.md` cross-
references them, and a large share of them exist because somebody measured a
defect and wrote down what they measured. Stripping those to hit a density
target would delete the viva defence to make the diff look tidy.

So the cut was made on one test: **does this comment restate the code, or does
it record something the code cannot say?**

**Removed** — ten JSX label comments whose entire content was repeated by the
`card-title` two lines below (`{/* Coaches */}` above a card headed "Coaches",
`{/* Body map */}` above `<BodyMap>`, and eight more).

**Compressed, not removed** — the prose I had written earlier the same day.
`emailAddress.js` and `visionThrottle.js` opened at 80% and 75% comment, and
much of that was the same rationale stated in the file, at the call site, *and*
in §97. The rationale now lives once, in the util, and the call sites point at
it. Roughly 60 lines of restatement went; every measured fact stayed.

**Deliberately kept** — anything of these four kinds:

- a **measured** defect and its numbers (the four addresses the model accepted;
  `remaining` 29→28→27→26; 18 rows scored 2026-08-23 beside 21 scored
  2026-09-10);
- a **"do not simplify this"** warning, because each marks a change somebody
  already tried (the lock's `where: { value: token }`, the shared-facts
  generator, the §70.4 field resolution);
- a **limitation stated honestly** (SectionHeading's heading-level note, the
  audit log's fire-and-forget trade);
- the `bodymap-data/*.ts` part labels — `// Neck`, `// Trapezius` — which look
  exactly like the restating comments that were removed and are the opposite:
  they name which anonymous SVG path blob is which body part, and nothing else
  in those files does.

**The rule, for the next pass:** a comment that would still be true if the code
beneath it were deleted is describing the code. A comment carrying a number, a
date, a refused alternative or a measurement is carrying evidence. Cut the
first; the second is why this project can answer questions about itself.

### 99.3 Documentation

`docs/SECURITY.md` (§97) is the one new document and is the answer to the
nine-point checklist. Everything else was updated in place: CLAUDE.md's suite
counts (backend 55/809, frontend 22/357, 52 mutations), its rate-limiting note —
which had said "do not add a second one" and now distinguishes the auth throttle
from the quota cap — and the new required-reading entry for SECURITY.md.

**Verified after the cull**: backend 55 suites / 809 tests, frontend 22 / 357,
e2e 110/110, **52/52 mutations caught**, typecheck and lint clean, map current.
The mutation run is the load-bearing check here: it proves the comment edits did
not disturb any line a guard's `find` string depends on.

---

## 100. Two dev instances, and the orphan that came back from the dead (2026-09-14)

JC asked for a second pair of ports so he could inspect the app while an agent
was using the default pair. The ports were the easy half; what the work exposed
was more useful.

### 100.1 A second instance needs THREE values to move, not one

`npm run dev:alt` runs the frontend on **:3100** and the backend on **:5100**.
The ports themselves are trivial. What makes a second instance *correct* rather
than merely *running* is that three values move together, and each has a
distinct silent-failure mode if it does not:

| | if it does not move |
|---|---|
| `PORT` | the backend exits — loud, and therefore harmless |
| `FRONTEND_URL` | CORS refuses the new origin: every page renders its shell with **empty panels**, which looks exactly like the CSP failure CLAUDE.md warns about and is not it |
| `NEXT_PUBLIC_API_URL` | the alternate frontend quietly drives the **PRIMARY** backend — two instances on one session, and nothing on screen says so |

Only the first fails loudly. The other two are this project's defect class, so
both precedence assumptions were **verified rather than trusted**: `dotenv` does
not override an already-set variable, and Next's `loadEnvConfig` likewise lets a
real environment variable beat `.env.local`. Then the whole thing was checked in
a real browser — :3100 called **:5100 and nothing else**, no CORS failure, cohort
data rendered.

**This is not the CORS workaround gotcha 1 forbids.** That rule is about widening
CORS to paper over a *stale* server still holding :3000. Here the second origin
is real, deliberate and running.

**3100/5100 rather than 3001/5001** because `next dev` bumps to :3001 by itself
when :3000 is taken — the exact confusion gotcha 1 exists to stop. A pair nothing
auto-selects cannot be mistaken for that bump. 3210 is taken by `verify:csp`.

**`--` does not survive two npm layers.** The first wiring passed the port as
`npm run dev:frontend -- --port 3100`, and since `dev:frontend` is itself
`npm --prefix frontend run dev`, npm ate `--port` as its own config and handed
`next` a bare `3100`, which `next dev` read as a **directory**. The frontend
started, logged no error, and listened on **:3000** — the port the command exists
to avoid. Fixed by calling the frontend package directly. Same family as
CLAUDE.md's existing note that `npm exec --prefix` does not change the working
directory.

### 100.2 The preflight described the wrong failure

Found in real use, not by testing. With only **:5000** held, the refusal said:

```
Starting anyway would leave the OLD server on :3000 while `next dev`
moved to the next free port
```

— describing a frontend that was not running and a port that was free. The two
failures are genuinely different and the message now picks:

- **web port held** — `next dev` BUMPS, so a stale frontend keeps answering :3000;
- **api port held** — the backend does NOT bump, it *exits* on `EADDRINUSE`, so
  the OLD backend keeps answering and anything new reads through it.

`tests/preflightPorts.test.js` had a hole exactly the shape of this bug: the
backend case asserted only that "5000" appeared. It now asserts each message
excludes the other's wording, and the mutation registry carries it.

A second, smaller lesson: the phrase "previous build" must not be wrapped across
a line, because the test matches it. Hand-wrapped console output is a place where
a cosmetic edit silently breaks an assertion.

### 100.3 The orphan that came back — and it was `npm run mutate` that raised it

The real find. Ports were verified free; minutes later, with nobody having
started anything, :5000 was held again — by a process whose creation timestamp
was **identical** to a second orphan on :5100.

The first explanation written down was "nodemon immediately respawns it". That
was **wrong, and reproducing it disproved it**: killing the listener leaves the
port free and nodemon idle, printing

```
[nodemon] app crashed - waiting for file changes before starting...
```

Nodemon restarts the server on the next change to a **watched file**, and it
watches `backend/src/**`. **`npm run mutate` is precisely that** — it breaks a
guard file, runs jest, restores it, 53 times over. So running the mutation suite
resurrects *every* orphaned dev server on the machine simultaneously, which is
exactly why two orphans shared a creation timestamp.

Measured to confirm: kill the listener → :5000 free, nodemon idle; rewrite
`backend/src/utils/num.js` **byte-identically** → :5000 back within seconds.

`npm run dev:stop` is the fix: it kills tree **roots**, so nothing survives to
restart anything. `taskkill /T` cannot do this — `/T` kills a process's
*children*, and nodemon is the *parent*.

**It excludes shells, and that exclusion is not theoretical.** While testing it,
`Get-CimInstance ... -match 'nodemon src/server'` matched the very PowerShell
process running the query, because the pattern appeared in its own command line.
Searching command lines for a string finds every process that merely *mentions*
it — including the terminal somebody is typing in. Verified with a deliberate
decoy shell: the dev trees died, the decoy survived. A stop command that kills a
developer's terminal would be removed within a day, and then nothing would stop
dev servers at all.

It also **re-checks the ports afterwards** and reports anything it cannot
explain, rather than printing success and leaving a busy port behind.

---

## 101. Cards that read as panels, not as scoring on a sheet of paper (2026-09-14)

JC: *"Make the dashboards look more solid and easy to spot, like having darker
outlines and stuff."*

Diagnosed as contrast rather than taste, because "solid" has a measurable
definition here: a panel reads as solid when its **edge is visible** and it sits
on a **ground darker than itself**. Measured before touching anything:

```
                        was        now
  card vs its border   1.30:1  ->  1.92:1
  page vs card         1.08:1  ->  1.17:1
  dark card vs border  1.33:1  ->  1.91:1
```

At 1.30:1 a card edge is a suggestion. At 1.08:1 the page behind it is
effectively the same white — so twelve stacked cards read as one sheet of paper
with faint scoring on it, which is exactly the complaint.

**Four tokens moved, and nothing else.** `--bg` `#f4f6fa` → `#e9edf4`,
`--border` `#dde2ea` → `#b0bccf`, `--border-subtle` `#edf0f5` → `#e0e5ee`, and
dark-mode `--border` `#2a3a4a` → `#3d5265`. `--border` alone is used in 87
places, so this reaches every card, tile, input, select and table header without
a single rule being rewritten — which is the argument for having had the tokens
in the first place (§29).

### 101.1 Why 1.92:1 and not 3:1

WCAG 1.4.11 asks **3:1** for the boundary of a UI component, and it would have
been easy to quote that as the target. It does not apply here: 1.4.11 governs
**controls** — the things you click and type into — not the decorative panel
they sit inside. Taking a card outline to full control contrast makes it compete
with the buttons and inputs within it, and the reader loses the hierarchy the
outline was added to create.

So the edge is deliberately short of the control threshold: **findable, not
loud**. The controls inside a card still out-rank their container, which is the
correct order.

### 101.2 The hierarchy that had to keep descending

Three edge weights exist and they mean different things, so the change had to
preserve their ORDER rather than just darken everything:

```
  card border    1.92:1   separates one surface from another
  border-subtle  1.26:1   rules between rows INSIDE one card
  chart-grid     1.21:1   gridlines behind data
```

`--border-subtle` was stepped up with `--border` precisely so it stayed clearly
*behind* it — the point of a darker outline is that a card edge now outranks the
rules inside it, and matching them would flatten that straight back out.
Dark-mode `--border-subtle` needed no change: the gap widened on its own when
`--border` moved. Asserted numerically, in both themes, rather than eyeballed.

### 101.3 The before/after was nearly fabricated

Worth recording as method. The first "before" screenshots were captured, and the
first "after" set was taken immediately after editing the stylesheet — which
left the dev server serving stale chunks, so **both** the admin captures were a
Next.js `ChunkLoadError` overlay rather than the page. Two screenshots that
showed nothing, one of which was going to be presented as evidence of an
improvement.

The replacement does not rely on two runs at all: one page load, screenshot the
current tokens, push the OLD values back onto `:root` at runtime, screenshot
again. And it **verifies the override took** by reading the computed border
colour of a real `.card` each time — `rgb(176,188,207)` against
`rgb(221,226,234)` — failing loudly if the two readings match, because two
identical screenshots presented as a comparison is worse than no comparison.

**Verified**: frontend 22 suites / 357 tests, `npm run e2e` 110/110 against the
alternate instance, `verify:csp` 20/20 against a production build, typecheck and
lint clean, and the token contract test (`cssTokens.test.ts`) passes — every
`var(--…)` still resolves.

---

## 102. Renaming a demo fixture, and a principle applied one step too far (2026-09-14)

JC asked for the seeded executive account to be called anything other than
"Datuk Executive". Renamed to **Executive Demo 01**, which matches
`Coach Demo 01` / `Medical Demo 01` and closes a numbering gap — `Executive
Demo 02` already existed with no 01.

Changed in `seeder.js`, `CLAUDE.md`, `USER_MANUAL.md`, a `pdfDraw.test.js`
fixture, and the live `users` row so it takes effect without a reseed.

### 102.1 The audit rows: right principle, wrong subject

The first answer was that the 420 audit rows carrying the old name should stay,
because `utils/audit.js` copies the actor's name onto the row rather than
joining `users` — *"a trail that changes when someone is renamed or deleted is
not a trail"* (§20). That is correct, and it was the wrong call here.

**What the property protects is accountability for a REAL person's REAL
actions.** These rows record probe and demo traffic performed by fabricated
fixtures against fabricated athletes. "Datuk Executive" never existed, so
nothing about anyone's conduct was being preserved — while the name JC had just
asked to remove sat on 420 rows of the Activity Log, a screen shown to the
stakeholder. Holding the line there defended a principle at the cost of the
thing the principle exists to serve.

The distinction worth keeping is **subject, not mechanism**: rewrite a fixture's
copied name, never a real actor's. `scripts/rename-demo-actor.js` enforces
exactly that, and **adds no update path to the application** — `audit.js` still
only writes and reads, so the deployed system's append-only property is
untouched. 420 actor rows + 2 summary rows renamed; **row count unchanged at
1,119**, asserted, because a rename that adds or drops a row is not a rename.

`DESIGN_DECISIONS.md` §20a's recorded rollup output is still left verbatim with
a note. That one *is* a record of what a screen printed on a given day, which is
a different kind of artefact from a database fixture.

### 102.2 The guard failed OPEN, and an athlete found it

The first version of the script refused a name belonging to a non-demo user, and
otherwise proceeded — so a name resolving to **no** user account fell straight
through. Exercised with `--from "Adam Karim"`, who is an **athlete** rather than
a login: no User row, no refusal, and it reported **255 summary rows** it was
ready to rewrite — every *"Opened Adam Karim's screening record"* in the
clinical trail.

That is the corruption the script's own preamble calls unacceptable, reachable
by one argument, and it existed because the guard was written as *"refuse if I
can prove this is wrong"* instead of *"proceed only if I can prove this is
right"*.

Inverted to fail closed, with a second check the first design had no reason to
need:

- the name must **positively resolve** to a user account, or it is refused;
- that account's address must be a **seeded demo domain**;
- and the name must **not also belong to an athlete** on the roster —
  `isnDirectory.test.js` exists because ISN names genuinely collide, so a
  fixture sharing a real athlete's name is a live possibility rather than a
  hypothetical.

All three refusal paths were exercised, not reasoned about: an athlete name, a
name matching nothing, and the legitimate case (now a clean no-op, so the script
is idempotent).

**Verified**: backend 55 suites / 810 tests, map current, and the live Activity
Log API re-read afterwards — five distinct actors, none of them the old name.

---

## 103. The escalation nobody had to answer (2026-09-14)

JC: make the most of the HoloMotion data on the medical and admin dashboards,
and *"when escalations happen, they should be reacted by medical staff and those
can be audited, so that should be reflected in the right places such as the
programme activity page."*

### 103.1 The gap, stated precisely

The only audited clinical act on a screening was the **override** — which says
*the band is wrong*. A clinician who agreed with a red band and acted on it left
**no institutional record at all**. Only disagreeing was recorded.

"Mark reviewed" looks like the missing piece and is not. `utils/reviewed.js` is
explicit: a private bookmark, keyed `reviewed:<userId>` in `settings`,
deliberately unaudited because *"marking an athlete reviewed is a working note
about the reader, not an act on the institution's data"*. That reasoning is
right and was kept — the fix is a **new** act beside it, not a change of meaning
to the old one.

And `programmeActivity.js` never touched `AuditLog`, so responsiveness had
nowhere to appear. Measured consequence: the page could show that 18 athletes
were flagged and could not show that **nobody had done anything about them**.

That is this project's defect class at the scale of the whole system — a screen
that is confidently green about a question it is not asking. A programme that
flags nine athletes for immediate assessment and assesses none of them produced,
on every panel that existed, exactly the numbers of one that assessed all nine.

### 103.2 The response model

JC chose a **structured outcome plus an optional note** over a bare
acknowledgement. The vocabulary lives in `shared/facts.js` as
`RESPONSE_OUTCOMES`, because the route validates against it and the picker
renders from it — a value offered on screen that the route rejects is §42 (an
endpoint accepting four roles while the form offered two) in a clinical setting.

```
assessed-none   Assessed — no action needed
monitoring      Monitoring — re-check next screening
treating        Assessed — now treating
referred        Referred on
```

Ordered **least to most intervention**, and that order is used everywhere the
outcomes are drawn. It is **not a severity scale** and the copy says so:
"monitoring" is a different decision from "no action", not a worse one.

`assessed-none` is load-bearing. Without it the only way to close an escalation
is to claim treatment, so a clinician who looks properly and finds nothing has
no honest option — and the screen would push them toward over-recording
intervention. A screening flags RISK, not injury (§33); "I checked and there is
nothing to do" is a real clinical outcome.

The note is **optional here and required on the override**, deliberately.
Overriding contradicts the system and has to be justified; responding agrees
with it, and forcing prose onto "assessed, nothing to do" buys invented text
rather than information.

### 103.3 Where it is stored, and what is NOT stored

Four columns on `screenings`, shaped exactly like the override block above them:
`response_outcome` (ENUM, generated from the shared list), `response_note`,
`response_by`, `response_at`. The row holds the **latest** response; the audit
log holds the **history** — the same division the override uses, which is why a
second response overwriting the first loses nothing.

**The note is deliberately not copied into the audit `meta`.** It is clinical
free text about a named athlete and the Activity Log is a page two roles can
open; the row carries `hasNote` instead. The worklist payload omits it too — a
roster-scale list view is not where clinical prose belongs.

`npm run migrate:escalation-response` adds the columns. All four are nullable,
so a migrated database serves the old code unchanged: **expand, then deploy**.
The reverse is unsafe — the model now SELECTs them, so an unmigrated database
answers "Unknown column 'response_outcome'" on every screening query.

### 103.4 What Programme Activity now measures

`utils/escalationResponse.js`, drawn above throughput because everything below
it measures whether the institution *screened* and this measures whether it
*responded*.

Two exclusions decide whether the number is honest:

- **Only the latest screening per athlete.** An athlete flagged in May who was
  re-screened in September is a September question; leaving May in the
  denominator would make the programme permanently look behind on work that no
  longer exists.
- **Only the EFFECTIVE band.** A clinician who overrode red to green has already
  answered, through a different audited act, and must not also be chased. The
  reverse matters as much: reading `overallBand` instead would miss every
  clinician-RAISED flag. Both directions are pinned by mutation.

`rate` is **null, never 0**, when nothing was owed — the §71 rule again, since
0% reads as total failure where the truthful answer is "nothing to answer".
`oldestOutstandingDays` is carried because a rate of 80% says nothing about
whether the missing fifth is a day old or five months old, and that is the
number a clinical lead acts on. Time-to-respond is measured from `assessedAt`
rather than from when the band was computed, so a rescore cannot silently
improve it, and a response recorded *before* its screening is dropped rather
than clamped to zero — folding a back-dated import to 0 would flatter the median
with a number describing a data fault.

Measured on the seeded data after one recorded response: 18 owed, 1 answered,
17 outstanding, oldest waiting 88 days.

### 103.5 Two guards caught this on the way in

**`npm run audit:access` refused to pass** with *"1 endpoint(s) exist but are
never probed"*. The matrix declines to make a claim about a route it has not
called, which is precisely the property that makes it worth running. Probed with
a VALID outcome on purpose, so a refusal is the role being stopped rather than
the payload being rejected. Result: medical 404 (through the guard, nothing to
find), coach / executive / athlete **403**.

**`npm run e2e` refused the first copy.** The caveat read "Green is not owed a
response" — a band named by COLOUR alone, which is SILENT_FAILURES 3i, because a
colour word carries no clinical meaning and "Green" reads as "you are fine". It
now renders `BAND_LABEL`, so the sentence cannot drift from the chips it
describes.

A third guard fired on the docs: the endpoint count moved 67 → 68 and
`codebaseHygiene` failed both CLAUDE.md and PERMISSIONS.md until they agreed.

**Verified**: backend 56 suites / 829 tests, frontend 22 / 357, e2e 110/110,
**56/56 mutations**, `audit:access` clean at 68 endpoints, typecheck + lint
clean, map current — plus the whole loop driven against a live instance: a
bogus outcome refused 400, a real one recorded, the worklist showing it, and the
audit row reading *"Clinical response recorded — Medical Demo 01"*.

### 103.6 Still open

**`prescription` is extracted, stored, and never aggregated.** HoloMotion's own
two-week programme — days, exercises, reps, sets, rest — renders on one
athlete's card and nowhere else. A squad-level view of what the instrument
itself is prescribing is the clearest remaining "make the most of the data"
item, and it is not built. Named here rather than left to be rediscovered.

---

## 104. Comparing squads — and refusing to call it cooperation (2026-09-14)

JC asked for a sport-by-sport comparison on Programme Activity, *"basically to
compare which sport profession has more cooperative athletes."*

The comparison is genuinely useful and is built. **The framing is not, and the
panel is named for what it measures instead.**

### 104.1 Why not "cooperative"

A screening happens only when four things line up: ISN schedules the session,
the coach releases the athlete from training, the athlete attends, and the
report is imported. **Nothing in this dataset separates them.** A squad that was
never booked produces exactly the numbers of a squad that did not turn up.

So a table headed *least cooperative squads* would hand a coach a figure that
looks like an indictment of their athletes and is, at least as often, a record
of the institution's own scheduling. That is the §33 reassurance failure pointed
the other way — a confident verdict the data cannot support, aimed at people who
cannot answer it.

It is called **Screening compliance by squad**, and the caveat travels in the
PAYLOAD rather than living on the page, so every surface that draws the table —
screen or PDF — has to render the limit with it. A mutation breaks that sentence
and the suite fails.

This is not a refusal of the request. The question underneath it — *which squads
are keeping up, and who needs chasing* — is answered directly, worst-first,
which is the actionable form of what was asked for.

### 104.2 What it measures

Four figures per squad, all from the SAME recall rows the institution-wide
numbers use, so a squad's slice can never disagree with the total it sits
beneath — the one-computation-sliced rule the rescreen reminder is built on.

| | |
|---|---|
| **Current** | share whose last screening is inside the recall interval |
| **Ever screened** | share with any screening — a first assessment is a different gap from a lapsed recall (§ recall) |
| **Came back** | share of those EVER screened with two or more |
| **Median age** | days since last screening |

Measured live on the seeded roster: Athletics 83% current / 20% came back
through to Football and Swimming at 100% / 44% and 43%.

Three decisions carry the panel and each is pinned by mutation:

- **Ranked on SHARE, never headcount.** Badminton has 16 athletes and Swimming
  7; ranking on the count sorts by squad size and calls it compliance. Same rule
  as seasonality (§71).
- **"Came back" divides by those EVER SCREENED.** Dividing by the roster
  punishes a squad for athletes who have not had a first assessment yet, and
  asks what share of an unscreened squad returned twice — a question with no
  meaning.
- **A squad below 5 is MARKED, not dropped.** A percentage swings ~20 points per
  athlete down there. A squad omitted from a comparison is a squad nobody asks
  about.

An athlete with no sport recorded is counted in **no** squad rather than an
"Unknown" one, which would appear in the ranking beside real squads and be
compared against them.

### 104.3 A mutation that survived, and why it was the mutation's fault

The first registered mutation for "ranks on share" changed one side of the sort
comparator (`av`) and left the other. It **survived** — and the test was right.

V8 calls the comparator as `(Hockey, Badminton)` rather than in written order,
so corrupting one side produced a comparator that is incoherent but happened to
return the same ordering for this fixture. The mutation was expressing a
corruption rather than the realistic mistake.

Rewritten to change **both** sides — which is what "rank by headcount" actually
looks like — it is caught. Worth recording because the instinct on a surviving
mutation is to strengthen the test, and here the test was already correct: a
mutation has to express a change somebody would plausibly make, or a survival
says nothing about the guard.

**Verified**: backend 57 suites / 844 tests, frontend 22 / 357, e2e 110/110,
**59/59 mutations**, typecheck + lint clean, map current, and the panel read back
off a live instance.

---

## 105. The document quietly stopped matching the page (2026-09-14)

Two things were outstanding. One turned out not to be worth building; the other
was a defect introduced two sections earlier and found by fetching a PDF and
reading it.

### 105.1 The prescription aggregation, measured and NOT built

§103.6 named squad-level aggregation of HoloMotion's own prescribed programme as
the clearest remaining "make the most of the data" item. Measured before
building:

```
screenings total          74
carrying a prescription    1
```

**One.** `seeder.js` attaches Nazwan's real parsed programme to a single row and
says so — `null` is the normal state, because the compact HoloMotion layout
carries no prescription section at all (`utils/prescription.js`). So a squad
panel would rank exercises across a sample of one and draw "Half Squat — 1
athlete" as though it were a finding.

That is the failure this codebase writes guards against, arrived at from the
other direction: `reliability.js` declines below MIN_PAIRS, seasonality declines
below two years, and a cohort under SMALL_COHORT caveats itself. An aggregation
over n=1 should not exist rather than decline.

It also depends on something ISN controls and AIRMS does not: which report
layout they export. If the compact one, the panel is permanently empty whatever
is built. **Not built, and the reason recorded** — the measurement is the
deliverable here, not a panel.

### 105.2 The real defect: a report that quoted less than its own page

`utils/programmeActivity.js` exists for one stated reason — *"two code paths
computing the programme's KPIs would be free to disagree, and the report is
precisely the artefact someone files or signs off."* Sharing the util guarantees
the NUMBERS agree. It guarantees nothing about whether the report **draws** them.

§103 and §104 added `escalationResponse` and `sportCompliance` to the util and
to the page. The PDF kept printing the older, smaller set. It rendered, streamed
200, and quoted a strictly poorer set of facts than the screen it claims to
mirror — for a whole release, with every test green.

Found by fetching `programme-activity.pdf` and reading its text layer back, not
by anything automated. The same class as §30 ("found by printing six reports and
reading them") and §70 (HoloMotion's summary stored for the life of the pipeline
and rendered only in the PDF) — this one simply ran the other way.

Both groups are now drawn: six escalation-response KPI rows in the KPI block,
and a *Screening Compliance by Squad* section with the caveat printed **from the
payload** rather than retyped, so the page and the document state the same
limit. Verified by reading the rendered PDF back — all seven expected strings
present across 3 pages.

Drawn with the label/value idiom the file already uses rather than a new pdfDraw
table primitive: a new helper needs its own paint-op tests and a mutation, and
inventing one to print five rows buys a maintenance surface, not a better page.

### 105.3 The guard, and the over-claim it caught in itself

`tests/activityReportParity.test.js` reads both files as text and requires every
DIRECT key of the payload to be referenced by the report handler. It fails when
the defect is reintroduced (verified by renaming the reference), and is
registered as a mutation.

It also caught **itself** over-claiming. The first version asserted it would
find `seasonality` among the payload keys; it does not, because the payload is
`{ ...result, escalationResponse, sportCompliance, coverage, recall, scope }`
and seasonality arrives through the spread from `screeningPeriods()`. The canary
— borrowed from §56.3, where a route parser silently found 15 of 59 endpoints
and rendered a plausible table — fired before the test could ship pretending to
cover five groups while checking four.

The scope is now stated in the file rather than implied: it guards keys added
DIRECTLY to this payload, which is precisely the mistake that occurred. Keys
arriving through the spread are drawn by long-standing named helpers and are a
different surface.

**Verified**: backend 58 suites / 852 tests, frontend 22 / 357, e2e 110/110,
**60/60 mutations**, `audit:access` clean at 68 endpoints, `verify:schema` 0
findings after the §103 columns, map current — and the PDF itself read back
rather than assumed from a 200.

---

## 106. Two pages, two questions — and the band mix that answered neither (2026-09-14)

JC: *"If band mix is useless just remove it. Stuff like athletes tested should be
in programme activity. Screening analytics for HoloMotion data insight (how the
data has changed etc), Programme activity for the others, for example athletes
tested."*

A boundary, stated once, that resolves something §38 / §95 / §96 had been
patching around rather than fixing.

### 106.1 The card was answering three questions at once

*Direction of travel* on Screening Analytics drew stacked columns of **athletes
tested**, a normalised **band mix** row beneath them, an **average Total Score**
line over the top, and a per-metric change table. Four encodings, three subjects.

Two of them did not belong there at all:

- **Athletes tested duplicated Programme Activity's Screening Throughput** —
  the same figure, from the same util, on two pages. Not a disagreement risk
  (one util) but a *reader* risk: a number seen twice invites reconciliation
  that has no answer, and it made Screening Analytics partly a programme report.
- **Band mix** answered "what state is the squad in", which every panel below it
  already answers as a snapshot — while drawing it as a *trend*, which is the
  form that needed §96's whole provenance apparatus to be honest.

What remains is what the page is for: **how HoloMotion's own measurements have
moved**, first period against last, per score, on one shared delta axis.

### 106.2 Why the chart went rather than being trimmed

The instinct was to keep `PeriodChart` and remove the `segments`. That does not
work: with the band mix gone and the headcount moved, the columns have no
subject — a bar of the average Total Score would start at zero and render 74.6
against 75.5 as two identical rectangles, or not start at zero and lie.

`MetricDeltas` was already the right graphic and was already on the card, but
only at **exactly two periods** (as `PeriodChart`'s `slope` prop). Promoting it
to the card's primary content makes it work at every grain — which also retires
the §38 problem of one card needing three idioms to cope with one, two and many
periods. The three-idiom switch is gone because the question stopped changing
shape with the data.

### 106.3 What this leaves unconsumed, stated rather than hidden

`bandProvenance` on the periods payload (§96) existed to caveat the band-mix
row. **Nothing renders it now.**

The COLUMNS it is derived from — `screenings.norm_version_id` and `scored_at` —
stay, and stay valuable: they record which ruler scored each band, which is a
property of the data that matters wherever a band is shown (the worklist, the
roster, the athlete's own hero), not only in a trend chart. The derived
per-window summary is the part with no reader.

Left in place rather than cut in the same pass: removing it means deleting its
tests and its computation, which is a separate decision with its own surface,
and cutting §96's derived half immediately after being asked to cut band mix
would be over-reaching on an instruction that did not mention it. **Recorded
here so it is a decision awaiting an answer rather than debt nobody named.**

### 106.4 A gotcha introduced two sections earlier, found here

`npm run mutate` reported the §100 preflight guard as **SURVIVED**. It had not
regressed: `tests/preflightPorts.test.js` skips its two message cases when the
*other* port is held (§100.2), and a stale pair was sitting on :3000/:5000. With
the ports free, all 60 are caught.

The skip is correct — a developer with `npm run dev` up holds both ports, so
both message branches print correctly and the negative assertions would fail
against working code. The consequence is that the mutation suite cannot prove
that one guard while a dev server runs. Now stated in CLAUDE.md beside the
command, because a SURVIVED line that means "your environment" rather than "your
code" is exactly the kind of false signal that gets a suite ignored.

**Verified**: backend 58 suites / 852 tests, frontend 22 / 357, e2e 110/110,
60/60 mutations with the ports free, typecheck + lint clean.

---

## 107. The tick that let a queue be cleared without opening a record (2026-09-14)

JC, on seeing the worklist entry: *"What does the mark reviewed button serve for
here? Shouldn't the right SOP be that they must check all the stats and toggle
within the athlete's dashboard?"*

### 107.1 What it was, and why it was wrong

`utils/reviewed.js` was honest about itself: a private bookmark, keyed
`reviewed:<userId>` in `settings`, **deliberately unaudited** — *"a working note
about the reader, not an act on the institution's data."* Its only effect was to
drop an athlete out of **that reader's** queue. Another clinician still saw them.
Nothing reached the athlete's record.

Two problems, and the second is the serious one:

1. It sat beside a real clinical decision and **looked like one**. The tooltip
   had to explain, in the product, that pressing it meant nothing clinically —
   which is the tell that the affordance was wrong rather than the wording.
2. **It let the worklist be cleared without a single record being opened.** A
   clinician could work the whole queue to empty from the summary rows.

The SOP JC described is the obvious one and was never what the UI encouraged:
open the athlete, read the screening, decide there, come back.

### 107.2 What replaced it

- **The name bar is the control.** The whole `.decision-open` row opens the
  record. A `<button>` wrapping only the bar rather than the `<li>`, because a
  button's content model is phrasing content and the reasons `<ul>` cannot
  legally live inside one — that also keeps the reasons selectable rather than
  swallowed into a control.
- **"← Back to worklist"** on the athlete page. Offered whether or not a
  decision was recorded: leaving without one is a legitimate outcome, and a
  control that appeared only *after* a decision would read as a gate.
- **Recording moved to the athlete's page** (`EscalationResponse.tsx`). Removing
  the inline form from the queue left NO way to record a response at all — a
  regression caught by asking "where does this happen now" rather than by any
  test, since a removed control breaks nothing.

### 107.3 The guard that refused to let me be lazy

Removing the control left `POST`/`DELETE /decisions/reviewed` reachable by
`rbac` and offered by nothing. `tests/surfaceReach.test.js` exists for exactly
that shape, and its stated contract is that a gap must be **declared with a
reason** rather than left silent — so declaring it looked like the cheap correct
move.

It failed. The file carries a canary — `expect(hosts.length).toBeGreaterThan(0)`
— with the note that *"a capability whose pages all vanished would look like a
declared gap; the whole file would pass while asserting nothing."* Every other
entry is ONE role lacking a page; this was NO role having a surface, which is
not a defensible gap, it is dead reach.

So the endpoints, `utils/reviewed.js`, the `reviewed` field, `MARK_ROLES` and
`canMarkReviewed` are gone. **Endpoint count 68 → 66**, through CLAUDE.md,
PERMISSIONS.md, SECURITY.md, `audit-access.js` and the generated map.

The `open` filter is now simply `worklist` — everything flagged is open, because
nothing can privately hide a row any more.

### 107.4 Concerns and reassuring findings

Renamed from **"Reasons to assess" / "Reasons not to"** on JC's instruction, with
his reasoning: *athletes should always be assessed*.

The old pair framed the panel as a decision about **whether** to assess, and so
quietly offered the option of not doing it — on the one screen where a clinician
is deciding what to do about a flagged athlete. The columns now describe the
FINDINGS the clinician walks in with.

The two-column split is kept. §21 added the second column precisely so the
reader sees what runs the other way before examining, and a one-sided list reads
as a prosecution.

### 107.5 Explanatory copy removed, and what it cost

JC highlighted five blocks of prose on the medical athlete view and asked for
them gone — the same complaint as §99.2, now on a clinical surface. All five
removed. Two had tests behind them, and rather than delete those guards they
were re-pointed at what still protects the reader, with the loss recorded:

- **The small-cohort caveat** (§33c) is gone. The header still states `n=6`, so
  the reader can see the group is small; they are no longer told what that
  implies for a ±1.66 SD figure computed from six people. §33c argued the
  implication is the part that matters, so this is a real reduction. One block
  in `OverallRiskBadge.tsx` restores it.
- **"A positive difference is better than the group"** is gone. Orientation now
  rests entirely on `(lower is better)` in the row label of an inverted measure.
  The test pins that instead.

Both are recorded here rather than left as a silent narrowing, because the next
person to read those tests will otherwise see a weaker assertion and assume it
was always the intent.

**Verified**: backend 58 suites / 852 tests, frontend 22 / 357, e2e **112/112**,
60/60 mutations, `audit:access` clean at 66 endpoints with every guarded one
answering 401 anonymously, typecheck + lint clean, map current — and the whole
loop driven in a real browser: name bar opens the record, response recorded on
the athlete page, back button returns to the queue.

---

## 108. The guard that could not see five of its own targets (2026-09-14)

An optimise-and-document pass over §107. As in §99, the optimisation half found
almost nothing — and the documentation half found a guard that had been passing
while missing most of what it was written to catch.

### 108.1 Five stale counts, past a check that exists to stop exactly that

Removing the `reviewed` endpoints moved the count 68 → 66. `codebaseHygiene`
has a check for precisely this — *"no document claims a different number of
audited endpoints"* — and it passed.

It matched one phrasing, `calling all N endpoints`, and scanned four files.
Everything else went through:

```
CLAUDE.md        "The other 63 endpoints stay unthrottled"
SECURITY.md      "67/67 proven live"
SECURITY.md      "all 67 endpoints probed with no token"
SECURITY.md      "the other 63 endpoints"
SECURITY.md      "# §7 — 67 endpoints x 4 roles + anonymous"
PROJECT_GUIDE.md "(67 endpoints × every role, plus anonymous)"
```

`SECURITY.md` and `PROJECT_GUIDE.md` were not in the list at all — and
`SECURITY.md` is the document whose own header says *"re-run the commands before
quoting a number."*

Note the `63`: it was wrong before this session too. The total was 67 with one
endpoint throttled, so "the other 63" was never right by any arithmetic. A check
that only looks at one sentence shape cannot notice a number that was never
correct.

### 108.2 Two kinds of document, checked differently

The fix needed a distinction the old check did not make.

A **reference** describes the system as it is now, so every count in it must be
current. A **log** records what was true on a date: *"audit:access clean at 68
endpoints"* inside a dated verification block was true when written, and
rewriting it would falsify the record — the same call §102 made about a
historical audit rollup, and the reason §97.2's correction carries a visible
note rather than silently replacing the old claim.

So `REFERENCE_DOCS` (CLAUDE.md, PERMISSIONS.md, SECURITY.md, PROJECT_GUIDE.md)
get the new scan; `LOG_DOCS` (DESIGN_DECISIONS.md, SILENT_FAILURES.md) keep the
narrow one. `n - 1` is allowed, because *"the other N endpoints"* legitimately
means every endpoint except the single throttled one.

### 108.3 The first version of the fix was the §56.3 mistake

The scan started as a proximity window: any two- or three-digit number within 24
characters of the word "endpoint". It found all five real defects — and also:

- `§42` in a section reference,
- the `12` in `2026-09-12`,
- *"27 role-boundary write endpoints"*, which is a real and different count.

A parser that produces a plausible-looking list of findings, most of which are
wrong, is §56.3 — where a route parser silently found 15 of 59 endpoints and
rendered a perfectly convincing table. This file exists to catch that class, not
to add to it.

Replaced with six **enumerated phrasings** (`all N endpoints`, `the other N
endpoints`, `N/N proven`, `N endpoints ×`, `N endpoints probed`, `clean at N
endpoints`). A new way of writing it costs a line here, which is the right
price: a pattern nobody can enumerate is a pattern nobody can trust.

It carries its own canary — a sample string containing all six forms, asserted
to yield `[99, 98, 97, 96, 95, 94]` — so a regex set that quietly stopped
matching would fail rather than pass against everything.

### 108.4 The optimisation: one measurement, one real finding

Measured, not assumed (§93, §99):

```
GET /decisions                              7 ms   18.0 KB
GET /athletes/analytics/periods?grain=…    36 ms   18.3 KB   (74 screening rows)
GET /athletes                               8 ms   45.3 KB
```

Nothing is slow and nothing was optimised for speed. One thing was worth fixing
anyway: §103/§104 added a **third** full scan of `screenings` inside
`programmeActivityData` — in a file whose own `rescreenRecall` comment argues
against exactly that, saying the caller *"already holds every screening for this
roster whenever the report is unwindowed."*

So the responsiveness pass now reuses those rows when unwindowed and keeps its
own query only when a from/to window makes them a subset. Three columns were
added to the main query to make that possible. **Not a speed fix** — it saves a
couple of milliseconds — it is that the file already had the pattern and the new
code did not follow it.

Verified by reading both paths back off a live instance rather than trusting the
suite: windowed and unwindowed agree exactly (owed 18, answered 1, outstanding
17, oldest 90 days, five squads), which is the property that matters since these
are all-time facts regardless of the window.

One false alarm worth recording: the first timing run showed the periods
endpoint returning **46 bytes**, against 18 KB earlier. It was a correct **403**
— the measurement used a medical token on an admin-only analytics route. Checked
before concluding, rather than filed as a regression.

**Verified**: backend 58 suites / 854 tests, frontend 22 / 357, e2e 112/112,
60/60 mutations, `audit:access` clean at 66 endpoints, `verify:schema` 0
findings, typecheck + lint clean, map current.

---

## 109. The lesson that did not generalise (2026-09-16)

A second optimise-and-document pass, two days after §108. §108 found a guard
that had been passing while missing five of its own targets, fixed the endpoint
count, and stopped there. This pass found that the *shape* of that defect was
still everywhere, because the fix had been applied to one number rather than to
the class.

### 109.1 Four more stale counts, in the documents that teach people to verify

Every number below is derived from code and quoted in prose. Every one had
drifted exactly the way the endpoint count did:

```
PROJECT_GUIDE.md           "npx jest  # 5 suites" / "# 2 suites"    actual 58 / 22
PROJECT_GUIDE.md           "npm run mutate (47 guards)", x3         actual 60
README_FOR_CLAUDE_CODE.md  "npx jest  # 5 suites" / "# 2 suites"    actual 58 / 22
CLAUDE.md                  "9 models with all 138 columns"          actual 144
```

The suite counts are the ones worth pausing on. Both files put them under a
heading that says, in effect, *run these before you say you are done* — so a
reader ran the command, saw 58 suites where the page promised 5, and had
nothing on the page to tell them which number was wrong. An order-of-magnitude
error in the instructions for verifying the project is not a typo; it is the
§108 defect reappearing in the document whose whole job is to be trusted.

`README_FOR_CLAUDE_CODE.md` was not in `REFERENCE_DOCS` at all — the same
omission §108 found for `SECURITY.md` and `PROJECT_GUIDE.md`, which is the
third time that particular list has turned out to be short. It is the entry
point named first in CLAUDE.md's own reading order.

### 109.2 Guarding the class instead of the instance

`codebaseHygiene.test.js` now carries a table — `GENERATED_COUNTS` — of every
count that is derived from code and quoted in prose: backend suites, frontend
suites, mutation guards, model columns. Each entry is a `measure()` that reads
the code and a list of **enumerated phrasings**, never a proximity window
(§108.3, where "any number near the word endpoint" duly flagged `§42` and the
day part of a date). `all N columns` rather than `N columns` for that reason:
PROJECT_GUIDE legitimately says a query names "~11 columns".

Two measures are worth defending:

- **Suite counts are file counts.** `tests/*.test.js` and `src/**/*.test.tsx`
  match what jest reports exactly, because that is what each package's
  `testMatch` resolves to.
- **Columns come from `SYSTEM_MAP.md`**, not from the models. The map is
  generated from the models and held current by `systemMap.test.js`, so this
  compares a hand-written document against a code-derived artefact rather than
  against another sentence somebody typed. Requiring the models directly would
  build a Sequelize instance at import time.

**Test totals are deliberately NOT guarded.** Measuring them means running jest
inside jest, and they move on nearly every commit. The suite count is the stable
proxy, and it is the one a stale document actually misleads anyone about. That
is stated in PROJECT_GUIDE rather than left for somebody to rediscover — and
this entry's own "854 tests" became 857 while it was being written, which is the
argument made for us.

Three checks, not one: the scan; a canary asserting every `measure()` returns
non-zero and every phrase set still matches; and a check that each count is
quoted **somewhere**, so deleting the sentences cannot make the scan pass. All
five plantings were confirmed to fail the guard, against a control run that
passes — a guard nobody has watched fail is a guess about what it covers.

### 109.3 A live verification pointing at a route that no longer exists

`verify:claims` §5 probed `POST /decisions/reviewed/:id` and asserted **403**,
proving a coach gets the feature and is still refused the write. §107 deleted
that route. Express answers **404** for a path with no handler regardless of
role, so the claim had stopped testing a role boundary and started testing that
a deleted route is deleted — and would have reported a FAILED claim.

It is worth being precise about why this survived. `verify:claims` needs a live
instance, so CI deliberately does not run it (§91.6): the check that would have
caught this is the one that cannot run where checks are run. It was last green
at 10/10 on 2026-09-11, before the removal.

Retargeted to `POST /screenings/:id/response`, which is what `audit-access.js`
had already been updated to say is *"the only write that answers an escalation"*
— the two scripts had disagreed for nine days. The screening id is deliberately
arbitrary: `rbac` runs before the handler loads the row, so a refused coach never
reaches the lookup, and using a real id would make the probe look more thorough
while testing the identical boundary.

### 109.4 A required field the server had stopped sending

`DecisionPayload.canMarkReviewed: boolean` was still declared in
`DecisionPanel.tsx` and set in its test fixture. Nothing in the backend has sent
it since §107, and nothing in the component reads it.

This is the quiet half of the same removal. The payload type is a **cast over
JSON** (`api.get<DecisionPayload>`), not a validation — so TypeScript cannot
notice that a required field never arrives, and the suite passed because the
fixture supplied by hand what the server does not. A required field that is
always `undefined` at runtime is indistinguishable from a working one until
something reads it.

### 109.5 What was checked and deliberately left alone

- **`AcwrGauge.tsx` / `WorkloadChart.tsx`** have no importer and stay. Protected
  retention (§B1, `ACWR_REBUILD.md`), decided, not pending. The one real defect
  nearby was CLAUDE.md listing `WorkloadChart` among the components Modules 1
  and 6 *share* — contradicted 270 lines later in the same file by the note that
  it renders on no page. The list, not the retention, was wrong.
- **`MONGO_RECOVERY.md` / `MYSQL_MIGRATION_PLAN.md`** stay. Already reviewed in
  `DELETION_REVIEW.md`: cross-referenced by four documents, both already marked
  `Status: EXECUTED`. Re-deleting a settled question is not tidying.
- **56 "dead" CSS classes were NOT removed.** A scan for classes never named in
  any `.ts`/`.tsx` returned 56, and every one sampled was built dynamically —
  ``className={`risk-hero--${HERO_CLS[band]}`}``. Acting on that list would have
  been §56.3 exactly: a plausible set of findings, mostly wrong. Recorded here
  as checked so the next pass does not re-run it and believe it.
- **Markdown links**: all file links across every `.md` in the tree resolve.
- Comments citing the deleted `utils/reviewed.js` were rewritten to past tense
  rather than cut — they carry a **refused alternative** (why an audited response
  is not a private bookmark), which §99.2 says to keep, but a comment pointing at
  a file that no longer exists sends the next reader to a dead end.

**Verified**: backend 58 suites / 857 tests, frontend 22 / 357, 60/60 mutations,
typecheck + lint clean, map current, all markdown links resolve, five planted
stale counts each caught against a passing control.

---

## 110. The front door was giving out credentials that do not work (2026-09-16)

A "organise the files for handovers" pass. The conclusion was that the files did
not need moving; the **entry points needed to stop lying**.

### 110.1 Why nothing was moved

The obvious reading of "organise the files" is to restructure `docs/` — group
the reference pages, put the historical ones somewhere marked historical, split
the FYP artefacts from the engineering ones. That was measured before it was
attempted: **201 inbound textual references** to `docs/` paths across `.md`,
`.js`, `.ts` and `.ps1` files, several of them inside tests that read paths as
strings (`codebaseHygiene`'s `REFERENCE_DOCS`, the submission scrub's
`Edit-File` targets).

Moving files means rewriting all 201 and re-proving every guard, to put
documents in tidier folders. Nobody handing this project over is blocked by
`docs/` being flat. They are blocked by not knowing **which document to open**,
and by the front door being wrong.

The seven `.html` slide assets in `docs/fyp/` were checked for the same reason
and left alone: 20 inbound references, no gain.

### 110.2 What the README actually said

`README.md` had not been revised since the FYP I era, and it is the first file
anybody opens:

| It said | Actually |
|---|---|
| `john.doe@isn.gov.my` / `password123` | `athlete@isn.gov.my` / `airms2026` — **verified against `seeder.js`** |
| `dr.lim@isn.gov.my` | No such account |
| Modules: "Activity Tracking", "Injury & Recovery Logging" | Both **removed** (2026-07-20, 2026-08-02); the six were renumbered |
| Three roles | Five — `coach` and `executive` missing entirely |
| `docs/data-samples/` in the folder tour | Does not exist |
| ACWR as *the* differentiator | No live callers since 2026-07-20 |

A newcomer following the quick-start **cannot sign in**. That is worse than an
absent README, because it reads as authoritative and fails at the first step —
and it is the exact failure mode this project documents everywhere else: a wrong
answer that looks like a right one, here on the page that introduces the system.

Rewritten around a **"Where to go next" table keyed by audience** — successor,
examiner, deployer, stakeholder, Claude session — because "which of these thirty
documents do I read" is the actual handover question.

### 110.3 `docs/README.md`, and the column that matters

New, and the useful column is not the description — it is **what kind of
document each one is**:

- **Reference** — describes the system now; every number must be current; edit freely.
- **Log** — records what was true on a date; **do not rewrite the numbers**.
- **Generated** — produced by a script; never hand-edit.

That is the §108.2 distinction, which until now lived only inside a test file as
`REFERENCE_DOCS` versus `LOG_DOCS`. A successor could not have known it, and
would reasonably have "fixed" a stale-looking number inside a dated verification
block, destroying the record. The index also marks the five **historical**
documents that describe removed subsystems, so nobody acts on their
instructions.

### 110.4 The rewrite nearly broke the submission scrub, silently

`sync-to-submission.ps1` mirrors this repo to the academic submission and
scrubs the AI-tooling references. Its `README.md` rule matched **one exact
sentence** from the old intro callout — which the rewrite deleted. It would have
matched nothing, reported no change, and passed two links to files the mirror
does not ship straight into the submission.

`Edit-File` prints nothing when a pattern misses, and "no change" is
indistinguishable from "already clean". The step-4 grep would still have flagged
it in yellow, so this was a near-miss rather than a leak — but a scrub that
quietly stops applying is the same defect class as everything in
`SILENT_FAILURES.md`, and leaving it resting on a downstream warning is not the
standard here.

Re-anchored on the table **row** rather than on prose, since the row's two links
(`CLAUDE.md`, excluded by robocopy; `README_FOR_CLAUDE_CODE.md`, deleted at step
2) are both worthless in the submission.

Two things found while proving the fix, both worth keeping:

- **A tree-glyph anchor does not survive the encoding.** A pattern anchored on
  the `├──` that begins a folder-tour line matched nothing: Windows PowerShell
  5.1 reads these files as ANSI unless told otherwise, so the character in the
  script and the character in the file can arrive as different bytes. The
  existing `PROJECT_GUIDE` rules carry that glyph and work because script and
  content mangle *identically* — a coincidence, not a design. The new rule
  anchors on the surrounding words instead.
- **One of the new patterns matched nothing, and was deleted rather than left.**
  A second rule was written for `docs/README.md` to drop a "Claude Code session"
  table row; testing showed that row lives in the ROOT README. Keeping a
  decorative pattern that matches nothing would have reintroduced, in the same
  commit, the exact defect the commit exists to fix.

Simulated read-only rather than by running the sync, which is
destructive-by-default: both files scrub to **zero** residual references.

### 110.5 Both new files were guarded the day they were written

`README.md` and `docs/README.md` quote suite counts and endpoint counts, so both
went into `REFERENCE_DOCS` immediately. That list has now been too short
**three times** — `SECURITY.md` and `PROJECT_GUIDE.md` (§108),
`README_FOR_CLAUDE_CODE.md` (§109) — and the pattern in every case was a
reference page written without anyone adding it to the scan.

One consequence worth recording: `docs/README.md` *explains* the reference/log
rule, and its natural illustrations were real sentences containing real stale
counts. Those would have tripped the very scan the paragraph describes, so the
figures are spelled out in words, with a parenthetical saying why. A document
about a guard should not be exempt from it.

Proven by planting: `5 backend suites` in `README.md` and `all 67 endpoints` in
`docs/README.md` are both caught, against a control run that passes.

**Verified**: backend 58 suites / 857 tests, frontend 22 / 357, 529 markdown
links resolve, submission scrub simulated clean on both files.

---

## 111. The role that could not sign out (2026-09-16)

A navigation audit: walk every route as every role and find anywhere a user ends
up stuck. It found one genuinely stuck state, live on the deployed instance for
five weeks, plus three places where the app described the user's situation
backwards.

### 111.1 The stuck state

`Topbar.tsx` keys two maps by role — the label under "Signed in as", and the
target of the **My Profile** link. Both were written before `executive` existed
(added 2026-08-08, §42) and neither gained an entry for it.

```ts
const PROFILE_ROUTES: Record<string, string> = { athlete: …, medical: …, admin: …, coach: … };
```

`PROFILE_ROUTES['executive']` is therefore `undefined`, and
`<Link href={undefined}>` **throws while rendering**. The throw takes down the
whole dropdown — which is the only place in the entire application where
**Sign out** exists. The sidebar has no profile entry for any role, so:

- an executive could not sign out;
- an executive could not open their profile, even though `/admin/profile`'s
  `allowedRoles` names them explicitly;
- the topbar read "Signed in as" followed by nothing.

The only exit was to type `/admin/profile` by hand, or to clear site data.

**Measured, in both builds, rather than reasoned about.** In dev, Chrome reports
`Failed prop type: The prop 'href' expects a string or object in <Link>, but got
undefined instead`. Next compiles that check out of a production build, so the
hosted instance fails *differently and just as fatally*: the minified Link
internals throw `Cannot destructure property 'auth' of 'e' as it is undefined`.
Confirmed against `airms-web.vercel.app` on 2026-09-16 — the dropdown did not
render there either. This was not a dev-only artefact.

### 111.2 Why nothing caught it

`Record<string, string>` is the whole story. Indexing a string-keyed record
yields `string`, never `string | undefined`, so the compiler had nothing to say
about a missing key — and `strict` mode does not change that without
`noUncheckedIndexedAccess`.

The contrast is in the same folder. `Sidebar.tsx` declares
`NAV: Record<Role, NavItem[]>`, and it has all five roles — not because anybody
was more careful there, but because omitting one would not compile. Of the
**three** role-keyed maps in the app typed `Record<string, …>`, two were missing
`executive`; both maps typed `Record<Role, …>` were complete.

`npm run e2e` logs in as executive and never visits a page as one — it uses that
session for a single API assertion. Every page-rendering check runs as the other
four roles. And the dropdown only fails **once opened**, which no check did.

### 111.3 What was changed

Both Topbar maps are now `Record<Role, …>`, so a sixth role fails the build.
`executive` maps to `/admin/profile` — the role has no pages of its own, it reads
the admin ones it is permitted to see.

The login page's redirect map had the same `Record<string, string>` shape and
*did* list all five, but carried `?? '/athlete/dashboard'` as a fallback: an
unrecognised role would have been sent to a page that immediately bounces it,
i.e. a sign-in that silently appears to fail. It moved to `lib/auth.ts` as
`landingPathFor()`, typed `Record<Role, string>` with **no fallback**, because
the type now makes an unhandled role impossible. One definition, which the login
page and the layout share.

### 111.4 Three screens that described the situation backwards

Not stuck, but each said the opposite of what had happened — which is this
project's defect class applied to prose.

- **A refused page showed a password prompt.** `DashboardLayout` redirected to
  `/` both when there was no session *and* when the session was fine but the
  role was wrong. A coach opening a colleague's bookmark to `/admin/dashboard`
  was shown a sign-in form while holding a perfectly good session — which reads
  as "you have been logged out". Now: no session → `/` (unchanged, and that is
  the security boundary); signed in but not for this page → **their own
  dashboard**. Measured across all 20 pages × 5 roles: 73 wrong-role redirects,
  all of which previously landed on the sign-in form, now land on the user's own
  dashboard. Signed-**out** access still bounces to `/` on every route.
- **The 404 told signed-in users to sign in.** Its only link went to `/` under
  the words "Sign in to reach your dashboard". Resolved on the client after
  mount, which keeps the page's stated requirement intact: the server HTML — all
  a stranger, a crawler or a probe ever sees — is still the signed-out wording,
  and it still names no route and no role.
- **The executive was called a system administrator.** `/admin/profile` serves
  both roles and passed one hard-coded blurb, so the role whose defining
  property is that it writes nothing was described as "System administrator —
  … data management" on the page that states its identity. §12 says in terms
  that this role must not be described as an administrator.

### 111.5 The guard

`frontend/src/components/layout/roleRouting.test.ts` (16 cases) pins what the
type cannot: that the route each map **points at** actually admits that role.
Setting executive's profile to `/coach/profile` compiles perfectly and bounces
the user straight back out.

Its map parser asserts it found exactly as many entries as there are roles, and
fails loudly if a map is missing, rather than returning a plausible subset —
§56.3 is the standing reason.

Two entries added to `npm run mutate` (60 → 62), both caught. Four mutations
were checked in total against a comment-only control that correctly survived:
dropping the executive key, pointing it at a refusing page, blanking the label,
and landing the role on a page that refuses it.

One note for whoever writes the next mutation: the first attempt reported
`find string not present, guard registry is stale` because the pattern ended in
`\n` and these files are **CRLF**. That is the runner working — a stale anchor
must never be silently skipped.

**Verified**: backend 58 suites / 857 tests, frontend 23 / 373, `npm run e2e`
113/113, typecheck and lint clean, and the executive dropdown re-probed in a real
browser — label "Executive", profile link `/admin/profile`, **Sign out present**.

### 111.6 The fix that introduced a worse stuck state (2026-09-17)

§111.3 removed the login page's `?? '/athlete/dashboard'` fallback on the
grounds that "the type now makes an unhandled role impossible". The type does
nothing of the kind, and the follow-up pass measured what that cost.

`getSession()` ended in `JSON.parse(raw) as SessionUser` — a **cast**, which
asserts a shape rather than establishing one. Everything downstream is typed
`Role` on the strength of that one word. So with `airms_user.role` set to
`"superuser"`, in a real browser against a production build:

- the gate correctly refused the page;
- it asked `landingPathFor('superuser')` where to send them;
- got `undefined`, because `LANDING` is a `Record<Role, string>` and there is no
  such key;
- and handed that to the router, which threw
  `Cannot read properties of undefined (reading 'startsWith')`.

**A blank page, on the original URL, with the token still in localStorage.** No
content, no sign-out, no redirect; reloading reproduced it exactly. That is
worse than the executive dropdown this section was opened about — there, at
least, the page rendered.

Before §111.3 the same session landed on the sign-in form, because
`DashboardLayout` sent every refusal to `/`. **The navigation fix made this
case worse**, and it was found only because the audit was re-run against its own
output rather than declared finished.

**Reachable without devtools.** A release that renames or retires a role leaves
every unexpired session in the institute — the JWT lasts seven days — carrying a
role the new build has never heard of. `coach` and `executive` were both added
mid-project; the reverse operation is ordinary.

**Fixed at the boundary, not at the map.** The tempting repair is `?? '/'` in
`landingPathFor`, and it is the wrong one: it silences this crash and leaves
every other reader of `session.user.role` — `NAV[role]` in the sidebar, the
topbar's two maps — holding the same `undefined`. `getSession()` is the one
place browser-held data becomes a `SessionUser`, so it is the one place that
checks. An unknown role is now not a session at all: the snapshot is
**discarded** (not merely ignored — left in place, the browser holds a
credential it can never use and every page load re-reads it) and the user gets
the sign-in screen, which is true.

It validates the **role and nothing else**. Validating `id`/`email`/`name` would
reject sessions written by an older build that omitted a field this one added —
trading a rare crash for a routine forced sign-out. `role` is the only field the
app branches on.

The same value arriving from the *API* is checked where it lands, in the
`/auth/me` handler, for the same reason and with a different answer: nothing can
place that user, so nothing is guessed — the session ends.

**And the role set became a shared fact, which is how this was found.** Making
`Role` enumerable at runtime meant declaring `ROLES` as a value; that made the
same name exist in both packages; and `crossPackage.test.js` — which exists to
notice exactly this — refused to pass. Its own instructions name the honest
answer: a fact both halves must agree on belongs in `shared/facts.js`. It had
been **three** independent copies (the `Role` union, the `User.role` ENUM, and
the list two backend suites wrote out to iterate roles), and a role the backend
accepts that the frontend cannot place is §111 again with a login attached.

`ROLES` is now generated into both packages. `User.role` renders its ENUM from
it — byte-identical, so no migration, and `shared/facts.js` records that MySQL
stores an ENUM **by index** and the list is append-only. `routes/watchlist.js`
had a colliding `const ROLES = ['medical', 'admin']`, which is a *permission*
rather than the role set; it is now `WATCHLIST_ROLES`, per that test's own rule
that a second meaning under a shared name is the drift.

### 111.7 Confirming a session once a minute instead of once a page

`DashboardLayout` calls `GET /auth/me` on mount, and it mounts on every page, so
the confirmation fired on every navigation. §80.2 had already taken this from
three calls per page load to one by comparing `allowedRoles` as a value; what it
could not remove is that moving between pages is a fresh mount.

**Measured A/B against a production build** — one admin opening five admin
pages, with the cache TTL as the only variable (dev is not the number that
matters; StrictMode double-invokes effects on purpose):

| | before | after |
|---|---|---|
| five full page loads | 7 | 2 |
| five in-app link clicks | 6 | 2 |

The residual two are the tab's first confirmation plus one race — the marker is
written when the answer *arrives*, so a second mount that starts before the
first reply lands asks again. Correct, and not worth a lock: the race costs one
duplicate request, a lock costs a page waiting on a request it does not need.

**What it must not weaken.** The call catches an expired token, a role an admin
changed, and a capability an admin revoked. The guarantee was "within one
navigation" — and it is *already* unbounded for anyone who stays on one page,
which is most of a clinic's day. A 60-second ceiling does not loosen that worst
case; it removes the repeats inside it. The backend re-reads the user row on
every request regardless, which is what actually stops a deactivated account.

Held in `sessionStorage`, keyed by token: per-tab, so a second tab confirms for
itself, and signing out and in as somebody else cannot inherit the previous
person's confirmation. Only the last 24 characters of the token are used in the
key, so a credential is not copied into a second storage area.

**The part worth keeping: the optimisation hid the defect underneath it.** With
the cache in place, §80.2's guard SURVIVED its mutation. That test asserted a
second `/auth/me`, which had always been a proxy — the gate re-running and the
server being re-asked were the same event, so counting the cheap one stood for
the one that matters. The cache separated them, and the proxy started measuring
the cache. Both halves were repaired rather than one: the "equal roles array"
test now mocks a reply that **never arrives**, so nothing is ever cached and the
call count measures effect runs again; and the "roles actually change" test
asserts the **refusal** directly, which is stronger than what it replaced.

Three guards added (62 → 65): an unknown role is refused, a refused snapshot is
discarded, and the confirmation **expires** rather than standing for ever.

### 111.8 Measured and left alone

A refused session still fires the page's own data requests — three on
`/admin/dashboard`, all answered **401**. The page component's `useEffect` runs
at its own top level; `DashboardLayout` is something it *returns*, so the gate
governs rendering, not fetching.

Not fixed, and the reasoning is recorded rather than the fix deferred silently:
the API is the boundary and it held, so this is wasted work on a rare path, not
a disclosure. Fixing it properly means every page consulting the session before
it fetches — twenty pages — which is a real change to how pages are written and
JC's call, not a side effect of a navigation audit.

---

## 112. The report was readable all along, on every layout but the one we tested (2026-09-22)

Module 3 has sent rendered page images to a vision model since it was built, on
a premise repeated in `CLAUDE.md`, in `routes/upload.js` and in §13:

> HoloMotion PDFs have no text layer (jsPDF bakes everything in as graphics).

It is true of one layout. Measured across 17 real reports:

| layout | text on pages 1–6 |
|---|---|
| 12 pages (compact) | **0 items, on every page** |
| 28 pages | complete — 3 of 3 |
| 38 pages | complete — 12 of 12 |

`scripts/samples/thung.pdf` is the 12-page compact report. It was the **first**
sample, the pipeline was built around it, and its property was generalised to
the format. `scripts/samples/nazwan.pdf` — this project's own 38-page fixture,
verified 1:1 by hand on 2025-08-13 — has carried a complete text layer the
entire time, every value labelled and column-aligned.

### 112.1 What it is worth

Measured through the real endpoint, not reasoned about:

| | before | after |
|---|---|---|
| tokens per report | ~11,400 (documented) | **2,490** (measured) |
| pages sent to the provider | 6 | **1** |
| wall clock | 480.7s for the 6-page path | **3.5s** |

The numbers are also *exact* rather than model-read, which removes a whole class
of question about whether a figure on a clinician's screen is what the
instrument printed.

The wall-clock figures are not a clean A/B: the 480.7s run overlapped with
another render job on this machine, so it is inflated. The order of magnitude is
the point, and the token counts are clean.

### 112.2 Why it is a fast path and not a replacement

The compact layout carries no text at all, so it will always need the model.
`extractFromPdf` tries `utils/textLayerExtract.js` first and falls through on
`{ ok: false }`. Verified end to end: `thung.pdf` still reproduces **24 of 24**
ground-truth fields through the vision path, unchanged.

A reader that *throws* also falls through rather than failing the import — the
model is what would have run anyway.

### 112.3 The Summary is asked for separately, and that is the whole design

HoloMotion letter-spaces the Summary. pdfjs returns the line as one item reading
`A c c o r d i n g t o s c o r e s o f R O M ,` and every one of the 44
space-runs on it is length 1 — `According|to` is encoded exactly like `A|c`. The
word boundaries are gone before pdfjs sees them; `disableCombineTextItems`,
`disableNormalization` and both together return the identical item.

§70 reproduces that text **verbatim** and attributes it to the instrument. So
the first attempt — collapsing runs of single characters — was deleted: it
produced `AccordingtoscoresofROM , stability`, which is mangled clinical prose
presented as HoloMotion's own words. **Mangled is worse than absent, because
absent is visibly absent.**

Rather than drop the section, the model is asked for **page 1 alone**: ~1,500
image tokens against ~9,300, reusing `EXTRACTION_PROMPT` and `parseJsonReply`
instead of inventing a second prompt for the same document. Page 1 is also the
page carrying the name, so the on-device redaction runs exactly as before.

If the top-up fails the numbers are already read and the import stands; the
Summary is simply missing, which §70's renderer already handles (all 74 seeded
rows are null on purpose).

### 112.4 And AIRMS's own verifier passed the mush

On the first run `verify-holomotion-extract.js` reported
`summary read … 533 chars ✓ PASS` **against the mangled string**. The check is
`mapped.summary.length > 20` — a presence check, deliberately, with the stated
reason that wording varies.

The consequence is not hypothetical and is not about this path: **garbage prose
returned by the VISION model would pass it too.** It is recorded here rather
than tightened, because an exact-match assertion on prose that genuinely varies
between reports would be worse. `verify-textlayer-extract.js` now prints the
caveat beside the row, so a red line does not read as a regression and a green
one does not read as proof.

### 112.5 Three bugs, one shape

All three produced a payload that parsed and was quietly incomplete:

- **`buffer instanceof Uint8Array` is `true` for a Node `Buffer`**, which pdfjs
  then rejects by name — a type check that looks right and tests nothing.
- **Two fields share a row.** `Gender ： Male   Age ： 21`, so taking "the rest of
  the row" gave gender `"Male Age 21"` and age `null`.
- **Page 6 centres each label 100pt LEFT of its score.** pdfjs reports left
  edges, so an x-window on left edges put them 118pt apart and returned **zero
  of eight** indicators while every other field parsed normally.

The fix for the third is to compare **centres** (`x + width/2`) and to split the
two columns midway between the *score* columns — not at the page midpoint, which
sits at ~306 while the right column's labels centre at ~321 and would file
`Herniation` under the left column.

### 112.6 The guards, and the two that fired during the work

`hasTextLayer()` was written, exported, and called by nothing —
`tests/codebaseHygiene.test.js` caught it within the hour. It was **deleted**
rather than wired: it duplicated the check `extractFromTextLayer` already
performs, and the gate is the return value. That is the `winAnsiSafe` defect
exactly, and this codebase now finds it automatically.

`tests/textLayerExtract.test.js` then pins the property no unit test of the
extractor can see — **that the fast path is reached from the ingestion entry
point at all**, that it is tried *before* rendering, that the vision fallback
still exists, and that the Summary top-up renders one page. A pure extractor is
correct whether or not anybody calls it; unwired, every import would silently go
back to 11,400 tokens and nothing would fail.

That guard earned itself immediately: a multi-line `python` patch tagging the
vision branch `method: 'vision'` **silently matched nothing** — the file is CRLF
and the pattern used `\n` — and the test failed within a minute. Gotcha 9, live.
The edit was redone with the Edit tool, which writes bytes literally.

Three mutation guards registered (65 → 68), all caught.

### 112.7 Not done

The first two were **done by §114 the same week**; they are left here rather
than deleted, because what this section is *about* is a claim that stopped being
true and went on being read. Striking them out is the honest form.

- ~~**Nothing changed in the UI**, and `GET /screening/pdf/status` still gates
  the uploader on `isVisionConfigured()`. An expanded report could in principle
  be ingested with **no AI provider at all** — everything but the Summary — but
  claiming that would mean shipping a route path the interface can never reach,
  which is the defect above wearing a different hat. Wiring it is a UI
  decision.~~ — **done (§114).** The status endpoint reports `canIngest` and
  `needsVisionFor`; the blanket 503 became a per-FILE one, so the compact layout
  is refused by name while the rest of a batch imports.
- ~~**Recovering the Summary deterministically** needs per-glyph positions. The
  Rust engine behind `pdf-inspector` keeps them, which is how the reference
  prototype reconstructs the sentences. That is a dependency decision, not a
  parsing one.~~ — **done (§114).** `utils/summaryRecover.js`, with the
  dependency taken deliberately and loaded lazily so its absence degrades to the
  vision top-up rather than failing an import.
- **The 4.5 MB hosted upload cap is untouched and now matters more**: 12 of the
  15 real reports measured are 7.7–13.2 MB, so the deployed uploader would
  reject them today regardless of which extractor runs.

### 112.8 The three demo reports, re-measured against print (2026-09-28)

§112 was proven on `nazwan.pdf` — this project's own fixture. The three reports
**Dr Thung and Dr Hoo actually upload** (CLAUDE.md's demo set: 77/14, 70/19,
68/21) had only ever been verified through the *vision* path, at 138/138. They
are 28-page expanded reports, so §112/§114 now read them from the text layer,
and that claim was worth checking against the paper rather than inferred from
the layout.

Driven through the real preview endpoint on **both local instances at once**
(`npm run dev` and `npm run dev:isn`):

| | :5000 (key configured) | :5100 (no key) |
|---|---|---|
| all three | 200 | 200 |
| wall clock | ~230 ms (first call 970 ms) | ~230 ms (first 616 ms) |
| `method` / `summaryMethod` | `text-layer` | `text-layer` |
| `usage` | **null** | **null** |

**The payloads are byte-identical per report.** That is the property `dev:isn`
exists to make checkable, and it is the answer to "does the institution get a
lesser system": on these reports the configured instance and the unconfigured
one do not merely agree, they emit the same bytes. The key buys the compact
layout and nothing else.

**330/330 values**, 165 per instance — up from 138 because less is left to
judgement once a value is *read* rather than inferred: both headline scores, the
three movement components, 8 indicators plus LDH, 25 subitem cells, gender, age,
the timestamp to the second, every muscle flag with side **and in order**, 6
prescription days / 48 exercises, and the Summary verbatim — including the stray
space in `"left flank , relatively"`, which is how HoloMotion prints it.

Two properties of the check itself, both of which are the point:

- **Ground truth was read off the PDFs, not from an earlier run of this
  pipeline.** A run compared against its own output proves determinism and
  nothing else — and the pipeline had changed underneath, which is exactly when
  that distinction stops being pedantic.
- **The check was seen to fail**, and the first attempt to see it fail *didn't*.
  The mutation edited `"overallActivityScore": 77` — spelled as it appears in a
  pretty-printed dump — while the payload on disk is minified. It matched
  nothing, and the run reported 330/330 green, which reads as confirmation.
  Against `"overallActivityScore":77` it prints `FAIL aina overallActivityScore:
  got 78 want 77` and exits 1. `SILENT_FAILURES.md` 3l is that shape, and it
  occurred here *inside the verification of it*.

## 113. The migration that was recorded as applied, and was not (2026-09-22)

> **RE-MEASURED 2026-09-30 — the outage described below is NOT currently live.**
> All three endpoints answer **200** on the hosted API today. **Why is not
> determinable from outside**, and three plausible-looking ways to find out from
> the client side were each tried and each is confounded — see §121.11. The
> prerequisite for deploying is unchanged: run `npm run verify:schema` against
> Aiven first. Do not read this section as a live incident, and do not read the
> 200s as proof the migration landed — that inference is the entire subject of
> this section.

**For six days the deployed API could list athletes and could not open one.**
`GET /athletes/:id`, `GET /screenings/:id/full` and `GET /decisions` all answered
500; `GET /athletes` and `GET /screenings/athlete/:id` answered 200. The roster
rendered, so the app looked alive.

The cause is one line that was never run against the hosted database:

```powershell
cd backend; npm run migrate:norm-stamp -- --url "mysql://…" --ca ./ca.pem
```

`§96` added `screenings.norm_version_id` and `scored_at` on 2026-09-13 — WHICH
RULER measured each band, and when. The migration's own commit message says the
hosted Aiven database had not been migrated, and writes out the command. The
build that selects those columns deployed on 2026-09-16.

### Why every guard was green

The columns are additive and nullable, which is why `§103` and `§96` both say
**expand then deploy**: a migrated database serves the old code fine. The
failure is the other order, and nothing in this repository could see it. jest,
`npm run map`, `npm run mutate` and `npm run audit:access` all check the CODE,
and the code was correct. `npm run verify:schema` checks STATE — but only
indexes. The one guard that would have failed, `verify:claims --hosted`, is run
by somebody remembering to run it.

### The two claims that made it invisible, both retracted in place

**"Applied on hosted — measured, not assumed."** The measurement was
`GET /screenings/:id/full`, a bare `findByPk`, chosen precisely because it
selects every model column, answering 200. The reasoning even rejected a
`GET /athletes` probe as proving only half the question. It still could not
work: **a full-column select proves a column exists only if the model doing the
selecting declares it**, and the build deployed at that moment predated the
columns — the probe's own commit says it ran *before* pushing. It asked a build
that had never heard of the column, and recorded a fact about the database.

**"No longer SELECTed by any read path."** `§106` removed the band mix, and a
search for `norm_version_id` / `normVersionId` across routes and utils returns
nothing — exactly what the claim predicts. But `latestScreeningsByAthlete()`
selects with `attributes: { exclude: ['summaryText', 'muscleFlags'] }`, and an
**exclude clause names every other column explicitly**. The printed SQL carries
`` `norm_version_id` AS `normVersionId` ``. The query selects a column it never
mentions, so the identifier search that would refute the claim finds nothing.

Both are `SILENT_FAILURES.md`'s recurring shape: evidence equally consistent
with the conclusion and its opposite. Recorded there as **3z**.

### What was built instead of a one-line fix

The migration is the fix and needs a credential that is not on the development
machine (`DEPLOY.md` — Vercel's sensitive env vars are write-only). What could
be built without it was the part that stops a recurrence.

**`verify:schema` gained a column-drift section.** It asks `information_schema`
for the live column list and compares it against what each model declares —
needing none of the inference above. `MISSING` is the finding that matters;
`EXTRA` is reported too and is usually a retired field. VIRTUAL attributes back
no column and are excluded. Proven by declaring a column the database lacks:
`MISSING screenings.mutation_canary …`, exit 1.

**`verify:claims` gained §7, and it is deliberately a separate claim from the
audit one.** Section 3 already opens a record, so it was already failing — as
`athlete.view rows 17 -> 17`, which reads as a broken audit trail. *A guard that
fails for the right reason under the wrong name costs the next reader the same
afternoon it cost this one.* The **contrast is the diagnosis**: a narrow
explicit select answering 200 beside a full select answering 500 localises the
fault to a column; both failing means the host, and the claim says which it saw.
Seen to fail against the real instance, and 10/10 locally.

**A scheduled `Hosted health` workflow**, separate from `ci.yml` on purpose.
That file deliberately runs no live-instance check, because a green tick that
skipped one is worse than no tick — sound reasoning that this does not weaken,
since nothing here gates a commit. It answers a different question at a
different time: *is what is currently live still working?* Daily rather than
push-triggered, because a Vercel deploy lands minutes after the push and a
push-triggered run would check the previous build. The schema half needs a
`MYSQL_URL` secret and, without it, **prints that it did not run** — a silent
skip is the very defect the file is about.

### The rule

A migration is applied when `information_schema` says the column is there — not
when a document says so, and not when an endpoint answered 200. **Ask the
database about the database.** And a claim that something is *not* referenced
has to account for `exclude` lists, which reference everything they do not name.

## 114. The Summary was readable too, and the model was reading it for us (2026-09-22)

§112 made every number on an expanded report readable without a model. One
thing still needed one: HoloMotion's written Summary — the numbered comment the
instrument makes about the athlete, which §70 reproduces **verbatim** because it
is the clinician's check that AIRMS read the same report they are holding.

It needed a model because pdfjs concatenates a letter-spaced run into a single
string item, and the word boundaries are gone before any of our code sees it.
`looksLetterSpaced` therefore declined it rather than emit
`AccordingtoscoresofROM`, on the standing principle that mangled is worse than
absent.

**The boundaries are not gone in the PDF.** They are gone in pdfjs's *output*.
`@firecrawl/pdf-inspector` (Rust) keeps per-glyph geometry, and the reference
prototype in `Downloads/PDF-JSON` had been reconstructing the sentences from it
all along.

### What it costs to say plainly

A **second PDF engine**. It reads but does not render — no page-to-image API —
so pdfjs and `@napi-rs/canvas` stay exactly as they are for the compact layout
and for name redaction. This is an addition, not a replacement. Native bindings
exist for win32 and linux-x64 (ISN's server is covered) with a 5 MB WASM
fallback, and a missing binding is treated as one more reason to fall back to
vision rather than as an import error.

### What it buys

An expanded report spent ~1,500 image tokens on page 1 for this paragraph
alone. Measured end to end with **no vision provider configured**:

```
nazwan.pdf  method=text-layer  total=78  risks=14  knee=21
            subitems 5 rows    summary 478 chars   prescription 6 days
            usage=null         pagesRead=[]
```

So an ISN installation with no API key now ingests those reports **completely**,
and no part of the report leaves the institution — with no exception left to
explain in a viva.

### The evidence, and its limit

The collapse is a **heuristic**: merge a run of single-character tokens, never
merge a lone capital. Three things were measured rather than argued.

1. **Two independent extractors agree byte for byte.** `nazwan.pdf` recovered
   **478 characters identical** to what the vision model read from the rendered
   page — including HoloMotion's own oddities (`left lumbosacrum ,` with the
   stray space, and the truncated `stabil` / `symme`). A Rust glyph engine plus
   a text heuristic, against a multimodal LLM reading an image, producing the
   same string is much stronger than either alone.
2. **25 of 26 reports recovered**, the one decline being the compact layout,
   which has no text at all and correctly falls through to vision.
3. **The safety property is asserted, not assumed.** Collapsing may only ever
   change whitespace; if the non-space characters differ, the result is
   discarded. This is the technique `lib/reportSummary.ts` already uses.

**What that property does not prove** is that a boundary is in the right
*place*. It cannot distinguish `lower limbs` from `lowerlimbs`. It catches
corruption, not mis-segmentation — which is exactly why every failure returns
`null` and the vision top-up runs unchanged.

### Two defects the verification found, both in code written that day

- **A fixed character window has no end.** The first version took 900 characters
  from "According to" and swept in the following sections: *"Joint Illustration
  Wall Angel Single Leg Raises… Muscle Imbalance Myodynamia Deficiency ：
  Gluteus medius L…"*. That would have been stored and rendered to a clinician
  as the instrument's verdict on the athlete. The text is now bounded by its own
  **structure** — the numbered points, ending where the last point's sentence
  ends — which also avoids hardcoding a section name that the next layout may
  rename. Found only because the cross-check against the model was run.
- **`lastIndexOf('.')` found the point's own number.** `1. Your physical quality
  is good` has no terminator, but the dot in `1.` is one, so the point was
  truncated to the string `"1."`. The search now skips the marker.

### The guard that had to be written three times

`npm run mutate` reported SURVIVED twice against tests that looked right:

- the unit tests exercised `pointsOnly` directly and passed with the **call
  site** replaced by `const summary = collapsed`;
- the ordering test matched `summaryFromPage1`'s own `async function`
  declaration rather than its call, and so reported the wrong order against
  correct code.

Both are the `winAnsiSafe` defect. Source-reading guards must anchor on
something that occurs **only at a use** — `const recovered = …`, `await …` —
never on a bare identifier that a definition also matches.

### One honest correction recorded rather than quietly kept

The lone-capital rule was justified as protecting `E.G. In` from becoming
`E.G.In`. Measured: it changes **nothing** inside the kept summary on any of the
24 real reports — the preceding `d;` already ends the run — and the test
asserting it duly reported SURVIVED. It fires only in the muscle text that
`pointsOnly` discards. It is kept as protection against a spaced run meeting a
capital without terminating punctuation (`weakIn` for `weak In`), and the
mutation registry now says so instead of claiming a live defect.

## 115. Three leftovers, and what each of them had stopped meaning (2026-09-28)

Three items had been sitting in "known, not fixed" — two of them named in
§112.7, one in this file's own margins. None was a new defect. All three were
things that had been *correct when written* and had quietly stopped being so,
which is the same shape as §112 itself and worth recording as a set rather than
as three unrelated tickets.

### 115.1 The quota cap was counting the wrong thing

`utils/visionThrottle.js` capped `POST /upload/screening/pdf/preview` at 60 per
hour per user, keyed on the user because ISN is one outbound address (§48). That
was exactly right while **every** preview shipped six rendered pages to the
provider at ~11,400 tokens. §112 and §114 made it wrong in two directions at
once:

- **On an ISN installation there is no key at all**, so no request can draw any
  allowance — and the limiter still rationed the import to 60/hour. A cap
  protecting a quota that does not exist is pure obstruction, and the moment it
  would have fired is onboarding a squad, which is the first thing the
  institution will do.
- **With a key configured, an expanded report now costs nothing.** Measured
  through the real endpoint: `providerCalls: 0`, `usage: null`. Counting those
  rationed honest work for no protective benefit.

So the cap counts **provider calls**, which is what it was always a cap on. The
accounting splits in two, and both halves run inside the request:

| | |
|---|---|
| `visionThrottle(req,res,next)` | the GATE — reads the counter, refuses at the limit, never increments |
| `chargeVisionQuota(req, calls)` | the CHARGE — incremented only when the provider was actually called, **awaited** before the response |

**The split is forced by the platform, not preferred.** The obvious shape —
count on the way in, refund on the way out — is precisely
`skipSuccessfulRequests`, which decrements from a `res.on('finish')` handler.
On Vercel that work is deferred until another request thaws the instance, so the
refund lands eventually and never in time. That is SILENT_FAILURES 3r, measured
on the hosted API, and `tests/serverlessLifecycle.test.js` forbids the pattern
outright. Charging afterwards instead means a caller sitting exactly on the
limit can spend one call over it; that is the honest cost and it is bounded at
one.

`providerCalls` is **counted by the extractor, not inferred from `usage`** — a
provider that returns no usage block would otherwise read as a free call, and
the one thing a meter must not do is under-count. It is also incremented the
moment `visionComplete` returns rather than after the reply is parsed: a
malformed reply is a lost Summary, not a free call, and `parseJsonReply`
throwing was exactly how a caller would have got one.

**Measured live**, against a running instance: three previews of a 38-page
report left the counter at 6; one compact 12-page report took it to 7. Under the
old code those four requests would have cost four.

### 115.2 A 503 that named the database account

`api/index.js` answered `{ message: 'Database unavailable', detail: err.message }`
when it could not get a connection. `vercel.json` rewrites **every** path to that
handler, so this is the first thing any caller gets during an outage — before
`auth` has run. Measured against a real MySQL 8:

| failure | what `detail` carried |
|---|---|
| wrong password | `Access denied for user 'root'@'localhost' (using password: YES)` |
| refused | `connect ECONNREFUSED 127.0.0.1:3999` |

Hosted, the first reads `'avnadmin'@'<the function's egress address>'` — the
database account name and where the API connects from, to anyone who curls the
site. Aiven's free tier powers the database off when idle, so "during an outage"
is a **routine** state for this deployment rather than a rare one.

The detail is now logged and not returned — the same decision `/api/health` had
already made, for the same reason (§48). `tests/dbUnavailable.test.js` drives the
handler rather than reading it, because this is a response body and the thing
itself is testable; four of its cases go red when the `detail` field is put back.

**A second, opposite defect fell out of looking.** `connectDB`'s own diagnostic
printed `MySQL connection error:` with **nothing after the colon** — Sequelize
wraps a refused connection in a `ConnectionRefusedError` whose `.message` is the
empty string, the detail sitting in the mysql2 `AggregateError` beneath it. So
the log written for the operator said less than nothing at the one moment they
need it. `dbErrorMessage()` walks `parent`/`original` and falls back to the
error's code. Note the direction: the response was saying too much and the log
too little, and both are the same failure to think about who is reading.

### 115.3 The upload cap, and which install the reports actually fit

Real HoloMotion exports, measured:

| | |
|---|---|
| `thung.pdf` (compact 12p) | 1.02 MB |
| the three demo reports | 2.05 – 2.11 MB |
| `nazwan.pdf` (38p) | 7.58 MB |
| a real 38p report | 13.67 MB |

12 of the 15 expanded reports measured are 7.7–13.2 MB. The backend accepts
20 MB, so **every one of them is fine on a server AIRMS actually runs on** — and
the hosted deployment is not one: Vercel caps a function's request body at
4.5 MB in the *platform*, refusing the request before any code here sees it.

**This is not fixable from inside the app, and pretending otherwise would be the
defect.** Making a 13 MB report importable on Vercel needs a different upload
route — direct-to-blob, or slicing the PDF in the browser — both of which are
dependency decisions and neither of which is taken here. What *was* wrong is
that the difference was invisible: a line in DEPLOY.md, and in practice a
platform error page the uploader could not interpret, on a file that works
perfectly on the install ISN will actually run.

So the limit is **derived from the environment** (`utils/uploadLimits.js`),
reported by `/pdf/status`, enforced by multer, and checked by the uploader
*before* it spends a minute pushing 13 MB at a host that will drop it. One
definition, because a client check and a server check that disagree produce a
file refused by the browser that the server would have taken, or the reverse.
`AIRMS_MAX_UPLOAD_BYTES` overrides both — nginx defaults `client_max_body_size`
to 1 MB, which would refuse every report, and an institution's IT department is
likelier to set that than to mention it.

**The message names the remedy, not just the problem**, and that is the point of
writing it twice: on a hosted instance the answer is *use the install with no
such limit*, and on a self-hosted one it is *raise this variable*. "File too
large" invites somebody to re-export the report at lower quality and lose data,
and the report is this system's single source of truth.

Multer's own failures are answered by a **four-argument** handler in the route
chain — Express's inline error-handler form, and the only way to catch a
middleware that errors before the route body. `LIMIT_FILE_SIZE` had been falling
through to the last-resort handler as a flat 500 with the generic message, which
is a poor answer to a file the operator can see is large.

One defect in this work was found by its own test: at one decimal, a 4.54 MB
file rendered "4.5 MB" against a 4.5 MB cap, so the refusal read *"This report
is 4.5 MB and this server accepts 4.5 MB"* — a sentence that contradicts itself
and sends the reader to report a bug in the uploader. The size now rounds up and
the limit down, so the two can never print equal when the file is genuinely over.

### 115.4 → superseded

The section that stood here listed the two things 115.1–115.3 had left undone.
Both were solved the same day; it is now **115.7**, which records what remains
and strikes what does not. Kept as a pointer rather than renumbered away,
because a §115.4 reference written before this edit should land somewhere.

### 115.5 The hosted upload cap, solved rather than explained

§115.3 ended by saying the 4.5 MB platform cap was "not fixable from inside the
app". That was true of *sending the whole file* and was taken to be true of the
problem, which is the §112 mistake in miniature: a property of one approach
generalised to the question.

**Where the bytes actually are.** An expanded report's middle is Angle Change
Tendency and Deviation Within Recommended Angle Range — dozens of chart images,
and **nothing in AIRMS reads any of them**. The extractor reads the data pages
at the front and the Training Prescription at the back. Measured:

| | whole | sliced (pages 1–6 + last 20) |
|---|---|---|
| `nazwan.pdf` | 7.58 MB, 38p | **1.70 MB**, 26p |
| a real 38-page report | 13.67 MB, 38p | **1.71 MB**, 26p |
| a 28-page report | 2.11 MB, 28p | **1.77 MB**, 26p |

**And the extraction is unchanged.** Each of those three was run through the
real extractor twice — whole and sliced — and every field matched: both headline
scores, the three movement components, all indicators, all 25 subitem cells,
muscle flags with sides, the verbatim Summary, and the prescription at 6 days /
48 exercises. That equivalence is the entire justification: a smaller upload
that changed one value would be worthless.

**End to end against a running API with the hosted cap in force**, the case that
was previously impossible:

```
report: 13.67 MB   server cap: 4.50 MB
  WHOLE FILE      -> HTTP 413  (names the remedy)
  SLICED (1.71 MB) -> HTTP 200, 653 ms
                      total 78 / risks 14, method text-layer, providerCalls 0
                      summary 484 ch, prescription 6d/48ex
```

**The tail window is 20 pages and that is deliberate.** The prescription starts
at page 35 of 38 and 25 of 28 on the reports measured — the last four — so 20 is
five times the room needed, and the measurements say the width is nearly free
(1.70 MB at 20 against 1.62 MB at 14). Cutting the prescription would silently
drop a clinical programme; paying 80 KB not to is not a trade. Narrower windows
follow in a ladder so a report heavier than any measured still gets under the
cap instead of being refused, and every window begins with the same six data
pages — narrowing may lose the prescription, which degrades an import, but can
never lose the pages every score comes from, which would produce a *wrong*
record rather than an incomplete one.

**It only ever runs when it has to.** A file already under the limit is returned
untouched — `sliceForUpload` returns the same `File` object, and pdf-lib is not
even loaded. An ISN-hosted install accepts 20 MB and slices nothing; the compact
12-page layout is ~1 MB and is never touched. Slicing is a hosted-only
degradation and stays one.

**The operator is told.** The row carries a note naming the pages sent, both
sizes, and that the values are identical. An upload that silently differed from
the file somebody chose would be a worse defect than the one being fixed.

**The cost is a dependency**: `pdf-lib`, the first frontend dependency outside
the framework and chart.js. It is imported **dynamically**, so it is a lazy
chunk a normal import never downloads. Named here because adding one is a
decision and should not be discovered later in a lockfile.

### 115.6 The quota is claimed before the call, not charged after it

§115.1 shipped with a stated cost: counting after the extraction returned left a
caller sitting exactly on the limit able to spend one call over it. Bounded at
one, documented — and avoidable, which makes "documented" the wrong place to
stop.

The count now happens **immediately before each provider call**, inside the
extractor, through a `reserveProviderCall` callback the route supplies.
Increment first, then test the result: the 61st claim in a window sees 61 and is
refused before anything is sent. Test-then-increment is the version with the
overshoot.

The two call sites degrade differently, and that difference is the design:

- **The Summary top-up** loses the Summary and imports anyway. The numbers are
  already read and exact; a missing Summary is what §70's renderer already
  handles, and is the same degradation as having no provider configured.
- **The compact layout** is refused with **429**, because it carries no text at
  all and there is nothing to fall back on. 429 rather than 503 because the
  cause is this caller's own rate of use, not the server's configuration.

`visionThrottle` stays mounted as a cheap gate that refuses an already-over
caller before multer buffers the upload, and still does not count.

**What this does not fix, stated plainly:** `SettingsRateLimitStore.increment`
is a read-modify-write in JavaScript, so two truly simultaneous claims can lose
an update and both see the same total. That is a property of the store, shared
with the auth limiter, and a different problem from the ordering one solved
here.

One robustness defect fell out of writing the test: `Number(undefined) <= LIMIT`
is `false`, so a store answering without a usable total would have been read as
a refusal — turning a broken meter into an outage for every import. It now fails
open like every other path in that file.

### 115.7 What is still not done

Both items this section originally listed were solved the same day, in 115.5 and
115.6. They are struck rather than deleted, because a section recording what is
NOT done is exactly the kind of claim that goes stale and keeps being read —
which is what 112.7 did, three sections earlier in this same file.

- ~~**The hosted 4.5 MB cap itself.** Unchanged and unchangeable from here.~~ —
  **solved (115.5)**, by sending the pages the extractor reads instead of the
  whole file. A 13.67 MB report imports on the hosted cap at 1.71 MB with every
  value identical.
- ~~**The vision throttle's one-call overshoot.** Bounded and deliberate.~~ —
  **solved (115.6)**, by claiming the call before making it rather than charging
  after. The residual is the store's lost-update race, which is a different
  problem and is named there.

Still genuinely open:

- **The store's read-modify-write.** Two simultaneous claims can lose an update.
  Shared with the auth limiter; fixing it means an atomic counter, which
  `settings.value` being a JSON column makes awkward.
- **Slicing is proven on four real reports, not on a corpus.** The page ladder
  and the 6-page head are measurements, not guarantees about a layout HoloMotion
  has not shipped yet. The head is never narrowed, so the failure mode is a lost
  prescription rather than a wrong score.

## 116. Optimised what the measurement found, and left the rest (2026-09-28)

"Optimise everything" was answered by measuring first, because this project has
already recorded what the other order produces: `a8918e7` — *the measurement
said don't optimise, so this fixes what was wrong instead*.

### 116.1 What was measured, and found healthy

Every read endpoint, warm, with `SQL_LOG=1` counting statements per request:

| endpoint | payload | time | queries |
|---|---|---|---|
| `/athletes` | 44.2 KB | 16 ms | 4 |
| `/cohorts` | 80.9 KB | 30 ms | 4 |
| `/decisions` | 17.6 KB | 9 ms | 4 |
| `/athletes/analytics/periods` | 17.9 KB | 39 ms | 4 |
| `/athletes/analytics/screening` | 13.6 KB | 29 ms | 4 |
| `/audit?limit=50` | 16.5 KB | 6 ms | 3 |
| `/audit/staff` | 1.9 KB | 19 ms | 5 |
| `/screening-reports/holistic.pdf` | 18.3 KB | 111 ms | 7 |
| `/screening-reports/programme-activity.pdf` | 10.2 KB | 99 ms | 9 |
| `/export/backup.xlsx` | 155.9 KB | 38 ms | 4 |

**No N+1 anywhere.** The highest count is 9, on a report that legitimately
aggregates nine different things. `npm run verify:schema` reports 0 findings
across all four sections — no redundant indexes, no model/database drift, no
column drift. The first pass of timings looked worse (57–114 ms) because it was
measuring cold connections; the warm figures are the ones above.

So the performance answer is **there was nothing to do**, and that is recorded
here rather than quietly dropped — a later reader asking "has anyone checked?"
should find the numbers instead of repeating the exercise.

### 116.2 The one real finding: 35% of a payload nobody read

`GET /cohorts` shipped `freshStats` — the parked "what today's data would say"
snapshot from §22 — at **27.5 KB of an 80.9 KB response**, 40% of it, across 49
cohorts. **No file under `frontend/src` names it.** What the page renders is
`drift`, which is `pinDrift()`'s derived form of exactly those numbers, at
3.9 KB.

Measured after: **52.8 KB, a 35% reduction**, with the same 3 cohorts reporting
drift and every field the page reads — `stats`, `freshN`, `freshAt`, `review`,
`drift`, `overrides` — untouched.

**It is removed from the RESPONSE, not from the QUERY, and the difference is the
whole risk.** `pinDrift(r)` consumes `freshStats` on the very next line. Adding
`attributes: { exclude: ['freshStats'] }` would look like the same optimisation
and would instead empty the drift indicator on the norms page — a silent
clinical-governance regression dressed as a saving. Both the fix and that trap
are in the mutation registry; the trap mutation is caught by the test asserting
`drift: pinDrift(r)` survives.

### 116.3 The rest, deliberately not done

The same question was then asked of every payload rather than of the one that
happened to be open — a scan that weighs each field and greps `frontend/src` for
its name. Results:

| payload | candidate dead weight |
|---|---|
| `/athletes/analytics/periods`, `/analytics/screening`, `/meta/roster`, `/audit`, `/decisions`, `/screenings/reliability` | **none** — every field is named client-side |
| `/athletes` | 2.1 KB / 9% (`updatedAt`, `sex`, `exerciseRiskScore`) |
| `/cohorts` (after the fix) | 3.7 KB / 9% (`computedAt`, `approvedAt`, `updatedAt`) |

**Left alone on purpose.** These are 0.2–1.6 KB each on payloads of 44 KB and
53 KB, and two of them are not really spare: `sex` is a genuine Athlete column
distinct from `gender` (M/F against Male/Female), and the timestamps are the
kind of field a table sort or a future panel reaches for. Removing record fields
from an API to save 2 KB is a nonzero chance of breaking something for a benefit
nobody can perceive — which is the trade `a8918e7` was written about.

The scan itself is a **candidate list, not a verdict**: a key can be read without
being named — spread into a typed object, indexed dynamically, or consumed by a
chart library — so every hit was checked by hand before anything moved.

### 116.4 The frontend, and the dependency added in §115.5

`pdf-lib` is 411.8 KB and is imported dynamically. Verified against a production
build rather than assumed: it lands in `chunks/3394.*.js`, and the upload page's
own first load is **10 chunks / 427 KB with that chunk absent**. Shared first-load
JS across the app is 103 KB. Nothing to reclaim.

### 116.5 A stale server nearly produced a false measurement

The first "after" reading said the payload had not changed at all — because the
restart had failed on a port the previous server still held, and the measurement
came from the pre-change build. Caught by the payload being byte-identical when
it had no reason to be.

This is gotcha 1 in a new costume: the documented version is `npm run e2e`
testing the previous build and passing. The lesson generalises past ports —
**a measurement is only as trustworthy as the evidence that it ran against the
thing you changed**, and "the number did not move" deserves the same suspicion
as a number that moved too much. The re-run confirmed the server was fresh by
reading its own boot line out of the log before probing it.

## 117. A running instance is a claim about code, and nothing was checking it (2026-09-28)

Every probe in this repo — `verify:claims`, `audit:access`, `npm run e2e` — asks
a RUNNING instance a question and then reports the answer as a fact about the
source. That step is an inference, it was never examined, and it has been wrong
twice in one day:

| | what happened |
|---|---|
| **§113** | the hosted API was broken for six days. Probes reasoned from the WORKING TREE — *"INDICATOR_ATTRS names those columns"* — about a deployed build that predated them. Every conclusion was confidently wrong, twice, in the same direction. |
| **§116.5** | a restart failed on a port the previous server still held, so an "after" measurement came from the "before" build and reported no change. |

Neither failed loudly. Both produced a plausible number, which is this project's
defect class in one sentence (`docs/SILENT_FAILURES.md`): *a wrong answer that
looks like a right one*. §113 was settled in the end by asking
`information_schema`, on the principle that you ask the database about the
database. This is the same move for code: **ask the process what it is running.**

### 117.1 The fingerprint

`utils/buildId.js` hashes every `.js` under `backend/src` by CONTENT, sorted by
path, and `GET /api/health` reports the first 12 hex characters.

- **Content, not mtime** — a checkout rewrites mtimes and says nothing about
  what changed.
- **Content, not the git SHA** — the working tree is usually dirty, and a
  deployed bundle has no `.git` at all.
- **The path is hashed alongside the bytes**, so a rename changes the answer. A
  file that moved is a change to what runs even when every byte survives.
- **Line endings are normalised first**, and this one is load-bearing rather
  than tidy: `.gitattributes` checks the repo out with `eol=lf`, so a Windows
  working copy holds CRLF while the deployed bundle holds LF. Hashing raw bytes
  would report *every* local-versus-hosted comparison as stale, for a reason
  that has nothing to do with the code — and a check that cries wolf is a check
  somebody switches off. It is in the mutation registry for that reason.

Computed once at first call and cached. It must never be the reason a server
fails to start, so a tree it cannot read yields `'unknown'` rather than throwing.

### 117.2 Why it went on an unauthenticated endpoint

`/api/health`'s stated surface is "an ok flag and whether the database
answered", so widening it needs an argument rather than a shrug:

- **It discloses nothing.** A digest of source content is opaque. It says the
  build changed, which anybody watching behaviour already knows. No version, no
  path, no dependency is named — §48's rule is that a response reveals nothing
  it was not *asked* for, and this is asked for.
- **The callers that need it most have no session**: a deploy check and an
  uptime monitor. Putting it behind auth would have excluded exactly them.
- It answers on the **503 path too**. "Which code is this?" is most worth asking
  when something is wrong, and a field readable only from a healthy instance
  would be missing precisely then.

### 117.3 Lenient on purpose, strict when it can be

`scripts/assert-fresh.js` compares a target's build against the tree it runs
from. `verify:claims` calls it **before measuring anything** — after the first
claim it would be an annotation on a bad measurement rather than a reason not to
take one — and exits on a mismatch.

It does **not** fail when it cannot tell. A server predating the field, or one
reporting `unknown`, gets a warning and the probe continues. The hosted API is
exactly such a server until the next deploy, and a check that bricked every
existing workflow on the day it landed would be deleted rather than heeded.
`--strict` turns that into a refusal, which is what CI should use once the field
is everywhere.

That graduation is the point. The failure mode being designed against is not
"somebody ignores a warning" — it is **a guard so noisy on day one that it never
reaches day two**.

### 117.4 → 117.7

The "what it does not do" section sorts last rather than fourth, so it reads
after the findings that arrived while this was being built. Left as a pointer
because a reference written before the edit should land somewhere — the same
courtesy §115.4 got.

### 117.5 Two things the repo's own guards caught while this was being written

Both are worth recording because in each case the guard was right and the new
code was wrong — which is the only evidence that a guard is worth having.

**A test that reimplemented its subject.** The CRLF-normalisation rule was
proved against a `hashTree` written *inside the test file*, over a temp
directory. Eighteen tests passed. `npm run mutate` then reported the guard as
**SURVIVED** — correctly: breaking `buildId.js` could not fail a test that never
called it. `hashTree` is now exported and the test points at the real
implementation. The lesson is older than this file (`winAnsiSafe`) and it keeps
arriving in new clothes: *a test that reimplements its subject is testing the
reimplementation*.

**A generated inventory that could not see its own subject.** `npm run map`
builds the environment-variable list by matching the literal `process.env.NAME`.
`utils/uploadLimits.js` takes the environment as an INJECTED PARAMETER for
testability and reads `env.AIRMS_MAX_UPLOAD_BYTES`, so that variable was absent
from a document whose stated claim is *every* env var — while being documented
in three other files. The scanner now also counts `env.NAME`, but **only in a
file that contains `= process.env`**, because an unguarded version would match
every SCREAMING_CASE property access in the codebase and fill the inventory with
things that are not environment variables. A generated list that over-reports is
no more use than one that under-reports; it just fails differently.

That widening immediately produced a false positive of its own: the comment
explaining it contains the words "reads `env.NAME`", and the next run added a
variable called **NAME**. The scanner was reading prose. It strips comments now
— the same fix, on the same day, as `visionThrottle.test.js` (§115), where a
comment containing `providerCalls: 1` satisfied an assertion after the code had
been mutated to `0`. Twice in one day is a pattern worth naming: **a tool that
reads source must decide whether it is reading code or documentation, and the
default is wrong.**

### 117.6 Measured

- The fingerprint costs **89.5 ms** over 88 files, once per process, then
  ~0.001 ms. It is LAZY — only `/api/health` calls it — so no other request
  pays it, and a serverless instance pays it only if something asks.
- `/api/health` now answers `{"ok":true,"db":"up","build":"256ca84d1b4c"}`.
- End to end: appending one comment line to an unrelated file
  (`utils/num.js`) moved the tree's digest to `28552ed34b86` while the running
  server still reported `256ca84d1b4c`, and both `assert-fresh` and
  `verify:claims` refused with exit 1 **before measuring anything**. Restoring
  the file made both pass again.

### 117.7 What it does not do

- It fingerprints the **backend**. A stale FRONTEND build is a different
  question and `npm run e2e` still cannot detect one.
- It proves the code matches, **not** that the database does. Those are separate
  failures and §113 was both at once; `npm run verify:schema` is the other half,
  and the two are complementary rather than overlapping.
- A server whose source changed on disk after boot still reports its **boot**
  fingerprint, which is correct — that is what it is running — but means the
  digest answers "what did this process load", not "what is in the directory
  right now".


## 118. A source-reading test must be satisfied by code, not by its own documentation (2026-09-28)

This repo reads source as TEXT in ~13 tests. The technique is load-bearing: it
is what catches the `winAnsiSafe` shape, where a function is defined, exported,
unit-tested and **never called**. It has one failure mode nobody was checking —
**the needle can be sitting in a comment** — and on 2026-09-28 it fired twice:

| | |
|---|---|
| **§115** | `visionThrottle.test.js` asserted the vision return block contains `providerCalls: 1`. `npm run mutate` flipped the code to `0` and the test still passed: the comment above it read *"`providerCalls: 1` alone also matches summaryFromPage1"*. |
| **§117.5** | `npm run map` was widened to count `env.NAME`. The comment explaining the widening contains the words *"reads `env.NAME`"*, so the next run added an environment variable called **NAME**. |

One was found by a mutation run, the other by reading a diff. Both by accident.
Fixing the two instances is not fixing the thing; `tests/proseBlindness.test.js`
asks the question of every such assertion, every time.

### 118.1 What it checks

For each positive `toContain('…')` / `toMatch(/…/)` whose subject derives from a
variable holding file text: does the needle still match once comments are
stripped? If it matches the raw file and not the code, the assertion is passing
on prose and would keep passing with the code deleted.

**The audit found no existing defect** — the two known cases were already fixed,
and nothing else in the repo was passing on prose. That negative result is worth
as much as a positive one and is why the guard is standing rather than one-off.

### 118.2 Three things it got wrong first, each caught by its own floor

The floor — *"found assertions to check at all"* — is the reason this is not
another vacuous pass. It failed three times before the guard was correct:

- **`const NAME` only.** Matching `[A-Z][A-Z0-9_]*` and `fs.readFileSync` missed
  `camelCase` names and `require('fs').readFileSync`. **1 assertion resolved of
  ~50.**
- **`toContain` only.** These tests lean on `toMatch(/…/)` — 19 in one file —
  so counting literals alone resolved **3 across 2 files**, and would have
  missed nothing of interest. Regexes are now constructed and run against both
  texts.
- **A bare subject only.** The real §115 defect was a SLICED subject:
  `expect(block.split('};')[0]).toContain('providerCalls: 1')`. A guard
  restricted to `expect(VAR)` would have missed the one instance it exists
  because of. It now walks back from the assertion to its `expect(`.

And one bug in the guard itself: `.not.toContain` was meant to be exempt — prose
there is a *false alarm*, which is loud, and this file is about the silent
direction. The exclusion tested `/\.not\./`, but the subject slice ends **at**
the `.toContain`, so the text arrives as `expect(x).not` with no trailing dot.
It matched nothing, and the guard mis-flagged another test's canary.

### 118.3 The exemption is a convention that already existed

A test may legitimately assert a comment EXISTS: `visionThrottle` and
`accountLifecycle` both strip comments and then require the un-stripped text to
still contain one, proving the stripper is not inert. Both name that variable
`raw` / `EXTRACT_RAW`, so an assertion on a variable named `raw` (or ending
`_raw`) is exempt. The convention was discovered, not invented — which is the
reason to trust it.

### 118.4 Proven by planting the defect

A guard nobody has seen fail is a guess. Planted in `visionThrottle.test.js`:

```js
expect(UPLOAD_ROUTES).toContain('Deliberately does NOT echo the filename back');
```

— a string that exists in `upload.js` only as a comment. The suite reported
**37/37 passed**. Nothing else in the repo objected. `proseBlindness` was the
only thing that did, naming the file, the assertion and the target. Removing the
plant returned it to green.

### 118.5 What it does not do

- It sees assertions on a **variable**. A test that reads through a helper —
  `routeLine(...)` in `visionThrottle.test.js` — is invisible to it. The floor
  is what keeps that honest: if the derivation stops resolving, the count drops
  and the suite goes red rather than quiet.
- It is backend-only. The frontend has source-reading tests (`app/pageWiring`,
  `roleRouting`) and they are not covered yet.
- A regex it cannot construct is skipped and **not counted toward the floor**,
  so a wave of unparseable patterns shows up as finding too little rather than
  as a pass.


## 119. A sweep for checks that cannot fail, and the one it found (2026-09-29)

§118 fixed one way a guard can pass for the wrong reason. This asks whether
there are others, mechanically, rather than waiting for the next accident.

### 119.1 The sweep

Five shapes, across all 89 test files in both packages:

| | shape | found |
|---|---|---|
| A | skipped tests (`it.skip`, `xit`) | **0** |
| B | a test with no assertion at all | 1, a **false positive** |
| C | tautological assertions | 1, a **false positive** |
| D | `expect()` in a loop over a collection that could be empty, with no floor | 4, **all protected** |
| E | a local helper shadowing an export it does not import (the §117.5 shape) | **0** |

B was `cssTokens.test.ts`, where the scanner's brace counter closed early on a
`{` inside a regex literal and truncated the body it was reading — a defect in
the sweep, not in the test. C was `expect(html.indexOf(label)).toBeGreaterThanOrEqual(0)`,
which is not a tautology at all: `indexOf` returns −1.

D is the one worth recording. Three of the four — `codebaseHygiene`,
`sourceHygiene`, `systemMap` — carry an explicit corpus floor
(`FILES.length > 30`, `files.length > 150`, `rows.length > 40`). The fourth,
`accountLifecycle`, has no floor in the case itself but is protected by a
sibling assertion four lines up: `expect(sorted(INVITABLE_ROLES)).toEqual(['admin',
'coach', 'executive', 'medical'])`. An empty parse fails there, loudly.

**So the sweep found no defect in the tests.** Recorded because a negative result
that is not written down gets re-derived, and because the shapes are now named
for whoever runs this next.

No standing guard was added for D. The narrowed version produced four hits and
four false positives; a check with that ratio is switched off within a week,
which is the §115.1 argument about caps applied to guards.

### 119.2 What it DID find: the mutation runner could not report green

`npm run mutate` is the thing that certifies every other guard. Each of its 83
entries asserts "break this, and a test goes red" — and **nothing was checking
that the runner could also report GREEN.**

If `runTest` ever returned "the test failed" unconditionally — a bad jest
invocation, a wrong path, an unrelated non-zero exit — every mutation would
report `caught` and the script would certify the entire registry as healthy.
That is the largest possible vacuous pass in this repository, inside the file
that exists to prevent exactly that shape.

`CLAUDE.md` did claim the runner was verified: *"a control mutation that edits
only a comment reports SURVIVED"*. That was true, as a **one-time manual check**,
done once and never re-run. Prose about a past verification is not a
verification.

There is now a standing CONTROL entry, and it runs first. `control: true`
inverts the verdict: the mutation edits a comment, which cannot change
behaviour, so the test **must still pass**. A control that is "caught" fails the
whole run and says why.

**Measured, by breaking the runner on purpose** (`runTest` forced to return
`false`):

```
  BROKEN    CONTROL FAILED: the runner itself can report GREEN
            tests/numRound.test.js went RED for an edit that changes no behaviour.
            Every "caught" in this run is therefore untrustworthy.
```

and, with the same break and the control removed from the selection, the two
logger guards reported:

```
  caught    logger: redacts forbidden KEYS
  caught    logger: refuses to serialise a whole object

all 2 mutations caught — every guard listed here can fail.
```

— which is a complete falsehood, printed confidently, and was previously
undetectable. Restored, the control survives and the full run is 84/84.

### 119.3 The rule this leaves

Every layer of checking needs one test that proves it can return the *other*
answer. A detector only ever observed saying "no problem" is indistinguishable
from a broken one — that is `SILENT_FAILURES`' whole thesis — and it applies to
the detectors of detectors too. `guardCanaries.test.js` enforces it for corpus
scanners, `proseBlindness.test.js` for source-reading assertions (§118), and now
the control enforces it for the mutation runner. The regress stops there, and
deliberately: the control is verified by the same means as everything else —
somebody broke it on purpose and watched it fail, and that run is quoted above
rather than described.


## 120. Beautify, measured (2026-09-29)

"Beautify the website" against a **locked Figma-derived UI** (`MASTER_CLARIFICATIONS
§12`) is not a licence to redesign. It is a licence to fix what is objectively
wrong, and to find that by LOOKING — the method that produced §30's findings,
where six PDFs were printed and read and caught a bar overprinting its
neighbour and a chart contradicting the caveat printed above it, none of which
any unit test could see.

### 120.1 What was already fine

§29's design scale held. Measured across `frontend/src`:

| | |
|---|---|
| raw `px` font sizes in markup | **0** |
| `fontSize` using a `--fs-*` token | 194 |
| raw hex colours in markup | 9 — of which 5 are CSS-var **fallbacks** in SVG (`var(--border, #e2e6ea)`), which is correct |
| raw `borderRadius` px | 1, and it is `999px` — the sanctioned pill |

Every page was then screenshotted at 1440×900 in both themes and checked for
horizontal overflow and text clipped by its own box: **none**.

### 120.2 The one real bug: the user's own name, invisible in dark mode

`.user-menu-trigger` is a `<button>`. The UA stylesheet gives every button
`color: buttontext` — black — and **a button does not inherit colour**. The rule
reset `background` and `border` and stopped there, so the element ignored the
theme entirely:

```
span.topbar-username    color=rgb(0, 0, 0)     <- black
button.user-menu-trigger color=rgb(0, 0, 0)    <- the cause
div.user-menu-wrap      color=rgb(232, 237, 242) <- correct, and not inherited
header.topbar           bg=rgb(26, 37, 53)
```

**1.36:1 against a 4.5 requirement, on all ten authenticated pages, in dark mode
only** — which is why every light-mode screenshot ever taken of this app looked
fine. One line: `color: inherit`.

A sweep for the same shape across every `button`, `select` and `input` in dark
mode found **no other instance**.

### 120.3 The amber that could not be read

`--risk-moderate` (`#c89b3c`) is the brand amber and is right as a fill, a
border and a dot. As TEXT on a light card it is **2.56:1**, and it was being
used that way on clinical labels: *Watch*, *Needs attention*, *Mild asymmetry*,
*shared name*, *injured*. One colour, 30+ failing instances.

`--risk-moderate-ink` (`#8a6818`, 5.2:1) now carries the text role; fills and
borders keep `--risk-moderate`, so **nothing is recoloured and nothing moves**.
The value was not invented: `#8a6818` was already in this stylesheet as a
hand-picked literal on `.band-override-source--manual` — the same fix, reached
once before and never generalised. That literal is now the token.

In dark mode the failing direction is the opposite one, so the ink stays the
bright `#e6b84e` there. The token exists in both themes so a rule can use it
unconditionally; only the value flips.

**A mistake worth recording.** The swap was applied with the pattern
`color: var(--risk-moderate)`, which also matches `border-color:`,
`border-left-color:` and `border-top-color:` — so it recoloured four borders
after this very section said borders keep the fill amber. Caught by reading the
diff, reverted, and the file now has no `border-*-color` or `background` bound
to the ink token. A search-and-replace that is one suffix away from a different
property is the CSS cousin of §115's mutation that matched two places.

### 120.4 `accent-color` without `color-scheme` is half a theme

`accent-color` was set for both themes and paints only the CHECKED state.
Everything else the browser draws itself — the unchecked box, scrollbars, a
native select's dropdown, a date picker — kept its light rendering. Measured:
every checkbox in dark mode computed `color: rgb(0,0,0)` with a black border,
and they read on screen as a row of stark white squares inside a dark card.

`color-scheme: light` / `color-scheme: dark` fixes all of it in one declaration,
and is the only way to reach the scrollbars at all without vendor
pseudo-elements.

### 120.5 Result, and what is left

**27 → 11** distinct low-contrast text styles. Verified after the change: 25
frontend suites / 434 tests, typecheck and lint clean, and `npm run e2e`
**113/113** against the modified stylesheet.

Not fixed, and each for a stated reason rather than an oversight:

- **`heatmap-cell`** — white text on the subitem tier colours (1.85–2.56:1). The
  fix is tier-aware ink, which means the tier palette in `lib/holomotionTiers.ts`
  decides its own contrast; that is a data-visualisation decision, not a CSS one,
  and `dataviz` rules should govern it.
- **`histogram-n`** — number labels drawn ON the bars they describe, so the
  "background" is the bar. Needs the label moved or given a plate, which is a
  layout change to a chart.
- **`quick-list-score`, `em`/`span` on filled chips** — same shape: text on a
  saturated fill.
- **`badge-low` at 4.48:1** — a hair under 4.5. Real, and a one-token nudge, but
  it is the LOW/green band and worth doing with the other band colours together
  rather than alone.

All four are text-on-fill, which is one coherent piece of work on the band and
tier palettes. Splitting it across two sittings would leave the palette
half-migrated, which is worse than either end state.

## 121. Text on a fill is a third colour role (2026-09-29)

§120.5 left four items open and argued they were one job. They were, and it is
this one. **11 → 0** distinct low-contrast text styles across the authenticated
pages in both themes.

> **Coverage correction (§121.8).** "Eleven authenticated pages" was the claim
> here and in §120, and it was wrong: ten were measured, one of the eleven was a
> route that does not exist, and ten more real pages were never in the list. The
> findings below are unaffected — they are all real and all still fixed — but
> read the coverage figure as ten of twenty-one until §121.8, and 52 page-visits
> after it.

It is also the section where the fix was wrong first, in the project's own
characteristic way, and the write-up is mostly about that.

### 121.1 Three roles, not two

§120 separated a fill token from a text token: `--risk-moderate` paints, and
`--risk-moderate-ink` is the same band written on a card. That is two roles and
the palette needed three, because a band is drawn three ways:

| role | where | example |
|---|---|---|
| `--risk-*` | the FILL | a chip, a dot, a heatmap cell, a stack segment |
| `--risk-*-ink` | text on the **card**, in the band's colour | "Watch", "Mild asymmetry" |
| `--on-risk-*` | text printed **on that fill** | the number inside the heatmap cell |

The third was the gap. Every consumer of it used a flat `#fff`, which is a
guess that happens to be right for a dark fill and wrong for a light one — and
which fill is light **depends on the theme**, because a dark-mode palette
lightens every fill to make it read on a dark card. So white was correct on the
light theme's green and red and wrong on all four of the dark theme's.

`--on-risk-low|undertrained|moderate|high` are declared in both theme blocks.
Each was chosen by giving the fill **two candidates** — white, and a darkened
tint of its own hue — and taking whichever measured better:

```
light    fill      white   dark tint   chosen
low      #3d7c47   5.03    4.17        white     5.03:1
undert.  #2a6391   6.38    3.29        white     6.38:1
moderate #c89b3c   2.56    5.56        #3d2f05   5.11:1
high     #b03030   6.34    3.31        white     6.34:1

dark     fill      white   dark tint   chosen
low      #5cc47a   2.18    5.53        #1d3d26   5.53:1
undert.  #6bb0e0   2.36    5.54        #1f3341   5.54:1
moderate #e6b84e   1.85    5.55        #4e3f1b   5.55:1
high     #e57373   2.99    5.53        #301818   5.53:1
```

**Not "white unless it fails".** The light green carries white at 5.03 and
cannot reach 5.5 with *any* dark ink — black is 4.17 on it — so a rule that
reached for dark the moment white missed a headroom target would have made that
one **worse** while reporting a fix. The candidates are compared, not ranked in
advance.

`--on-risk-moderate` is `#3d2f05` rather than the `#352910` the search returned.
Both clear the bar; `#3d2f05` is already `pdfDraw.js`'s `BAND_INK` for amber, and
using it keeps the stated property that a threshold strip **printed** and a
threshold strip **on screen** are legible the same way. `AMBER_INK` in
`screeningAlerts.ts` — which held that literal and was read by one consumer — is
gone; the value now lives in the stylesheet and in `pdfDraw.js`, each pointing at
the other, which is two copies instead of three.

### 121.2 The fix shipped a regression, and the audit caught it

The first pass gave `--on-risk-undertrained` a dark ink in **both** themes,
because `#6bb0e0` is plainly a light blue that white cannot sit on.

`#6bb0e0` is the **dark** theme's value. The light theme's `--risk-undertrained`
is `#2a6391`, a dark navy-blue that carries white at 6.38:1. The dark ink went
onto it and measured **2.05:1** on the subitem heatmap — worse than the 4.5 it
was replacing, on twelve cells, as part of a change whose entire purpose was
contrast.

Nothing in the edit was wrong except the input. The hex was read from memory of
what that colour looks like rather than from the theme block it belongs to. It
was caught by re-running the audit and reading the new failure instead of the
count, and the comment in `globals.css` now says so at the point where the next
person will be tempted to do it again: **measure the token, not the hue you
remember.**

### 121.3 The audit was reporting a defect that was not there

Two of the eleven were `.histogram-n` — bin counts over the histogram bars,
reported at 1.04:1 dark and 1.62:1 light, and §120.5 wrote them up as real
("number labels drawn ON the bars they describe").

They are not on the bars. `.histogram-n` is `position: absolute; top: -14px`
with a height of 15px, so it sits **entirely above** its bar, on the card. It
measures **6.13:1** light and **5.28:1** dark.

The audit walked ANCESTORS for the first opaque background, which is an
inference about what is behind an element, and the inference does not hold for
anything positioned outside its parent's box. `bgOf` now takes the element's own
background first, then asks `document.elementsFromPoint` — the layout engine's
own answer, positioning included — and only falls back to the ancestor walk for
a point outside the viewport.

This is the quieter half of the same defect class: a check that reports a fault
that does not exist costs the same kind of trust as one that misses a fault that
does. §120.5 acted on it in good faith and recorded a chart-layout change as
pending work.

### 121.4 The chart line had no dark theme at all

Chasing the two remaining `rgb(15, 44, 74)` failures on Programme Activity found
something bigger than a contrast number. The score line on the
direction-of-travel card — its polyline stroke, its dots, the value beside each
dot, and the right-hand axis it is read against — was `var(--brand-navy)` in all
four places, and **`--brand-navy` is declared once, outside any theme block.**

Measured: 14.19:1 on the light card, **1.09:1 on the dark one**. In dark mode the
second series and its axis were not low-contrast, they were invisible.

§95's own argument for that card is that a series sharing a plot must have a
labelled axis, "because a series without an axis has a slope that is an artefact
of a scale the reader cannot see". Dark mode had reintroduced exactly that state
by a different route, and a contrast audit is what found it — which is the case
for running one on a UI that is otherwise locked.

`--chart-line` themes it: `var(--brand-navy)` in light, so nothing moves there,
and `var(--series-1)` in dark (6.78:1), borrowing the ramp's own top colour
rather than adding a literal.

### 121.5 The rest, and one token deliberately not added

- **`.screening-strip-star`** was `var(--secondary, #c89b3c)`. `--secondary` is
  declared **nowhere in the stylesheet**, so every render took the fallback
  literal — the brand amber, at 2.56:1, not following the theme either. A
  fallback that is always used is not a fallback.
- **`BAND_META` gained `onCard`.** Callers were reaching for `color` — the FILL
  — and printing it as text: `ScreeningPanel`'s threshold strips drew their value
  and band word in `var(--risk-moderate)` on a white card. The choice now lives
  in the map rather than at each call site.
- **`--risk-low-ink` (`#397342`)** for `.badge-low`, `.alert-success`,
  `.pdf-status--done` and `.decision-band--green`: `--risk-low` on
  `--risk-low-bg` is **4.48:1**, which fails by 0.02 and is a fail. 5.02 on the
  tinted badge, 5.65 on a card. In dark the direction reverses and the token is
  just the fill colour, so a rule can name it unconditionally.
- **There is deliberately no `--risk-high-ink`.** Red carries itself as text:
  6.34:1 on a card, 5.48:1 on `--risk-high-bg`. Adding one for symmetry would be
  a token with no measurement behind it, and the next reader would have no way to
  tell which of the three were needed and which were tidiness.

### 121.6 Verification

The audit reports **0** and was **proven able to fail** rather than assumed to be
working — two canaries planted at once: `.badge-low` reverted to
`var(--risk-low)`, which it reported at 4.48:1, and `.histogram-n` set to
`#d8dde5`, which it reported at **1.36:1 against the card** — the second
confirming the new `elementsFromPoint` path measures the right surface rather
than having gone quiet.

Frontend 25 suites / 434 tests, backend 64 / 988, typecheck and lint clean,
`npm run e2e` **113/113**, `npm run mutate` 83 of 84 — the single survivor being
`preflight: the refusal describes the port that is ACTUALLY held`, which is the
documented environmental case that reports SURVIVED while a dev server holds the
ports.

### 121.7 The measurement became a command (2026-09-29)

§120 and §121 are two sections of the record resting entirely on a script that
lived in a scratch folder. Every number in both — 27 → 11 → 0, the 2.05:1
regression, the 1.09:1 chart line — came out of a file that was one `%TEMP%`
sweep away from gone, in a repo whose whole discipline is that a claim has a
command behind it and `npm run measure:facts` exists because prose does not
recompute.

`cd frontend; npm run verify:contrast` now. Three things changed in the move,
and only one of them is packaging:

**It can fail.** The scratch version printed its findings and exited 0. That is
the §119 shape — a check that cannot fail is a check that is not checking — and
it mattered here, because "0 distinct low-contrast text styles" was read as a
result while the process was incapable of saying otherwise. It exits 1 on any
finding and 2 when it cannot run, and both paths were exercised rather than
assumed: a `.card-sub { color: #cfd6de }` planted in the live stylesheet reported
1.47:1 and exited **1**.

**It has a control.** `--canary` forces every `.card` descendant to `#eef0f3` and
requires the audit to report it — 101 distinct styles / 1380 instances — with the
verdict INVERTED, so a canary that comes back clean fails the run. The same shape
as `npm run mutate`'s entry #1, and for the same reason: this check is one bad
selector away from silently measuring nothing, and a clean result would look
exactly the same.

**One optimisation was tried and reverted, which is the part worth keeping.**
The sweep visits eleven pages twice, once per theme, and measuring both off a
single navigation looks obviously correct — the theme is a data-attribute on
`<html>` and every colour resolves from a custom property, so flipping it should
restyle a page the browser has already built. It does not. Elements keep computed
colours from the theme the page BOOTED in, and the app re-asserts its own
attribute on the next render, so the audit measures a mixture. It reported five
failures that do not exist, the clearest being `.btn-outline` at **1.18:1 in
"light"** while holding the dark theme's `#e8edf2`.

Halving the navigations is not worth a measurement that reports the wrong
theme's colours — and note that this failed in the *safe* direction only by luck.
Five invented failures are obvious; the same mixing could as easily have hidden a
real one behind a colour from the other theme. The saving was taken from
somewhere that cannot affect the reading instead: `evaluateOnNewDocument` seeds
the session before the document exists, so the app boots signed-in and themed in
ONE navigation rather than two. 75s for 22 page-visits.

**It is deliberately not in CI.** The csp job is also a browser check and needs
nothing behind it, because it drives the app signed-out. Contrast is measured on
eleven AUTHENTICATED pages as five roles against real rendered data — a squad
with no athletes paints no bands, no heatmap and no charts, which is most of what
the audit looks at. Against CI's databaseless environment it would report a
confident zero about pages that drew nothing, which is the exact signal the CI
comment says is worse than no signal at all. It joins `audit:access`,
`verify:claims` and `e2e` in the stated excluded set.

### 121.8 What the error handling found the moment it existed (2026-09-29)

§121.7 landed the audit as a command. Hardening its failure paths — the point
being that a check which cannot distinguish "clean" from "did not run" is not a
check — turned up four defects in the first run, three of them in the audit
itself and none visible before.

**The coverage claim was wrong. §120 and §121 say "eleven authenticated pages";
it was ten, and one of the eleven was an error page.**

`/executive/dashboard` has never existed. `executive` has no pages of its own
and lands on `/admin/dashboard` (`lib/auth.ts`). Next served its 404 — 170
characters, no `data-theme`, no contrast problems — and the sweep counted it as
a clean page through every run behind both sections. The same list was missing
**ten** real authenticated pages: `/admin/audit`, `/admin/reports`,
`/admin/data-upload`, `/admin/profile`, `/medical/cohort-norms`,
`/medical/profile`, `/coach/reports`, `/coach/profile`, `/athlete/squad` and
`/athlete/profile`. Twenty-one authenticated pages exist; eleven were named; ten
were measured.

The numbers in §120 and §121 stand for what they measured — the `--on-risk-*`
work, the chart line, the three colour roles are all real and all still correct.
The *coverage sentence* was not. The corrected list is **26 page-visits × 2
themes = 52**, and it re-runs clean: 8004 text elements, 0 findings. Nothing new
was found on the eleven pages nobody had been measuring, which is luck rather
than vindication.

`src/app/contrastPages.test.ts` is the durable half. It reads `src/app`,
extracts the script's `PAGES` list, and fails if they disagree **in either
direction** — a missing page (the silent one) or a route the app does not serve
(the 404 one). It also checks each entry's ROLE against that page's own
`allowedRoles`, because a page listed under a role that cannot reach it bounces
to that role's landing page and yields a green reading of a page never opened.
It follows a re-export to find `allowedRoles`, since `/medical/cohort-norms` is
`export { default } from '../../admin/thresholds/page'` and would otherwise read
as public and drop out of the comparison entirely. All three assertions were
mutated and confirmed to fail; the first mutation was itself a no-op — a `sed`
anchored on leading whitespace against a mid-line entry — and reported 6/6
passing, which is this repo's own defect class arriving inside the verification
of the verification, again.

**Concurrency broke the sessions, and only the landing assertion said so.**
Correcting the page list took the sweep from 22 visits to 52 and from 75s to
3m30 — long enough that people stop running it. Four parallel tabs is the
obvious fix and each visit is genuinely independent, but `localStorage` is
per-ORIGIN and every page here is one origin, so the tabs trampled each other's
`airms_token`. Measured: `/athlete/profile` and `/athlete/squad` landed on
`/admin/dashboard`, both coach pages on `/athlete/dashboard`. Four visits
reading a different role's screen — and with the old code that would have been a
slightly smaller clean sweep with nothing to show for it. Each visit now gets
its own `browser.createBrowserContext()`, an isolated storage partition.
**52s, and 8004 elements — identical to the serial run**, which is how the
optimisation was accepted rather than assumed; `CONTRAST_JOBS=1` forces the
serial order back and agrees exactly.

**The control's own detector was broken.** The canary verifies its stylesheet
attached before trusting the result. The first implementation searched
`document.styleSheets` for the rule's `cssText` containing `#eef0f3` — and
Chrome serialises `cssText` with the colour normalised to `rgb(238, 240, 243)`,
so it never matched and all 52 visits reported "the canary stylesheet did not
attach". That failed *safely* — it refused to vouch rather than falsely
vouching — but it was still a check whose detector could not see the thing it
was detecting. It now asks whether a real element actually COMPUTES to the
canary colour, which proves the rule attached, survived the CSP and won the
cascade. 107 distinct styles / 3197 instances across all 52.

**The floors were guesses and three real pages tripped them.** `MIN_ELEMENTS`
was set to 40 by eye; `/medical/data-upload` has 12 and `/admin/settings` has 32,
both rendering perfectly. Re-derived by measuring the things the floor exists to
exclude — sign-in screen 8 elements / 218 characters, Next's 404 page 4 / 153 —
against the leanest real page, 12 / 555. Floors sit in that gap: 10 and 300.

Beyond that: an incomplete sweep now FAILS rather than reporting a smaller pass;
a worker that throws is collected by `Promise.allSettled` instead of taking its
share of the queue silently; a dead API is named with its URL rather than
`fetch failed`; a 200 login with no token is refused where the cause is still
legible, instead of booting 52 signed-out pages; SIGINT closes Chrome; and exit
2 is reserved for "this check did not run" so a caller can tell that from
"the UI has a contrast problem".

### 121.9 Clearing the red flags, and the one that was hiding a fourth defect (2026-09-29)

The two commits before this one left three backend suites failing and a defect
class half-fixed. Both were found by the repo's own standing guards, which is
the system working — and both had been committed, which is the system being
ignored for two commits.

**Three backend failures, shipped.** Adding `verify:contrast` to
`frontend/package.json` and a 26th frontend suite broke three checks that had
been green, and neither commit re-ran the backend suite because neither commit
touched backend code:

- `systemMap.test.js` — `docs/SYSTEM_MAP.md` inventories every npm script, so a
  new one makes the committed copy stale. `npm run map`.
- `codebaseHygiene.test.js` — three documents and the README quote "25 frontend
  suites"; the code declares 26. This is the guard that exists because prose does
  not recompute, catching prose that did not recompute.
- `guardCanaries.test.js` — `contrastPages.test.ts` enumerates a directory and
  asserts its offender list is empty, which makes it a corpus scanner, and a
  corpus scanner with no positive control is indistinguishable from one that
  cannot find anything (SILENT_FAILURES 3l). It had been mutated by hand with
  `sed` and never shown catching anything *in the file*.

The lesson is narrow and worth stating: **`cd frontend; npx jest` is not the
frontend's test suite.** Several backend guards read the frontend — its scripts,
its suites, the docs that quote both — so a frontend-only change still needs the
backend run.

`contrastPages.test.ts` now carries its three detectors as exported functions
(`findMissing` / `findPhantom` / `findWrongRole`) and aims each at a planted
offender, including the actual historical one: `/executive/dashboard` added to a
copy of the real list, asserted to be reported. Each canary also asserts the
detector stays quiet on the real list, because a checker that flags everything
passes a positive-only control. A fourth pins `rolesOf`, since a `rolesOf` that
always returned null would make `findWrongRole` vacuous — it skips what it
cannot read — and the role canary would pass against a detector incapable of
reporting.

**The phantom fallback: a literal wearing a token's name.**

§121.5 fixed `.screening-strip-star`, which read a token declared nowhere with
the brand amber as its fallback. That was recorded as one bug. Sweeping the
stylesheet for the shape found **four**, and one of them is a live contrast
failure:

| | |
|---|---|
| `--secondary, #c89b3c` | the brand amber as TEXT, 2.56:1, both themes — fixed in §121.5 |
| `--text-dim, #6b7a8d` | behind white text on the hover-tooltip chip: **4.38:1** |
| `--bg-hover, rgba(...)` | harmless, and lying about where its value comes from |
| `--bm-accent, var(--border)` | likewise |

`--text-dim` is the interesting one, because **the browser audit cannot reach
it**. `.viz-tip-chip` exists only while a hover tooltip is open, and no sweep has
a reason to open one. A static scan found what 52 browser page-visits could not,
which is the argument for keeping both kinds of check rather than preferring the
one that reads the real thing. It now takes `--text` as its fill and `--bg-card`
as its ink — the one neutral pair that inverts correctly, 15.5:1 light and
13.1:1 dark.

`cssTokens.test.ts` already guarded the neighbouring class and **deliberately
skipped this one**, with a stated reason that is correct as far as it goes: "a
fallback is fine and is not reported: the declaration stays valid". True — but it
protects against the wrong failure. `var(--x, #ccc)` where `--x` exists is
belt-and-braces. Where `--x` exists *nowhere*, the fallback is not a fallback: it
is the value, on every render, in every theme, invisible to a search for the
literal and immune to theming. `phantomFallbacks()` reports exactly that case and
leaves real fallbacks alone, proven in both directions, and proven able to fail
by planting `--ghost-token` — which it reported at both use sites.

**And the guard immediately caught the comment written about it.** The first fix
explained itself with the old token name and the fallback spelled out, on a line
that does not begin with a comment marker, so the scanner read the prose as a
use and reported it. §118's prose-blindness trap from the other side: there, a
comment satisfied an assertion that should have failed; here, a comment failed
one that should have passed. Same root — **a test that reads source as text
cannot tell code from prose about code** — so the rule stands in both
directions: do not spell an asserted pattern in a comment beside it.

**A flaky assertion is a disabled assertion.** The theme check read
`data-theme` once, after a fixed settle. The app stamps it after mount, so that
is a bet on timing, and under concurrency it lost about one visit in three runs —
`/medical/dashboard` reporting "the page is in the default theme" while nothing
was wrong. It now waits up to 5s for the attribute before asserting, which is not
a weakening: a theme that never arrives still fails, with the same message. Three
consecutive runs now agree exactly: 8004 elements, 52 visits, 0 findings.

### 121.10 The red I explained away three times (2026-09-29)

`npm run mutate` reported **"1 of 84 NOT caught"** at the end of three
consecutive commits this session. Each time it was reported as green-with-an-
asterisk — *the survivor is the documented preflight case, which is environmental*
— and each time that was true, sourced from CLAUDE.md, and exactly the wrong
response.

A red that is routinely explained away is indistinguishable from one that is
real. The whole value of an 84/84 line is that 83/84 stops the commit; a standing
exception converts it into a number nobody reads. And the explanation was never
verified in the sitting where it was offered: the ports were held, so the claim
"it passes with them free" was inherited from a document rather than measured.

**Measured, finally:** ports free, `all 84 mutations caught`. So the exception
was accurate. That makes it worse, not better — it means a genuine 83/84 would
have been waved through with the same sentence.

**The cause.** `tests/preflightPorts.test.js` probed and held the REAL 3000/5000.
Its two message-differentiation cases assert that one branch of the refusal
appears and the other does **not**, which is only meaningful when exactly one
port is busy — and a developer with `npm run dev` up has both, so both branches
print correctly and the negative assertions fail against working code. The file
therefore detected that state and SKIPPED, with a comment explaining that a guard
which cries wolf gets turned off.

The skip is right for `npx jest`. It is wrong for `npm run mutate`, which breaks
a guard on purpose and asks whether its test notices: **a skipped test notices
nothing**, so the runner reported SURVIVED against a guard that works.

**The fix is that the question was wrong.** Those cases never needed to know
whether the machine's ports were busy; they needed a pair that is *theirs*.
`preflight-ports.js` already reads `AIRMS_WEB_PORT` / `AIRMS_API_PORT` — it has
to, because that is how `npm run dev:alt` guards its own pair — so the fixture
now names 39417/39418, a pair this project never binds. "Exactly one port is
held" becomes true by construction, the `inUse` helper is deleted rather than
tidied, and nothing skips.

Measured **both ways**, because the whole point is that the result no longer
depends on the machine:

| | |
|---|---|
| dev servers stopped | all 84 caught |
| dev servers running | all 84 caught |

**One assertion was mine and wrong.** Moving to a custom pair made the "names the
port" case fail on `expect(r.stderr).toMatch(/e2e/i)` — because the script gates
that sentence on `onDefaults`, correctly: `npm run e2e` and every browser probe
hardcode 3000/5000, so on any other pair the claim would be false. The test had
been asserting it unconditionally and passing only because it had always run on
the defaults. It is now its own case, is the one case that may still skip, and is
not what the mutation exercises.

The residue is a rule worth keeping: **a test that skips on ambient state is
invisible to mutation testing**, so any guard whose test can skip is unverified
in exactly the runs that are supposed to verify it. Prefer a fixture that owns
its own resources over one that detects and steps aside.

### 121.11 Re-measuring §113, and three confounded probes (2026-09-30)

§113 has been quoted since **2026-09-22** as a live outage: `/athletes/:id`,
`/screenings/:id/full` and `/decisions` answering 500 on the hosted API. It was
cited again as recently as this session without being re-measured — which is the
habit §113 itself exists to record, having been got wrong twice already.

**Measured, read-only and paced (1500 ms, after the 2026-09-11 bot-protection
lockout):**

| endpoint | §113, 2026-09-22 | 2026-09-30 |
|---|---|---|
| `/athletes` | 200 | 200 |
| `/athletes/:id` | **500** | **200** |
| `/screenings/athlete/:id` | 200 | 200 |
| `/decisions` | **500** | **200** |

**So the outage is not live. Why it is not live is NOT determinable from
outside**, and that is the part worth writing down, because three separate
client-side probes each looked decisive and each was confounded:

1. **"The endpoints 200, so the columns exist."** No — this is §113's own thesis.
   A 200 proves the running build did not select the column, nothing more.
2. **"Inspect the payload for the column keys."** `/screenings/athlete/:id`
   returned a 12-key screening with no `normVersionId`/`scoredAt` — which proves
   nothing, because §113 records that route as using an **explicit narrow
   attribute list**. Its keys are absent either way.
3. **"Then inspect an exclude-form route, which names every other column."**
   `/athletes/:id` returned a 28-key screening carrying all four `response*`
   keys and neither norm-stamp key — which looks like a clean discriminator and
   is not: **`utils/serialize.js` never emits `normVersionId` or `scoredAt` at
   all.** Their absence from the JSON is a fact about the serialiser, not about
   the model or the database. Verified by grep; the inference was drafted before
   it was checked, and retracted.

A fourth reading also failed: the production branch's model *does* declare both
columns, so "the deployed build predates the model change" seemed to follow from
their absence — but that rests on probe 3, so it falls with it. The model gained
norm-stamp on 2026-09-13 (`c3b4842`) and the response columns on 2026-09-14
(`14ee432`), in that order, so no build can carry the second without the first;
a payload showing one and not the other is therefore evidence about
**serialisation**, and reading it as evidence about the schema was the error.

**What stands:**

- The three endpoints answer 200 today. That is a fact about the deployed system
  and it contradicts the sentence §113 has been quoted for.
- Whether `screenings.norm_version_id` and `scored_at` exist on Aiven is
  **unknown**, exactly as §113 says it can only be known: `cd backend; npm run
  verify:schema -- --url … --insecure`, §4, which asks `information_schema`.
- Therefore the deploy prerequisite is unchanged. The current production branch
  *and* `feat/text-layer-extraction` both declare those columns, so if the
  database lacks them, a successful deploy reinstates the 500s. **Migrate first,
  then deploy** — the expand-then-deploy order §103 already states.

The lesson is narrower than "measure, don't assume", which was already §113's.
It is: **when a system is observed through a serialiser, the payload is evidence
about the serialiser.** Every layer between the question and the answer is a
place for the answer to change meaning, and three of them sat between "does this
column exist" and "is this key in the JSON".

### 121.12 A planted edit must prove it landed (2026-09-30)

Half the guards in this repo work by breaking something on purpose and checking
that a check notices. Every one rests on an assumption nobody states: **that the
edit was applied**. `String.replace` with an absent needle returns the string
unchanged, silently — so the run breaks nothing, the check passes, and the output
certifies the guard as healthy.

It has happened five times, three of them in one session:

| | what was planted | why it matched nothing |
|---|---|---|
| §112.8 | `"overallActivityScore": 77` | the payload is minified — reported 330/330 green |
| §121.6 | `cssText.includes('#eef0f3')` | Chrome normalises to `rgb(238, 240, 243)` — all 52 visits said "did not attach" |
| §121.8 | `sed 's/  \['coach', …/` | anchored on two leading spaces against a mid-line entry — reported 6/6 passing |
| §121.11 | `replace('(74)', '(99)')` ×2 | first Flate-compressed, then kerned hex — both announced a corruption and reported 27/27 |
| §121.12 | dead-export scan | excluded `backend/tests` as a consumer — 113 false findings |

The shape is never a typo. It is that **nobody checked the needle was there**,
and the failure is silent in the direction that reads as success.

**`scripts/mutation-check.js` already had the discipline** — refuse on zero hits,
refuse on more than one — and it was the only place that had it. So every
hand-written canary reinvented the bug the runner had already solved.

`scripts/lib/plantedEdit.js` is that logic extracted:

- `plant(text, find, replace, { expect })` throws unless the needle occurs
  exactly `expect` times, and throws again if the text comes back unchanged when
  `find !== replace`.
- **`expect` is required and has no default.** A caller who has not counted the
  needle is the caller about to plant an edit in the wrong place: `74` occurs
  twice in the synthetic fixture — Total Score *and* a subitem cell — and a bare
  replace would have changed the one it did not mean.
- `plantInBuffer` adds the binary case: latin1, because a PDF is full of bytes
  above 0x7F that utf8 would corrupt on the way out, and a length assertion,
  because a PDF carries byte offsets in its xref table.

`mutation-check.js` and `verify-synthetic-fixture.js` both route through it, so
there is one definition. Proven by planting a stale registry entry: the runner
now reports the guard, the file, the count and the needle, and exits.

**`tests/plantedEdits.test.js` makes it the rule rather than the fashion.** It
DERIVES the set — any script under `backend/scripts` or `frontend/scripts` that
plants an edit (`--canary`, `planted`, `plant(`) and contains a literal
`.replace('…')` must also show it verified the edit landed. Not a roster: a
hand-kept list of things to check is what went stale in SILENT_FAILURES 3o, and a
canary written next month is covered the day it is written.

The browser case is exempt by a different route, not by omission:
`verify-contrast.js` plants a **stylesheet**, where there is no needle to count,
so it proves the edit landed **by effect** — does a real element compute to the
planted colour. `getComputedStyle` / `elementsFromPoint` therefore count as proof
in the scan.

Two mutation entries make the new file a standing control rather than a one-time
check, taking the registry to **86**:

- point the corpus walker at a directory that does not exist — every offender
  check then iterates an empty list and passes, which is the defect reached
  through the file itself;
- make `plant`'s count check permissive (`if (false)`) — it then behaves exactly
  like the `String.replace` it replaces, and every caller in the repo goes back
  to reporting success on an edit that never applied.

Both caught. And the corpus assertion was proven able to fail by dropping a
deliberately offending canary into `backend/scripts/` — it was named in the
failure output and removed again.

**Three stale numbers fell out of the same run**, all caught by
`codebaseHygiene.test.js` rather than by reading: 64 → 65 backend suites, 84 → 86
mutation guards, and coverage, which had **drifted DOWN** from the documented
79.6% / 67.8% to a measured **75.2% / 65.6%** while four documents kept quoting
the old figure. That is the `rfloat` class again — a number that was true when
written and is load-bearing in an argument nobody re-ran.

## 122. The rail folds, and the whole worklist entry is a target (2026-10-05)

Two requests from JC about the medical dashboard, both about the same thing:
the clinician's hand is in one place and the thing that responds is in another.

### 122.1 The search folds away once a record is open

**The rail is how a clinician FINDS somebody; the pane is where they read the
screening and decide.** Those are consecutive, not simultaneous. Once a record
is open, the search box and its four filter dropdowns are 320px — the widest
single element on the page — doing a job that is already finished, beside the
body map and the 25-cell subitem table that actually want the room.

`.medical-shell--folded` drops the grid to `auto 1fr`. **Measured, not
asserted:** the record pane goes from **840px to 1129px**. That measurement is
an e2e check rather than a comment, because a grid column that did not actually
shrink would leave the fold purely cosmetic and the class would still be there.

**Derived from the selection, not a separate mode.** It folds when an athlete is
opened and unfolds on *Back to worklist*, so "which half am I working in" is
answered by what the clinician already did rather than by a second control they
have to remember. It is still `useState` and not a bare `!selectedId`, because
the fold must be **overridable**: comparing two athletes means opening one with
the list still up, and a rail recomputed on every render would snap shut and
make that impossible. Re-deciding on each *change* of selection is what keeps
the override temporary instead of sticky.

**Folded, the contents are REMOVED rather than hidden.** A `display: none`
search box is unreachable, but a visually-hidden one is still a tab stop and
still announced — which would leave four filters and sixty athlete rows in the
tab order of a pane the clinician folded away. One consequence had to be fixed
with it: **`/` focuses an input that no longer exists**, so the shortcut now
unfolds first and focuses on the next frame. Without that, `/` became a silent
no-op on precisely the screen where reaching for the search is most likely —
and nothing but a browser check could have seen it, which is why e2e section 9
presses the key and asserts both the focus and that the `/` did not land in the
box as text.

The toggle is rendered in **both** states with one accessible name and
`aria-expanded`, so assistive tech meets a labelled expand/collapse control
rather than two buttons that appear and vanish. The folded label turns vertical
(`writing-mode: vertical-rl`) so the strip stays narrow — a horizontal word
would set the column width and undo the point — and goes horizontal again under
980px, where the shell is already one column and a tall sliver above the record
would be worse than a band.

### 122.2 The whole entry opens the record, reasons included

The worklist entry's clickable `<button>` covered the band chip, the name and
the flags. **The reasons did not** — and the reasons are the only part of an
entry that says *why* this athlete is in the queue, so they are what a clinician
reads and therefore where the cursor is sitting when they decide to open the
record. The one region doing nothing was the one being looked at.

**It cannot be fixed by widening the button, and that constraint is real.** A
`<button>`'s content model is phrasing content, so the reasons `<ul>` cannot
legally live inside one — the existing comment says so, and it also records a
second reason to keep them out: inside a control they stop being selectable
prose. So the `<li>` carries an `onClick` and the `<button>` stays exactly as it
was. This adds a **mouse target over a control that already exists**, not a
second control: no `tabindex`, no `role`, nothing new in the tab order, and the
action announced once. `.decision-item--open` is applied only when
`onOpenAthlete` exists, because a pointer cursor over a dead region is a lie —
the admin and coach panels pass the handler, other surfaces do not.

**Two guards, and the second is the one that matters.** A click originating
inside an interactive element is left to it (the row button would otherwise fire
both handlers — idempotent today, which is exactly why it is worth excluding
*before* the entry grows a second control). And **a drag that selected text is
not a click**: the reasons are selectable so a clinician can copy
*"Exercise risks 27, above the cohort mean"* into a note, the mouseup that ends
that drag lands on the `<li>`, and navigating away there would lose both the
selection and the thing they were quoting. Without that check, this feature
would have broken the property the markup comment exists to protect.

Five jsdom cases, three registered mutations, six e2e checks — and all three
rail mutations were seen to fail by hand, including the width one reporting
`840px -> 840px`.

### What was NOT done

The roster rows and the quick-list rows were already full-width buttons
wrapping avatar, name and meta, so there was nothing to widen there; the request
was read against the code before anything was changed. And the fold was not
extended to the coach or admin dashboards: neither has a rail, and inventing one
mode for three different layouts is how a local improvement becomes a
cross-cutting one nobody asked for.

## 123. Medical gives up the norms and the import, and gains the sport (2026-10-05)

JC: *"For the medical staff, remove the file upload and cohort norms. Instead, add
a part where the medical staff essentially can assess the entire sport."*

### 123.1 What was removed, and the one place it contradicted a document

**Eleven routes.** Nine cohort routes were `rbac('admin', 'medical')` behind a
`canEditNorms` capability gate; the two import routes were
`rbac('medical', 'admin')` behind `requirePermission('uploadData')`. All are
`rbac('admin')` now, which is strictly stronger than the pair each replaced.
`GET /upload/screening/pdf/status` went with them — a role that cannot import has
no use for the uploader's configuration.

`canEditNorms` was deleted rather than left guarding an empty set. Its medical
branch had become unreachable, and an unreachable authorisation branch looks
exactly like one that works — the shape §51's own comment warns about, and the
shape that left the athlete self-scope check correct and dead for weeks.

**The norms removal AGREES with MASTER_CLARIFICATIONS and always did.** Its
module table lists Module 4 — Cohort Norms & Governance — with `admin` as the
sole owner, while a per-role capability list further down the same file gave
medical "Cohort Norms (with `editCohortNorms`)". The two have disagreed since the
role was written; this settles it in favour of the module table. The norms are
institution-governed by design: approved, versioned, pinnable and audited. A
clinician's lever over an individual verdict is the **override** — per athlete,
note required, audited as `screening.override`. The norm is the ruler every
athlete is measured by, and moving it is an institutional act.

**The import removal CONTRADICTS a documented decision, and that is stated
rather than hidden.** `REPORT_TABLE_4-1.md` — the authority for Chapter 4 — named
Medical Staff as an actor on UC-24 (Import HoloMotion Reports), UC-29 (Commit
Import) and UC-32 (Manage Cohort Thresholds, "when granted"), and
MASTER_CLARIFICATIONS listed Module 3 as "admin + medical". Those are now
`Administrator` and `admin`. This is JC's call on his own graded artifact; the
docs are updated so the report and the build agree, which is the property that
matters.

### 123.2 The permission model lost two thirds of its keys

`PERMISSION_KEYS` was `['viewRecords', 'uploadData', 'editCohortNorms']` and is
now `['viewRecords']`.

**Removed rather than left inert, and this is the load-bearing part.**
`/users/permission-meta` serves that list and the Personnel page renders one
toggle per entry — so a key nothing checks is a switch an administrator can flip,
carrying a label that promises a capability, that changes nothing anywhere. This
codebase already treats a control that does not control as worse than an absent
one: it is why the worklist row's pointer cursor is gated on `onOpenAthlete`, and
why the deactivate badge was fixed instead of hidden. A dead permission toggle is
that same defect with a governance label on it.

`sanitizePermissions` whitelists against the list, so a stored
`{ uploadData: false }` on an existing medical row is dropped the next time that
user is saved. Correct: it described a capability that no longer exists, and
keeping it would preserve a refusal of nothing. `permissions.test.js` keeps the
retired keys in one fixture ON PURPOSE — an existing row can still carry them,
and the fallback must not depend on the stored map holding only live keys.

### 123.3 Sport Assessment reads the endpoint the admin page reads

`/medical/sport-assessment` calls `GET /athletes/analytics/screening?sport=…`,
which medical was added to. **Reusing it is the design, not an economy.**
Everything the page needs was already computed there and already honoured
`?sport=`: `bandDistribution` is the level of risk, `topMyodynamia`/`topTension`
are the body parts, `subitems` is the 5×5 region grid with its left/right
asymmetry, `indicators` is which problems fire and for how many, and `points` is
one row per athlete for the shortlist. The muscle flags are fetched for the
*filtered* athlete ids, so a sport-scoped call gives sport-scoped hotspots.

A second sport-scoped aggregator would have been a second set of numbers for the
same squad — this screen, the admin's analytics and the team PDF could then
disagree about how many Badminton athletes are elevated, with nothing to say
which was right. One definition, three readers (SILENT_FAILURES "rules" 8).

**Six panels, in clinical reading order:** risk level, muscle flags, region
means, left-versus-right, which indicators fire, who to see first. Each carries
the caveat its own numbers need:

- **never-screened is counted apart from every band, including green.** Folding
  it into "low risk" is the §33 reassurance failure — it calls for a first
  assessment, not a clean bill. A separate neutral tile, dashed, borrowing no
  band's colour.
- **band tiles are counts, not a stacked bar.** A 14-athlete squad drawn as
  percentages reads like a 140-athlete one.
- **"a mean is not the squad"** above the region grid: 70 is produced equally by
  everyone at 70 and by half at 55 and half at 85 (§23's flattening mistake).
- **asymmetry is a COUNT of athletes past the threshold**, not a mean gap — the
  means are flat at 3–6 everywhere and hide exactly the athletes worth finding
  (§23).
- **an indicator with nobody above its watch line is omitted**, not printed as a
  row of zeros, and the empty case says *"that is not a clean bill of health — it
  is the absence of a flag"*.
- **every band is named by its WORD.** Colour is a second channel (WCAG 1.4.1,
  SILENT_FAILURES 3i).
- a cell with no reading is dashed and blank, never a tier colour: an unknown
  value stays unknown, and a 0 on a tier fill would read as a score (§54).

**The shortlist sorts band-first, then indicator.** Sorting on a number alone
puts a red athlete with a middling indicator below an amber one with a poor
indicator, which inverts the only question the list exists to answer.

It links to `/medical/dashboard?athlete=<IC>` rather than growing its own detail
view. That is the audited path (`athlete.view`) and the only place the clinical
controls live; a shortlist with its own read-only copy would be a second place to
read a record from, and only one of them would be in the trail. The dashboard
reads the parameter from `window.location` rather than `useSearchParams`, which
would force a Suspense boundary on a page that is one large client component.

### 123.4 What the removal broke, and what that says

Six guards fired, which is the useful part of the exercise — none of this was
caught by reading:

1. **`contrastPages.test.ts`** refused the page list (two medical routes now
   phantom). Then refused it again: the comment explaining the removal **quoted
   the entry syntax**, and `parseListed` reads that file as text, so the deleted
   page was parsed back in as live. §118's prose-blindness trap from the other
   side — not a comment satisfying an assertion, a comment *creating a finding*.
2. **`navigationNames.test.js`** refused `USER_MANUAL.md`, whose per-role nav
   table is pinned cell-for-cell to the Sidebar.
3. **`systemMap.test.js`** refused the page count, then the map was regenerated.
4. **`verify:a11y`** found `h1 → h3` on the new page: card titles are `<h2
   className="card-title">` across the app and this one had used `<h3>`.
5. **`npm run mutate`** reported the user-manual guard's `find` string stale.
6. **`npm run mutate`** reported *"system map: a re-exported page is not reported
   as public"* as **SURVIVED** — because its only subject was the
   `medical/cohort-norms` re-export, which this change deleted. **A guard whose
   coverage depends on the app containing an example retires itself silently**,
   and the registry still counts it. Both that resolver and `contrastPages`'
   re-export case now own fixtures instead.

Item 6 had a second lesson. The fixture tests call `resolveReExport` directly, so
breaking the **call site** left them all green — `winAnsiSafe` exactly: defined,
exported, unit-tested, never invoked. Asserting on the output is impossible here
by construction (the output only differs for a re-exporting page, and there is
none), so the wiring is pinned by reading the source — against a
comment-stripped copy, or that test file's own prose would satisfy it.

`npm run audit:access` also gained two probes. `POST /cohorts/recompute` and
`POST /upload/screening/pdf` excluded medical for a good reason that had expired:
the role could do both, so probing would have moved the norms and run an
extraction. Now it is refused, the probe is harmless, and it is the only
automated thing watching this change — an endpoint nothing calls in the matrix is
one the matrix makes no claim about.

**Measured:** 403 for medical on all nine cohort routes, all three upload routes
and the norms page; 200 on `/athletes/analytics/screening`; the page renders
7 cards / 4 band tiles / 12 flag rows / 25 region cells / 2 tables / a 3-name
shortlist with no NaN, undefined or page errors; the deep link opens the right
athlete with the rail folded. 69 suites / 1093 tests, 28 / 479, mutate 105/105,
contrast 0 findings (canary 115 styles), a11y 0 findings (canary caught).

## 124. The coach's landing answers availability, not analysis (2026-10-06)

JC: *"the coach stuff seems too complicated. The coach do not need to know them
technical stuff. On the landing page the first thing to show should be which
players are under attention or immediate assessment, basically also showing
which players can the coach use for training/competitions in the meantime. Then
highlight the important stuff... what specific body part has more accidents among
their athletes... Also the coach should also get the muscle assessment map, both
for individual athletes and the overall for athletes under the same sport."*

### 124.1 What came off the top of the page

The coach dashboard opened with **`HeadlineScores`** (HoloMotion's Total Score
and Exercise Risks) and then the **`DecisionPanel`** worklist. Both are gone from
this page, and neither removal is cosmetic:

- **Total Score and Exercise Risks are the instrument's numbers, and a coach
  acts on neither.** They are the right headline for a clinician holding the PDF
  — §21 is the decision that put them there — and for a coach they are two
  figures with no action attached.
- **The worklist is written for a clinician.** It ranks on the cohort-normed
  indicator and lists *the rules that fired*; its own subtitle says so. A coach
  asks a different question, and answering it with a clinical queue is what "too
  complicated" was pointing at.

`backend/tests/surfaceReach.test.js` refused the removal until the consequence
was **declared**: `GET /decisions` still permits `coach`, and now no coach page
renders it. That is the guard's whole purpose — the gap is allowed, the silence
is not — so the reason is written into its `reachWithoutSurface` map. The role
stays on the endpoint and stays scoped to its own sport, so a future coach
surface could render it unchanged.

### 124.2 Availability, and the line it must not cross

Three groups, in the order a coach needs them: **Hold back**, **Work with care**,
**Nothing flagged**.

**`isInjured` outranks the band, and that is the one ordering here that is
clinical rather than editorial.** A clinician who has written "injured" has made
a judgement about *this athlete*; a band is a comparison against peers and can be
green for somebody who is out. So an injured athlete appears under Hold whatever
their band says, and never in the available list. This required adding
`isInjured` to `/coach/readiness`, which did not carry it — `injuryNote`,
`injuryBy` and `injuryAt` stay behind medical (§43), because a coach needs to
know **that**, not why.

**THE THIRD GROUP IS THE DANGEROUS ONE AND IS NAMED FOR WHAT IS TRUE.** JC asked
for "which players can the coach use", and the honest version of that is not a
clearance. §33 governs: a screen that cannot predict injury cannot certify its
absence, which is why the green band reads *"No indicators flagged"* everywhere
in this product and never *"Safe"*. So the heading is **Nothing flagged**, the
sub-line is *"No indicators raised at their last screening"*, and the card closes
with the caveat in bold — *this is not a fitness-to-play decision*, a screening
*cannot rule injury out*, and *clearance comes from the medical team*. An
unscreened athlete is tagged on the row rather than in a footnote, because there
was nothing to flag rather than nothing flagged.

Writing "Available" would have turned a cohort comparison into a medical verdict
on the one screen whose reader schedules training. Three e2e checks hold the
line, including one that greps the group headings for *safe / cleared / fit to
play / good to go* — proven by renaming a group to "Safe to play" and watching it
report `found "Safe"`.

### 124.3 The squad as one body, and the number that was wrong

The coach had a muscle map for **one** athlete and nothing for the squad, in a
product whose entire vocabulary is body regions. The squad figure is now the same
`BodyMap` component fed the same aggregate the admin's Screening Analytics is
fed, through the same two utils — so the coach's squad map and the institution's
cannot draw different hotspots for one sport.

**Aggregated server-side, and that is a scoping decision as much as a
correctness one.** The page already receives every athlete's flags, so it could
have counted them itself — a second definition of "most-flagged muscle" (rules
8). The other obvious route, pointing the coach at
`/athletes/analytics/screening?sport=`, would hand a **sport-scoped role an
endpoint that takes the sport as a query parameter**, and a coach could read any
squad in the institute. `req.user.coachSport` is the only thing that decides
scope in `/coach/readiness`, and the client cannot reach past it.

**Extracting the counter found a defect in the existing number.**
`utils/muscleHotspots.js` counts **athletes**; the inline version it replaced in
`routes/athletes.js` counted **flag rows**, while the admin dashboard labels the
figure *"athletes flagged"* and renders it as `segments: [{ label: 'athletes' }]`.
A report carrying one muscle for left and right produces two rows, so an athlete
was counted twice under a label that said otherwise. Measured:

| | rows (before) | athletes (after) |
|---|---|---|
| Badminton · Piriformis, weak | 9 of 16 | **6** |
| Institute · Biceps Brachii, tight | 39 | 34 |
| Institute · Iliopsoas, tight | 39 | **36** |

The second pair is the one that matters: **the ranking changed.** Those two tied
at 39 rows, so the institute's top tension muscle — the admin headline, and the
sort of figure a squad focus gets built on — was decided by sort order. Counted
per athlete they separate and the answer is Iliopsoas. The team PDF's
`squadMuscleHotspots` had counted distinct athletes since it was written, so the
endpoint and the report had been disagreeing about one number with nothing to say
which was right. Ties now break on NAME so the order cannot drift between
requests.

**Sides are merged at squad level, deliberately.** "How many athletes have a
gluteus medius problem" is one athlete per athlete, not one per side. The side
stays load-bearing for an individual — it is why the individual report prints
`Gluteus medius L` — so the util answers the group question only and says so.

### 124.4 The compact answer

"What keeps coming up in this squad" is five rows: muscle, a plain-word kind
(*weak* / *tight*), a bar, and a count against a denominator. Three decisions in
that:

- **One list, not two.** The instrument distinguishes myodynamia deficiency from
  muscle tension and a clinician acts on the difference; a coach adjusts load
  either way. The kind is carried as a word rather than a column heading, so the
  distinction is still on screen without making the coach reconcile two rankings.
- **A count against a denominator.** "Iliopsoas" is not actionable; "9 of 14" is.
  An e2e check requires every row to match `\d+ of \d+`.
- **Muscles flagged on one athlete are dropped.** A ranked list long enough to
  include an n-of-1 invites a coach to act on noise.

**Measured:** the landing opens on "Who to hold back, and who can work" with
2 / 3 / 11 across the three groups, five hotspot rows led by `Iliopsoas tight
9 of 14`, and a squad map drawing 162 regions across 2 figures. 70 suites /
1099 tests, 28 / 479, mutate 107/107, e2e 124/124, contrast 0 findings, a11y
0 findings.

## 126. A chart that asks the reader to decode it has not finished (2026-10-06)

JC: *"the risks vs movement quality cluster chart, make it make more sense with
the colours and stuff, like have the entire explanation there."*

### 126.1 Two colour systems, neither explained

The scatter carried **two** independent colour channels and hinted at one:

- **Position** says which quadrant — low/high on each axis, split on cohort
  medians.
- **Hue** says the athlete's overall risk band.

A reader meeting a red dot in the low-risk corner had no way to learn that the
corner is the comparison and the hue is a separate, cohort-normed judgement that
includes the escalation rules. It reads as a contradiction and it is not one.

Worse, the quadrants were **four equal captions over an undifferentiated field**,
and the note underneath said *"Top-right is the reading to look for"* — asking the
reader in prose to do the work the graphic exists to do. That is the whole defect:
the chart knew which corner mattered and did not show it.

### 126.2 What changed

**The quadrants are drawn.** Four tinted zones sized from the median crosshair, so
a tint moves with the data exactly as the lines do — a fixed 50% split would drift
off the lines the moment a cohort was not symmetric. The tint tracks the **risk**
axis, because that is the axis a reader is deciding on, and it reuses the existing
`--risk-*-bg` tokens: **no new colour is introduced and the dots keep their band
hues unchanged.**

> **SUPERSEDED by §165 (2026-10-28):** the emphasised quadrant is now top-LEFT
> (`highlight={0}`). The mechanism below is unchanged; the choice of corner was
> wrong on real data.

**One quadrant is named as the one to act on** (`highlight={1}` — high risk, good
mover). Emphasis is opacity (0.55 against 0.25) plus an inset border, so the tint
still says "high risk" and the emphasis is a second channel on top of it rather
than a different hue. All four are tinted, not just that one: a single tinted
corner on a blank field reads as a highlight and leaves the reader unable to tell
whether the other three are *fine* or merely *unlabelled*.

**The dot colours get a key**, so the second colour system is explained at all.
The legend renders from `bandSegments`, which means it carries the band WORDS and
can never name a band by colour alone (SILENT_FAILURES 3i) — a new surface that
rule now has to hold on, and an e2e check holds it there.

**The explanation is on the chart.** Four paragraphs replacing one: what each axis
measures and in which direction better lies, why two scores from one report can
disagree, all four quadrants with swatches keyed to the plot's own tints, the
median caveat, and the note that a dot colour is a separate judgement from either
axis. All four quadrants, not only the interesting one — explaining the exception
and leaving the other three unnamed invites the reader to assume the rest is bad.

### 126.3 Two mistakes of mine, both caught by measurement

**`:nth-of-type` counts among siblings of the same ELEMENT TYPE.** The tints were
assigned that way first, and this plot is a bag of spans — two crosshairs, four
zones, four labels and one per athlete — so "the 1st span" is a crosshair and
three of the four rules matched nothing. Rendered, three zones came back the same
green while every class was present and correct. The modern selector for the
intent is `:nth-child(n of .scatter-zone)`; the component names the quadrant
instead. **This is why the e2e check reads the computed `backgroundColor` and not
the class list** — the classes were right and the colours were wrong.

**A fill token used as text, again.** `.scatter-quad--key` was
`color: var(--risk-high)`, and `verify:contrast` measured **4.44:1 in dark**
against 4.5. Red normally carries itself as text — 6.34 / 5.48, which is exactly
why §121 deliberately has **no** `--risk-high-ink` — but this label sits **on the
red-tinted zone** rather than on the card, and the wash underneath takes it below
the line. §121's third trap is "measure the token, not the hue you remember"; the
sibling trap is *measure it on the surface it actually sits on*. Fixed by dropping
the hue: the zone's opacity and border already carry the emphasis, so weight plus
`--text` is enough and is legible on every zone in both themes.

### 126.4 Ten e2e checks, and what each is for

The chart's content is now a claim, so it is asserted where a reader meets it:
four zones exist, **each with a different computed tint**, exactly one marked;
the legend has three entries naming bands clinically rather than by colour; the
axes' meaning, the why-they-disagree sentence, all four quadrant explanations, the
median caveat and the separate-judgement note are present.

**Measured:** 134 e2e checks (124 before), frontend 28 suites / 485, backend 70 /
1099, typecheck and lint clean, contrast 0 findings with the canary catching 130
styles, a11y 0 findings. Zone tints verified distinct in **both** themes
(light `rgb(254,249,231)` / `(253,236,234)` / `(232,245,234)` / `(232,240,250)`).

## 127. The radar inverted, and an INFO toggle that hides method but never caveats (2026-10-06)

JC proposed two things and asked to be argued with on both. One was adopted with a
correction, the other adopted with a boundary.

### 127.1 The radar: inverted, labelled, and it now says the answer in words

**JC's proposal:** make the norm a bright radarish green filled shape, draw the
athlete as lines, highlight the spokes over it, and add labels.

**Adopted:** the inversion, the highlight and the labels. The reference is now the
FILLED region and the athlete a LINE over it. Previously the athlete was a filled
gold polygon and the cutoff a thin dashed line *behind* it, so the thing being
judged was visually heavier than the thing judging it and a breach had to be read
by disentangling two overlapping outlines. Inverted, it is shape recognition: the
line leaves the field.

**The labels were the larger win and were not in the proposal.** `legend` was
`display: false`, `ticks` was `display: false`, and `max` was hard-coded to 30. The
chart had **no key, no scale, and no way to tell a breach of one point from a
breach of fifteen** — which is most of what "hard to understand" meant. All three
are fixed, and the ceiling is now derived from the data and the cutoff so a high
reading cannot be clipped at the rim and read as "exactly at threshold".

**And the per-spoke comparison is on the page, not in a tooltip.** The chart is a
shape; *"Lumbar/Pelvis 28 vs 20, +8"* is a sentence, and a clinician deciding who
to assess needs the sentence. It existed only inside a hover tooltip — unreachable
on a touch screen and absent from a screenshot pasted into a case note. Breaches
are listed worst-first with reading, cutoff and gap.

### 127.2 Two corrections to the proposal, both from this project's own history

**NOT GREEN.** A bright green field says *inside here you are fine* in one colour
with no words, which is the §33 reassurance failure — the green band in this
product reads "No indicators flagged" and deliberately never "Safe". It would also
be concretely wrong here: the boundary is the **Elevated** cutoff, so the entire
**Watch** band sits *inside* the region. An athlete who needs attention would be
sitting comfortably in the green. A neutral field gives the identical
shape-recognition benefit and asserts nothing. The reason is in the component
header and in the toggle's own copy, so the next person to reach for green reads
why before changing it.

**NOT THE NORM.** The proposal said "norm", and the boundary is
`highThresholdsFor(sport)` — a sport-tightened risk cut-off, not a cohort average.
That distinction is load-bearing: drawing the cohort MEAN and flagging everything
outside it would put about half the squad over the line **by construction**, which
is exactly the defect the below-mean escalation rule already had (it fired at
`z < 0`, flagged 27 of 58 seeded athletes, and 12 of 14 ambers rested on it alone
with one at z = −0.163; §32 moved it to −0.5 SD). Repeating it as a *picture* would
be harder to argue with than the number was. An e2e check asserts the toggle says
"not the cohort average" out loud.

### 127.3 The INFO toggle: method yes, caveats no

**JC's proposal:** hide all the dashboard explanations behind an INFO toggle.

**Refused as stated, and the underlying complaint accepted.** The pages had
genuinely become wordy — §126's scatter block alone is four paragraphs — so the
decluttering is fair. What cannot move is the half of the text that is a **caveat**.

The explanations here are not documentation. *"Not a fitness-to-play decision"*,
*"a mean is not the squad"*, *"never screened is counted apart"*, *"the lines are
medians, not fixed cut-offs"* — each prevents a specific misreading. Put those
behind a toggle and **the default state of the UI is the un-caveated reading**, and
the reader most likely to misread is the one least likely to press a button. That
is this project's defect class with an affordance added: §33 exists because green
must never read "Safe", and a §33 caveat behind a toggle *is* green reading "Safe"
until somebody clicks.

`components/ui/MethodNote.tsx` carries the rule:

| stays visible | goes behind the toggle |
|---|---|
| a caveat that changes how a number is READ | method and teaching |
| *"over the cutoff is a reason to examine, not a diagnosis"* | *"each spoke is one exercise-risk indicator… closer to the centre is better"* |
| *"medians, not fixed cut-offs"* | *"Total Score is the mean of the 25-cell subitem table"* |

**The test: would a reader draw a wrong conclusion without this sentence?** If yes
it is a caveat and it stays. If a reader who already knows the method loses
nothing, it belongs behind the toggle.

Two implementation notes worth keeping. The body is **unmounted** when closed, not
visually hidden: a hidden block is still a tab stop and still announced, which
would leave the page just as noisy for anyone not using a mouse. And the open state
is **not persisted** — a sticky open would quietly restore the wordiness this
exists to remove.

**The e2e checks changed shape rather than being deleted, and that is the
important part.** Two scatter checks asserted method text was on the page; they now
assert it is *collapsed*, **open the toggle, and assert it appears**. Hiding must
never become deleting, and from outside a collapsed panel reads identically to a
removed one. A third check asserts the caveats are *not* behind the toggle, which
is the design itself.

**Measured:** 143 e2e checks (134 before), frontend 28 suites / 485, backend 70 /
1099, typecheck and lint clean, contrast 0 findings, a11y 0 findings. Verified in a
browser: the breach card reads `Lumbar/Pelvis 28 vs 20 +8`, the toggle is
collapsed by default and `aria-expanded` flips on click.

## 128. The medical record reads identify → examine → decide (2026-10-06)

JC: *"the name hero and the status hero can be combined by just doing the colour
background and rating within the name hero... the work flow should be that after
viewing everything for the athlete's holomotion analysis only the medical staff
can complete a decision... convey as much information in the first glance as
possible by compacting the elements, like moving the risk indicator to the side of
the name hero since its explanation is now hidden."*

### 128.1 Three cards became one row

The pane opened with a **name hero** (avatar, name, IC, sport, events) and then a
**status hero** (band, indicator, reasons). Two headers saying overlapping things —
*who is this* and then *what band are they* — before any evidence appeared.

They are one card now. The band **tints the identity card** and the rating sits
inside it in `compact` form, and the radar moves **alongside** rather than below.
The radar could only move because §127 put its explanation behind a toggle and
freed that column; the compaction is the dividend of that change.

**The tint is a left edge plus a wash, never a full saturated fill.** A card
painted entirely in a band colour would put the name, the IC, the event chips and
two buttons each on a coloured ground — the §121 problem multiplied, every one of
them needing its own ink. The edge carries the signal, the wash carries the mood,
and the text keeps its own tokens. Verified: 0 contrast findings in both themes.

**An athlete with no band is NOT tinted.** `--none` resolves to the neutral border.
Never-screened and too-small-a-cohort are absences of information, and colouring
either would make it read as a finding — the same rule that keeps never-screened
out of the green tile on every other surface (§33).

The rating uses `compact`, not the hero form: the card is already headed by the
athlete's name, and a second large heading inside it would be the stacking problem
again one level down. `audience="staff"` stays explicit because
`app/pageWiring.test.ts` pins it — the prop DEFAULTS to staff, so an omission
reads as correct English addressed to the wrong person.

### 128.2 The decision now comes after the evidence

`ClinicianBandOverride` and `EscalationResponse` sat directly under the hero,
**above** the screening panel and the muscle map. The page offered a verdict before
showing what it was based on. Both now sit after the muscle map, which is the last
analysis card, so the reading order is **identify → examine → decide** and the
override remains the only control that moves an athlete between bands.

Measured on screen: muscle map at 2625px, clinical assessment at 3346px.

**The e2e check asserts GEOMETRY, not DOM order**, and that distinction matters
here: the hero row is a grid, so a card can be earlier in the markup and later on
screen. It is the on-screen order a clinician reads, so `getBoundingClientRect` is
what the check uses.

### 128.3 The loop this introduced, and why it looked like nothing

Moving the radar surfaced a defect from §127: `onReadout` was wired straight to
`setRadarRows`, and the effect reporting it was keyed on `values` — which arrives
as a **fresh array on every render**, because `riskRadarSeries(view.risks)` builds
one each time. Effect fires → parent setState → re-render → new array → effect
fires. An infinite loop.

**What it looked like from outside is the part worth remembering.** The route
answered **200 in 233ms** in the dev log, every suite passed, typecheck and lint
were clean — and the browser never finished loading, because `networkidle2` never
settled. A page that serves instantly and never settles is this failure's
signature, and nothing but a real browser would have shown it. It is the trap
CLAUDE.md already records for a router stub returning a fresh object each render,
reached from the other direction.

Fixed in `RiskRadar` rather than at the call site: the readout effect compares the
**serialised rows** against a ref and returns early when unchanged, so a re-render
for an unrelated reason emits nothing. Guarding at the call site with a `useMemo`
would have worked for this one caller and left the next one to rediscover it.

**Measured:** 147 e2e checks (143 before), frontend 28 suites / 485, backend 70 /
1099, typecheck and lint clean, contrast 0 findings, a11y 0 findings.

## 129. The count and the location become one gesture (2026-10-06)

The squad body map painted PRESENCE: `squadFlags` mapped the top muscles to
`{ muscle, side: 'B' }`, so a muscle carried by one athlete drew exactly like one
carried by nine. Reported as outstanding for several commits.

### 129.1 The fix that was proposed, and the cheaper one that was built

**Proposed:** encode prevalence as opacity — a `count / screened` intensity
channel through `aggregateBySlug` into the rendered path.

**Not built, and the reason is worth keeping.** Tracing it showed the magnitude was
never *missing from the page*: the coach's hotspot list already reads
`Iliopsoas tight 9 of 14` and the admin's ranked bars are labelled "athletes
flagged". It was missing from the FIGURE, sitting inches away in a list. Opacity
would have added a visual grammar a reader has to learn — and on a figure whose
caption already says "a muscle is lit if anyone in the squad was flagged for it",
which is honest — to re-encode a number printed alongside.

**Built instead:** the list and the figure answer each other. `BodyMap` has had
exactly this machinery since it was written — `FlagItem` lights a muscle when its
name is hovered, so "the two stay in step without either knowing about the other".
A squad figure has no side lists, so that mechanism had no external caller. It does
now: `highlightMuscles?: string[]`.

No new grammar, no new colour, and the count and the location are the same gesture.

### 129.2 Three decisions inside it

**Names, not slug keys.** A caller has muscle names and should not have to know how
the component partitions the licensed asset. Resolved through the same
`slugForMuscle` the flags go through, so the Middle → Lateral Deltoid alias works
here too and cannot drift from what the figure actually painted.

**An external highlight lights BOTH sides.** `muscleHotspots.js` merges sides on
purpose at group level — "how many athletes have a gluteus medius problem" is one
athlete per athlete, not one per side — so the figure must not imply a side the
count does not carry. An e2e check asserts `:L` and `:R` both light.

**The figure's own hover wins.** `figureKeys = activeKeys.length ? activeKeys :
externalKeys`. A pointer on the figure is the more specific gesture, and merging
the two would leave a stale external highlight lit under the cursor.

**The row is a `<button>`.** It drives something, so it has to be reachable without
a pointer — the same contract `FlagItem` already has. The grid moved from the `<li>`
onto the button, and the accessible name says what pressing it does rather than
repeating the row's own text.

### 129.3 The check that lied twice before it worked

Both failures are the same shape and worth recording, because either would have
left a dead link behind a green tick.

1. **A synthetic `MouseEvent('mouseenter')` lights nothing.** React delegates
   mouseover, so dispatching that event bypasses the handler entirely. The first
   probe reported `active: 0` against a link that works, and had the check been
   written as "does nothing break" it would have passed over a feature that did
   nothing. `page.hover()` is the real gesture; the e2e drives the **keyboard**
   path instead, which also proves the row is reachable without a pointer.
2. **`.focus()` returns before React re-renders.** The check focused the row and
   read `.is-active` inside the *same* `page.evaluate`, so it read a render too
   early and reported "nothing lit". The standalone probe had passed only because
   it happened to sleep between the two steps. Focus and read are now separate
   steps with a settle between them.

A third check asserts **nothing is lit at rest** — without it, a figure that lit
everything permanently would satisfy the other two.

**Measured:** 150 e2e checks (147 before), frontend 28 suites / 485, backend 70 /
1099, typecheck and lint clean, contrast 0 findings, a11y 0 findings. Verified by
pointer and by keyboard: focusing `Iliopsoas tight 9 of 14` lights `Iliopsoas:L`
and `Iliopsoas:R`.

## 130. One definition of "a squad aggregate as a body figure" (2026-10-06)

Optimisation pass over what §124–§129 added.

The admin's Screening Analytics and the coach's squad view feed the **same**
`BodyMap` from the **same** server-side aggregate, and each reshaped it with its
own pair of `useMemo`s — identical logic, two copies, written five weeks apart
(the coach's arrived with §124). That is the drift this codebase keeps paying
for: not the duplication itself, but that one copy can be "simplified" and the
two figures then disagree about one squad with nothing to say which is right
(SILENT_FAILURES "rules" 8).

`lib/squadFigure.ts` holds both transforms now. Net 19 lines out of the two pages.

**Pure functions rather than a hook, deliberately.** Each caller keeps its own
`useMemo` and its own dependency array — the admin's input is `cohort`, the
coach's is `data.squad`, and a hook would have to take both or guess. What is
shared is the TRANSFORM, which is the part that could drift.

Two decisions move with it and are stated once instead of twice: **side `'B'` on
every entry** is the merged-count decision from `utils/muscleHotspots.js` (the
count carries no side, so the figure must not invent one), and **a null matrix
returns null** rather than an empty object, which is what makes the ROM/Stability
mode *absent* rather than drawn from no readings — an unknown value stays unknown
(§54).

### 130.1 A note on verification, because the number moved

The local e2e run is currently flaky on the **signed-out-redirect** checks:
150/150, then 149, then 145 across three runs **with no code change between
them**. The dev server has been recompiling and serving concurrent browser
sessions throughout this session, and `E2E_SETTLE` defaults to 1200ms.

The auth boundary itself was verified **directly**, in a clean browser context:
`/admin/dashboard` and `/medical/dashboard` both land on `/` when signed out. So
the property is sound and the variance is the harness — which is worth writing
down rather than leaving a reader to find three different totals in three commit
messages. If it recurs on a quiet machine the fix is a longer settle for those
checks, or running them before the suite warms the server.

This is the §121.8 rule pointed at the harness instead of the product: a run that
cannot be trusted to measure must not be quoted as if it had.

### 130.2 Outstanding

`lib/squadFigure.ts` has **no unit test of its own**. Both transforms are
exercised through the two dashboards and §129's e2e checks, but a pure function
extracted for the explicit purpose of not drifting should pin its own contract —
side `'B'`, and null-for-null. Flagged rather than skipped silently.

## 131. The explanations move to the header, and the pages gain a heading level (2026-10-06)

JC: *"Upgrade the overall looks of the website, hide any description within an
info toggle hover and optimize the code and document the changes and the rules
to be followed."*

Three asks that turned out to be one. The pages did not look flat because the
palette was wrong — they looked flat because **every card carried two to four
paragraphs of explanation set at the same size and weight as its data**, and
because `.card-title` was 8% larger than the body text beneath it. Removing the
prose and giving headings a step of their own are the same change seen from two
sides.

### 131.1 What was actually there

Measured before touching anything: **88** `.card-sub` blocks, **13**
`.chart-note` paragraphs and two `MethodNote` disclosures across the app, most of
them several sentences. `/coach/dashboard` was 4,474px of page; `/admin/dashboard`
5,466px.

### 131.2 The rule: page prose splits THREE ways, not two

§127 split it two ways — caveat stays, method hides — on two cards. Applying that
to all 26 pages immediately exposed a third class it had no name for, and
conflating the three is what makes a tooltip pass look either useless or
dangerous.

| | stays on the card | what it is | test |
|---|---|---|---|
| **LABEL** | yes | units, sort order, what a row is. One clause. | without it the card is **unlabelled**, and a tooltip cannot label |
| **CAVEAT** | yes | changes how a number is **read** | would a reader draw a **wrong conclusion** without this sentence? |
| **METHOD** | **no** | how it is built, why, what it refuses to say | does a reader who already knows the instrument lose anything? |

The split is what lets this be applied everywhere rather than to the two cards it
started on: **nearly all the LENGTH was method, and nearly all the SAFETY was in
one-clause caveats drowning inside it.** Hiding the method is what makes the
caveats visible for the first time.

"Hide **any** description" taken literally is the one change this project cannot
ship. §33 exists because green must never read "Safe"; a §33 caveat behind a
toggle **is** green reading "Safe" until somebody clicks, and the reader most
likely to misread is the reader least likely to press a button. So the deviation
is stated rather than quietly taken: every method paragraph moved, and thirteen
caveat phrases are **pinned to the visible part of the page** by
`InfoTip.test.tsx` — see 131.7.

Worked example, the coach's roster legend. The four column *definitions* moved
into a tip. The dead band's **provenance** did not go with them: "steady within
±2" is a different claim depending on whether the 2 was measured from repeat
screenings or is `reliability.js`'s documented fallback, and a reader who never
opens the tip still has to know which. That one line stayed, reworded, on the card.

### 131.3 `InfoTip`: hover, and also the two gestures that make it exist

JC asked for hover. Hover **alone** would put the explanation out of reach on
every touch screen and from the keyboard — on a tablet at the side of a court it
would simply not exist. It opens on **hover, focus and click**; the third pins it,
which is both the touch path and what lets a reader move the pointer away
mid-sentence.

WCAG 1.4.13 (Content on Hover or Focus) names three obligations, each a line of
code:

- **Dismissible** — Escape, without moving the pointer.
- **Hoverable** — the panel is a **DOM child** of the hover target, so moving onto
  it never fires `pointerleave`. The usual answer is a detached panel plus a grace
  timer; a timer is a race, and a race is lost on a slow render. A `::before`
  bridge covers the 8px gap.
- **Persistent** — it closes on leave, blur, Escape or an outside click. Never on
  a timer.

`pointerenter` is gated to `pointerType === 'mouse'`: a tap fires it too, and the
click that follows would toggle shut a panel the tap had just opened.

### 131.4 `CardHead`, and why a component rather than a CSS fix

The header shape was hand-written at 88 sites and had already drifted — some wrap
the title block in a `<div>` and some do not, which changes whether
`space-between` has two children to separate or one. The alignment alone could
have been fixed with `.card-header > :first-child { flex: 1 }`.

What CSS cannot do is make the info slot **impossible to put in the wrong place**,
and the placement is the whole design: the tip belongs beside the title, never in
the body where it competes with the data and never below it, which is a block
disclosure again. `h2` is not configurable for the same reason — card titles are
`<h2>` app-wide, `verify:a11y` fails on an `h1 → h3` jump, and a `level` prop
would be an invitation.

### 131.5 The visual upgrade, and the one measurement behind it

**An eighth type step.** Every step in the scale is a ratio of 1.086–1.111 on the
one below it except `lg → xl`, which is **1.316** — and that hole is exactly where
a card heading wants to sit. `.card-title` was `--fs-lg` (0.95rem) against
`--fs-md` (0.875rem) body: a difference of **8%**, so twelve stacked cards had no
heading level a reader could see. Both alternatives were wrong — `lg` keeps the
flatness, and `--fs-xl` is the **topbar's** size, so every card title would
compete with the page title. `--fs-hd: 1.0625rem` is a 1.118 step and the only
size on the page between body and topbar.

**Card padding `--sp-lg → --sp-xl`.** At 18px a full-width card put a 1,400px
table 18px from its own edge, which reads as a table that overflowed its box
rather than one placed in it. Narrow viewports keep 18px, where 24px a side of a
390px screen is 12% of it.

**The band tiles carry their band.** `/medical/sport-assessment`'s headline card
drew four identical grey rectangles with a coloured number inside, so the one
figure that matters had to be found by reading. They now take their own
`--risk-*-bg` plus a 3px cap of the full-strength hue — the same two-part
treatment as the alert boxes, so nothing new has to be learnt.

**The cap is painted per band rather than with `currentColor`,** and that is the
§120 trap avoided rather than sprung: a `color` on the tile would be **inherited**
by any child that does not set its own, and a label inheriting a fill-strength hue
is a fill token used as text. Only `background` and `border-color` are bound.
`verify:contrast` is 0 findings over 7,924 elements across 48 page-visits, and the
`--canary` run caught 131 styles / 3,323 instances, so the sweep can still see.

### 131.6 Two defects found, both by checks that did not exist yesterday

**Escape could reopen the panel it had just closed.** The handler cleared the
three inputs and returned focus to the button. From the **keyboard** path the
button already held focus, so the re-focus was a no-op and Escape looked perfect.
From the **hover** path the same line moved focus *to* the button, fired
`onFocus`, and reopened it — "dismissible" satisfied in the one case that gets
tested and broken in the one a mouse user meets. Found by the jsdom suite on its
first run, where a click focuses nothing and the bug shows up immediately.

Fixed with an explicit `escaped` state (`open = !escaped && (pinned || hover ||
focus)`), because clearing the inputs **cannot** work while the pointer is still
on the button — the next render puts them straight back. A fresh gesture revives
it: dismissed is not disabled.

The registry then made the same point about the test. The mutation reverting
`open` to a bare `pinned || hover || focus` **SURVIVED**, because the jsdom Escape
case clicked first — and a click in jsdom focuses nothing, so all three inputs
were already false and clearing them was enough. A real reader never does that:
they hover or they Tab, and the opener is still live when they press Escape. The
case was rewritten to open by **focus**, and all four entries are caught.

**The e2e suite had never used a real pointer gesture.** `page.hover()` and
`page.click()` both failed against a feature that worked, because `visit()` seeds
a token but not the what's-new acknowledgement, so `.modal-backdrop` covers the
document. Every other section clicks through `page.evaluate(el.click())`, which
is programmatic and goes straight to the handler — so the overlay had never
mattered. §4l dismisses the notice the way a person does, and then asserts that
**nothing is covering the button** before the pointer checks run, so the next
person meets a named cause instead of six mystifying failures.

### 131.7 What is guarded, and what is honestly not

`InfoTip.test.tsx` (jsdom, 24 cases) covers the logic half and pins the split:
thirteen caveat phrases must appear in each page's source **with every
`<InfoTip>` block and every comment removed**. Comments are stripped first and
that is not tidiness — ~13 guards in this repo read source as text, twice a
comment has satisfied the assertion (§118), and several of these caveats have a
comment beside them saying "CAVEAT, so it stays on the card". Two **positive
controls** prove both strippers bite, because a stripper that matched nothing
would report all thirteen present while measuring nothing at all.

The **pointer** half is not assertable in jsdom at all — no layout, no real
pointer, `elementFromPoint` returns null — and is covered by e2e §4l in real
Chrome, which also checks the panel is not clipped by its card and stays inside
the viewport. Stated here rather than left as a gap somebody later assumes is
covered.

Four mutation entries (111 total, from 107).

### 131.8 The e2e flake, named at last

§130.1 recorded the signed-out-redirect checks coming back 150, then 149, then 145
with no code change, and wrote it off as "harness variance". That was too
generous — it reproduced in a clean browser context, 4/5 on `/admin/dashboard`.

**Measured properly this time.** Polling path and painted content from
`domcontentloaded`: the bounce lands at **631–673ms over six clean contexts, with
nothing private painted in the meantime**, six times out of six. The boundary is
sound; what was wrong is that the check **sampled** the URL once, `SETTLE_MS`
after `networkidle2`, and whichever route the dev server happened to compile cold
during a run was still booting at that instant. It now **waits** for the bounce
with an 8s ceiling and asserts exactly as before. A redirect that is merely late
and one that never comes are the same single sample — which is why the first
answer was a shrug.

### 131.9 Optimisation

`MethodNote` is **deleted**, not left beside its replacement — one definition of
"an explanation behind a control", or the two drift and nobody can say which a
given card uses. Its CSS went with it.

`CardHead` replaces the hand-written header at every site this touched; the
remaining ones are migrated as they are edited rather than in one sweep, which
would be a large diff across files nothing else in this change touches.

**Measured:** 169 e2e checks (150 before), frontend 29 suites / 509 (28 / 485),
backend 70 / 1099, 111 mutations all caught, typecheck and lint clean, contrast 0
findings over 48 page-visits with the canary catching 131 styles, a11y 0 findings
over 12,225 elements.

## 132. Nothing was measuring layout, and two pages had been scrolling sideways (2026-10-06)

A health check before deploying §131. Everything green — 169 e2e, 111 mutations,
contrast 0/7924, a11y 0/12225, `audit:access` clean with all 66 endpoints
refusing an anonymous caller, `verify:claims` 10/10, `verify:reports` 25/25 local
**and** 25/25 hosted. Then a throwaway probe written to check one suspicion found
two defects that had been shipping.

### 132.1 The gap, named

| check | what it reads | width |
|---|---|---|
| `verify:contrast` | computed colours | one |
| `verify:a11y` | roles, names, heading order | one |
| `npm run e2e` | behaviour | one |
| `verify:csp` | the policy, real Chrome | one |

**Nothing measured geometry, and nothing measured anything but a desktop.** A
table that takes the whole page sideways on a phone is invisible to every check
in that table and renders perfectly in a screenshot — which is how it survives.

### 132.2 What it found

At 390px:

- `/admin/activity` — the page scrolled sideways (394 > 390), because
  `.cohort-profile-table` overflowed its card by 18px.
- `/medical/sport-assessment` — **546px of content in a 390px viewport**, from two
  `.sport-table`s overflowing by 52px and 170px.

Both **pre-existing**, and the reasoning that establishes that is worth keeping
rather than the conclusion: §131 raised `.card` padding from `--sp-lg` to
`--sp-xl`, which is the obvious suspect — but it did so behind
`@media (max-width: 720px) { .card { padding: var(--sp-lg) } }`, so at 390px the
padding is **byte-identical before and after**. The cause is that those three
tables were never wrapped in `.table-wrap`.

CLAUDE.md has carried the rule the whole time — *wide content scrolls inside its
own container; the page body never does* — and `.main-area { min-width: 0 }`
exists in `globals.css` with a comment about this exact class of bug. The rule
was written down and unenforced.

### 132.3 Why there was nothing to copy

`CompareAthletes.tsx` renders the **same** `.cohort-profile-table` and scrolled
correctly — through a private `style={{ overflowX: 'auto' }}`. So the one call
site that got it right did so in a way that had no name to search for: a reader
grepping `table-wrap` finds nothing, and a reader copying the component copies an
inline style. It now uses `.table-wrap` like everything else, which is the
smaller half of the fix and the half that stops it recurring.

### 132.4 `npm run verify:layout`

The probe became a script, because a check that found two real defects on its
first run should not be deleted after one use. 24 pages × 3 widths (1440 / 1024 /
390 — the far side of both `@media` breakpoints), serial, ~6 minutes.

It reports four things, each a fault rather than a preference:

- **the body scrolls sideways** — the symptom;
- **content escapes its card** — the cause, reported beside it so the finding
  names its own fix. `.card` clips nothing, so an over-wide table draws across
  whatever is next to it;
- **a title's inline children touch** — `.card-title` is a flex container since
  §131, and flex gives its items no gap *and* collapses the whitespace between
  them, so a title written `Athletes <span>3</span>` would render `Athletes3`.
  There are none today; asserted rather than assumed;
- **an info tip is unreachable** — zero width, or outside the viewport.

**Built on `scripts/lib/sweep.js` rather than beside it.** The harness gained one
option, `viewports`, which multiplies with `themes`. The alternative was a third
copy of login, the session seed, the per-visit browser context and the unmeasured
bookkeeping — the duplication that file was extracted to end, and the one that
had already bitten when the what's-new acknowledgement had to be written into two
sweeps.

**It has a `--canary`, and the verdict is inverted.** One card child is forced to
150vw on every page, which must produce both an overflow and a sideways scroll; a
canary run that comes back clean **fails**. The width is in `vw` so it overflows
at 390px exactly as at 1440px, and the stylesheet is proven to have attached **by
effect** — measuring an element's real width — not by searching `cssText`, which
Chrome normalises (§121.8's trap).

**Not in CI**, for the same reason as `verify:contrast`: it needs five live
logins and a seeded database, and against an empty one it would report a
confident zero about pages that drew nothing.

### 132.5 One thing this does not do

It measures **overflow**, not **ugliness**. A page can stay inside the viewport
and still be unreadable at 390px — a six-column table squeezed to 40px per column
passes every assertion here. Stated so the next reader does not take a green run
as "the responsive layout is good"; it means "nothing escapes its box".

### 132.6 And then it found one of mine, two hours old

Writing the check above raised a question it could not answer: `verify:layout`
measures a page **at rest**, and an `InfoTip` panel only exists while open. The
panel is `min(320px, 100vw - 48px)`. At 390px that is 320px of panel on a 390px
screen.

Measured, on `/medical/sport-assessment`: **five of the six tips opened outside
the viewport**, and one of them dragged the whole page sideways with it.

```
390px  tip 0 "Why counts and not percentages"   -43 .. 277   in 390
       tip 3 "Why a count rather than the mean"  163 .. 483   in 390  ← page scrolled
       tip 4 "What is in this table"             -38 .. 282   in 390
       tip 5 "How this list is ordered"          -52 .. 268   in 390
1024px 0 off-screen        1440px 0 off-screen
```

**The mechanism was my own cleverness.** §131 placed the panel by *choosing an
edge*: left-aligned, flipping to right-aligned when the button sat past the
middle of the viewport. On a desktop that is always right. On a phone it is
wrong in **both** directions at once — a button at x=163 is in the left half, so
no flip, and 163 + 320 = 483 runs off the right; a button past the middle flips
and the panel's left edge lands at −43. An edge is a guess about where there is
room.

Replaced with a measurement: the panel is **clamped** to the viewport with an 8px
margin, from the host's rect so the shift can never feed back into its own input,
in a `useLayoutEffect` so the correction lands before paint rather than as a
visible jump. `clientWidth`, not `innerWidth` — the latter includes the
scrollbar, which is not space the panel may use. The left/right modifier class is
gone; there is no edge to choose.

**Why the existing checks all passed.** `npm run e2e` has an explicit *"the panel
stays inside the viewport"* assertion and it was green — at the suite's 1500px
viewport, with 1180px to spare. The check was right; its width was the whole
question. §4l now re-measures every tip on the page at **390px** after the
pointer, keyboard and tap paths, and asserts separately that opening one does not
push the page sideways.

**It is registered as a `skip`, not a mutation.** jsdom computes no layout —
`getBoundingClientRect()` returns zeroes — so no unit test can see this and the
registry would report a vacuous pass. `scripts/mutation-check.js` gained a `skip`
field: the entry is listed, reported on every run as *"this runner cannot
exercise"*, excluded from the total and never counted as caught, with the check
that **does** cover it named. Leaving it out instead was the alternative, and
§123 is the entry about a guard that retired itself silently while the registry
kept counting it — an absent guard looks exactly like one nobody wrote.

**The order is the lesson.** The bug was two hours old and had passed a jsdom
suite, an e2e section written specifically for it, a contrast sweep, an a11y
sweep and a review. What found it was asking one question nothing else asked —
*what does this look like on a phone* — which is the same question that had just
turned up two defects that had been shipping for weeks.

### 132.7 The 390px check lied twice before it worked, in two different ways

Both are recorded because both produced a confident wrong answer about a feature
that was fine, and neither is specific to this check.

**1. The what's-new backdrop.** `page.hover()` and `page.click()` failed against a
working tip. `visit()` seeds a token but not the notice acknowledgement, so
`.modal-backdrop` covers the document. Every other section in the suite clicks
through `page.evaluate(el.click())`, which is programmatic and goes straight to
the handler — **so across 171 checks no real pointer had ever been used, and the
overlay had never mattered.** §4l dismisses the notice the way a person does, then
asserts nothing is covering the button before measuring, so the next reader meets
a named cause instead of six mystifying failures.

**2. Removing a node React owns is not a way to close a panel.** The first 390px
check ran the whole loop inside one `page.evaluate`, removing each panel from the
DOM before opening the next. React's state still said the previous tip was
pinned, its node was gone, and reconciliation broke — **five of six reported "did
not open" against a feature that works**, immediately after the same five had been
genuinely broken for a different reason. That is the dangerous version: a real
bug had just been fixed, and the check went red in a way that looked exactly like
the fix not working.

It now takes element handles and drives one tip at a time with a real click and a
real Escape. The general rule, which is the part worth keeping: **a check may
drive the UI, but it may not edit the UI's own tree.** The moment it does, it is
measuring a DOM nothing in the app would ever produce.

## 133. The privacy check that had been red since a merge (2026-10-06)

Continuing the health check of §132. `npm run verify:fixture` — which is **in
CI** — reports:

```
name absent from payload                              ✓
name was nonetheless read     true      true          ✓
name nowhere in payload       none      qelvorin thrayspindle   ✗ FAIL
  26/27 fields match
```

The failing row is the **privacy** assertion, and its own comment calls it *"the
one assertion here that must never cry wolf"*.

### 133.1 It was crying wolf

The leak is `readName`, and the product is behaving exactly as designed.

The HoloMotion text layer hands the athlete's name over in plain text. Since
§121 the extractor carries it out in **one** field so `routes/upload.js` can
resolve it to a roster id and offer `suggestedAthleteId` — and the route
**deletes it before responding**. Traced every caller: `routes/upload.js` is the
only one in the product, and it strips it. The name does not reach the browser,
the database or the vision provider.

So the check was asserting at the wrong boundary. The contract was never "the
extractor must not know the name" — it **cannot** avoid knowing it. It is "the
name must not leave the server", and that is a property of the route.

### 133.2 How a check and the thing it checks came apart

Not a timeline — a **merge**, and the dates actively mislead:

| | |
|---|---|
| `6c42a36` 2026-09-29 | adds `readName`, on `demo/upload-b` |
| `3a1f767` / `821295e` 2026-09-30 | writes the fixture check, on `feat/text-layer-extraction`, where it **passed** |
| `cb327d4` 2026-09-30 | merges the two |

Each branch was internally consistent. Neither commit is wrong. The merge
produced a combination neither author had run, and `verify:fixture` has been
failing on the deploy branch ever since.

**`git log --date` reads this backwards.** By date, `readName` came first and the
check was born broken; by ancestry it did not, and `git merge-base --is-ancestor`
is what says so. Worth remembering before concluding anybody shipped a red check.

### 133.3 The gate that does not gate

CI runs on pushes to `feat/mysql-migration`, which is also the branch **Vercel
deploys from**. So this failing check has been visible on the production branch
and deployed over, repeatedly — because Vercel's git integration builds on push
and does not wait on GitHub Actions.

Stated rather than fixed: making the deploy wait on a green CI run is a change to
how this project ships, and that is JC's call, not a side effect of a bug hunt.

### 133.4 Fixed by making it stronger, not by relaxing it

The obvious repair — exempt `readName` from the scan — would have reduced the
assertion to "the extractor returns a field we decided to ignore". Instead the
one check became three, each measuring something the old one did not:

1. **the extractor really did read the name.** Without this, the roster match is
   dead and the two assertions below are vacuous — they would pass on an
   extractor that read nothing at all.
2. **`readName` is the ONLY carrier.** Strip that one field and the name must be
   gone from *everything* else. A future change that also put it in `summaryText`
   or `raw` would have passed the old check whenever it kept `readName`; it fails
   this one outright.
3. **the route still performs the delete.** Read from `routes/upload.js` with
   comments stripped first — the line directly above the delete *is a comment
   about the delete*, so a raw-text search passes whether or not the code is
   there. §118, live in the file being checked.

`29/29`, and the `--canary` still catches a corrupted value.

### 133.5 Made standing, in the place that can hold it

`verify:fixture` is a script, not jest, so it cannot be registered in
`scripts/mutation-check.js` — the proof that the delete is load-bearing could be
made once by hand and no more. Five cases were added to
`tests/athleteDisclosure.test.js`, which already reads route source for exactly
this kind of disclosure wiring, and one mutation registered against them.

The mutation turns the delete into a **comment** rather than removing it, which
is the harder case for a source-text guard and the one that proves the comment
stripper does real work. Measured: caught.

Two of the five assert the **other** direction — that the extractor still returns
the name and the route still computes `suggestedAthleteId`. A "fix" that stopped
the extractor reading it would satisfy every privacy assertion here while
silently killing the roster suggestion, which is §123's lesson about a guard
whose subject quietly disappears.

One more pins that the name never reaches `logger.*`: `context` is not in
`logger.js`'s FORBIDDEN_KEY list (§91.1), so anything put there is written to a
log viewer outside ISN.

## 134. A caveat nobody reads is not a caveat (2026-10-06)

JC: *"Make all of the dashboards more compact and easy to understand, hide all
them AI ish sentences."*

§131 moved **method** behind an info tip and left **caveats** on the card. That was
the right split and it did not go far enough, because it treated a caveat's
*presence* as the property to protect. Measured afterwards, the caveats were still
three- and four-sentence paragraphs — and a paragraph in the hedging,
em-dash-strung register the complaint names is skipped, which makes its presence
worth nothing.

### 134.1 What was actually on screen

Rendered text, not source — the only version that matters when the complaint is
"too wordy". Longest block per page:

| page | words | longest block |
|---|---|---|
| `/admin/dashboard` | 1,324 | **321 chars** — "The lines are this cohort's medians…" |
| `/coach/dashboard` | 1,096 | **312** — "This is not a fitness-to-play decision. It reports what…" |
| `/medical/dashboard` | 955 | **251** — "This compares readings, not readiness. Two athletes in the same band…" |
| `/athlete/dashboard` | 690 | **287** — "Symmetry is HoloMotion's 0–100 score per region…" |

### 134.2 The rule, sharpened

**A caveat earns its place by being read.** The test is no longer "is the sentence
there" but "would a tired reader take it in" — and the answer for four sentences
of hedged prose is no.

So the safety property stays and the register goes:

| was | now |
|---|---|
| "This is not a fitness-to-play decision. It reports what the last HoloMotion screening flagged, and whether a clinician has declared the athlete injured. A screening cannot rule injury out, so 'nothing flagged' means no indicator was raised — not that an athlete is cleared. Clearance comes from the medical team." | **"Not a fitness-to-play decision. Clearance comes from the medical team."** |
| "An average is not an athlete — use this to decide where to look, then open the individual." | **"A squad average, not any one athlete."** |
| "This compares readings, not readiness. Two athletes in the same band are not interchangeable, and a better score here does not mean a lower chance of injury — the screening cannot support that. Use it to decide who to look at first, not who to select." | **"Readings, not readiness. Who to look at first, not who to select."** |
| "This orders who is worth a clinician's time. It does not predict injury, and the reasons below are the rules that fired — not a diagnosis." | **"Rules that fired, not a diagnosis."** |
| "Trend treats a move of ±2 or less as steady — an assumed threshold; there are too few repeat screenings to measure one." | **"Steady = within ±2 (assumed)"** |

Everything cut is **in the tip**, not deleted. The reasoning a clinician wants
once is still a hover away; what stayed is the clause that stops a wrong reading.

**This is not "shorter is better".** The four quadrant labels on the scatter kept
their names and lost their essays; the coaching prescriptions ("Trim plyometric
and hard-landing volume this microcycle…", 162 chars) were left **untouched**,
because they are the content, not commentary on it.

### 134.3 Compaction, and what it was not

Word counts fell 8–17% per page but **heights barely moved** — the prose was never
the height. The admin dashboard was 14 full-width cards in one column on a 1440px
screen. Pairing the two that describe the same 25-cell subitem table (the matrix
and the left/right gap inside it), and the two on Sport Assessment that ask "who
is above a line" from the indicator and the athlete side, did what the editing
could not:

| page | before | after |
|---|---|---|
| `/medical/sport-assessment` | 2,102px | **1,867px** (−11%) |
| `/admin/dashboard` | 5,518px | **4,991px** (−10%) |

**The optimisation fell out of it.** Writing the fourth responsive pair showed the
pattern had been hand-written as an inline style four times with three different
minimums — 340, 440, 460 — none of them chosen so much as typed. `.card-row` and
`.card-row--wide` now hold it, so "when does this stack?" has one answer per named
size instead of four. `auto-fit`/`minmax` rather than a two-column grid plus a
breakpoint: the row collapses when the width runs out and cannot disagree with an
`@media` rule, because there isn't one. `align-items: start`, or a short card
stretches to match a tall neighbour and draws a box of empty space.

### 134.4 Three pins moved, deliberately

`InfoTip.test.tsx` pins caveat phrases to the visible part of each page, and
rewording two of them turned it red — which is the guard working, not an
obstacle. Both were updated with the property restated in the same line, and the
e2e assertion that quoted one followed.

The third is worth more than the other two. The dead-band check asserted
`/assumed threshold/`, which the rewrite dropped; the honest repair is not to
match the new sentence but to pin **both branches**:

```js
const at = visible.search(/deadBandDerived\s*\?\s*'/);
expect(visible.slice(at, at + 200)).toMatch(/measured/);
expect(visible.slice(at, at + 200)).toMatch(/assumed/);
```

Asserting only the flag would pass against a page printing "measured"
unconditionally — the exact wrong answer it guards, since *steady within ±2* means
a different thing depending on which is true. And the anchor is the **ternary**,
not the first mention: `indexOf('deadBandDerived')` finds the type declaration at
the top of the file, where neither word appears. Found by the assertion failing
against 200 characters of a Props interface.

### 134.5 Three checks fired, and two of them were right to

Running the suite after the editing pass returned **168/171**, and every failure
was worth having.

**Two were the safety guards stopping an over-cut.** Shortening is a judgement,
and on two cards the judgement was wrong:

| check | what I had moved into the tip | why it has to stay |
|---|---|---|
| `coach: says plainly it is not a clearance` | *"a screening cannot rule injury out"* | that clause **is** §33. Without it "Not a fitness-to-play decision" reads as a procedural disclaimer rather than a statement about what a screening can know |
| `medical: says plainly it does not predict injury` | *"It does not predict injury"* | the one claim the worklist exists never to make |

Both restored. The coach line is 103 characters against the original 312, so the
compression survived — what did not survive was my first guess at which clause
carried the weight. **That is the value of pinning a property rather than a
word count:** the guard did not argue about length, it argued about meaning, and
it was right both times.

### 134.6 And one was a bug this very commit had just documented

`infotip: opening one on a phone does not push the page sideways` — a fault
**introduced minutes earlier**, by the pairing described in §134.3.

`minmax(460px, 1fr)` sets a *minimum* track of 460px. Inside a 390px phone that
is wider than the screen, so the new `.card-row--wide` forced a 460px column and
pushed the page sideways. The fix is one function:

```css
grid-template-columns: repeat(auto-fit, minmax(min(460px, 100%), 1fr));
```

`min()` lets the track shrink to the container once there is no room for the
preference, which is what `auto-fit` is usually assumed to do on its own and does
not.

Three things make this worth writing down rather than quietly fixing:

1. **It is §132's fault class, reintroduced by the commit that documented it.**
   Knowing about a trap is not the same as not falling into it — the same note
   §117 makes about reasoning from the working tree.
2. **The one-definition change is what made it a one-line fix.** Had the pair
   still been four inline styles, this would have been four edits and the odds of
   missing one are the reason §134.3 did the unification at all.
3. **It was caught by a check written for something else.** §4l's 390px block
   exists because of the info-tip clamp (§132.6); it found a grid bug in a card
   layout. A check that measures a *property of the page* rather than a property
   of one component keeps paying out.

## 135. Three colour systems, and the one number drawn three ways (2026-10-06)

JC: *"Make the colour usage among the dashboards make sense."*

Audited by measuring what a reader **sees** — computed `background` and `color`
on every visible element of all five dashboards, resolved back to the token that
produced it — rather than by reading the token list. A token is a promise until
something resolves it, and the question was what each colour *means*, which only
the rendered page can answer.

### 135.1 The system, stated

| system | job | tokens |
|---|---|---|
| **Band** | the cohort verdict — a clinical state | `--risk-low` / `--risk-moderate` / `--risk-high` |
| **Tier** | HoloMotion's own 0–100 quality, four steps | `TIER_COLOR` |
| **Series** | *how much of a thing*, no state implied | `--series-1…4` |

The rule has been written at the top of the `--series-*` block since §120:
**status hues mean a clinical state and must never stand in as a chart's series
colour.** It was added after the admin dashboard drew a healthy 76/100 in the
same amber the app uses for "needs attention".

### 135.2 It had been broken three times, by three surfaces drawing one number

"How many athletes are flagged for this muscle" is **one aggregate with three
readers** — the admin's ranked bars, the coach's hotspot list, and Sport
Assessment's flag list. Measured:

| surface | bar fill |
|---|---|
| `/admin/dashboard` | `--series-2` ✓ |
| `/coach/dashboard` | `--risk-moderate` ✗ |
| `/medical/sport-assessment` | `--risk-moderate` ✗ |

So a muscle flagged on **2 of 14** athletes and one flagged on **9 of 14** were
both painted the amber that means *needs attention* — on pages where a band
means exactly that, a few hundred pixels away. All three now use `--series-2`.

**And the coach's weak/tight chips encoded two opposite findings as a severity
scale** — `--risk-moderate-ink` for weak, `--risk-undertrained` for tight. This
is the *same fault* the admin dashboard fixed, and the comment above its two
lists already records the resolution: *"the colour carries nothing and the
heading carries everything."* The chip **is** the heading here, so both are now
`--text-muted`.

`/admin/activity` was the third: `C.blue = var(--risk-undertrained)` drawing
repeat-test counts — a status-family token, named for a retired model, used as a
series colour.

### 135.3 What was documented rather than changed

The tier scale looks arbitrary: Excellent green, **Good blue**, Average amber,
Below red. A reader cannot rank green against blue by hue, which on a 25-cell
heatmap whose job is "where is this squad weakest" is the one place it would
matter.

It is not arbitrary, and the rationale had simply never been written down. A 74
**must** be the same amber on the subitem heatmap as on the gauge and the
threshold strip beside it, or one reading of one number is printed in two colours
on one page. That spends green, amber and red on the three bands — so the fourth
step needs a hue outside that set, or the scale has two greens. The blue is also
what makes a tier cell unmistakable as a band verdict. The ordering is carried by
`TIER_RANK`, the legend and the printed number in every consumer.

Changing it was considered and refused: a hue-orderable ramp (dark green → light
green → amber → red) would make tier and band *more* confusable, not less, and
would break the stated property that a 74 reads the same everywhere —
`pdfDraw.js` keeps a written-out copy of these values for exactly that reason.

The honest note that came with it: `--risk-undertrained` is named for the ACWR
under-training band, whose only component (`AcwrGauge`) has had **no call site
since 2026-07-16**. It is retained for the rebuild path, so the token stays
rather than being renamed out from under it — but the name describes none of its
three current uses, and that is now said in `holomotionTiers.ts` instead of being
left for the next reader to work out.

### 135.4 Guarded, because the rule had already failed three times while written down

Nothing could catch this. `verify:contrast` reads colour and cannot know what a
colour **means**; `verify:a11y` reads roles; e2e drives behaviour. Semantics are
not measurable by any of them.

`lib/cssTokens.test.ts` gains four cases that pin the three call sites by name,
plus a **positive control** — without it, a `fillOf` that silently returned `''`
would pass every assertion while measuring nothing, and the control also checks a
rule that legitimately *does* use a status hue (`.sport-band-tile--red::before`),
so the pattern is proven able to match. One mutation registered (114 total);
measured caught.

**Stated rather than claimed:** this pins three call sites, not a rule. A fourth
surface drawing this number in amber is not caught. Writing a check that could
infer "this fill represents a count" from CSS is not possible, and pretending
otherwise would be the worse failure.

### 135.5 The heredoc, again

The first write of the guard built a `RegExp` from a CSS selector, which needs
`replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`. Written through a shell heredoc it
arrived a backslash short and the suite failed to parse — gotcha 9, in the file
being added to prevent a different silent failure.

Rewritten with `indexOf` and a brace scan, which needs no escaping at all. The
general lesson is the cheaper one: **when a helper needs a backslash-heavy
literal, that is usually a sign a non-regex approach is simpler**, not a prompt
to get the escaping right.

## 137. Six things JC saw on screen (2026-10-07)

All six came from reading the running app rather than the code, which is a
category of defect every check in this repo is bad at: four of them are
*judgements about a rendered page* and one is a history bug that no programmatic
navigation reproduces.

### 137.1 Back went to the sign-in form while signed in — three defects

> "When I press the back button it will jump straight to the login page but when
> I go forward it is still logged into the previous account."

Three separate faults, and only the first is the one described:

1. **`app/page.tsx` never asked whether anybody was signed in.** It redirected
   *after* a successful login and at no other time, so Back from a dashboard
   landed a clinician holding a perfectly good session on a password prompt.
   That is §111's misreading — "you have been logged out" when nothing of the
   sort happened — on the one screen §111 did not cover.
2. **Sign-in used `router.push`.** The sign-in entry therefore stayed in history
   for the whole session, one Back away from every page.
3. **Sign-out used `push` too.** Back then walked onto the signed-in page, and
   the browser may serve it from the bfcache *without re-running the gate* — so
   the previous account's record is on screen again. This is the half of JC's
   report that is a real disclosure rather than a confusing screen.

All three are `replace` now. **Driven as a person does it**: a real form submit
and the browser's own Back button, because the bug lives in history and a
`page.goto` does not have any.

### 137.2 The band tint, solid

The identity card was a left edge plus a gradient fading to the card colour by
55%, on the reasoning (§128) that a full fill would put every word on a coloured
ground. JC: *"No need for a fading effect, just do the whole panel to be the
represented colour."*

Safe for a measured reason rather than a hopeful one: these are the
`--risk-*-bg` tints that badges and alert boxes already print body text on, not
the fill-strength `--risk-*` hues (§121's distinction). And `verify:contrast`
reads computed colour against the surface actually painted, so a flat tint is
checked everywhere, where a gradient's midpoint never properly was.

### 137.3 "Use the space more properly"

The three action buttons sat *beside* the name and took roughly half the card, so
"Adam Karim" wrapped to two lines and `IC · sport · programme · age · sex` to
four — in a card with empty space below it. They are a footer row now and both
lines fit.

**Stretching the card to the radar's height was tried and reverted.** Matching
the taller column produced ~230px of empty *tinted* card, and a wash that large
stops reading as "this athlete's band" and starts reading as a panel that failed
to load. Short and dense beat tall and empty.

### 137.4 The radar, smaller

A `height` prop; the hero passes 250 against the 320 default. A prop rather than
a class because Chart.js sizes to its container and needs the number at render.

### 137.5 The reference region is green — asked twice

§127 made it neutral grey and the reasoning is **kept in the code rather than
deleted**: the Watch band sits INSIDE this boundary, so a green field says "in
here is fine" about athletes who are on watch. That is the §33 shape.

JC's case, made twice, is that the chart is read by athletes and coaches as well
as clinicians, and a grey field reads as chrome rather than as the target it is
meant to be. A guide nobody recognises as a guide is not doing its job either.
Their call, and it is recorded as theirs.

**What carries the honesty now that the colour does not:**
- the breach list beside the chart names every spoke that is over, with its
  reading, its cutoff and the gap;
- the legend says *"within the Elevated cutoff"* — never "safe", "clear" or
  "normal";
- §33's band wording on the hero is untouched, and the pinned caveat *"a breach
  is a reason to examine, not a diagnosis"* still sits on the card.

### 137.6 The clinical assessment, marked by weight

It was an ordinary card at the foot of a long record — the same weight as the
twelve panels of evidence above it, when it is the only control on the page that
**changes** anything, is attributed to a named clinician and is audited.

A gold rule and a lifted surface. **Not colour**: a band hue here would collide
with the verdict the control is about to set (§135's three systems), and an alert
tint would read as a warning about the *athlete* rather than emphasis on the
*step*.

A `SectionHeading` was tried first and removed — it printed "Clinical assessment"
directly above a card titled "Clinical assessment", which is noise, not emphasis.

## 138. The deep muscles were primitives, and primitives look like primitives (2026-10-07)

> "For the muscles I shown in the screenshot, I want a whole redraw, not just
> shapes plastered on the existing shapes."

Sixteen of the 22 muscles are real sub-paths of the licensed atlas and were never
the problem. The other six — piriformis, gluteus minimus, iliopsoas, internal
oblique, rectus capitis anterior, sartorius — are invisible from the surface and
had to be synthesised. §125 gave them a spindle and a wedge, which was a real
improvement on the lozenge before it and still **symmetric**: the spindle widest
exactly at its midpoint, the wedge's two sides mirror images.

Nothing in anatomy is symmetric, and that is what "plastered on" looks like next
to traced outlines. The eye reads an ellipse; it does not read tissue.

### 138.1 What replaced them

`bellyPath` emits the three things that make a silhouette read as muscle:

| | |
|---|---|
| `swell` | WHERE the belly is widest, as a fraction along the axis — off-centre, which is where real mass sits |
| `tip` | how much half-width survives at the far end: a tendon, not a cut |
| `lean` | how much more convex one border is than the other |

It takes the same `(cx, cy, rx, ry, rotDeg)` the primitives took, so position,
extent and obliquity are unchanged and `fitInside` and every containment guard
keep working untouched. Only the outline between the ends is different.

**Sartorius was the worst and is the clearest fix.** It used `strap()`, which
emitted a four-point quad — so the longest muscle in the body, and the one a
reader might actually recognise, was a perfectly straight bar of constant width
laid over the thigh. It bows and tapers at both ends now; the real muscle spirals
from the ASIS to the medial knee and arrives from behind.

### 138.2 The asymmetry is exactly what stops it mirroring for free

The first run turned the mirror guard red: `|left + right|` came back **3.99**
against a tolerance of 1.5.

The symmetric spindle and wedge mirrored for nothing — flip the rotation and the
shape is its own reflection. This outline is *deliberately* not symmetric across
its axis, so flipping only the rotation mirrors the COURSE and leaves the bulge
on the same side of it. The two sides then differ by more than a reflection,
which is anatomically wrong and invisible without measuring the principal axis.

The across-axis sign mirrors too now. Worth keeping because it generalises: **the
moment a generated shape stops being symmetric, every mirrored call site needs
the asymmetry mirrored as well** — and the only reason this was caught is that
§125 had already replaced a rotation-reading mirror check with a principal-axis
one after it went silently blind on exactly this kind of change.

### 138.3 Stated, not glossed

**The atlas was not replaced.** The asset source and its MIT attribution are a
locked decision (MASTER_CLARIFICATIONS §12), so this reshapes the six synthesised
muscles; it does not redraw the figure into HoloMotion's own anatomical plate.

**Iliopsoas and rectus capitis anterior are still slight.** Both were widened,
and both are genuinely small deep muscles bounded by the "minority of parent,
never a blob" guard. They read better than the slivers they were; they are not
prominent, and that is a limit rather than a finish.

All 18 muscle-partition guards pass, including containment, the mirror check, the
taper and spindle form tests, and "no elliptical arc for any reshaped muscle".

## 139. The flake that was a 45KB download on the critical path (2026-10-07)

`verify:contrast` reported `/medical/sport-assessment` as **"only 9 measurable
elements; the page did not render"** twice in one session. That is a
could-not-measure, not a finding: the run fails, nothing is reported about the
page, and the obvious move is to run it again — which worked both times.

§121.10 is the entry about a false red waved through as environmental three times
in one session, "which is precisely how a REAL one gets waved through". This is
that situation with the verdict reversed: the red was real.

### 139.1 What it was

The page built its sport picker from `GET /athletes?limit=500` — the entire
roster — and reduced it to a set of distinct sport names.
`GET /athletes/meta/sports` has existed the whole time, for exactly this, with
the same rbac. Its own comment reads *"list of distinct sports (for filter
dropdowns)"*.

| | bytes | time |
|---|---|---|
| `/athletes?limit=500` | **45,261** | 19.9ms |
| `/athletes/meta/sports` | **56** | 5.1ms |

808× the payload to produce `["Athletics","Badminton","Football","Hockey","Swimming"]`.

### 139.2 Size was not the problem — position was

The two requests are **serial by construction**:

```
useEffect([])      -> GET /athletes?limit=500   -> setSport(first)
useEffect([sport]) -> GET /athletes/analytics/screening?sport=...
```

The analytics call cannot start until the roster call returns and sets `sport`.
So a 45KB download the page never reads sat on the critical path *ahead of the
one it does*. Under four concurrent browser contexts — `verify:contrast`'s
default job count — that was enough to leave the page un-rendered at the moment
the sweep measured it.

Measured after, under the same four-way concurrency that produced the failure:
**400 elements and 0 full-roster calls on every context**, against the 9 elements
that failed the threshold.

Worth noting what the page was pulling and discarding: every athlete's IC number,
band and injury flag, to extract five strings.

### 139.3 The lesson belongs to the sweep, not the page

Rule 2 — *a check that could not measure must never read as clean* — is the only
reason this was visible. Had the sweep counted an unrendered page as zero
findings, there would have been nothing to notice and the roster would still be
sitting in front of a clinical screen.

The guard's job is not only to avoid a false green. It is to **leave a symptom
somebody can follow**, and "did not render, twice, always the same page" is a
symptom with a cause at the end of it.

## 140. Two mutation guards the stripper split left behind (2026-10-07)

`§136` split `InfoTip.test.tsx`'s comment stripper into two functions — `codeOf`
(strips comments, keeps tips) and `visibleSource` (strips both) — because the
three-way prose split needs to ask two different questions of the same file:
*is this caveat on the card* and *does this claim exist anywhere*.

Two entries in `scripts/mutation-check.js` pin **exact source lines inside that
function**, and both went stale on the split:

```
"  return noComments.replace(/<InfoTip...)"    0 matches
"    .replace(/^\\s*\\/\\/.*$/gm, ' ');"         0 matches
```

**A stale entry ERRORS rather than passing**, which is the registry design
working — `§123`'s rule that a guard absent from this file must never look like
one nobody wrote. But the consequence lands on the wrong person: `npm run mutate`
would have broken for whoever ran it next, on a change that had nothing to do
with them, and the obvious reading of a registry error is "the guard is gone",
not "the line moved".

It was found by **arguing with myself about whether to deploy**, which is the
only reason it was found at all — nothing else in the commit touched these files
and no suite fails on a stale `find`.

Both are re-pointed. The second needed care: it is **mid-chain** now, so the old
replacement of a bare `;` would be a **syntax error** rather than a mutation —
and a test that crashes proves nothing about what the guard covers, only that
the file no longer parses. It replaces the pattern with one that matches nothing
instead, which is the mutation actually intended.

Measured: **113 caught, 1 declared skip**, both re-pointed entries proven to
catch.

**The standing lesson is about where the pin sits.** A mutation entry anchored
on an exact source line is the most precise form available and the most brittle;
it earns that when the line *is* the guard. When it merely sits inside one,
anchor on something the refactor cannot move.

## 141. The 11/12 that would not come back (2026-10-07)

One `npm run verify:claims -- --hosted` run returned **11/12**. Five re-runs —
including a deliberate replay of the exact sequence that preceded it — returned
12/12. It was recorded as *unexplained rather than closed*, which was honest and
useless.

**A one-off that will not reproduce is the worst thing a check can produce.**
There is nothing to diagnose and nothing to dismiss, so it becomes a thing you
learn to scroll past — and the next real failure arrives wearing its clothes.

### The cause: the counter is shared, and two claims assumed they owned it

Two claims read the login throttle's `RateLimit` header across consecutive
requests:

```
a failed sign-in consumes budget            remaining r1 -> r2, expects r2 < r1
a SUCCESSFUL sign-in forgives the failures  expects rAfter >= r1
```

**The limiter is keyed per IP** (deliberately — `§48`'s NAT lesson is about the
*vision* throttle being per-user for the opposite reason). So every other caller
from this machine moves the same number. `npm run verify:reports -- --hosted`
signs in **25 times**; hosted `e2e` five more. I had been running both against
the same instance that afternoon. The 11/12 was two checks reading somebody
else's counter — mine.

Reproduced deliberately with a second paced caller: the claim went from a
confident pass to `remaining 24 -> 22`. The guard reports it correctly:

```
SKIP  a failed sign-in consumes budget
      remaining 24 -> 22 (expected a drop of exactly 1, saw 2)
      another caller is spending the same per-IP budget — run this alone
SKIP  a SUCCESSFUL sign-in forgives the failures before it
      skipped: the counter moved underneath the previous claim
```

The contender's own log showed the **second** invalidating condition in the same
run — `reset` jumping 815 → 899 with `remaining` back to 29, i.e. the 15-minute
window rolling mid-check. A window roll invalidates the comparison exactly as
surely as contention does and looks nothing like it, so both are tested.

### Rule 2, in the direction that is easy to miss

The honest verdict was never FAIL. It was **NOT MEASURABLE**. Rule 2 is usually
read as *do not report green when you could not measure*; this is the same rule
pointing the other way — **do not report red either**. A FAIL asserts a property
was violated, and a reading taken while another process moves the counter is not
evidence of that.

So both claims now report `claim(name, null, …)` **with the readings that say
so**, and name the remedy on the line. The script's existing convention is
followed rather than extended: a skip is counted apart (`10/10 claims verified,
2 not measurable here`), exit 0, same as the local loopback skip.

### The second defect, found while fixing the first

`rAfter >= r1` was the wrong assertion all along. A success *clears* the counter,
so the one failure after it must report **`limit - 1`** and nothing else. The
inequality was satisfied by a **half-cleared** counter and by a window that had
simply **rolled** — two ways to pass without the property holding, on the claim
that exists because the hosted instance once counted requests for weeks while
every doc said failures (`SILENT_FAILURES.md` 3r).

That is why `limitOf` was added rather than parsing `remaining` alone: **you
cannot check that a counter was cleared without knowing what cleared looks
like.** It now reads `remaining=29 (expected 29)`.

**Do not loosen this back to an inequality**, and do not "simplify" the
contention guard away — without it the check is 12/12 most of the time and
unexplainably 11/12 whenever somebody runs the other hosted verifier.

## 142. The login page states the session instead of acting on it (2026-10-08)

`§137` made `/` **redirect** when a session existed, because pressing Back from
a dashboard landed a signed-in clinician on a password prompt — which reads as
*"you have been logged out"* while the session is perfectly good.

That fixed one misreading and broke two things that matter more, both reported
by JC: **opening the app went straight to a dashboard**, so the sign-in screen —
the first thing a stakeholder is shown — was unreachable; and **the five demo
logins became a three-step detour**, because switching role now meant finding
sign-out first. The whole demo is *here is this athlete as a clinician, as a
coach, as an executive*.

Both readings were correct. The mistake was treating it as a choice between
them. The page now **renders**, and states the session rather than acting on it:

```
Still signed in as Medical Demo 01    [Continue]  [Sign in as someone else]
```

Back therefore reads as *"still signed in, continue"* instead of *"logged out"*,
and a different account is one form away. **Nothing navigates on its own.**

The history fixes from §137 are unchanged and are what actually cured the
forward-button defect: sign-in and sign-out both use `router.replace`, so an
authenticated page is never left in history for Back or Forward to restore.

A note for whoever styles this next: the banner spells its colours out instead of
using theme tokens, because `.login-right` is `background: #fff` in **both**
themes. `var(--text)` there resolves against a surface this card does not have
and prints near-white on white in dark mode — §121.9's trap, one surface along.

## 143. The band belongs to the entry, not to a chip on it (2026-10-08)

JC, on the worklist: *"pretty awkward with the immediate assessment thingy
sticking out. We could just make the whole panel the indicator colour instead."*

He is describing a real asymmetry. The entry is **entirely about** that band —
the name, the reasons, the age are all consequences of it — and the band was the
one coloured thing on an otherwise neutral row, which makes it read as a label
stuck on rather than as what the row is. The entry now carries the band's own
tint with its edge in the band's colour, and the badge drops to plain text.

**The word stays, and that is not negotiable.** Tinting is a *second* channel:
`SILENT_FAILURES.md` 3i forbids naming a band by colour alone, so *"Immediate
assessment"* is still printed. The tint makes the queue scannable; the word is
what it means. Never-screened stays neutral for the §33 reason — an absence of
information must not be tinted like a clinical finding.

Two things the change exposed:

- **Hover was `background: var(--bg)`**, which *wiped* the tint — so a row lost
  its band exactly while the clinician was pointing at it. It darkens now
  (`inset` box-shadow) rather than replacing.
- **A mutation entry pinned the exact line** that gained the band class and went
  stale, erroring on the next `npm run mutate`. That is §140 a second time in two
  days, and the standing lesson is the same: anchor on what the refactor cannot
  move, or expect to re-point it.

### The gap beside the hero, closed with content rather than stretch

Also JC: *"a lot of gapping space within the medical dashboard."* **Measured at
1440px: the identity card is 236px and the radar beside it 525px — 289px of
nothing**, which is 55% of the row.

§137 already tried `align-items: stretch` and recorded that it was **worse**: a
230px wash of empty tinted card stops reading as "this athlete's band" and starts
reading as a panel that failed to load. That note is why the obvious fix was not
re-applied — it is exactly what the file existed to prevent.

So the column is **filled** instead. **Injury status** moved into it: a
clinician-set fact about *who this athlete currently is* — roster identity, not
screening analysis — which already rendered immediately below the row, so reading
order barely moves and §128's decide-after-the-evidence rule is untouched. With
the radar trimmed 250px → 215px (JC had asked for it smaller anyway):

| | before | after |
|---|---|---|
| dead space in the row | **289px** | **85px** |
| page height | 3576px | 3385px |

## 144. The body map is ours now (2026-10-08, JC)

> **SUPERSEDED by §152 (2026-10-09).** JC: *"use the old design for now
> please. This new one just reeks to me."* The original geometry is removed
> from the tree and `react-muscle-highlighter` restored, attribution and all.
> The reasoning below is kept because the §4 taxonomy problem it describes is
> real and is back in force.

**This changes a locked decision and it changes the FYP references section.**
`MASTER_CLARIFICATIONS §12` locked the body-map asset to
`react-muscle-highlighter` (MIT, Sorooj Shehryar) with its attribution required
in the report. JC chose to **replace it**, for both view modes, and that is
recorded here with his name on it because nobody else can make that call.

### Why a reshape could never have been enough

JC had asked twice for *"a whole redraw, not just shapes plastered on the
existing shapes"*. §4a re-sliced the licensed paths into HoloMotion's 22 muscles
and §138 reshaped the six deep ones — both worked by **measuring the donated
geometry and fitting shapes to its bounding boxes**.

That is structurally incapable of being right, and two muscles show why:

- **Sartorius** runs from the ASIS — lateral and high — diagonally across the
  whole thigh to the medial tibia. It is the longest muscle in the body and its
  entire character is that diagonal. Fitted *inside a quadriceps blob*, it cannot
  express it at all.
- **Iliopsoas** originates on the lumbar spine and inserts on the lesser
  trochanter, **below and behind the hip joint**. It was an inset inside an
  abdominal box — a region that does not contain its insertion.

No amount of reshaping fixes a muscle whose **anchors** are wrong.

### What replaced it

`bodymap-data/anatomy.ts` holds **one landmark system** — a 7.5-head standing
figure — plus the primitives a muscle actually needs: `belly()` (origin →
insertion, fusiform, optionally bowed), `sheet()` (straps and fascial sheets),
and a Catmull-Rom `smooth()` so shapes read as tissue rather than as polygons.
`figure.ts` derives **both layers** from it: 23 regions for ROM & Stability mode
and the inert scaffolding, and HoloMotion's 22 muscles for flags mode.

Each muscle is placed **by origin and insertion** — the two points anatomy
defines it by. The payoff is that a muscle sitting inside the region containing
it is now a property of the construction rather than a coincidence a test has to
police.

**It is not traced from the report.** HoloMotion's Muscle Imbalance page is the
reference for *which* muscles, *which view* each appears on, and the
anterior/posterior pairing — all facts about anatomy and about the instrument's
vocabulary. The paths are ours. Tracing a vendor's illustration into a submitted
artifact is a licensing problem JC does not need, and anatomy is not anybody's
copyright.

Layout and colour were JC's calls too: **both figures side by side** (which the
card already did, matching the report), and **blue for deficiency, amber for
tension** rather than HoloMotion's blue/red — because red already means
*Immediate assessment* as a band, and §135 exists to stop one hue carrying two
meanings on one page.

### THE DEFECT THAT ALMOST SHIPPED, AND WHAT FOUND IT

Every anterior flag was painted **on the wrong side of the body**.

In an **anterior** view the subject faces you, so their RIGHT limb appears on the
VIEWER'S LEFT. In a **posterior** view the sides agree. The geometry is authored
on the +x side of the midline for both — correct for the back figure, inverted
for the front.

It was found by **screenshotting the real page and reading the findings list
against the drawing**: *"Pectoralis Major R"* was painted on the subject's left
pectoral, and so was every other anterior flag. Nothing else would have caught
it. The suite was green, the figure was anatomically careful, and it told a
clinician the wrong side — which is worse than drawing nothing. This is the
§45 / 3i family exactly: a confident wrong answer on a clinical screen.

`anterior()` now swaps the sides for every front part — **muscles and regions
both**, since subitem mode colours per side and the PDF draws from the same
data — and `figure.test.ts` pins the convention in both directions.

### The second thing that would have shipped silently

The backend draws the same figure into the PDF reports from a **generated**
`bodymapData.json`, and `bodymap.js` said regenerating it would never be needed
*because the asset was a locked decision*. The moment the asset stopped being
locked, that assumption expired — and the screen would have drawn the new figure
while every PDF kept drawing the licensed one, with nothing saying so.

The conversion is a command now (`cd frontend; npm run export:bodymap`) and
`backend/tests/bodymapData.test.js` fails when the committed copy drifts — the
same contract `npm run map` and `npm run sync:shared` have. It also asserts the
licensed atlas's name is **absent** from the generated file, so a restored old
copy is loud rather than quiet.

### What JC must change in the report

- **Remove** the `react-muscle-highlighter` / Sorooj Shehryar MIT attribution
  from the references section. It is no longer used and crediting an asset the
  project does not ship is its own kind of wrong.
- `FYP_RUBRICS.md` item 8 ("MIT attribution must appear in the references") is
  **retired**, not failed.
- The body map is now original work, which is a *stronger* position in viva, not
  a weaker one — the figure can be defended muscle by muscle against anatomy.

### What it cost, measured

A generator that computes paths at import replaces ~100 KB of literal path data,
so the trade could have gone either way. It did not:

| | before | after | |
|---|---|---|---|
| figure source | **102,798 B** | **33,894 B** | −67% |
| `bodymapData.json` (shipped to the API) | **61,160 B** | **24,618 B** | −60% |
| import cost | parse 100 KB of literals | **6.4 ms**, 102 paths | once per load |

**And the 6.4 ms is off the critical path.** `BodyMap` is `dynamic(..., { ssr:
false })` on all four pages that mount it, so generation happens in a lazily
loaded chunk after first paint. There is nothing to optimise here and the reason
is structural, which is worth writing down so the next reader does not go looking:
**the figure cannot be on the critical path, because the component that needs it
is never on the critical path.**

Dead exports removed in the same pass (`mirrorPt`, `FIG_H`, `FRONT_X0` — authored
for symmetry with their siblings and never used). A landmark module invites
exactly this: constants that look like they *should* be needed.

### The check that mattered, and that nothing else performs

**The PDF reports draw this figure too, and `verify:reports` asserts the `%%EOF`
trailer — never the drawing.** The structural test proves slugs match and paths
parse; neither can tell you the printed body looks like a body.

So both report figures were **rendered and read**, which is how §30b (a bar
overprinting the row beneath it) and §105 (a document quoting poorer KPIs than
its own page) were found:

- **Individual report, page 2** — front/back figure, tier-coloured, legible at
  print scale beside the priority-areas table.
- **Team report, page 2** — the squad body map, same geometry fed the group
  average, with its mean-is-not-the-squad caveat intact.

That pass found one real defect the screen had hidden: the hair shape dipped to
a **single centre point**, rendering as a sharp V. At dashboard scale it read as
styling; at report scale it reads as a **face marking** on a figure that
deliberately has no face. Two shallow points either side of centre give a
hairline instead. **Look at the artifact, not the status code** — rule 3, one
more time.

## 145. The flaky suite that was two of my own commands (2026-10-08)

While finishing §144 the frontend suite started failing on `roleRouting` — *"no
landing page redirects the role it is the landing page for"* — then passing, then
failing. In isolation the suite was 16/16 every time.

Two things made this worth a section rather than a shrug.

**First, it named a plausible culprit.** I had just rewritten `src/app/page.tsx`
to stop redirecting (§142). A routing test failing right after a routing change
is about as convincing as circumstantial evidence gets, and the obvious move was
to go edit the thing I had just touched.

**Second, the honest diagnosis was in the notification I had not read yet.**
`npm run mutate` was running in the background. It **edits source files in
place** — 116 of them, one at a time, restored in a `finally` — and roughly five
suites read those same files as TEXT (`roleRouting`, `pageWiring`,
`contrastPages`, `athleteDisclosure`, `codebaseHygiene`). A concurrent `jest`
reads a file mid-mutation and fails on a defect that exists for about a second.

Measured deliberately rather than inferred, by starting `mutate` and looping
`jest` against it:

| | failures |
|---|---|
| jest **while** mutate runs | **2 of 6** |
| jest alone | **0 of 5** |

One of those runs reported **512 tests instead of 529** — a mutated file broke a
whole suite at import, which is the tell: a product defect does not change how
many tests exist.

**Why this is the same shape as §141.** The failure names a real test and a real
file, and it is gone on the re-run. That is the signature of the thing §141 was
written about four hours earlier — *a one-off that will not reproduce is the
worst thing a check can produce, because there is nothing to diagnose and
nothing to dismiss.* The first instinct was "harness variance", which is exactly
the instinct §130.1 was corrected for. The rule that saved it is the dull one:
**reproduce it under a hypothesis before touching the code it accuses.**

Recorded in `CLAUDE.md` beside the existing warning that `mutate` resurrects
orphaned dev servers — same cause (it writes to the working tree), different
casualty.

## 146. `verify:textlayer` could not fail on a wrong value (2026-10-08)

Found by running the health-check battery rather than only the suites that had
been green all session. The script printed a red line and exited **0**, which is
the one combination nobody reads twice.

### The defect

```js
process.exit(behaviourFailures ? 1 : (run.status === null ? 1 : 0));
```

`run.status` is the ground-truth comparator's exit code, and **every non-null
status maps to 0**. So the comparison ran, printed its table, and was discarded.

It was written that way for a good reason: exactly one row fails **by design**.
The comparator's `summary read` is a *presence* check, and the text-layer path
**declines** the Summary rather than emitting the letter-spaced mush an earlier
version produced (§112, §70). A note under the table explained this. The author
swallowed that one row by swallowing the entire verdict with it.

**Measured**, by forcing `mobility` to 42 in `textLayerExtract.js` — one of the
three components Total Score is the mean of, so a number a clinician acts on:

| | comparator | `verify:textlayer` |
|---|---|---|
| good report | exit 1 (the sanctioned Summary row) | exit 0 ✓ |
| `mobility` 71 → **42** | exit 1, row named | **exit 0** ✗ |

This is the guard standing between §112/§114's *"every number is read exactly"*
and a wrong one, and it reported success whatever the report said.

### The fix

The comparator's stdout is **captured** rather than inherited, so the script can
read the verdict instead of only relaying it. The only row permitted to fail is
`summary read`, and only when the Summary was genuinely declined — anything else
fails the run, by name. A comparator that never ran (`status === null`) still
fails, because rule 2 does not bend for this.

The predicate lives in `scripts/lib/expectedDivergence.js` so jest can reach it:
the script needs a real PDF and a subprocess, so an **inverted** predicate —
treating every row as expected — would restore the original defect in silence
while the reassuring note about the Summary kept printing. 12 cases, four
registered mutations.

### Two traps inside the fix itself

- **The first regex matched a passing row.** `^\s+(\S.*?)\s{2,}.*✗\s*FAIL\s*$`
  with the `m` flag reported a clean report as broken, naming a row that ends
  `✓ PASS`. A check that cries wolf is on its way to being ignored, which is how
  the original defect survived. It is line-based now and pinned by its own case.
- **The control took three attempts to land a mutation.** The first edited a
  top-level `overallActivityScore` that does not exist (it is nested under
  `athlete`); the second edited `holomotionExtract.js`, which this script does
  not call — it imports `extractFromTextLayer` from `textLayerExtract.js`. Each
  time the canary reported **CONTROL FAILED** rather than passing, which is the
  design working: §112.8's trap is a mutation that matches nothing and reports
  green, and the only defence is a control that must go red.

**Ask which function the script actually imports before mutating anything.**

## 147. 44.2 KB to show three integers (2026-10-08)

### What the measurement had to survive first

Optimising needs a number, and the first two numbers were both wrong.

**The probe invented a route.** It listed `/admin/analytics`, which has never
existed; Next served its 404, the probe counted **zero API calls**, and reported
that as the most efficient page in the app. This is §121.8 — a sweep reporting a
confident clean result about a page that never rendered — reproduced inside the
tool built to find waste. Routes now come from `scripts/lib/pages.js`, the list
the contrast and a11y sweeps already share and that `contrastPages.test.ts` pins
against the filesystem, and **every visit asserts it landed**: right path, app
chrome present, enough text to be that page. 24 measured, 0 unmeasured.

**Then the landing assertion itself cried wolf.** It tested body text against
`/404/`, and flagged `/medical/dashboard` and `/coach/dashboard` — both perfectly
healthy, correct path, 5,285 and 6,042 characters — because the digits appear in
their content. An unanchored needle standing in for a verdict is rule 5 one layer
down. It asserts **app chrome** now: Next's not-found page renders no sidebar.

**And dev doubles everything.** `reactStrictMode: true`, so every effect runs
twice in development. All the ×2s in the first run were that, not duplicate
fetches — optimising against them would have been chasing a dev artifact, which
is why §111.7 measured A/B against a *production* build. Doubling is uniform, so
**relative** counts still mean something (an odd multiple, or more than 2, needs
more than one real call site), but an honest absolute count needs a prod build.
So this section fixes only what dev can measure honestly: **payload size is
payload size, however many times it is fetched.**

### The finding

The staff profile pages were **the heaviest in the app** — ~89 KB — and what
they display is three or four integers: active roster, how many have a HoloMotion
report, how many do not, sports covered. They were computing them by downloading
`GET /athletes` (62 athletes, 28 keys a row) and counting client-side.

This is §139's shape exactly (45,261 bytes to list five sports), and at the
roster sizes `GET /athletes`'s own paging comment projects — ~3.5 MB at 5,000
athletes — it put the whole wall behind a profile page.

`GET /athletes/meta/counts` counts in SQL and sends the counts:

| | before | after | |
|---|---|---|---|
| payload | **45,261 B** | **51 B** | **887× smaller** |
| `/medical/profile` | 89.5 KB | **1.2 KB** | |
| `/admin/profile` | 89.4 KB | **1.1 KB** | |
| `/admin/profile` (executive) | 82.9 KB | **0.6 KB** | |

17 ms, and it returns `{active: 62, screened: 56, awaiting: 6, sports: 5}` —
**verified identical to what the pages computed client-side**, and matching
`npm run measure:facts`.

### The risk it introduces, and what holds it

A derived aggregate can disagree with what it summarises, and "62 athletes under
care" over a roster showing 61 is this project's defect class on a clinical
surface. What prevents it is **scope**: `isActive: true`, identical to
`GET /athletes` and `/meta/roster`, so the three cannot disagree about who is on
the roster. `tests/rosterCounts.test.js` drives the real router and pins the
WHERE clauses rather than trusting the numbers to line up, with three registered
mutations — dropping the scope, counting `> 0` instead of `IS NOT NULL` (§54: a
genuine 0 is not an absent reading), and losing `distinct` on sports.

It discloses strictly less than the caller could already fetch, which is the §43
question to ask of any new payload.

### Left alone, deliberately

`/coach/profile` is still ~98 KB: it reads `/coach/readiness` (48.2 KB) for four
tiles. Coach is **not** on `/athletes`'s rbac list, so serving it would mean a
new grant for a scoped role — §43's question answers differently there, and a
profile tile is not worth widening a role's reach for. `/admin/thresholds`
(`/cohorts`, 51.1 KB) and `/coach/dashboard` are reading payloads they actually
display.

**The remaining duplicate-call question is open and needs a production build to
answer** — `/screenings/athlete/:id` is fetched by both `ScreeningHistory` and
`ScreeningDatePicker` on the same page, which is a real second call site. Not
chased here because dev cannot measure it honestly.

## 148. Sign in once on a device, and stay — but not forever (2026-10-08, JC)

JC: *"local devices logged in once then it shall stay, instead of the login page
with that thingy."*

**This is the third position on one question, and the first two were each right
about something.** Keeping all three visible is the point — the pattern is what
makes the current answer defensible rather than just the latest:

| | behaviour | what it got right | what it broke |
|---|---|---|---|
| §137 | `/` redirects a live session | Back from a dashboard no longer shows a password prompt to someone who is signed in | opening the app went straight to a dashboard; the sign-in screen was unreachable and switching between the five demo logins became a three-step detour |
| §142 | `/` renders, and **states** the session | both of those | a signed-in device asked a question it already knew the answer to |
| **§148** | `/` redirects, **and the session idle-locks** | — | — |

§148 is not a return to §137. It takes the redirect **and answers §142's two
objections rather than trading them away**:

- **The sign-in screen is still reachable.** Signing out lands on `/`, and a
  cleared session does not redirect — so the form is one click from the topbar
  and the demo logins stay usable.
- **An unattended device no longer stays open for a week.** That was never
  stated as an objection, but it is the one that mattered most, and it is what
  made "stay signed in" worth doing properly instead of just reinstating.

### Why the idle lock is the load-bearing half

"Logged in once and it stays" is exactly right on JC's own laptop and exactly
wrong on a shared clinic terminal, where it means the next person to sit down
gets a clinician's session with **IC numbers on screen** — and an IC encodes
date of birth, birth state and sex (§43). Without a lock, a walked-away terminal
holds that session until the 7-day token expires.

`lib/idleLock.ts`: **30 minutes**, no interaction, session cleared.
[OWASP's Session Management Cheat Sheet][owasp] puts a normal office idle
timeout at 15–30 minutes; published EHR guidance sits at 10–15 for clinical
systems. 30 is the generous end of the office range, chosen because a clinician
reading a long report is not idle in any sense that matters.

**Checked in two places, and both are needed.** `DashboardLayout`'s gate reads
the stamp **on mount**, which catches a laptop closed on Friday and opened on
Monday — a timer cannot, because it stops with the tab. A one-minute interval
plus a `visibilitychange` handler catches the terminal left open on the desk,
which is the clinic case; background tabs have their timers throttled, so
returning to one re-checks immediately rather than waiting for a tick.

Interaction is stamped on a **30-second throttle**, not per event: `pointerdown`,
`keydown`, `scroll`, `wheel` and `touchstart` fire continuously during ordinary
use, and a `localStorage` write per `mousemove` is real cost for no extra safety.

### What this is NOT, said plainly

**It is a client-side lock, so it is a usability and shoulder-surfing control,
not a revocation.** The JWT stays valid for its full 7 days, and anyone holding a
stolen copy is unaffected. Describing it as more than that would be worse than
not having it. Real revocation needs server-side session state, which is a larger
change — see the research summary below.

### The storage question, researched and deliberately deferred

JC asked what comparable systems do. [OWASP][owasp] is explicit: *do not store
authentication tokens, session IDs, JWTs or refresh tokens in `localStorage` or
`sessionStorage`*, because any JavaScript in the origin can read them and one XSS
discloses everything. The recommended shape is `HttpOnly; Secure;
SameSite=Strict` cookies, or a Backend-for-Frontend.

AIRMS stores a JWT in `localStorage`. Two things qualify that:

- **The CSP is strict and verified** — per-request nonces, no `unsafe-inline`,
  checked in real Chrome against a production build (§92). The main argument
  against `localStorage` is XSS, and that is measurably reduced.
- **Deactivation is already immediate** — `middleware/auth.js` re-reads the user
  row every request, so switching an account off ends it on the next click.

**The cookie move is a judgement call, not an oversight, and the deployment
decides it.** The two origins are what make cookies awkward on Vercel
(`airms-web` and `airms-api` are cross-site, needing `SameSite=None; Secure`,
exactly what browsers are restricting). But `DEPLOY_ISN.md` already says the ISN
install can sit behind **one reverse proxy** with TLS terminating there — same
hostname, same-site, `SameSite=Strict` straightforward. **The self-hosted case is
the easy one; the demo deployment is the hard one.** Deferred rather than
refused: it touches `lib/api.ts`, `lib/auth.ts`, `DashboardLayout` and every auth
route, needs CSRF protection added, and would want `verify:claims --hosted`
extended to assert the cookie flags before anybody trusted it.

### Guards

`lib/idleLock.test.ts` pins the predicate in both directions, because both
failures are bad in different ways: locking too eagerly throws a clinician out
mid-note and reads as *"the login did not work"*; never locking silently removes
the only thing making "stay signed in" safe. **A missing stamp is not idle** —
a session that has just been created has no stamp yet, and treating absence as
expiry would sign every user out at the moment they signed in. A stamp in the
**future** does not expire instantly either: a wrong clock must not be able to
fabricate a verdict, the same rule `verify:claims` pins for the change marker.

e2e section 10 pins all three behaviours together — redirect, sign-out reaching
the form, and the lock — and was **proven able to fail**: disabling the gate's
idle check reports `at /medical/dashboard, token=kept` while the
"used a minute ago" case still passes, so the guard discriminates rather than
merely going red.

[owasp]: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

---

## 149. The "Data Backup" button exported 2 of 9 tables (2026-10-09, JC)

JC, looking at the upload page: *"There is a data backup thingy at the upload
pdf page. Is that a leftover feature or does it actually make an excel file that
contains all the data backup of every athlete we placed within the system?"*

Neither, quite. It was live, admin-only, audited as `export.backup`, and it
produced a real 156 KB workbook. It was also **not a backup**.

### What it actually contained

Measured by downloading it and reading it back, 2026-10-09: **Athletes** (62
rows x 24 cols) and **MuscleFlags** (336 x 7). Two of the nine tables. Absent:

- **`screenings` entirely** — 74 rows, 43 columns. The athlete row carries only
  the *latest* screening flattened into summary scores, so **18 history rows had
  no representation anywhere in the file**.
- **`assessedAt`** — one of 30 Screening columns with no athlete-row equivalent.
  So the scores that *were* exported sat in the file **with no date on them**.
  Also gone: `subitems` (the 25-cell table Total Score is the mean of),
  `overallBand`, `factors`, `prescription`, `summaryText`, the clinician-override
  columns and the escalation-response columns.
- **the 49 `cohort_thresholds` rows and the norm version** — the ruler every band
  was measured against. Without them no verdict in the file is reproducible.
- `audit_logs` (1,714), `athlete_disciplines` (22), `settings` (7).
- `users` — correctly absent, and deliberately still partly so (below).

### Why it was narrow, which is the interesting part

`git log` dates the route to **2026-07-01**, and its own opening comment says it
exists "so the Excel-era statistics and data are preserved now that ingestion is
moving to HoloMotion PDFs". At that moment athletes + muscle flags genuinely
**was** the data model. Screening history became the heart of the system
afterwards and the export was never widened — the four commits touching it since
are incidental sweeps (a date fix, the error-handling pass, the audit pass, the
HoloMotion cut).

So: not abandoned. **Frozen at a data model the system outgrew.**

### Why it read as fine

The card was headed "Data Backup" and offered a snapshot "for records, review,
or **handover**". The button's own body text was accurate — "all current athlete
and muscle-flag data" — and *that is what made it survive*: each half was
defensible, and only together did they describe a roster export as a backup.
This is the house defect class, found the only way it can be: by downloading the
file and reading it.

### JC's instruction

*"Do number 12"* — both offered options, so the export is widened **and** the
copy now names the sheets. A heading and its contents cannot drift apart again
without a reader being able to see it.

### The trap widening it walks into

`XLSX.utils.json_to_sheet` stringifies with `String()`, so a JSON column lands
in the cell as the literal text `[object Object]`. There are **fourteen** such
columns across the added tables. The old export looked healthy precisely because
**Athletes and MuscleFlags are the only two tables in the schema with no JSON
column** — the defect had nothing to land on. `cellValue` in
`utils/backupWorkbook.js` encodes every value; `backupWorkbook.test.js` pins it.

Dates become **ISO-8601 strings, not Excel date cells**: an Excel date carries
no zone, so the reader's machine decides what it means, and §45 is the worked
example of that costing a month-end column.

### And a defect only running it could find

The first widened build **500'd**. `xlsx` does not truncate past Excel's
32,767-character cell limit — it **throws**, after every sheet is built. On the
live database exactly one cell is over: `NormVersions.snapshot` at **35,076
characters**, the pinned 49-cohort norm set in a single cell. No fixture-sized
unit test could reach it; the limit belongs to the file format.

Oversize values are now clipped with a **loud, deliberately invalid-JSON marker**
naming how much went, so a restore fails rather than quietly loading half an
object — and the **Manifest sheet** (new, first in the book) reports it. Rule 2:
a partial result must never read as a complete one.

### What is still deliberately withheld

`password`, `resetTokenHash`, `resetTokenExpiresAt`, `resetCodeAttempts`. A
backup is mailed and kept on a shared drive; a password hash in it is a durable
liability, and the reset columns would let a holder take over an account with a
code outstanding. Everything else about a user is ordinary institutional record.

`audit_logs` is capped at 50,000 newest rows — unbounded over an institution's
lifetime, and a backup that exhausts memory is worse than one that says what it
left out. The manifest names the truncation when it bites.

### Measured after

156 KB to **1.58 MB**; 2 sheets to **10**; 2,278 rows; **zero** `[object Object]`
cells anywhere in the workbook; the one clipped cell named in the manifest.
26 tests, 4 registered mutations.

---

## 150. The body map had a white hole at the armpit, in every view and every report (2026-10-09, JC)

> **SUPERSEDED by §152 (2026-10-09).** JC reverted to the licensed asset.
> The defects below were real and are recorded; they belonged to §144's
> geometry and left with it.

JC: *"This is just unacceptable compared to what we had. It is too ugly and not
representable of a human silhouette."*

Rendering the figure and looking at it — which is the only thing that finds this
class — showed a **white triangular gap at the armpit**, present on every
dashboard and in every printed report for as long as the original figure has
existed (§144).

### The cause

`FRONT_OUTLINE` was three subpaths in one `d`: torso, right arm, left arm. The
left arm was produced by reflecting the right arm's **finished path string**.
That mirrors the coordinates but **leaves the traversal order alone**, so the
contour wound the opposite way — and SVG and pdfkit both fill `nonzero`, where
two opposite windings **cancel**.

It is invisible to every other kind of check. The path parses. The bounding box
is right. The shape is correctly mirrored. The figure is the correct size. Only
the **fill** is wrong, and only where two contours overlap. `figure.test.ts` had
25 passing cases and none of them could see it.

Fixed by mirroring the **points** and reversing them, so the winding is
preserved. Proven by reintroducing the old line: 2 guards fail.

### The second half: the order is the drawing

With the hole gone the figure still read as "shapes plastered on shapes" — a
hard diagonal seam ran from each shoulder across the chest. That is the arm's
**inner** edge, which lies medial to the ribcage and therefore *inside* the
body, being stroked because all three contours shared one `<path>`.

`FRONT_OUTLINE_PARTS` is now **arms first, torso last**. Painted last, the trunk
covers each arm's inner edge instead of letting it draw a line across the chest.
Anatomical atlases layer the limb under the trunk for exactly this reason. The
joined `FRONT_OUTLINE` string is kept for consumers that fill one path, and is
now correct too, because the winding agrees.

### Proportions, measured off the render rather than guessed

| | was | now | why |
|---|---|---|---|
| head | 112 x 172 (ratio **1.54**) | 124 x 156 (**1.26**) | a human head is ~1.30; nothing about a silhouette is as quick to spot as a head the wrong shape |
| shoulder : hip | 172 : 140 = **1.23** | 172 : 126 = **1.37** | the trunk now tapers, which is what makes a standing figure read as a body rather than a slab |
| trunk shoulder line | steep drop from the neck | trapezius slope only | the deltoid is carried by the arm shape, so the trunk was drawing it twice |

### On restoring the old figure

JC asked whether it still existed. It does — `8bb5278^` holds `muscles.ts`
(34,796 B), `bodyFront.ts` (26,938 B), `bodyBack.ts` (22,902 B) and
`outlines.ts` (18,162 B).

**It was not restored, and this is a recommendation rather than a refusal.**
That figure is `react-muscle-highlighter` (MIT, Sorooj Shehryar) — third-party
path data, whose attribution JC ordered stripped from the repository one day
earlier (§144). Restoring it reinstates the attribution obligation in a
submitted artifact and brings back the taxonomy mismatch §4 was opened about: a
*workout* atlas's training regions standing in for a clinical instrument's
individual muscles. The defects above are all in **our** figure and all fixable,
which is what was done. If JC still prefers the old one after seeing this, the
rule changes and the files come back from git.

### Guards

Five new cases in `figure.test.ts`: every front contour winds the same way,
every back contour likewise, the two arms are genuinely mirrored (a tempting
"fix" for the winding is to stop mirroring, which draws one arm on itself),
arms precede the torso, and the joined string still carries three contours.
Two registered mutations. `npm run export:bodymap` regenerated; `pdfDraw.js`
and `utils/bodymap.js` take the parts so the **reports get the same fix**.

---

## 151. The subitem table the dashboards never showed (2026-10-09, JC)

JC, with a photograph of the HoloMotion app beside the dashboard: *"make sure
that you include the information from the HoloMotion PDF as shown from the
picture of a phone screen within the athlete dashboard that is accessed by the
medical staff."*

Three blocks on that screen. AIRMS already drew two — the score gauges and the
eight Exercise Risk indicators are both in `ScreeningPanel`. The **25-cell
Physical Fitness Subitem Score** was the one that was not, and it is the densest
thing the instrument produces: **Total Score is literally its mean.**

The system stored it, aggregated it at squad level (`utils/subitemAggregate.js`),
drew it on the admin heatmap and printed it in the PDF — and never showed an
individual athlete's own 25 numbers on any dashboard.

### Why it was left out, and why that reasoning no longer holds

`ScreeningPanel`'s header said the subitem scores are "NOT rendered here — the
BodyMap card that sits beside this one draws them". True of the ROM/Stability
*values*: the map paints them onto the figure. But **the figure paints the worse
of left and right** (§4a), so the **L/R split is discarded before it reaches the
screen** — and that split is the entire point of a table with separate L and R
columns, and the thing a clinician reads asymmetry off. A reader could see that
the neck was amber; not that it was 96 right and 61 left.

So this is not a second view of the same data. The map answers *where*; the
table answers *which side, by how much* — the same split §23 made at squad
level, where left-right asymmetry turned out to be the only bilateral signal the
report carries and three surfaces were collapsing it.

### How it is drawn

HoloMotion's own row order and printed names, so the screen can be laid beside
the PDF and read line for line (§21 rests on exactly that). Cells carry the
**tier** palette — §135's middle column, never the band one: these are 0-100
quality scores, not a cohort verdict, and the two must not be confusable on the
same page. Ink from `TIER_INK`, measured per theme rather than assumed white
(§121). A cell with no reading is **dashed, never a zero** (§54) — on a grid of
numbers a fabricated 0 reads as "measured, and terrible". The tier is named in
the cell's title, never carried by colour alone (`SILENT_FAILURES` 3i).

Left-right gaps of **10 or more** are listed beneath, using the same threshold
the squad panel counts on, so an athlete flagged here is an athlete counted
there. The report does not print this — the subtraction is left to the reader on
paper, and leaving it to them on screen too would reproduce a limitation rather
than the data.

### One trap it sprang on the way in

`subitems` is now resolved inside `ScreeningPanel` like every other field. It
deliberately was not before, because the panel did not read it — the four call
sites lifted it across for `BodyMap`'s sake. That is exactly how §70.4 misled:
the one field being hand-lifted was the one field this panel ignored, so the
lift looked like it was doing work it was not.

Two CSS tokens were invented on the first pass — `--surface-2` and `--text-dim`,
**neither declared anywhere**. A `var()` naming an undeclared token with no
fallback resolves to *nothing*, so the cells would have rendered transparent in
both themes. This is §121.9 one step worse — there is not even a fallback to
notice. `lib/cssTokens.test.ts` caught it.

---

## 152. The redraw is reverted; the licensed asset is back (2026-10-09, JC)

> **This supersedes §144 and §150.** Both stand below with their reasoning
> intact, including the parts that turned out not to matter. The rule **in
> force** is the one stated here and in `CLAUDE.md`'s locked-decisions list:
> the body map is `react-muscle-highlighter` (MIT, Sorooj Shehryar), re-sliced
> by `muscles.ts`, **and the attribution is owed.**

JC, after seeing the fixed figure: *"use the old design for now please. This new
one just reeks to me."*

That is the decision. §144's original geometry is removed from the tree and the
licensed asset restored, along with every attribution that goes with it.

### What this costs, stated plainly rather than argued

**The attribution comes back, everywhere, including JC's report.** It is a
licence obligation and not a preference: the project distributes the path data,
so the MIT notice travels with it. Restored in the source headers, `README.md`,
`CLAUDE.md`, `MASTER_CLARIFICATIONS.md`, `FYP_RUBRICS.md`,
`docs/fyp/REFERENCES.md`, `REPORT_EDIT_PACK.md` and `VIVA_ANSWERS.md`. The one
thing that cannot be fixed from here is the **references section of the
submitted report**, which is JC's document.

**The §4 taxonomy mismatch returns with it.** A *workout* atlas's training
regions standing in for a clinical instrument's individual muscles is what §4a
and §138 were written to work around, and those workarounds are back in force
too: 16 muscles recovered from sub-paths the asset already draws separately, 6
deep ones as schematic insets in their parent's measured box.

**Two real defects fixed in §150 go back into the tree**, and they should be
recorded as *known* rather than quietly reverted:

1. The **white hole at the armpit** was a property of §144's figure only — the
   licensed outlines do not have it, because `outlines.ts` is a single
   silhouette path per view rather than three overlapping contours. So this
   particular defect leaves with the geometry that caused it.
2. The **arms-behind-torso layering** and the winding guard were also specific
   to that construction. The five `figure.test.ts` cases and their two
   registered mutations are removed with the file they guarded — a guard whose
   subject no longer exists must not stay in the registry pretending to measure
   something (§123's lesson, applied deliberately this time instead of by
   accident).

`muscles.test.ts` returns and is what guards the partition again.

### What is NOT reverted

§149 (the backup) and §151 (the subitem matrix) are untouched — neither has
anything to do with the figure.

### The process note worth keeping

This is the second time in two days a locked decision moved, and the first time
it moved *back*. The rule that made the revert cheap is JC's own, from
2026-10-08: **rules files state the rule in force; decision logs keep the
history.** Because §144's reasoning lives here and not in seven rules files as
strikethroughs, reverting it is an edit to the rule statements plus a banner —
not an archaeology exercise across the repo.

---

## 153. The loop was the fault, not the geometry (2026-10-09, JC)

JC, after the §144 redraw was built, reviewed and reverted: *"how should I make
you do the correct thing for the muscle flagging?"*

The honest answer is that the geometry was never where this went wrong.

### What actually happened

~900 lines of landmark system, 25 tests and three documentation sections were
written, committed **and deployed** before JC saw a single picture of the
result. The feedback cycle was therefore **full implementation → verdict**,
which is the most expensive one available. It cost two sessions and ended in a
revert (§152).

The tool was not missing. Rendering the figure to a PNG and *looking* at it is
exactly what found the white hole at the armpit that 25 passing tests could not
see (§150). It was used at the wrong moment: to check my own work **after**
building, rather than to get JC's verdict **before** building.

### The four layers, because they have different owners

"Muscle flagging" is not one thing, and the failures have been in different
parts of it. Naming the layer removes most of the guesswork from an instruction:

| layer | what it is | who decides |
|---|---|---|
| **Vocabulary** | *which* 22 muscles exist | HoloMotion — not a choice anyone here has |
| **Placement** | where each sits, and **which side** | anatomy — checkable, not taste |
| **State** | weak / tight / both | the data |
| **Look** | line weight, fill, proportions, silhouette | **JC** — not derivable |

Placement is where the dangerous bug lives and it has already bitten: every
anterior flag was painted on the **wrong side of the body** until `anterior()`
existed, because on a front view the subject's right limb is on the viewer's
left. No amount of "looks fine" catches that. Look is the opposite — no test
reaches it, and guessing produces exactly what was rejected.

### `npm run bodymap:proof`

One command, no dev server, nothing written into the app. It produces a
self-contained HTML sheet carrying:

- HoloMotion's own **Muscle Imbalance page**, rendered out of a real report and
  located by searching for the heading rather than assuming a page number;
- our front and back figures beside it, in **both themes**;
- **the same findings lit on both** — the flags come from the production
  text-layer extractor reading that PDF (`Gluteus Medius L`, `Piriformis L/R`
  weak; `Gluteus Maximus L/R`, `Iliopsoas L` tight), not from a fixture.

That last property is the one that matters. With the same six findings on both
figures, *"too ugly and not representable of a human silhouette"* stops being a
verdict to interpret and becomes a visible gap — on first run it showed
immediately that HoloMotion draws a **wireframe on black with magenta
highlights** where ours is a filled figure on a light card.

It is also the only automated form of the body-map lock's standing instruction,
**"AND THEN RENDER A REPORT AND LOOK AT IT"**, which until now nothing did.

It **exits 1** when the reference page did not render, or when **no flags lit** —
a blank figure beside a flagged reference page is the exact failure worth
catching, and rule 2 says a check that could not measure must not read as clean.

### It sprang §149's own trap on its first run

The reference image came out **broken**, and the script reported success.
`renderPdfPages` returns `{ page, base64, mediaType }`; the first version
guessed with `img.data ?? img.buffer ?? img`, the fallback chain reached the
**object**, and `String(object)` is `[object Object]` — so the sheet shipped
`data:image/png;base64,[object Object]` while the console printed
`reference page : 3` and exited 0.

That is §149's defect verbatim, inside the tool built to prevent that class,
written in the same session. **Rule 5 is the rule it broke** — read the
payload's real keys, print the raw response once first. The check now asserts
the **bytes** (a real PNG's base64 begins `iVBORw0KGgo`) rather than that a
variable is truthy, which is the difference between presence and identity
(rule 4).

### The working rule from here

**Nothing about the figure gets built until that sheet has been in front of JC.**
Phrases that work: *"render it and show me before you touch the component"*,
*"put ours next to the HoloMotion page"*, *"show me three options as pictures"*,
*"this is a look problem, not a correctness problem"*. The phrase that misled —
and the fault is in the reading, not the asking — was *"redo the muscle flag
diagram"*, taken as licence to rebuild from first principles when what was
wanted was for it to **look like the instrument's**.

---

## 154. Every part reads as a part, and a deep muscle stops erasing (2026-10-09, JC)

JC, after the proof sheet: *"Draw specific parts that are still there even if not
highlighted, and not overlapped with each other unless the holomotion systems
does otherwise."*

**Researched first.** The web has the vendor (`holomotion.tech`,
`holowellness.net`) and a Frontiers paper using the system on Malaysian
university athletes, but **no muscle-map diagrams**. The authoritative source is
the report already held, so page 3 of `nazwan.pdf` was rendered at 5× and read.

**What HoloMotion does, measured off that render:**

1. **Every muscle is drawn, flagged or not** — a thin white outline on black.
   The six-pack is six separate ovals; the three vasti, sartorius, the forearm
   heads and erector spinae are each their own closed shape.
2. **Superficial muscles do not overlap.** Each is a separate contour.
3. **Deep muscles do overlap, and that is the "unless".** Piriformis and gluteus
   medius lie beneath gluteus maximus, so their shapes necessarily sit on top of
   it — and HoloMotion draws them **translucent**, the crimson glute reading
   through the blue.

**Two changes, presentation only; no geometry moved.** Unflagged parts carried a
stroke at 0.25/0.20 opacity and read as a smooth body rather than an anatomy —
now 0.55/0.42. And `.bodymap-deep` was painted **opaque**, so a deep finding
*erased* the superficial one beneath it: on this very report a weak gluteus
medius was hiding a tight gluteus maximus. Now `fill-opacity: 0.68`.

A deep muscle with nothing to report is still not drawn at all. HoloMotion
agrees: piriformis appears only when flagged, and drawing it unflagged would
assert an interior the figure is otherwise not showing.

---

## 155. A flag has to read at the size it is actually drawn (2026-10-09, JC)

JC: *"There is quite a lot of space for the athletes. Make the diagram bigger so
that the interactions to the specific flags are easier to hover over, is that a
good call?"* — then: *"either that or find a way to make the visibility of the
parts highlighted better."*

**It is a good call, and the measurement makes it more than preference.** At
`max-width: 260px` the figure rendered **260 × 620 CSS px inside a ~560px
panel** — under half the width it was given — and of 87 drawn parts, **81 were
smaller than WCAG 2.2 §2.5.8's 24 × 24 minimum**, the smallest 3.0 × 14.6 px.
The room to fix an accessibility failure was already allocated and wasted.

**Both halves, because size alone does not finish it.**

- **260 → 340px.** 340 is the ceiling that keeps both figures side by side at the
  card's narrowest supported width; wider stacks them, and the front/back pair
  must be read together. Measured after: smallest 3.9 × 19.1 px, **63 of 87**
  still under 24 × 24.
- **A flag gets an EDGE and a HALO rather than more area.** `paint-order: stroke
  fill` puts the whole stroke outside the shape instead of straddling its
  boundary, so a 3.9px sliver becomes a ~9px mark without the fill being eaten by
  its own outline. The halo is the flag's **own hue** — a grey shadow on a
  blue-grey body is invisible. Applied only to flagged parts: if everything
  shouts, nothing does.

**A guessed number nearly shipped as a measured one.** The first draft of the
comment said "78 of 87" at the new size — arrived at by *scaling* the old figure
rather than re-running the measurement. The truth is 63. Corrected before commit;
it is §149's class in miniature, inside a comment.

**Found while measuring:** the proof sheet's figure label used `x="50%"`, which
in SVG resolves against the viewBox *width* and not its origin, so on the back
figure (viewBox starting at 724) the label was drawn off-screen. Chasing it
produced a useful negative — **zero app paths fall outside either viewBox**, so
nothing in the figure is silently clipped.

---

## 156. Three review sheets, one set of helpers (2026-10-09)

Three standalone sheets now exist — the body-map proof (§153), the per-indicator
design directions, and the combined indicator diagram. Each had grown its own
copy of "where do samples live" and "open it in the default browser", including
the same three-platform switch and the same try/catch.

The second copy is duplication; **the third is a decision with three homes.**
`backend/scripts/lib/openSheet.js` owns both.

The open stays wrapped, and that is the load-bearing part: a headless box has no
browser, and **opening is a convenience, never the result**. A sheet that
rendered correctly must not report failure because nothing could display it —
that would be rule 2 pointing the wrong way, failing a check that *did* measure.

---

## 157. Making the ISN install something you can hand over (2026-10-09, JC)

JC: *"we are about to deploy our project into the ISN servers soon, so it should
be industrial level ready at this point"*, then *"Settle, then have the stuff
needed to be decided by me pointed out later."*

### The process manager

`DEPLOY_ISN.md`'s own gap list opened with *"No process-manager configuration
ships. Step 5 is the least-tested part of this document."* On a demo that is a
footnote; on a government server it is the difference between "it runs" and "it
runs unattended" — nobody is logged in at 3am to restart a crashed node process.

Four units in `deploy/`. The decisions worth recording:

- **`Restart=always`, not `on-failure`.** `server.js` deliberately exits 1
  without `JWT_SECRET`, so a clean exit is not a reason to stay down. Bounded by
  `StartLimitBurst` so a configuration error fails loudly rather than hammering
  MySQL and filling the journal.
- **Secrets in `EnvironmentFile`, never `Environment=`** — `systemctl show`
  prints the latter to any user who can ask, and `JWT_SECRET` is in there.
- **`ProtectSystem=strict` with exactly one writable path**, `/var/lib/airms`,
  for the tesseract cache the on-device redaction needs. Redaction failing is the
  one failure that must not be quiet: it is what keeps the athlete's name off a
  third-party host.
- **The mail timer is hourly, not monthly.** The digest is marker-driven, so a
  server that was down when the month turned sends *late* rather than never. A
  monthly timer would reintroduce the failure that design exists to prevent.

They are **written and reviewed but never run on a real box.** That is now a
deployment step rather than an absence, and the gap list says so.

### `npm run verify:install`

Every other guard here reads the **code**, or calls a **running instance**. A
whole class of fault is invisible to both because it lives in the
**configuration of one deployment**: a JWT secret left at a placeholder, TLS
terminating nowhere, the app connecting as `root`, an `SMTP_FROM` the provider
will silently rewrite, `SQL_SYNC` left on. None of those breaks a test. All of
them are found on the day, by a clinician.

Read-only, and it **separates blockers from warnings** — reporting everything at
one severity is how a real finding gets waved through with the noise. Exits 1 on
any blocker. Against the development machine it correctly refuses: placeholder
`JWT_SECRET`, and `root`.

### A doc that promised a knob the code did not have

Gap 4 said raising the vision cap *"is a configuration decision, not a code
change"* — and `LIMIT` was a hardcoded `60`. On the day ISN hit the cap during
bulk onboarding, the documented remedy would not have existed. That is this
project's defect class aimed at the **operator** instead of the clinician.
`AIRMS_VISION_HOURLY_CAP` now exists; a garbage or zero value falls back to 60
rather than refusing every import, and `env` is a parameter so a test can set it.

---

## 158. A cited section that does not exist (2026-10-09)

This codebase is comment-heavy on purpose, and the comments lean on this file by
section number. **That only works while the number resolves.**

Writing §154–§157 exposed that it had stopped: six source files cited sections
that had never been written. `backend/tests/decisionRefs.test.js` now fails on
any `§N` in `backend/src`, `backend/scripts` or `frontend/src` with no matching
heading here.

It is the documentation form of the defect this project keeps producing — a
wrong answer that looks like a right one. A reader who follows `§155` and finds
nothing does not conclude "the comment is stale"; they conclude **they looked in
the wrong place**. And nothing else catches it: the prose parses, the build is
green, every other guard reads code.

Deliberately **one-directional**. A section nobody cites is fine — most of this
file is history no line of code needs to point at. Only the dangling citation is
a defect.

It immediately found debt older than the sections that prompted it: **§125 and
§136 were cited by five pre-existing files and had never been written**, and the
numbering here skips 124 → 126 and 135 → 137. Both are reconstructed below from
what the citing code attributes to them, and labelled as such rather than
invented wholesale.

## 125. Reconstructed from citations — deep muscles reshaped, trapezius sided (2026-10-06)

Cited by `bodymap-data/muscles.ts`, `muscles.test.ts` and `globals.css`. What
those comments attribute to it: the six deep muscles were **reshaped, not
recoloured** — taking the same box-fraction arguments, position, extents and
angle — and **the trapezius, a posterior muscle, had been drawn only on the
front** and was fixed. **The original entry was never written**; this is the
record of what the code says it decided, not a recovered text.

## 136. Reconstructed from citations — caveats moved into InfoTip (2026-10-06/07)

Cited by `DecisionPanel.tsx`, `InfoTip.test.tsx` and `mutation-check.js`. What
those comments attribute to it: JC moved explanatory lines **out of card prose
and into `InfoTip`**, and it **split the comment stripper into `codeOf`** (later
re-pointed by §140). Same caveat — **the original entry was never written.**

---

## 159. The three go-live items that were not JC's alone (2026-10-09, JC)

JC: *"Fix the stuff that is not mine alone, then only tell me what I need to
manually do."*

Three of the remaining blockers were being reported as "his" when only the
**decision** was his and the **mechanism** was mine. Shipping the mechanism turns
each from a project into one edit.

### TLS — `deploy/nginx-airms.conf`

AIRMS speaks plain HTTP by design and terminates TLS at a proxy. "Set up a
reverse proxy" is a day's work for someone who has not done it; a reviewed config
is ten minutes. It carries the two origins, HSTS **without preload** (close to
irreversible — ISN's call, not a default to inherit), and
`client_max_body_size 20m` matched to `AIRMS_MAX_UPLOAD_BYTES`, because nginx's
default is 1 MB and would refuse every report as an opaque 413 *before any AIRMS
code runs or any AIRMS log sees it*.

**`X-Forwarded-For` is the load-bearing line.** The login throttle is keyed per
IP. Without it every request looks like the proxy, so one brute-force attempt
locks out the whole institution while the real attacker goes unthrottled — the
§48 NAT lesson with the proxy playing the NAT. Checked rather than assumed:
`server.js` already sets `app.set('trust proxy', 1)`, which is exactly one hop
and matches this topology.

**It deliberately sets no CSP.** AIRMS sets its own, and two
`Content-Security-Policy` headers are enforced as an **intersection** — a second
copy silently changes the effective policy (§92).

### The database user — `deploy/airms-db-user.sql`

`SECURITY.md` §6.2 had the `GRANT` written out *in prose*. This is the same thing
you can run. It withholds `DROP` (so a stray `npm run seed` cannot reach
production even past its own refusals), `GRANT` (a compromised session cannot
widen itself) and `FILE` (no `SELECT … INTO OUTFILE`, so an injection foothold
cannot write a webshell), and is scoped to the `airms` schema so it cannot reach
another database on the same server. It keeps `CREATE/ALTER/INDEX` because the
migration scripts run as this user — dropping those is defensible and then the
line comes out.

### Backups — `deploy/airms-backup.{sh,service,timer}`

The gap list said backups "are not covered" and that the Excel export "is not a
database backup strategy". Both still true: that export is a readable snapshot
for a person, and since §149 a controlled artifact holding every IC and the full
read-trail.

Nightly `--single-transaction` dump — consistent **without locking**, so it
cannot block a clinician mid-screening — gzipped, archive-verified, rotated at
30 days. Two details that are the whole point:

- **Written to `.part` and renamed only once whole.** A half-written file with
  the right name is worse than no file: it is the one you reach for in an
  emergency.
- **Fails loudly under 10 KB.** An empty or near-empty dump still gzips cleanly
  and still passes `gzip -t`, so "the archive is valid" does not mean "the
  backup is real" — presence versus identity, rule 4, at the filesystem.

**The policy stays ISN's**: where copies live, retention, and whether an off-box
copy is required. An on-box backup alone does not survive the event most backups
exist for, and that sentence is in the script rather than left implied.

## 160. The deep muscles are drawn at their true extent (2026-10-12, JC)

> **Superseded for the iliopsoas by §168 (2026-11-26).** The T12-to-thigh
> course recorded here was replaced by a groin wedge after Dr Thung marked it
> wrong. The internal oblique's sheet stands. Reasoning below left intact.

> **Supersedes the inset conventions recorded in §4a and §138** for two of the
> five deep muscles. Those sections' reasoning is left intact below the banner,
> including the part that was right.

JC's instruction, after I declined to ship the prototype's iliopsoas and
internal oblique on the grounds that they broke three standing guards:
**"Nah screw that just change them."**

### What the old convention was, and why it existed

Every deep muscle was an **inset**: positioned and scaled as a fraction of ONE
surface region's measured bounding box. Containment then fell out of the
construction rather than being checked, and two guards made the size discipline
explicit — a deep muscle stays *inside* the structure it lies under, and stays a
*minority* of it, "big enough to see, never big enough to read as the parent
muscle itself".

The reasoning was sound and is worth keeping: **a deep shape drawn large asserts
an interior the figure is not otherwise showing.** The atlas is a surface
illustration; a confident-looking deep structure painted across half the abdomen
claims a view the drawing has not earned. That is the §33 reassurance failure
wearing anatomy, and it is why the dashed edge and the hide-when-unflagged rule
both stay.

### What it cost

The convention optimised for epistemic modesty and paid for it in the one thing
the figure exists to carry — **where a muscle runs**.

| | old (inset) | new (sheet) |
|---|---|---|
| **Iliopsoas** | a spindle in the groin | lumbar spine → iliac fossa → lesser trochanter |
| **Internal Oblique** | a wedge mid-flank | iliac crest → linea semilunaris → lower ribs |

The iliopsoas was the clearer error. Psoas major originates at **T12–L5** —
level with the bottom of the ribcage — and converges with iliacus across the
pelvic brim onto the lesser trochanter. The inset drew roughly **the last fifth
of it**. Nothing else on the front of the body connects the lumbar spine to the
thigh, so that course *is* the clinical content: a flagged iliopsoas is read as a
hip-flexor finding, and confined to the groin it reads as an abdominal one.

The internal oblique failed differently: it was too small to show a
**direction**, which is the only thing distinguishing it from the external
oblique lying directly over it. Two muscles differing solely in the grain of
their fibres, drawn as two similar blobs in the same place, is a distinction the
figure asserts and does not make.

The spindle also rested on a word rather than a measurement. The textbook calls
the iliopsoas *"fusiform (spindle-shaped)"*, set against the piriformis's pear —
and §138 took that as a shape instruction. It describes the **belly**, and says
nothing about the course.

### What replaced the guarantee, and why it is stronger

Containment is now a **render-time `clipPath`** (`MUSCLE_CLIPS` in `muscles.ts`,
applied by `BodyMap.tsx`) rather than a fraction of a parent box. That is not a
weakening: **a clip cannot be overshot.** The twelve rounds of adjusting
fractions that preceded it were each one bad number away from a shape outside
the body; a clip is structurally incapable of it. The same mechanism is what put
the other seven rebuilt muscles inside their regions.

But it **fails in a new direction**, and that is the part worth writing down.
Name the wrong regions and the clip erases most of the muscle — and a muscle
clipped away looks exactly like **a muscle nobody flagged**. A missing finding
that renders cleanly is this project's defect class precisely.

So the guard measures **overlap**, not membership: the union of the regions named
in `MUSCLE_CLIPS` must cover at least 90% of the shape's box. Asserting the
muscle merely *appears* in the map would pass against a wrong list. Writing the
guard that way found a real defect on its first run — the internal oblique's
medial edge sat 5 units past the `obliques` strip, because it inserts into the
**rectus sheath** at the linea semilunaris, so `abs` belongs in its clip list and
was missing.

Two measurement notes, both of which cost a wrong conclusion first:

- `bbox()` extends to **control points**, which overshoot the curve they steer.
  An exact 1px containment bound therefore fails on a shape that renders
  perfectly inside, and did — by 1.4 units on the internal oblique's lateral
  edge. Overlap is immune to this *and* is the better question.
- `Adductors` is an atlas **region**, not one of HoloMotion's 22 muscles. There
  is no adductor in the set, which is part of why the iliopsoas carries weight on
  this figure at all.

### The guards, restated

| old | now |
|---|---|
| deep muscle inside one parent's box | **inset** muscles (piriformis, gluteus minimus) only — unchanged |
| deep muscle a minority of its parent | **inset** muscles only — unchanged |
| iliopsoas is a SPINDLE, fattest in the middle | iliopsoas is a **descending sheet** crossing the pelvic brim: taller than wide, starting level with the upper abdomen, ending past the top of the adductors |
| — | *(new)* a deep **sheet** is clipped to regions that measurably cover it |

Both new guards are registered in `scripts/mutation-check.js` (131 guards), and
four mutations were run before registering them: dropping `abs` from the oblique's
clip, unlisting the iliopsoas entirely, stopping the iliopsoas at the pelvic brim
(the old spindle's reach), and flattening it to a wide patch. All four were caught,
each by the guard that should have caught it.

**Unchanged, and not up for revisiting without another decision:** the five-muscle
deep set, the dashed edge, and hiding a deep muscle entirely when unflagged. The
modesty argument still holds for *whether* to draw an inferred structure. It was
only ever wrong about **how big**.

## 161. The address follows the selection (2026-10-12, JC)

JC: **"There is no back button for the medical staff dashboard. Fix the
navigation issue."**

There is a back button. §107 put *"← Back to worklist"* in the record's action
footer and it renders, visibly, 265px down a 900px viewport. Measured in a real
browser before changing anything, because "the control is missing" and "the
control does not do what the control implies" are different repairs and the
first one was already built.

What was missing is that **the address bar never knew which record was open.**

### Measured first

| step | URL | record open |
|---|---|---|
| open an athlete from the rail | `/medical/dashboard` *(unchanged)* | yes |
| browser **back** | `/medical/dashboard` | no |
| deep-link `?athlete=030109371036` | `?athlete=030109371036` | yes |
| press "Back to worklist" | `?athlete=030109371036` **(stale)** | no |
| **reload** | `?athlete=030109371036` | **yes** |

Three faults, one cause:

1. **The open record was not addressable.** A clinician could not bookmark the
   record they were reading, send it to a colleague, or reload it. Sport
   Assessment links *in* with `?athlete=` (§123), so the capability existed in
   one direction only.
2. **The browser's back button left the page.** Opening a record pushed no
   history entry, so back went out to `/` and bounced back in as a fresh load.
   That lands on the worklist, which is where back *should* go — so the defect
   presented as a slow, flickering, working back button.
3. **`?athlete=` outlived "Back to worklist".** The selection cleared and the
   address did not, so a reload put the clinician back inside the record they
   had explicitly left.

(3) is the one with a clinical edge. The address bar asserted an open record
when none was open, and the next reload believed the address bar over the user.

### What was NOT changed, and why

The original comment on the deep-link read is still correct and still load-bearing:

> Read from `window.location` rather than useSearchParams: that hook forces a
> Suspense boundary on any page that calls it, and this page is one large client
> component. **Once only** — the rail and the worklist drive every subsequent
> selection, and re-reading the URL would fight them.

Both constraints are kept. No `useSearchParams`, no Suspense boundary, and the
URL is still read once on mount. **Writing the address when the selection
changes is a different thing from re-reading it on every render**, and the loop
the original warned about is closed by a guard rather than by not writing at
all: `selectionMatchesSearch` returns early when the address already says what
the page says, which is exactly the state a `popstate` leaves behind.

`pushState`, not `replaceState` — the entire point is that **back** returns to
the worklist, and replace would leave the history as broken as it was. Next
supports the native call for search-param updates, and nothing on this page
reads the param through the router, so no re-render is needed.

The mount run is skipped via a ref. At mount the **address** is the truth and
the selection has not caught up, so syncing on the first pass would clobber a
deep link with the empty worklist URL before the read effect had seen it.

### The guard that earned its place

`lib/selectionUrl.ts` holds the pure half so it can be tested without mounting
the page — 1274 lines and a dozen fetches, the "large brittle investment" the
testing notes warn against. Eleven cases, two registered mutations.

The browser half is e2e §9b, and **one of its five checks is the only thing
that can see the most likely wrong fix.** Swapping `pushState` for
`replaceState` passes every check that reads the URL and the page content:
back still leaves the page, still bounces back in, and still lands on the
worklist. So §9b plants a marker on `window` before going back and asserts it
survived — a full navigation destroys it, an in-page `popstate` does not.

Proven by running all three mutations against the live suite:

| mutation | result |
|---|---|
| drop the `pushState` | **179/182** — address, marker and forward all red |
| `replaceState` instead | **181/182** — *the marker alone* |
| drop the `popstate` listener | **181/182** — `search="" open=true`: the URL moved, the record did not |

The middle row is the lesson. Without the marker check that mutation ships
green, and the back button goes back to being a full page load that happens to
look right.

### What this does not change

The rail fold (§122) is untouched: the rail still folds when a record opens and
unfolds when it closes, and back now drives that too, because the fold is
derived from the selection and the selection is now derived from history. The
"← Back to worklist" button stays exactly where §107 put it — it was never the
problem, and removing it in favour of the browser control would strand anyone
who arrived by deep link with no history to go back to.

## 162. Nothing asked what was IN the database (2026-10-12, JC)

JC, on moving to an ISN server: **"we will be using real athlete data. So prep
for that."**

### The hole

Three commands look at an install, and none of them can see a fabricated
patient:

| command | what it reads |
|---|---|
| `verify:install` | the CONFIGURATION — every check is an environment variable |
| `verify:schema` | the SHAPE of the database — `information_schema` |
| `verify:claims` | the BEHAVIOUR of a running instance |

So an ISN server could be correctly configured, correctly migrated, behaving
correctly, and serving sixty invented athletes beside the real ones, with every
guard green. §9 of the rules says *ask the system of record*; for this question
the system of record is the tables, and nobody was asking them.

### The one that would have caused harm

`GET /api/isn/athletes` served **nine fabricated people** unconditionally.
Measured on a running instance before changing anything — a signed-in clinician
searching the ISN directory got all nine, and the roster-entry form fills Name,
IC, date of birth, sport and programme straight from the hit.

So on an ISN install the quickest way to create an athlete was to accept an
**invented person with an invented IC**, with nothing on screen saying the
directory was a fixture. Six are wholly invented; the other three are the real
athletes whose reports were handed over for the demo, carrying dates of birth
tuned so the age derived at the screening date matches the printed report —
their real identities attached to fabricated facts.

A fabricated patient that looks exactly like a real one is this project's defect
class, pointed at the roster.

### What changed

**`AIRMS_ISN_DIRECTORY` picks the source, and it fails closed.**

| value | directory served |
|---|---|
| unset, `NODE_ENV !== 'production'` | the demo records — development and tests unchanged |
| unset, `NODE_ENV === 'production'` | **empty** |
| `demo` | the demo records, chosen deliberately — what the stakeholder demo sets, since that runs with `NODE_ENV=production` |
| `none` | empty, chosen deliberately |
| a path to a `.json` file | ISN's own export |

**Empty is safe, not broken.** The lookup returns nothing and the operator types
the athlete's details — which is what they already do for anyone not in the
directory. Serving a fixture is the unsafe state, so that is the one that has to
be asked for.

A malformed export **throws at require time** rather than being filtered. Half a
directory silently loaded is a roster where some athletes autocomplete and others
do not, which reads to an operator as "ISN has not registered them yet". Four
refusals verified: a non-array file, a record with no 12-digit IC, a duplicate IC
(which would make `searchIsn` return two hits and the importer's unique-match
rule decline, so that athlete silently stops being findable), and an unreadable
path.

**The boot log says which directory is active**, and the fixture case is a
warning rather than a line of status. Deliberately **not** on `/api/health`: that
endpoint is unauthenticated and its stated surface is an ok flag and whether the
database answered. The operator installing this is the one who needs to know, and
they are reading the log.

### `npm run verify:data`

READ-ONLY, exits 0 ready / 1 blocker / 2 could not check — the same shape as
`verify:install`, for the same reason.

The question is deliberately absolute: on a database about to hold real
athletes, **any** fabricated artefact is a blocker. There is no safe amount of
fake patient data in a clinical system, and "we know which ones are fake" is
precisely the knowledge that does not survive a handover.

Six checks: demo accounts, the published password *wherever it appears*, fixture
athletes on the roster, the ISN directory mode, **the norms in force**, and the
audit trail.

**The norms check is the subtle one.** A cohort norm is the ruler every band is
measured against. Norms computed over fabricated athletes do not announce
themselves — a real athlete is simply scored against invented peers, and the
verdict looks exactly like a real one. On the dev database it correctly reports
that `Pre-viva baseline 2026-08-25` is pinned and would do exactly that.

**The password check is not redundant with the demo-account check**, and that was
verified rather than assumed: an account created by hand can still carry the
published password — somebody copies it out of the docs while setting up — and
it would pass every other check here. Proven by planting `airms2026` on a
bootstrapped real admin on a clean database: demo accounts `ok`, password
`BLOCK`.

The demo list is **derived from `buildUsers()`**, never retyped, so a demo
account added later cannot quietly stop being recognised as one. That is the
direction that fails silently — a fabricated database starting to read as a real
one. `seeder.js` now exports `buildUsers` and `DEMO_PASSWORD` for it; requiring
the file is inert, since the seed only runs under `require.main === module`.

The audit-trail finding is a **warning, not a blocker**: `audit_logs` is
append-only by design with no delete path anywhere, so it cannot be "fixed"
without dropping the table — which is a decision, not a remedy a script should
imply. What it says instead is that starting from an empty database is the only
clean trail.

### Measured both ways

Rule 1, and rule 2 in the direction that is easy to skip — a check that has only
ever said *not ready* is untested where it counts.

| database | result |
|---|---|
| the seeded dev database | **exit 1** — 5 blockers, 1 warning |
| a clean install built the way ISN would (empty schema → `bootstrap:admin` → `AIRMS_ISN_DIRECTORY=none`) | **exit 0** — ready |
| that same clean install with `airms2026` planted on the real admin | **exit 1** — the password check alone |

### What this does not do

It cannot name the ~60 seeded athletes individually: they carry no marker, and
inventing a heuristic that guesses which roster rows are fake would be worse
than saying so. It reports what it actually knows — the known fixture ICs — and
tells the operator to treat the whole database as fabricated if the demo
accounts blocked. **The remedy for a seeded database is an empty one**, not a
cleanup pass.


## 163. One way out of every drill-down (2026-10-13, JC)

JC: **"I am unhappy with the navigation within the project. Do a full scan and
make sure there are easily accessible navigation features like the dashboard
back button for the medical staff etc."**

§161 fixed the medical record's *address* a day earlier. This is the rest of
the scan: every page that opens something inside itself, and every link that
points at the page already open.

### Measured first

A probe in a real browser, before any change, against the seeded database:

| where | what happened |
|---|---|
| Medical — sidebar **Medical Dashboard** clicked with a record open | address went to the worklist; **the record stayed open** |
| Medical — `?athlete=` that resolves to nothing | an error, the rail folded, **no back control anywhere** |
| Medical — "Back to worklist" | present, but in the identity card's **footer**, 265px down, and gone once the reader scrolled into a record several screens long |
| Coach — open a squad member, press browser **back** | left the page and **reloaded** onto the squad (planted marker lost) |
| Sport Assessment → shortlist → record → **back** | came home on the **first** sport (Athletics), not the one chosen (Football) |
| Sport Assessment → shortlist → record | the record offered **no way back to the sport** |
| Admin Settings | "← **Back** to Cohort Norms" — Settings has had its own sidebar entry since §87, so "back" claimed a history most readers never had |

The sidebar row is §161's defect by another door: a Next `<Link>` to the
**same pathname** does not remount the page, so the page never learned it had
been asked to go home. The address and the screen disagreed about what was open.

### What changed

**`useUrlParam(name, mode)`** (`lib/useUrlParam.ts`, pure half in
`lib/urlParam.ts`) — §161's three effects on the medical page, written once and
used by three pages: read the address on mount, write on change, follow
back/forward. `push` for a drill-down (BACK steps out of it), `replace` for a
filter (trying four sports should not cost four back presses). The medical
record and the coach's squad member are `?athlete=`; Sport Assessment's sport is
`?sport=`. `selectionUrl.ts` is gone — its tests moved to `urlParam.test.ts`
unchanged in substance, plus a case pinning that one page's parameter cannot be
read as another's.

**`BackBar`** (`components/layout/BackBar.tsx`) — one bar at the top of a
drill-down, **sticky beneath the topbar**, naming what is open once the identity
card has scrolled away. Rendered from the moment a selection **exists**, not once
it has loaded, so a failed record still has a way out. The medical footer button
is removed rather than kept as a second copy — §107's reasoning for the control
is unchanged and moved with it.

**The sidebar link to the open page** dispatches `SECTION_HOME_EVENT` instead of
navigating to itself; `useUrlParam` clears its value on it and the layout closes
the mobile drawer. `aria-current="page"` is now set on the active entry.

**Sport Assessment → record → Sport Assessment.** The shortlist adds
`from=<sport>`; the record reads it once and its back bar offers **"Back to
<sport> assessment"** beside "Back to worklist". Cleared when the clinician
returns to the worklist, so a record opened later does not offer a trip it is
not part of. The shortlist is a `<Link>` now rather than a bare `<a>`, so the
round trip is a client navigation rather than two full page loads.

**The coach's drill-down** falls back to the squad when the address names
somebody not in it (a stale bookmark, another sport's athlete) — **replacing**
the entry rather than pushing, because a pushed one is an entry BACK returns to
and immediately bounces off.

**The medical record scrolls to the top when opened**, as the coach's always
has. A record opened from the bottom of the worklist started mid-page.

**`.btn` pins `line-height: normal`.** A `<button>` computes it and an `<a>`
inherits the body's 1.55, so every link styled as a button stood 4px taller than
the button beside it — 31px against 27px in the back bar, the same on Cohort
Norms. No `<button>` changes.

### The defect the fix shipped with, and why it is worth recording

The first `useUrlParam` skipped "the first run" of its write effect with a ref —
the pattern §161 used inline. **React's StrictMode runs mount effects twice**, so
the second pass found the ref already set and wrote the still-empty value over a
deep link. Measured on the Sport Assessment round trip: history went
`?athlete=X&from=Football` → `/medical/dashboard` → `?athlete=X`, losing `from`
and leaving two junk entries. Full page loads happened not to show it; the
client navigation did. The medical page's own scroll effect had the same flaw
and would have cleared `from` on its own.

Both are keyed on facts now rather than on run counts: the hook writes nothing
until a `ready` **state** set in the same batch as the value it read, and the
scroll effect fires on an actual **change** of selection. StrictMode is
development-only, but a "first run" flag is a claim about how often React calls
an effect, which React does not promise.

### Verified

- `npm run e2e` **189/189** — seven new checks (§9c): the bar stays on screen
  2000px into a record; the sidebar link closes the record and clears the
  address without a reload; a failed record still offers "Back to worklist";
  the coach's drill-down is in the address and BACK is in-page; a record opened
  from Sport Assessment offers the way back to that sport; and BACK returns to
  the same sport.
- **Proven able to fail.** Removing the sidebar dispatch failed the sidebar
  check; removing the `ready` guard failed both sport checks (186/189). Both are
  registered in `mutation-check.js` as browser-only notes beside §161's, which
  takes the registry to **138 guards, 134 exercised, 4 skipped** — each skip
  naming the e2e check that catches it.
- `verify:contrast` and `verify:a11y` clean, **but neither opens a record**, so
  the bar itself was measured separately: buttons 13.19:1 light / 15.06:1 dark,
  the open athlete's name 5.22:1 / 6.07:1, fits at 390px with no horizontal
  scroll. `verify:layout` 72/72 clean after the `.btn` change.

### Not changed, deliberately

- **No breadcrumb trail.** Every drill-down here is one level deep; a trail of
  one crumb is a back button with extra words.
- **No Escape-to-close on the record.** Escape already closes the mobile
  drawer, the InfoTip panel and every combobox list, and on this very page it
  clears the rail's search. Another meaning on the record pane would make the
  key unpredictable, and closing a clinical record by accident is the worse
  failure.
- **The admin pages have no drill-downs**, so the bar does not appear there.
  Reports' `selectedId` is a form field feeding a download button, not a view,
  and Cohort Norms' `?sport=` from the import page is a one-shot highlight read
  once on mount.

## 164. Accessibility against what others publish (2026-10-14, JC)

JC asked how to make AIRMS "more easily accessible by everyone", then asked for
research "mainly on examples done by others" before anything was built. What
the research found, and what it changed here.

### What others do, and the standard ISN will be held to

- **Malaysia: *Pekeliling Pendigitalan Perkhidmatan Awam Bil. 1 Tahun 2025***
  (Jabatan Digital Negara, August 2025), read from its own text rather than a
  summary. Agency portals *"hendaklah disediakan dalam 2 bahasa, iaitu bahasa
  Melayu dan bahasa Inggeris"*; "W3C Disability Accessibility" is required, and
  following *"WCAG yang terkini"* is encouraged. It gives concrete cases: colour
  never the only signal, text for audio, and older users able to enlarge text.
  §15 binds federal agencies and statutory bodies *"tertakluk kepada
  penerimaan"*, and it is written for portals, *"boleh diluaskan"* to service
  portals. **Whether it binds an internal staff system is ISN's call** — the
  question is in `docs/ISN_SITE_VISIT.md`.
- **UK government dashboard guidance** (Analysis Function): WCAG 2.2 AA; zoom to
  400%; keyboard and screen reader; *"no chart is fully accessible"* without a
  table or download; test with users, since automated tools catch only part.
- **UKHSA data dashboard**: publishes an accessibility statement that lists its
  own failures (colour-only chart lines among them) and a contact address.
- **A 2025 audit of six US government dashboard ecosystems** (arXiv 2511.06688):
  the top failures were charts trapped in canvases, values behind mouse-only
  tooltips, and no data tables; its three minimum requirements are plain-
  language summaries, tables or CSV of the same metrics, and a stated
  accessibility commitment.
- **Commercial athlete-monitoring platforms** (Catapult, Kitman Labs,
  Smartabase) publish almost nothing on accessibility; Catapult mentions colour
  contrast. A published statement is a differentiator here, not table stakes.

### Measured before

| | before |
|---|---|
| alert boxes with a live role (WCAG 4.1.3) | **0 of 65** |
| skip link (2.4.1) | none — up to 8 sidebar links + 4 topbar controls before the content |
| pages that scroll sideways at 320px, i.e. 400% zoom (1.4.10) | **6**, by 5–26px |
| focus ring, light theme (1.4.11, 3:1) | **1.63:1** on a card, **1.39:1** on the page |
| focused form field border, dark theme | **1.09:1** — fainter than at rest |
| charts whose values were only in shapes / hover titles | 3 (Histogram, Scatter, PeriodChart) |
| risk radar canvas | unnamed — a screen reader passed it in silence |
| accessibility statement | none |

The focus ring is the finding worth remembering. Every ring was the brand gold,
#f5c518, in both themes. Dark mode showed it at 9.47:1, so it looked right to
anyone who checked there; the default light theme — what nearly everyone uses —
put it at 1.63:1. `verify:contrast` measures TEXT, so the one automated contrast
check in the project could never have seen it. Found by checking a sentence
before writing it into the statement ("every control shows a visible focus
ring"), which is the argument for writing the statement at all.

### What changed

- **Every alert box is a live region.** Errors `role="alert"`, everything else
  `role="status"`. Applied mechanically to 64 sites, then one more found by
  writing the test: the password modal chose its class in a ternary, which the
  literal sweep could not match. `src/app/alertRoles.test.ts` scans every .tsx
  in both spellings and fails naming file and line.
- **Skip to main content**, first in Tab order, moving focus to
  `<main id="main-content" tabIndex={-1}>`. The tabIndex is the part that
  matters: without it the link scrolls and focus stays in the sidebar (proven —
  e2e reads `focus=BODY` with it removed).
- **`--focus-ring`** follows the theme: navy in light (14.19:1 card, 12.09:1
  page), gold in dark (9.47 / 10.88), gold on the always-navy sidebar (8.71).
  The precedent was already in the file — the athlete rail's keyboard cursor
  did exactly this. Form fields re-take the ring. `cssTokens.test.ts` computes
  the ratios from the stylesheet's own tokens, both themes, both surfaces.
- **"Show as table"** (`ChartTable`, a native `<details>`) on the three charts
  whose values were drawn rather than written. Not on DotPlot, RankedBars or the
  Heatmap, whose values are already text — a table there would be a copy. The
  Scatter's table names each athlete's quadrant, and a dot ON a median line is
  said to be so rather than forced into a corner. No new disclosure: the same
  names were already in the dots' titles, on an admin/executive page.
- **The radar canvas has a name** reading out each indicator against its
  Elevated line. One attribute on a Module 1 component, nothing else touched.
- **400% zoom.** The topbar sheds the full name below 480px (initials stay; the
  dropdown names the account) and a long title truncates — the same order of
  sacrifice the 900px breakpoint already used. The radar's `minWidth: 300`
  became `min(300px, 100%)` on four pages. Two tables gained the `.table-wrap`
  gotcha 8b asks for (the hero's cohort table and Lateral Symmetry).
  `verify:layout` now sweeps **320** as well as 390: 390 measured the phone,
  not the zoom.
- **`/accessibility`**, public, linked from the sign-in page and every Profile
  page — not from the topbar dropdown or sidebar, which are locked Figma chrome.
  Modelled on UKHSA's: what works, what does not, *partially conforms*, how it
  was checked, how to report. Its known gaps are stated before anyone finds
  them: 63 of 87 body-map targets under 24×24, English only, untagged PDFs, and
  no testing yet with disabled users.

### Not done, and why

- **Bahasa Melayu.** The largest item and contingent on ISN's answer about the
  circular. Every page's copy would need translating, including the pinned
  caveats (§131), so it is a project of its own, not a pass.
- **Testing with disabled users and a real screen reader.** No script can do
  it, and the statement says so rather than implying the sweeps are the same.
- **A reporting contact.** The statement says "your AIRMS administrator at
  ISN". A named address is ISN's to give, and is on the site-visit list.
- **Tagged PDFs.** pdfkit can emit them, but every report's drawing code would
  need structure added; stated as a limitation, with the dashboards as the
  accessible route to the same content.

## 165. The scatter emphasises the worst corner, not the surprising one (2026-10-28, JC)

**Asked:** "Shouldn't high risk poor mover be the one that is highlighted?"

§126 emphasised **top-right** (high risk, good mover) and captioned top-left
"already flagged elsewhere". The argument: a poor mover with a high risk score is
caught by the band anyway, so the chart's job is the athlete the band misses.
That was reasoned on seeded data and never measured.

**Measured on ISN's 846 real athletes** (first import, 2026-10-28; medians Total
79, Exercise Risks 12; latest screening per athlete, effective band):

| quadrant | athletes | green | amber | red |
|---|---|---|---|---|
| high risk, poor mover (top-left) | 215 | **70** | 29 | 116 |
| high risk, good mover (top-right) | 15 | 13 | 1 | 1 |

"Already flagged elsewhere" is false for a third of the corner: 70 athletes worst
on both halves of the report carry **no** flag. And the emphasised corner held 15
athletes against 215. So `highlight={0}`. The card key now reads top-left "the
ones to act on first", top-right "risk a movement score alone would miss" — both
readings stay, the order changed. The holistic PDF's labels and caption follow.

Nothing else moved: the medians, the tints, the single-emphasis rule (e2e 4i
asserts exactly one key zone, not which) and the quadrant table guard (§164).

## 166. The product is SPIRiT (2026-11-03, JC)

**Decision.** The product is renamed **SPIRiT — Sports Performance, Injury
Risk & Technology**, with the caduceus logo JC supplied ("03 / Insight"). JC:
*"let us change our project name into SPIRiT, with the latest caduceus logo.
Change it across all our project outputs, including the ISN server one."*

**What changed — everything a person sees.**

- Web app: sidebar brand (mark + "SPIRiT / INSTITUT SUKAN NEGARA"), the sign-in
  card's logo and tagline, the browser tab title, the favicon, and every
  on-screen sentence that named the product.
- Downloads: report filenames (`SPIRiT-team.pdf`, `SPIRiT_Individual_…`,
  `SPIRiT_Holistic_…`, `SPIRiT_Programme_Activity_…`, `SPIRiT-activity-log-…`).
- PDFs: the header band and footer.
- Email: every subject line and sign-off, and the mailer's fallback From.
- Docs a reader outside this repo meets: README, SYSTEM_GUIDE (and its PDF,
  now `SPIRiT-System-Guide.pdf`), USER_MANUAL, HANDOVER, DEPLOY_ISN, SECURITY.

The rename was applied **at named lines**, not by a global replace, so code
comments, environment-variable names and server log lines were left exactly as
they were.

**What did NOT change, on purpose.** Identifiers nobody reads and some that
would break if touched:

| Kept | Why |
|---|---|
| `airms.isn.gov.my` | A new name needs ISN IT, DNS and a new certificate |
| database `airms`, user `airms` | Renaming moves the live data for no visible gain |
| `airms-api` / `airms-web` services, `/opt/airms`, `airms-update` | The install and its rollback are built on these |
| `AIRMS_*` environment variables | Already set on the ISN server; a rename silently unsets them |
| `airms_token` / `airms_user` / `airms_theme` storage keys | Renaming signs every user out and drops their theme |
| repo and folder names | Tooling, the sync scripts and the deploy pipeline name them |

**The ISN logo leaves the app.** The sidebar and sign-in card carried ISN's
logo; both now carry SPIRiT's, and ISN is named in text beside it
("INSTITUT SUKAN NEGARA", plus the address on the sign-in card). If ISN wants
its own mark back, the sign-in panel has room for both.

**Known limit.** The logo is a raster cut out of the supplied artwork (~550 px
at most). It is sharp on screen; the favicon at 16 px is a blur of the detailed
mark, and print beyond ~4.5 cm wide will soften. A vector redraw fixes both and
is the next step if the logo is kept. The PDFs carry the name in text only — no
logo image — because a new asset in a PDF route has to be named in
`backend/vercel.json` `includeFiles`, and missing that broke every hosted PDF
for 23 days once (SILENT_FAILURES 4a).

**The FYP material, the same day, on JC's instruction.** The files that state
the current position were renamed: `VIVA_FYP2.md`, `REFERENCES.md`,
`REPORT_EDIT_PACK.md`, `docs/fyp/README.md`, `FYP_RUBRICS.md`, the report
diagrams and slides (`*.html`), and the use-case diagrams, regenerated from
`uc-diagrams/generate.js` (still 0 rows differing from Table 4.1). Dated
records and the frozen FYP I artefacts (`VIVA_SCRIPT.md`, `VIVA_ANSWERS.md`,
the progress pack, changelogs, roadmap and specs) keep AIRMS, because they
record what was true when written. The registered FYP title with the
university, and the report's Word file, are outside the repo and JC's.

## 167. Plain words on every screen (2026-11-08, JC)

**Decision.** Before ISN's usability test, JC asked that "the content on the
website can be understood by all". The pass read what the browser actually
paints (`npm run verify:copy`, 23 page visits), not the source, and changed
the wording where a reader without sports-science training would stall. No
behaviour, number or rule changed.

**The one that was a defect, not a style point.** The coach dashboard named its
readiness states four ways on one page: "Hold back / Work with care / Nothing
flagged", "Full-Go / Observation / Restricted", "full / obs / restricted / n/a",
and the band names. Worse, a card headed **"Needs attention (2)"** listed the
*restricted* (red) athletes, while "Needs attention" is the amber band's name.
One set now: **Nothing flagged / Work with care / Hold back**. "Full-Go … cleared"
also contradicted the page's own caveat ("not a fitness-to-play decision") and
§33 (green never reads as safe), so it went rather than being kept as a synonym.
Report Table 4.1, the use-case docs and the user manual follow.

**Mislabelled column.** The coach table's "HoloMotion Risk" showed SPIRiT's own
0–100 group-comparison score, which HoloMotion never prints. It is
**"Indicator"**, the word the athlete and medical screens already used.

**Changed:** "Tier ticks at 60 / 75 / 85"; the percentile "50th of the group"
(now "3 of 5 in your group (1 = lowest)", as the reasons list already said);
"No cohort score" (now "Not scored yet"); "L/R balance" (now "Left–right
balance"); the risk legend; "Mild asymmetry (not side-to-side)"; "W:B T:B";
"bin 5"; the squad page's paragraph on norming; and "cohort" wherever it was
not the name of the Cohort Norms concept itself.

**Deliberately NOT changed.**

| Kept | Why |
|---|---|
| "ROM" | HoloMotion prints it; `scoreOrder.test.js` pins the six score names to the report's vocabulary (§83) so a clinician can lay the screen beside the PDF. Explained on the dial instead: "ROM (range of motion)". |
| "Cohort Norms" (admin) | The governance page for exactly that concept; its name is pinned to the sidebar and the user manual, and its user is Dr Thung. |
| Coaching cues ("microcycle", "posterior chain") | Coaches' own vocabulary, and the content rather than commentary on it (§134). |

**Stored text needs a re-score.** The comparison table's labels and the
escalation reasons are written onto each screening when it is scored (the
§21 "persisted, not recomputed on read" rule), so existing screenings keep
"L/R balance" and "below cohort average" until a recompute. Measured locally:
0 → 4 renders of the new label after one recompute, pinned norms held. **On the
ISN server, run Recompute (Admin → Cohort Norms) once after deploying.**

**Found on the way: OneDrive damage, three kinds in one session.** A file
missing from `backend/node_modules` (jest could not start), Next's own templates
broken in `frontend/node_modules` (every page 500), and **two pages deleted by
§123 — `medical/cohort-norms` and `medical/data-upload` — restored to disk**,
byte-identical to the deleted versions and untracked. The last is the
dangerous one: it would have re-opened import and norm editing to medical staff
on the next build, and only `systemMap.test.js`'s page count noticed. Fixed by
`npm ci` in both packages and deleting the two restored pages. Gotcha 7's
durable remedy ("Always keep on this device", or moving the repo out of
OneDrive) stands.

## 168. Front-view sides restored, and the iliopsoas drawn at the groin (2026-11-26, Dr Thung / JC)

Dr Thung sent a screenshot of an athlete's body map with the iliopsoas crossed
out and redrawn lower: "this is wrong". Checking it found two defects, the
second worse than the one he pointed at.

**1. Every front-view finding was on the opposite side of the body.** The atlas
keys its paths `left`/`right` by where they sit on the PAGE. A person facing you
has their right on your left, so on the front figure the page's left half is the
athlete's right. `anterior()` made that swap, but it lived in the redraw's
`figure.ts` (§144), and the §152 revert deleted that file on 2026-10-09. From
then on `BodyMap.tsx` and the PDF's body figure (`pdfDraw.js` `muscleFigure`)
both painted page sides. The written side lists beside the figure stayed
correct, so the figure and the list disagreed on every front-view finding, on
the dashboards and in every individual and team PDF, for seven weeks.

Measured, not inferred: `npm run bodymap:proof` on `nazwan.pdf` (Iliopsoas L)
showed HoloMotion's own figure shading it on the viewer's right and ours on the
viewer's left, and Dr Thung's screenshot (Iliopsoas R) showed the mirror case.

Every test was green throughout. Nothing measured WHERE a side was drawn; the
tests checked that both sides existed. CLAUDE.md went on describing
`anterior()` as load-bearing for seven weeks after it had been deleted.

**Fix.** `sideTagFor(fig, atlasSide)` in `muscles.ts`, used by every painter:
`BodyMap.tsx`, `pdfDraw.js` (through a copy in `backend/src/utils/bodymap.js`,
since the packages cannot import each other, §53) and `bodymap-proof.js`.
`BodyMap.sides.test.tsx` renders the real component and measures where a lit
shape lands; `tests/bodymapSides.test.js` records the colour `muscleFigure`
paints on each half of each figure and pins the backend copy to the frontend's.
Both measure the drawing rather than the helper's return value, because a
correct helper nobody calls passes a helper test (`winAnsiSafe`). Three
mutations are registered: the swap itself, BodyMap's wiring, and the PDF's.

**2. The iliopsoas ran up the abdomen.** §160 drew it from T12: a strip over the
rectus abdominis that ended at the groin, with most of the thigh part clipped
off because `quadriceps` was not in its clip set. Anatomically defensible, and
wrong for this figure. That upper course lies behind the abdominal organs where
nobody examines it, so drawn on the surface it reads as an ABDOMINAL finding.
A flagged iliopsoas is a hip-flexor finding. Dr Thung redrew it as the groin
course, and HoloMotion's figure for the same report shades the same wedge.

It is now a wedge from the lower abdomen inside the hip bone, under the
inguinal ligament, into the top of the inner thigh. The clip set gains
`quadriceps`. The test that pinned the T12 start is replaced by one pinning the
opposite: it starts below the middle of the abdomen and reaches a third of the
way down the adductors. Two mutations restore each half of the old shape.

**Process.** JC asked to see it before it went live. The real component was
rendered before and after for three cases (Dr Thung's athlete, `nazwan.pdf`
beside HoloMotion's figure, and a side check on four surface muscles) and
published as a private preview; JC approved it. It was deployed to the ISN
server during the UAT, breaking the `99b48ba` freeze, because clinician task C3
asks which side is weaker and the figure answered it backwards.

Also found on the way: OneDrive had dehydrated `node_modules` in both packages
and restored the two medical pages §123 removed (the §167 incident, again).
Both fixed as §167 describes.

## 169. The first two UAT responses, and what they changed (2026-11-27, JC)

The usability test runs unmoderated through a Google Form. The first two
responses came back on 2026-11-26: TJS (Dr Thung, Administrator) and CPYH
(Christopher Pok, Clinician). Both scored the system highly (SUS 85 and 90).
The answers were checked against the ISN database rather than taken at their
self-rating, and that is where the findings are: Dr Thung rated all eight tasks
7/7 and "found it on my own", and three of his answers were wrong.

**1. The medical record did not say the athlete's risk status in words.** The
identity card carried the compact badge built for the coach's squad table: a
glyph and the indicator number. In a table the column header explains the
glyph; on a card nothing does. Christopher could not find the status, read the
red "23" (the Exercise Risks score) as it, and needed to be shown where the
concern was. That is SILENT_FAILURES 3i — a band carried by colour alone — on
the one screen the clinician role exists for. `OverallRiskBadge` gains a
`labelled` form: "Risk status", the band in words in its badge colours, the
score named as "against peers (group average 50)" so 34 cannot read as 34%
risk, and the stored escalation reasons as a list. Those reasons were reachable
only through a hover tooltip before. The coach's table keeps the unlabelled form.

**2. The medical dashboard's filters narrowed one panel out of six.** The
sport / programme / gender / event dropdowns filtered the rail list only; the
worklist, the band split, the shortlist and the headline scores read the whole
roster. Filtered to Karate, Christopher was shown a Wushu athlete at Immediate
assessment and reasonably took the filter to be broken. The page now builds one
filtered population. The landing summary reads it, the worklist is handed it
(`DecisionPanel` `onlyIds` — the server still scopes by role and takes no
filter, on purpose, §79), and a banner names the filter with a way back. The
worklist heading counts what it shows; the server's headline counts the whole
scope and would have put "162" above a list of three. The search box still
narrows the rail only: it finds a person, it does not define a squad.

**3. Deactivating an account looked like a status, not a control.** The
Personnel row's "Active" pill was a button. The only thing that looked like a
switch was the records-access checkbox, so Dr Thung, asked to switch an account
off, unticked that. The account stayed active and he reported success. The pill
now only reports, beside a button reading "Deactivate account".

**4. Cohort Norms said nothing when the norms were not pinned.** A pin was
announced; its absence was not. Dr Thung answered "frozen (all except auto
overwrite)" with nothing pinned, which also shows the specific misreading: that
switching auto-overwrite off freezes the norms. It does not — it only protects
manual edits (`utils/cohorts.js`). A banner now says the norms are not pinned,
that imports can change them, that auto-overwrite is not a freeze, and how to pin.

**Not changed, and why.**
- *Who last imported* (D5): he gave the newest Activity Log row. The log has an
  action filter that answers it; this is a misreading, not a missing feature.
- *"Need a more modern interface"*: not specific enough to act on.
- *Sport Assessment crashed* (C7): not a defect in the code. The frontend was
  rebuilt on the ISN server on 2026-11-26 at 15:48 and the services were not
  restarted until 11:47 the next day, so every page asked for 4 script files
  that no longer existed. A build and its restart are one step on that server.

Guarded by four component tests, five page-wiring checks (a correct component
that a page stops passing the prop to passes every component test) and seven
registered mutations.

## 170. The other three UAT responses, and a lighter shell (2026-12-03, JC)

Three more responses arrived after §169: NMJ (clinician, desktop, 2026-11-28),
JTYL (clinician, tablet, 2026-12-01) and TSH (coach, phone, 2026-12-02). JC
asked for every remaining finding to be fixed, including CPYH's "need a more
modern interface", which §169 had set aside as not specific enough.

**1. The instruction and the heading disagreed (C5, NMJ).** The hero said
"record your own verdict in Clinical assessment below", and the first card
below it was headed "Clinical response". The two are different acts — the
override says the band is wrong, the response says what was done about a band
that is right (§103) — and §128 had moved the override to the end of the
record while leaving the response near the top. Its own comment still said
"beneath the override (§107)". Both now sit together in the decision zone,
override first; the sentence names each card by its heading, names the
response only when the band is amber or red (the card does not exist
otherwise), and links to the zone. JTYL, on a tablet, answered the same task
"sport context?", which is the card that sat where a reader scrolling for the
decision would land.

**2. "Biggest concern" had no pointer (C3, CPYH).** The hero listed the
indicators over their cutoff but not the weaker side, which lived only in the
symmetry table several screens down. The hero now quotes the region with the
largest left–right gap from the server's own `lateralSymmetry` (nothing is
quoted below its BALANCED_WITHIN of 3) and links to the HoloMotion Screening
section.

**3. The coach could not find who was due for screening (K4, TSH).** The
counts sat in a grey footnote and a card subtitle; the names only as a tag in
a table that scrolls sideways on a phone, roughly 5,000px down the page. A
"Due for screening" card now lists them by name — never screened first, then
overdue, then due soon — counted from the same `recall` the subtitle uses, and
the first card on the page links to it.

**4. "Need to key in full name" (TSH).** The shared matcher already accepts
part of any name in any order. The coach dashboard had no search at all, and
the report page's picker opened its suggestions under a phone's keyboard, so
typing the whole name and pressing Enter was the only path that visibly
worked. The squad table gains a search box on the same matcher (it narrows the
table, not the counts — §169's rule), and the picker lifts itself to the top of
a narrow screen when focused.

**5. Athletics could not be split by event (TSH).** The event filter appears
only when the squad has events on record, and ISN's Athletics records carry
none. The code cannot invent them: the coach is now told why the filter is
missing and who adds events, and the event picker suggests the standard
Athletics events.

**6. A lighter shell (CPYH).** Measured before changing: at the 15px root,
`--fs-2xs`/`--fs-xs`/`--fs-sm` computed to 9.75/10.8/12px, so badges, axis
labels and every uppercase eyebrow were under a 12px reading floor; and the
stylesheet used weights 400/500/600/650/700. The small steps now floor at 12px
(sm and md up one pixel to keep the ladder ordered), every weight above 600 is
600, and the active sidebar item is a tinted row with a gold edge instead of a
solid gold block with a gold glow — the heaviest object on every screen. The
logo's "INSTITUT SUKAN NEGARA" keeps its old size as a literal, because the
lockup is locked and the floor wrapped it. Borders, radii, colours and layout
are unchanged.

Not done: the body figures stay 340px wide on a phone (§155 measured that
size for touch targets); the jump link answers K4 without shrinking them.

Guarded by four page-wiring checks, three `narrowBySearch` behaviour tests and five registered mutations. The in-page links go through `components/ui/JumpLink.tsx`, which scrolls without writing history, so Back still leaves a drill-down (§163).

**7. The interface pass, second round (2026-12-07, JC: "modernize the interface").**
The first round set a type floor and lighter weights; this one takes weight off
the surfaces. 42 uppercase labels with positive tracking (table headers, tiles,
figure labels) are sentence case; uppercase stays only on the logo lockup and
the FRONT/BACK figure titles. Table headers return to `--fs-sm`, since the step
down existed only because capitals read large. Panels get their own
`--card-edge` (1.53:1 on a card, 1.59:1 dark) instead of sharing `--border`
(1.92:1) with inputs and outline buttons, which keep the stronger edge because
WCAG 1.4.11 counts against a control's boundary. The topbar drops its shadow for
a hairline, and buttons and fields go from `--r-sm` to `--r-md`. The 12px floor
then made pills wrap inside the coach's table ("Nothing / flagged"), so badges
are `white-space: nowrap` and the table scrolls in its `.table-wrap`.
Verified: verify:layout 0 findings on 96 visits, verify:contrast 0 on 48, e2e
194/194.

**8. The dependency update broke local database connections, and nothing said
so.** mysql2 3.26 (in e6aa79b) stopped fetching the server's RSA key over a
connection without TLS, which MySQL 8's caching_sha2_password needs, so a local
dev server refused every connection. Every check after the upgrade passed
because they ran against a server process started before it: rule 7, exactly.
`config/db.js` now sets `allowPublicKeyRetrieval` only for a loopback host
without TLS, where the network-path key substitution mysql2 closed cannot
happen. Hosted uses TLS and ISN runs MariaDB 11.8, so both keep the default;
the health check after the next ISN deploy is what confirms the second.

## 171. The last UAT comments, and plainer names on screen (2026-12-10, JC)

JC: *"fix all the issues arised in the UAT feedback form, from all 5
respondants. Also, try to rename the features and sections and dashboard
elements within the website into something more simple and straightforward."*
§168–§170 had closed every comment but four. These are those four, and the
rename.

**1. D3, never screened or overdue (TJS, admin).** "not familiar where to look".
The numbers and the named list were on the programme page, and the admin's
landing page did not point there. The landing page now has a "See who needs a
screening" link to `/admin/activity#needs-screening`. That list renders only
after its data loads, so the browser's own jump to the fragment lands on an
empty page; the activity page scrolls to the anchor once the data is there.

**2. D5, who last imported (TJS).** The tester read the newest row of the log,
which is usually a record being *opened*. The Activity Log now opens with
"Latest report upload: <account>, <date>" from its own one-row query, which the
filters cannot hide, plus a "Show uploads only" button.

**3. C4, better or worse (JTYL, tablet: "once done only").** The task asked
about change *since the previous screening*, but the history card's panels and
its footer row both compare the newest screening with the *first*. That is a
different question, and the card answered only that one. A single screening was
said in small print at the bottom. The card now opens with one sentence,
"Since the previous screening (date): Total Score 72 → 76, better · Exercise
Risks 18 → 15, better", or "Only one screening so far". The words come from
`lib/screeningChange.ts`. A move inside the detectable-change limit (measured,
or the documented 2) reads "no real change", never a small improvement. That is
the same rule as the panels, for the same reason. The footer row now says
"Change since first screening", so the two comparisons cannot be mistaken for
each other.

**4. Athletics events (TSH).** Unchanged and still **partly** done. The fix needs
ISN's data, not code.

**5. Plainer names.** Page names, as the sidebar, topbar, manual and emails
write them:

| was | now |
|---|---|
| Screening Analytics | Overview |
| Programme Activity | Screening Progress |
| Cohort Norms | Peer Groups |
| Personnel | User Accounts |
| Screening Import | Upload Screenings |
| Medical Dashboard | Athlete Records |
| Sport Assessment | Sport Overview |
| Squad Readiness | My Squad |
| My Dashboard | My Results |
| Screening History | My History |

Reports, Activity Log and Settings stay as they are. **"Upload Reports" was
tried first, and `navigationNames.test.js` refused it.** It sits in the same
menu as "Reports", and two items sharing a word is how a download page and an
upload page get confused. That test's norm check now also matches "peer",
because after the rename "norm" matched nothing and the check passed without
testing anything.

Card headings move to everyday words: Body map, Scores by body part, Risk
indicators for this sport, Exercise plan, Left vs right, Most common risks,
Scores by body region, Spread of risk scores, Trends over time, Screenings over
time, Change between screenings, Riskiest time of year, Follow-up on flagged
athletes, Peer group settings, and so on. **HoloMotion's printed names move into
the subtitle rather than disappearing** (for example "HoloMotion's Physical
Fitness Subitem Score"), because §21's reason still holds: a clinician must be
able to match a panel to the paper report in their hand.

**What did not change.** The four module names (FDD / Chapter 4: "Cohort Norms &
Governance" and the rest; the rename script protects them by pattern). URLs and
routes, so no bookmark or deep link breaks. The band wording, which is shared
facts. The PDF parser's HoloMotion labels, because those are what the
instrument prints. The report chapters under `docs/fyp/` and the viva decks
still use the old page names, and those are JC's documents to update.

**Found on the way.** The role summary on User Accounts still told an
administrator that medical staff "Import HoloMotion reports" and "Edit cohort
norms". §123 removed both from that role on 2026-10-05, so for two months the
form creating a clinician described powers the clinician does not have. It now
lists what the role can reach. The e2e signed-out leak check (`PRIVATE_TEXT`)
matched the old page names only; it now matches old and new, since a rename
that narrowed it would let a leak through without a word. The new Overview link
is a sentence, and `.jump-link`'s `nowrap` pushed Overview to 385px at 320px;
`verify:layout` found it and the link now wraps there. Verified: backend
1179/1179, frontend 582/582, e2e 194/194, verify:contrast 0 on 48 visits,
verify:layout 0 on 96. Mutation: the one entry the rename broke was a needle
the sidebar's column realignment no longer matched (ERROR, not SURVIVED). It
was re-derived, and its mutation was confirmed caught by hand (3 of 7 failing).

## 172. Chapter 4 presents the requirements against FYP I (2026-12-17, JC)

JC: *"Given our newest updates on how we presented the functional
requirements, revise our FYP II report and viva slides."* The presentation is
the one JC settled with Dr Hoo in mind on 2026-11-29 ("Functional Requirements:
FYP I and FYP II"):

- **Table 4.1** lists every FYP I use case and every FYP II use case, each with
  a status: Kept (3), Changed (16, FYP I wording in italics), New (24),
  Merged (3) and Removed (14). That gives **43** FYP II use cases, against 36 in
  FYP I.
- **Table 4.2** lists the Coach and Executive requirements separately as
  **Proposed**. Whether they belong in the modules is Dr Hoo's call.
- **Table 4.3** summarises: 36 → 43, or 44 if the coach's one new use case
  (C-3, View Squad Readiness) is counted.

Report draft v5 (2026-12-02) had folded Coach and Executive into the main table
as UC-44, with no statuses. The viva deck still used the 73-use-case numbering
(UC-48, UC-57, UC-62 and so on), and its non-functional slide listed nine
requirements against the report's three (JC settled on three on 2026-11-24).

**What changed in the repository.** `docs/fyp/REPORT_TABLE_4-1.md` now holds
the three tables and is the single source: the report table, the slide tables
and every Chapter 4 diagram are built from it. The earlier 73-row table, its
provenance notes and Appendix C are in git history at 84c6ac7.
`uc-diagrams/generate.js` reads columns by header rather than by position,
shades a use case by its **Status** ("New") rather than by a numbering cut-off,
and finds every role named in the User Role cell. The comma split lost Medical
Staff from "Athlete (now also Medical Staff)" and the athlete from
"Administrator (creates); Athlete, …". It also now generates **Figure 4.1, the
functional decomposition** (`fdd.html`). The figure in the report was drawn by
hand from the 73-row table and kept every one of those leaves after the table
was cut to 43, so the report's first figure contradicted the table directly
above it.

**Two tests changed shape, not strength.** `reportTable.test.js` reads the User
Role column by position, because "last cell" would now read the status word.
It checks the core roles in Table 4.1 and Coach/Executive in Table 4.2. It now
lets UC-1 name Athlete as activating an account only while the roster invite
route (`POST /athletes/:id/invite`, §88) exists. The old rule ("athletes are
not invitable") predates §88. One sentence was added to UC-1's description so
the invitation-window guard still has something to check: "The code expires
after 24 hours." The three Chapter 4 mutation entries were re-pointed at the
new rows and each was shown caught by hand. `surfaceReach.test.js` follows the
watchlist row's new title.

**Not fixable from here:** Figures 4.11 and 4.12 have no source in the
repository. Only their titles carried use-case numbers, so the titles were
repainted (UC-30 to UC-33; UC-25 and UC-26) and the diagrams are otherwise
untouched. Word on this machine stopped saving or exporting under automation
(open and field update finish in seconds, then `SaveAs` and `ExportAsFixedFormat`
never return; untouched files behave the same). So draft v6 is delivered as a
.docx that refreshes its contents and lists of tables and figures when opened,
and JC exports the PDF.
