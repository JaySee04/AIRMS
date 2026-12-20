# SPIRiT — Frontend & Database Interview Prep

A study guide for a frontend internship interview, built from this repository's
actual code. Every claim below points at a file you can open and read.

---

## 0. The 30-second pitch

> "SPIRiT is a multi-role web app for Institut Sukan Negara. It turns HoloMotion
> movement-screening PDFs into an injury-risk view for clinicians, coaches, admins
> and athletes. The frontend is **Next.js 15 (App Router) + React 19 + TypeScript**,
> styled with **plain CSS custom properties**, no UI library. It talks to an
> **Express + Sequelize API on MySQL**, authenticated with JWTs. I built 25
> role-gated pages, a token-based design system with dark mode, hand-built charts,
> and an accessibility and testing setup that includes jsdom component tests and
> Puppeteer end-to-end checks."

Memorise that. Everything below backs it up.

---

## 1. Stack, and why

| Layer | What | Talking point |
|---|---|---|
| Framework | Next.js 15.5 App Router | File-based routing; the URL tree **is** the role boundary (`/athlete/*`, `/medical/*`, `/admin/*`, `/coach/*`) |
| UI | React 19 | Function components and hooks throughout |
| Language | TypeScript 6 | Stuck below TS 7 because Next 15 doesn't support it. A good "I read the compatibility matrix" story |
| Styling | One `frontend/src/styles/globals.css` (~5,400 lines) with CSS variables | Deliberately no Tailwind, CSS-in-JS or component library |
| Charts | Mostly **hand-built** (`frontend/src/components/charts/Charts.tsx`: DotPlot, Heatmap, Scatter, Histogram, Sparkline…); Chart.js only for `RiskRadar.tsx` | Full control over accessibility, theming and odd chart types |
| Deps | Only `next`, `react`, `chart.js`, `pdf-lib` (see `frontend/package.json`) | Tiny dependency surface. Worth saying out loud |

**Likely question: "Why no Tailwind or MUI?"**
Answer: one source of design tokens, both themes driven by the same variables,
no runtime styling cost, and you know exactly why each colour is what it is.
The trade-off is that you write more CSS by hand and need discipline. That's why
there's a token scale (section 5).

---

## 2. Routing and layouts (App Router)

- Pages live at `frontend/src/app/<role>/<slug>/page.tsx`. Public pages sit at the
  root: login (`app/page.tsx`), `forgot-password`, `reset-password`, `activate`,
  `verify-otp`, `accessibility`.
- The root `frontend/src/app/layout.tsx` loads the Inter font through
  `next/font/google` and sets `export const dynamic = 'force-dynamic'`. Know why:
  the CSP nonce (section 7) has to be fresh on every request, and a statically
  prerendered page can't carry one. Without it, Chrome blocked the inline scripts
  and pages rendered but never **hydrated**: they looked alive and did nothing.
- Every authenticated page wraps itself in
  `<DashboardLayout allowedRoles={[...]} title="...">`.

**Honest point to be ready for:** nearly every page is `'use client'` and fetches
in `useEffect`. So you use the App Router mainly for routing and layouts, not for
React Server Components or server data fetching. If asked, say: "Auth lives in a
JWT in localStorage, which the server can't see, so data fetching had to happen on
the client. With cookie-based auth I'd move fetching into server components."
That's a strong, self-aware answer.

---

## 3. Auth and the session, on the client

Files: `frontend/src/lib/auth.ts`, `frontend/src/lib/api.ts`,
`frontend/src/components/layout/DashboardLayout.tsx`

**How it works:**

1. Login returns a JWT. `saveSession()` stores the token and a user snapshot in
   `localStorage`.
2. `api.ts` is a thin `fetch` wrapper that attaches
   `Authorization: Bearer <token>` to every call. It has separate helpers for JSON,
   multipart upload (Content-Type left unset so the browser adds the boundary) and
   binary download (blob → object URL → `<a download>`, filename taken from
   `Content-Disposition`).
3. `DashboardLayout` gates each page in a `useEffect`:
   - no session → `router.replace('/')`
   - wrong role → send the user to their own landing page
   - then **confirms with the server** (`GET /auth/me`), because the localStorage
     snapshot is only what the browser *claims*. An expired token or a hand-edited
     role would otherwise render an empty admin shell.
   - the confirmation is cached for 60 s in `sessionStorage`. Opening five pages
     dropped from 7 calls to 2.
4. **Idle lock:** activity listeners (pointer, key, scroll) plus a `setInterval`
   and a `visibilitychange` check sign the user out after 30 minutes idle.
   Activity updates are throttled to once every 30 s.

**Details worth naming:**

- `ApiError` carries the HTTP status, and `isAuthError()` tells 401/403 apart from
  a network failure. Only an auth error ends the session. "Signing everyone out
  whenever the API blinks would be its own outage."
- `getSession()` **validates** what it reads back from localStorage (`isRole()`, a
  type guard) instead of trusting `JSON.parse(raw) as SessionUser`. The lesson: a
  TypeScript cast asserts a shape, it doesn't check it, and data coming back from
  storage is untrusted input. That bug crashed a page to blank, and it's a great
  interview story.
- `rolesKey = allowedRoles.join('|')`: every page passes a **new array literal** on
  each render, so using the array as an effect dependency re-ran the effect on
  every render (`/auth/me` fired 3× per load). Comparing by value fixed it. That's
  a classic React referential-equality question, and you have a real example.

**The weakness you must volunteer:** client-side gating is UX, not security. The
real security is backend RBAC (`backend/src/middleware/rbac.js` plus
`middleware/auth.js` re-reading the user row on every request). A JWT in
localStorage is readable by any XSS, so the mitigation is the strict CSP. An
httpOnly cookie would be the stronger design.

---

## 4. React patterns you can point at

| Pattern | Where | What to say |
|---|---|---|
| Fetch in effect with a **cancellation flag** | `frontend/src/app/athlete/dashboard/page.tsx` | `let cancelled = false; … return () => { cancelled = true }` stops a slow response from setting state after unmount or a param change (a race condition) |
| Loading / error / data triple | same file | Separate `loading`, `error` and `athlete` states, plus `try/finally` |
| Code splitting | same file | `dynamic(() => import('BodyMap'), { ssr: false, loading })`: heavy SVG/canvas components load lazily and skip SSR |
| Lazy library import | `frontend/src/lib/pdfSlice.ts` | `pdf-lib` is imported dynamically, only when an upload is too big, so most users never download it |
| Custom hook syncing state ↔ URL | `frontend/src/lib/useUrlParam.ts` | Reads the param on mount, `pushState`/`replaceState` on change, listens to `popstate` so Back/Forward work. Push for drill-downs, replace for filters. Deep-linkable state |
| `useLayoutEffect` vs `useEffect` | `frontend/src/components/ui/InfoTip.tsx` | Measures the panel and shifts it inside the viewport **before paint** (no flicker). Falls back to `useEffect` on the server to avoid the SSR warning |
| `useId` | InfoTip | Stable ids for `aria-controls` that match between server and client |
| Effect cleanup | everywhere | Every `addEventListener` has a matching removal in the cleanup |

**StrictMode gotcha you hit:** a "skip the first run" ref in `useUrlParam` broke
deep links, because StrictMode runs mount effects twice in dev. The `ready` state
replaced it. Interviewers love StrictMode questions.

**No data-fetching library (React Query/SWR).** Be ready for "why not?": a small
app, few shared queries, and the team stack was fixed. Then say what you'd gain
from one: caching, dedupe, refetch-on-focus, and no hand-written cancellation
flags.

---

## 5. CSS and the design system

- **Tokens:** type `--fs-2xs…2xl`, radius `--r-xs…lg`, spacing `--sp-xs…xl`,
  shadows `--shadow-xs…lg`, motion `--dur` and `--ease`. Named by **role, not
  size**. Before this there were 31 font-size literals in the CSS and about 160
  inline ones in the markup.
- **Dark mode:** a `data-theme="dark"` attribute on `<html>` overrides the
  variables. The choice is saved in localStorage, and `color-scheme` is set per
  theme so native checkboxes and scrollbars follow it.
- **Colour has roles:** `--risk-*` is the fill, `--risk-*-ink` is text on a card,
  `--on-risk-*` is text on top of that fill. This came from measured contrast
  failures (amber text measured 2.56:1 against the 4.5:1 AA minimum).
- **Three colour systems with separate jobs:** band (clinical state), tier (score
  quality), series (counts). Rule: never paint a count in a status colour.
- **Responsive:** `.card-row` layout primitive, `.table-wrap` for horizontally
  scrolling tables, a mobile nav drawer with a scrim, and Escape to close. Checked
  at 1440 / 1024 / 390 and **320px** (WCAG reflow).

---

## 6. Accessibility (a differentiator; most interns can't talk about this)

- Skip-to-content link, and `<main tabIndex={-1}>` so focus actually moves there.
- Every `.alert` gets `role="alert"` or `role="status"`, so screen readers
  announce it.
- **InfoTip** opens on **hover, focus and tap**, closes on Escape and on an outside
  click, and uses `aria-expanded` and `aria-controls`. Hover alone is unreachable
  from keyboard and touch screens.
- `ChartTable` adds a "Show as table" option for charts whose values are only
  drawn.
- Focus ring uses `--focus-ring`, because the brand gold measured only 1.63:1
  against white.
- A risk band is never named by colour alone: there's always a word next to it
  (colour-blind users).
- Automated: `npm run verify:contrast` reads computed colours out of real Chrome
  across 24 pages × 2 themes, and `verify:a11y` checks heading order.

---

## 7. Security on the frontend

- **CSP with a per-request nonce** in `frontend/src/middleware.ts`:
  `script-src 'self' 'nonce-…' 'strict-dynamic'`, no `unsafe-inline` or
  `unsafe-eval` in production. `connect-src` is derived from the API URL, plus
  `frame-ancestors 'none'` against clickjacking.
- Other headers in `frontend/next.config.js`: `X-Frame-Options`,
  `Referrer-Policy` (URLs carry IC numbers), `nosniff`, `Permissions-Policy`.
- Be able to explain: **what a nonce is** (a random value per response; only
  scripts carrying it run) and **what `strict-dynamic` does** (trust passes on to
  scripts loaded by a trusted script).

---

## 8. Testing the frontend

| Kind | Tooling | Example |
|---|---|---|
| Unit | Jest | `frontend/src/lib/*.test.ts`: num, periods, rank, auth… (35 suites / 582 tests) |
| Component | Jest + React Testing Library + jsdom | `OverallRiskBadge.test.tsx`, `DashboardLayout.test.tsx` |
| Page mount | RTL | `frontend/src/app/athlete/dashboard/page.test.tsx`: renders against a **sparse payload** (no screening, empty risks) |
| E2E | Puppeteer (real Chrome) | 194 checks: auth boundaries, pages render, no `NaN`/`undefined` on screen |
| Mutation testing | custom script | Break the code on purpose; the test must fail |

Good stories:

- The fetch stub is a **router that throws on unknown paths**, so a page that
  gains a new fetch fails loudly instead of getting the wrong data.
- `textContent` joins text across elements with no space, so a `\b` regex on a
  *negative* assertion passes against the very bug it guards.
- Tests are pinned to UTC because the dev machine is in Malaysia time, which made
  date tests pass for the wrong reason.

---

## 9. Database (MySQL + Sequelize)

Setup in `backend/src/config/db.js`; models in `backend/src/models/`.

**Nine tables:** `User`, `Athlete`, `AthleteDiscipline`, `Screening`,
`MuscleFlag`, `CohortThreshold`, `CohortNormVersion`, `Setting`, `AuditLog`.

**Relationships** (`backend/src/models/index.js`): Athlete 1→N Screening,
MuscleFlag and AthleteDiscipline, all keyed on `athleteId`, which is the athlete's
**IC number** (a VARCHAR natural key, not an auto-increment). `User.athleteId` is
a soft link, not a hard foreign key.

**Things to be able to explain:**

- **ORM vs raw SQL:** Sequelize gives you models, validation, hooks and
  associations, and protects against SQL injection through parameterised queries.
- **Column types** (`backend/src/models/Screening.js`): `DECIMAL(5,2)` for scores
  (exact, unlike FLOAT), `ENUM` for bands and roles, `JSON` for nested report data
  (subitems, prescription), `TEXT` for notes. `underscored: true` maps
  `camelCase` names to `snake_case` columns.
- **ENUM ordering is load-bearing:** MySQL stores an ENUM value by its index, so
  reordering the list silently changes what existing rows mean. That's why
  `ROLES` is append-only.
- **Unique composite index** `(athlete_id, assessed_at)` on `screenings`:
  committing the same report twice used to create a fake "retest" with zero change
  on every score, which corrupted the reliability statistics. Now it's idempotent.
  (Also: MySQL treats NULLs as distinct in unique indexes.)
- **Hooks** (`backend/src/models/User.js`): `beforeSave` hashes the password with
  bcrypt. Email is normalised in a setter and validated in `validate`.
- **Connection pool:** max 5 locally, 2 on Vercel (serverless instances each hold
  their own pool), retries on `ECONNRESET`, TLS required for the hosted Aiven
  database.
- **Serialization layer** (`backend/src/utils/serialize.js`): flat columns are
  reshaped into the nested `risks` / `myodynamia` / `tension` objects the frontend
  reads, and **clinician notes are stripped** unless the viewer is medical or
  admin. "The response shape is an API contract separate from the table shape."
- **Append-only audit log:** the actor's name and role are copied onto each row
  instead of joined, so the trail doesn't change when a user is renamed.
- **Migrations:** there are explicit migration scripts ("expand, then deploy": add
  nullable columns first, then ship code that reads them), because a deploy that
  SELECTs a missing column breaks every query. That actually happened on hosted,
  and `npm run verify:schema` now checks `information_schema`.
- **N+1 avoided:** cohort recompute (`backend/src/utils/cohorts.js`) preloads all
  rows once instead of one `findOne` per cohort.

**Weak spots, if probed:** the app connects as MySQL `root` (open by decision; the
GRANT for a limited user is written in `docs/SECURITY.md`), and some data lives in
JSON columns, which you can't index or constrain as easily as normalised tables.

---

## 10. Questions to rehearse out loud

1. Walk me through what happens from typing an address to seeing a dashboard.
   (middleware nonce → HTML → hydrate → DashboardLayout gate → /auth/me → page
   fetch → render)
2. Where is the security boundary, frontend or backend? (backend; the frontend
   gate is UX)
3. localStorage vs cookies for JWTs: trade-offs?
4. Why does `useEffect` with an array prop re-run every render, and how did you
   fix it?
5. `useEffect` vs `useLayoutEffect`, with your own example.
6. How do you avoid a state update after unmount?
7. How does dark mode work without a flash? (variables + `data-theme`)
8. How did you make a tooltip accessible?
9. What's a CSP nonce and why did you need `force-dynamic`?
10. How did you test a page that makes four different fetches?
11. Why a natural key (IC number) instead of an auto-increment id? (Downsides:
    it's personal data, it's long, and a correction means updating it everywhere)
12. What's an N+1 query, and did you hit one?
13. If you had another month, what would you change? (cookie auth + server
    components, React Query, more page-level tests)
