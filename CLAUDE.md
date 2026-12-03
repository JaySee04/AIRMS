# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project context

**SPIRiT (Sports Performance, Injury Risk & Technology)** is JC's Final Year Project. Every name a person sees is SPIRiT — the web app, PDFs, emails, the system guide and the user-facing docs — with the caduceus logo in `frontend/public/images/spirit-*.png` and `frontend/src/app/icon.png`. It was called **AIRMS** until 2026-11-03 (DD §166), and that name deliberately survives in technical identifiers only: the repo and folder names, `airms.isn.gov.my`, the database, the `airms-*` services, `AIRMS_*` env vars and the `airms_*` browser storage keys (renaming those signs every user out). Do not "finish" the rename into those. Stakeholder: **Dr Thung** at Institut Sukan Negara (ISN). Supervisor: **Dr Hoo Wai Lam**. This is a graded academic artifact — every architectural decision needs to be defensible in viva voce, not just shippable.

**Mission:** *turn ISN's existing HoloMotion screening reports into a risk signal a clinician, a coach and an athlete can each act on — without any of them needing to read a PDF.* Ingest what ISN already produces (the HoloMotion PDF is the **single source of truth**), score each athlete against their real peer cohort rather than a published threshold, and deliver that one explainable verdict in four role-shaped views. Norms are institution-governed (approved, versioned, auditable); the clinician can always override with a note; the athlete's name is redacted on-device before any image leaves the machine.

Full **mission / vision / non-goals** — including the list of features that were deliberately cut and must not be revived — is at the top of [`docs/README_FOR_CLAUDE_CODE.md`](docs/README_FOR_CLAUDE_CODE.md). Read it before proposing anything new.

## Required reading before non-trivial work

The project ships its own extensive docs. Treat these as the source of truth — they win over inferences from code:

1. [`docs/README_FOR_CLAUDE_CODE.md`](docs/README_FOR_CLAUDE_CODE.md) — entry point, reading order, communication norms
2. [`docs/MASTER_CLARIFICATIONS.md`](docs/MASTER_CLARIFICATIONS.md) — locked architectural decisions; **this file wins** when other docs disagree
3. [`docs/MODULES_STATUS.md`](docs/MODULES_STATUS.md) — what's shipped vs deferred per module
4. [`docs/PROJECT_GUIDE.md`](docs/PROJECT_GUIDE.md) — file-level map (models, routes, components, pages)
5. [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md) — read before suggesting "improvements" that may have already been considered and rejected
6. [`docs/FYP_RUBRICS.md`](docs/FYP_RUBRICS.md) — current rubric weighting + pre-viva punch list
7. [`docs/PERMISSIONS.md`](docs/PERMISSIONS.md) — **who can actually do what**, measured by calling all 67 endpoints as every role rather than described. Read before touching RBAC, and before answering a viva question about access. Its §3 records four things that **were** open and how each was settled — they are decided, not pending
8. [`docs/SILENT_FAILURES.md`](docs/SILENT_FAILURES.md) — **the defect class this project keeps producing** (a wrong answer that looks like a right one), its six sub-patterns, the hypotheses that sweep for each, and the standing guards. Read before an audit or a bug hunt; add to it when a new instance is found
9. [`docs/SYSTEM_MAP.md`](docs/SYSTEM_MAP.md) — **every attribute of the system, GENERATED from the code**: 9 models with all 144 columns and their enum values, 67 endpoints with their rbac list and permission gate, 25 pages with their allowedRoles, every setting and default, audited action, shared fact, env var and npm script. Regenerate with `cd backend; npm run map`. This is the *what*; DESIGN_DECISIONS is the *why*
10. [`docs/SECURITY.md`](docs/SECURITY.md) — **the security posture, MEASURED**: nine
    checks (rate limiting, secrets, RLS, env vars in git, input validation, public
    tables, protected routes, stack traces, audit logs), each with the command that
    produced the answer. Two gaps were found and fixed on 2026-09-13; one item —
    the app connecting to MySQL as `root` — is **open by decision** with the
    `GRANT` written out. Read it before answering a viva question about security,
    and re-run the commands before quoting a number. DD §97 records the reasoning
11. [`docs/fyp/VIVA_FYP2.md`](docs/fyp/VIVA_FYP2.md) — **the FYP II viva dossier**: the thesis, the fifteen hard questions with citations, the weaknesses to volunteer, the demo landmines, and every headline number measured against the live database rather than quoted from a doc. `VIVA_SCRIPT.md` / `VIVA_ANSWERS.md` are frozen FYP I artefacts — this is their successor. Re-measure §2 before quoting it.

## Commands

All commands run from project root (PowerShell on Windows; backtick is the line-continuation char, not `\`):

```powershell
# First-time setup
npm install                # root deps (concurrently)
npm run sync:shared        # regenerate backend/src/shared/facts.js and
                           # frontend/src/lib/shared/facts.ts from shared/facts.js.
                           # Run this after ANY edit to shared/facts.js - both test
                           # suites fail if a committed copy is stale (DD 53).
npm run install:all        # installs root + backend + frontend
npm run seed               # drops + reseeds MySQL with deterministic PRNG (seed=42)
cd backend; npm run audit:access     # call all 67 endpoints as each non-admin role and print
                                     # the matrix. Needs `npm run dev` running. FAILS if any
                                     # read-only role REACHES a write (403 expected, not 404 -
                                     # a 404 means it got past the guard). ALSO calls every
                                     # endpoint with NO TOKEN and FAILS if any but the four
                                     # sign-in routes answers anything other than 401 (added
                                     # 2026-09-12, DD 84b). Every other probe here sends a
                                     # token, so the matrix used to print "coverage: every
                                     # endpoint is probed" while making no claim at all about
                                     # the anonymous caller - a route registered without
                                     # `auth` would have shown up working for all four roles,
                                     # exactly as intended, with nothing saying it was also
                                     # open to the internet. All 66 refuse; the point is that
                                     # it stays that way. The open-by-design set is DERIVED
                                     # from the EXEMPT map's reason rather than listed twice.
                                     # See DESIGN_DECISIONS 43 and docs/SILENT_FAILURES.md 3b.
cd backend; npm run coverage         # 82.4% statements / 72.3% branches (re-measured 2026-10-05; it was
                                     # 77.0/67.5, and before that 79.6/67.8 having DRIFTED DOWN while
                                     # the docs kept the old figure — the same class as the rfloat
                                     # rationale). Route handlers WERE the gap (screeningReports 7%,
                                     # audit 19%); tests/reportRoutes.test.js took them to 44% / 42%
                                     # by driving the real routers with supertest, and on 2026-10-05
                                     # screeningReports.js went 40.9% -> 91.9% statements
                                     # (30.8% -> 66.8% branches, 22% -> 92% functions).
                                     # WHAT CLOSED IT WAS POPULATED DATA, not more routes. Every case
                                     # until then ran against EMPTY model mocks, which covers routing,
                                     # refusals and the audit trail and leaves every DRAWING body
                                     # untouched — each sits behind an `if (rows.length)`, and that was
                                     # most of the uncovered file. It is also where the defects have
                                     # actually been: §105 shipped a release whose Programme Activity
                                     # DOCUMENT quoted a poorer KPI set than the PAGE it mirrors, and
                                     # §30b had bar()'s value column overprinting the row beneath it.
                                     # Both were found by printing six reports and READING them.
                                     # THE FAILURE THOSE CASES WATCH FOR IS A TRUNCATED PDF. These
                                     # handlers stream, so by the time drawing starts headersSent is
                                     # true and the catch CANNOT answer 500 — it calls res.end(), and
                                     # the operator gets HTTP 200 with a .pdf that may not open. So the
                                     # assertions are on the document's %%EOF trailer, never the status.
                                     # Six registered mutations cover the content claims (§20's audit
                                     # action, the activity log's scope line / cap / empty-selection
                                     # copy, the individual report's override disclosure and muscle-flag
                                     # SIDE). One of those SURVIVED first time: the override test
                                     # asserted /Clinician override/, which pdfDraw's keyFindings() and
                                     # interpret() each emit anyway, so it passed with the route's own
                                     # line deleted — it now asserts the phrase only the route writes,
                                     # naming what the override REPLACED.
                                     # The FRONTEND was the remaining blind spot and is
                                     # now partly closed: e2e (194 checks), FIVE jsdom component
                                     # suites, and since 2026-09-12 ONE test that mounts a page.tsx
                                     # (athlete/dashboard - DD 85d). The other 25 authenticated
                                     # pages are still covered by e2e or by nobody. Coverage needed
                                     # a missing transitive dep (fs.realpath) before it would run.
cd backend; npm run mutate           # BREAK each registered guard on purpose and prove its
                                     # test fails. A surviving mutation exits non-zero: the
                                     # test is not testing what it claims. 163 guards across
                                     # both packages. 158 are EXERCISED here; five are
                                     # listed with a `skip` because only a real browser
                                     # can see them — one is layout (jsdom computes none,
                                     # e2e 4l), three are HISTORY (jsdom's stub fires
                                     # no popstate for a real back, e2e 9b/9c) and one is
                                     # FOCUS (the skip link, e2e 9d). Each skip
                                     # names the e2e check that catches it, and each was
                                     # proven by breaking it under `npm run e2e`. A skip is REPORTED every run and is
                                     # never counted as caught — a guard left OUT of this
                                     # file looks exactly like one nobody wrote, which is
                                     # how section 123's guard retired itself while the
                                     # registry kept counting it. NOT part of `npx jest` — it spawns a
                                     # jest run per mutation (tens of seconds). Run it before
                                     # committing a change to a guard, and add an entry when
                                     # you write a new one. Four defects (SILENT_FAILURES
                                     # 3l/3n/3o/3p) were a check and its own test agreeing
                                     # while both were wrong; this is the standing answer.
                                     # IT NO LONGER NEEDS THE DEV PORTS FREE (2026-09-29,
                                     # DD 121.10). It used to: tests/preflightPorts.test.js
                                     # probed the REAL 3000/5000 and SKIPPED its message
                                     # cases when they were held, so the runner reported
                                     # "1 of 84 NOT caught" against a guard that is in fact
                                     # perfectly well tested. That false red was waved
                                     # through as environmental three times in one session
                                     # — which is precisely how a REAL one gets waved
                                     # through. The fixture now owns a private pair via
                                     # AIRMS_WEB_PORT / AIRMS_API_PORT, nothing skips, and
                                     # 84/84 is measured BOTH with the dev servers up and
                                     # with them stopped.
                                     # The runner is itself verified, and since 2026-09-29 that
                                     # is a STANDING control rather than a one-time check
                                     # (§119.2). Entry #1 is `control: true`: it edits a
                                     # COMMENT, which cannot change behaviour, so the test must
                                     # still PASS — the verdict is inverted, and a control that
                                     # is "caught" fails the whole run. Without it, a runner
                                     # whose runTest always reported failure would print
                                     # "caught" for all 83 others and certify an empty registry
                                     # as healthy; measured by forcing that break, which made
                                     # two logger guards report "all 2 mutations caught — every
                                     # guard listed here can fail" while proving nothing. The
                                     # older claim here ("a control mutation ... reports
                                     # SURVIVED") was true as a MANUAL check, done once and
                                     # never re-run. A stale registry entry still errors rather
                                     # than passing, and guard files are restored in a finally
                                     # (checked with `git status` after a deliberately failing
                                     # run).
cd backend; npm run map              # regenerate docs/SYSTEM_MAP.md - the inventory of every
                                     # model column, endpoint+roles, page, setting, audit action,
                                     # shared fact, env var and script, READ FROM THE CODE. Needs
                                     # no database. Both suites fail if the committed copy is
                                     # stale, and each section is checked against an independent
                                     # count - the first route parser silently found 15 of 59
                                     # endpoints and rendered a plausible table (DD 56.3).
cd backend; npm run measure:facts    # print the headline numbers MEASURED from the database
                                     # (roster, band split, cohort sizes, reliability pairs,
                                     # the norms in force). Run it BEFORE quoting a number in
                                     # the report or the viva - the docs have carried four
                                     # different band splits, all true when written. See
                                     # docs/SILENT_FAILURES.md H7.
cd backend; npm run migrate:escalation-response   # add screenings.response_outcome /
                                     # response_note / response_by / response_at (DD 103).
                                     # WHAT A CLINICIAN DID about an escalation. The only audited
                                     # clinical act used to be the OVERRIDE — which says the band is
                                     # WRONG — so a clinician who AGREED with a red band and acted on
                                     # it left no institutional record at all. "Mark reviewed" was not
                                     # that record and must not be rebuilt as one: it was a private
                                     # bookmark keyed `reviewed:<userId>` in settings, unaudited on
                                     # purpose, and was REMOVED in DD 107 because it let a queue be
                                     # cleared without a record being opened. This is a separate,
                                     # audited act (`escalation.response`), and Programme Activity draws
                                     # response rate / outstanding / median days from it.
                                     # The OUTCOME VOCABULARY is in shared/facts.js
                                     # (RESPONSE_OUTCOMES) because the route validates against it and
                                     # the picker renders from it — offered-but-rejected is §42 in a
                                     # clinical setting. Ordered least to most intervention and NOT a
                                     # severity scale. All four columns are nullable, so EXPAND THEN
                                     # DEPLOY: a migrated database serves the old code, but the model
                                     # now SELECTs them, so deploying first answers "Unknown column
                                     # 'response_outcome'" on every screening query. NOT APPLIED ON
                                     # HOSTED as of 2026-09-22. This line has now been wrong TWICE, in
                                     # the same direction, by the same mistake:
                                     #   1st: "measured 2026-09-16" — a bare findByPk answering 200,
                                     #        run before the push, against a build predating the
                                     #        columns. A build cannot select what it does not declare.
                                     #   2nd: "INDICATOR_ATTRS names the four response_* columns and
                                     #        GET /athletes answers 200" — same error wearing a new
                                     #        hat. INDICATOR_ATTRS names them in the CURRENT source;
                                     #        the DEPLOYED build predates 14ee432 (2026-09-14) and its
                                     #        copy does not, which is exactly why /athletes still 200s.
                                     # Reasoning about a deployed build from the working tree is the
                                     # trap, and knowing about it was not enough to avoid it.
                                     # SETTLED BY information_schema, which cannot be fooled this way:
                                     # `npm run verify:schema -- --url … --insecure` §4 reports SIX
                                     # missing columns on hosted — norm_version_id, scored_at AND all
                                     # four response_*. Ask the database about the database.
cd backend; npm run migrate:norm-stamp   # add screenings.norm_version_id + scored_at (DD 96).
                                     # WHICH RULER measured each band, and when. recomputeIndicators()
                                     # rescores only each athlete's LATEST screening, so older rows keep
                                     # the band they had when they last WERE the latest - correct for the
                                     # athlete's record, WRONG for a chart comparing periods, which was
                                     # drawing a change of NORMS as a change in the squad. Measured: Q2
                                     # 2026 held 18 rows scored 2026-08-23 beside 21 scored 2026-09-10,
                                     # with the pinned version created 2026-08-24 - BETWEEN them.
                                     # Existing rows are deliberately NOT back-filled: inventing
                                     # provenance for verdicts whose provenance is unknown is the exact
                                     # defect class this project exists to avoid. They report as
                                     # `unknown`, and the card says so. NOT APPLIED ON HOSTED — this
                                     # line claimed it WAS, on the 2026-09-16 probe described above,
                                     # and that was wrong twice. RETRACTED 2026-09-22.
                                     #   1. The probe ran BEFORE the push (its own commit message says
                                     #      "checked before pushing"), so it measured the build then
                                     #      deployed — which PREDATED these columns and therefore could
                                     #      not select them. A bare findByPk proves a column exists only
                                     #      if the MODEL DOING THE SELECTING declares it. Same endpoint
                                     #      today: 500.
                                     #   2. "no longer SELECTed by any read path (§106 took the band
                                     #      mix), so the routes that would surface a missing column are
                                     #      now the WRITES" — false. latestScreeningsByAthlete() in
                                     #      utils/cohorts.js selects with `attributes: { exclude:
                                     #      ['summaryText','muscleFlags'] }`, and an EXCLUDE clause makes
                                     #      Sequelize name every OTHER column explicitly. Printed SQL:
                                     #      `norm_version_id` AS `normVersionId`, `scored_at` AS
                                     #      `scoredAt`. A grep for the column NAME finds nothing, which
                                     #      is how the claim survived being written down.
                                     # MEASURED on the hosted API 2026-09-22: /athletes 200 and
                                     # /screenings/athlete/:id 200 (explicit narrow attribute lists),
                                     # /athletes/:id 500, /screenings/:id/full 500, /decisions 500 — the
                                     # failing set is exactly the paths that run the exclude-form query.
                                     # escalation-response IS applied (INDICATOR_ATTRS names the four
                                     # response_* columns and /athletes answers 200); norm-stamp is not.
                                     # RUN THIS AGAINST HOSTED BEFORE THE NEXT DEPLOY — --dry-run first,
                                     # which reports definitively which columns are missing.
cd backend; npm run bootstrap:admin -- --email "x@isn.gov.my" --name "Name"
                                     # create the FIRST administrator on an EMPTY database, and
                                     # print a one-time activation code. Added 2026-09-22 for the
                                     # ISN self-hosted install (docs/DEPLOY_ISN.md), because there
                                     # was NO way to get an account on a database that had not been
                                     # SEEDED: there is no self-registration by design, POST
                                     # /api/users needs a signed-in admin, and seeder.js was the
                                     # only other source. So a real deployment had to choose between
                                     # an institution's live database holding ~60 fabricated
                                     # athletes plus five accounts whose password is published in
                                     # these docs, or a schema nobody could ever log in to.
                                     # No password is set — a random one is hashed and discarded, so
                                     # whoever runs it CANNOT sign in as the admin they created; the
                                     # owner sets the first real credential at /activate. The code is
                                     # PRINTED rather than emailed because a fresh install usually
                                     # has no SMTP, and an invitation that silently fails to send —
                                     # for the one account that creates all the others — locks the
                                     # institution out. REFUSES if any user exists (--force-second-admin
                                     # is the recovery path): a script that could mint an admin on a
                                     # live system would undo the whole access model.
#   `npm run seed` REFUSES to run against what looks like a real installation
#   (2026-09-22): NODE_ENV=production, or a database holding user accounts that are
#   not the demo ones — the demo list DERIVED from buildUsers(), not retyped. It
#   prints the target it was pointed at. `--force` overrides. It drops every table
#   and inserts fabricated data, which is right for development and catastrophic
#   against an institution's; it was one command away with no confirmation.
cd backend; npm run verify:data      # IS THIS DATABASE FREE OF FABRICATED DATA? READ-ONLY.
                                     # The question nothing else could answer (2026-10-12, DD 162).
                                     # verify:install reads CONFIGURATION, verify:schema reads the
                                     # SCHEMA, verify:claims reads BEHAVIOUR — so an install can be
                                     # green on all three while serving sixty invented athletes
                                     # beside the real ones. Nobody was asking the TABLES.
                                     # Six checks, and ANY fabricated artefact is a blocker: there
                                     # is no safe amount of fake patient data in a clinical system,
                                     # and "we know which ones are fake" is exactly the knowledge
                                     # that does not survive a handover. Demo accounts (DERIVED from
                                     # buildUsers(), never retyped — a demo account added later must
                                     # not quietly stop counting as one); the published password
                                     # WHEREVER it appears (NOT redundant with the first: somebody
                                     # copies `airms2026` out of these docs while setting up, and
                                     # that account passes every other check — proven by planting it
                                     # on a bootstrapped real admin); known fixture athletes; the ISN
                                     # directory mode; THE NORMS IN FORCE; and the audit trail.
                                     # THE NORMS CHECK IS THE SUBTLE ONE. A cohort norm is the ruler
                                     # every band is measured against, so norms computed over
                                     # fabricated athletes score a real athlete against invented
                                     # peers and the verdict looks exactly like a real one.
                                     # The audit finding is a WARNING, not a blocker — audit_logs is
                                     # append-only with no delete path, so it cannot be "fixed"
                                     # without dropping the table, which is a decision rather than a
                                     # remedy a script should imply.
                                     # MEASURED BOTH WAYS, because a check that has only ever said
                                     # "not ready" is untested where it counts: seeded dev database
                                     # exit 1 (5 blockers), a clean install built the way ISN would
                                     # (empty schema -> bootstrap:admin -> AIRMS_ISN_DIRECTORY=none)
                                     # exit 0, and that same clean install with the password planted
                                     # exit 1 on that check alone.
                                     # It deliberately CANNOT name the ~60 seeded athletes: they
                                     # carry no marker, and guessing which roster rows are fake would
                                     # be worse than saying so. The remedy for a seeded database is
                                     # an EMPTY one, not a cleanup pass.
cd backend; npm run verify:schema    # compare the LIVE database against what the models declare.
                                     # READ-ONLY. FOUR sections: redundant indexes in the database,
                                     # index DRIFT between models and database, redundancy declared
                                     # in the models, and — since 2026-09-22 — COLUMN DRIFT.
                                     # The column section is the one that matters before a deploy:
                                     # it asks information_schema whether every model-declared column
                                     # exists, which is the ONLY thing that proves a migration landed.
                                     # An endpoint answering 200 does not, and six days of a broken
                                     # hosted API turned on exactly that mistake (DD 113,
                                     # SILENT_FAILURES 3z). MISSING is the finding that matters;
                                     # EXTRA is usually a retired field. Point it at hosted with
                                     # --url/--ca BEFORE pushing — see docs/DEPLOY.md. Takes --url/--ca/--insecure like the
                                     # migrations, so it can be pointed at the hosted Aiven database.
                                     # EVERY OTHER GUARD HERE READS THE CODE - schema is STATE, and
                                     # it drifts where nothing can see it. It found `screenings`
                                     # carrying TWO indexes on identical columns, only one of which
                                     # any model declared: a fresh `npm run seed` and this machine
                                     # had DIFFERENT schemas (DD 94.2). It deliberately does NOT
                                     # report "too wide" VARCHARs - InnoDB stores them
                                     # variable-length, so narrowing reclaims nothing, and the
                                     # observed maxima come from FABRICATED seed data: longest
                                     # seeded name 28 chars, longest REAL name already in
                                     # src/mock/isnDirectory.js is 37 (DD 94.3).
cd backend; npm run migrate:drop-redundant-indexes   # drop what verify:schema reports. Idempotent,
                                     # --dry-run prints the statements, and it RE-DERIVES redundancy
                                     # from information_schema rather than trusting index names - it
                                     # refuses if the covering index is missing or does not actually
                                     # cover. LOCAL ONLY so far; the hosted database is expected to
                                     # hold both and is untouched on purpose (DD 94.6).
cd backend; node scripts/assert-fresh.js   # IS THE RUNNING SERVER THE CODE YOU ARE READING?
                                     # Compares /api/health's `build` (utils/buildId.js — a
                                     # digest of every .js under backend/src) against this
                                     # working tree, and exits 1 on a mismatch. Added
                                     # 2026-09-28 (DD 117) after the inference "a running
                                     # instance reflects the source" was wrong TWICE in one
                                     # day: the six-day hosted outage probed from the working
                                     # tree (§113), and a restart that failed on a port the
                                     # old server still held, so an "after" measurement came
                                     # from the "before" build and reported no change
                                     # (§116.5). Neither failed loudly; both produced a
                                     # plausible number. `--url` for another target,
                                     # `--strict` to fail rather than warn when the instance
                                     # predates the field (the HOSTED one does, until the
                                     # next deploy). verify:claims calls it BEFORE measuring
                                     # anything. Line endings are normalised before hashing —
                                     # .gitattributes checks out eol=lf, so without that every
                                     # local-vs-hosted comparison would cry "stale".
                                     # 89.5 ms once per process (88 files), then ~0, and only
                                     # /api/health computes it.
cd backend; npm run verify:textlayer -- scripts/samples/nazwan.pdf
                                     # does the TEXT-LAYER path read a real report
                                     # EXACTLY? (§112/§114 — the reason an expanded
                                     # report costs zero tokens). Compares every field
                                     # against transcribed ground truth.
                                     # ONE ROW FAILS BY DESIGN and that is fine: the
                                     # comparator's `summary read` is a PRESENCE check,
                                     # and this path DECLINES the Summary rather than
                                     # emitting letter-spaced mush (§70 wants it
                                     # verbatim or not at all). Everything else is
                                     # compared BY VALUE.
                                     # IT COULD NOT FAIL ON A WRONG VALUE UNTIL
                                     # 2026-10-08 (DD 146). The exit was
                                     # `behaviourFailures ? 1 : (run.status === null ?
                                     # 1 : 0)` — every non-null comparator status maps
                                     # to 0 — so the ground-truth comparison was
                                     # computed, printed in red, and discarded.
                                     # Measured: forcing `mobility` 71 -> 42 made the
                                     # comparator exit 1 naming the row, and this script
                                     # still exited 0. It was written that way to swallow
                                     # the one sanctioned row and swallowed the verdict
                                     # with it. The predicate is now in
                                     # scripts/lib/expectedDivergence.js so jest can
                                     # reach it (the script needs a real PDF and a
                                     # subprocess), with four registered mutations.
cd backend; npm run bodymap:proof    # THE FIGURE, BESIDE THE INSTRUMENT'S OWN FIGURE —
                                     # before anything about it is built (§160). Writes a
                                     # self-contained HTML sheet to scripts/samples/ (gitignored):
                                     # HoloMotion's Muscle Imbalance page rendered out of a real
                                     # report, our front/back figures beside it, both themes, and
                                     # THE SAME FINDINGS LIT on both — the flags are read from the
                                     # PDF by the production text-layer extractor, not invented,
                                     # so any difference is ours.
                                     # Needs no dev server and writes nothing into the app.
                                     # OPENS ITSELF in the default browser; `-- --no-open`
                                     # for CI. Printing a path into a terminal and leaving
                                     # the reader to find it is the friction that stops a
                                     # review step happening at all.
                                     # WHY: §144 was a full redraw — ~900 lines, 25 tests, three
                                     # doc sections — built, committed and deployed before JC saw
                                     # a single picture, then reverted on sight (§152). The loop
                                     # was the fault, not the geometry. A render costs 30 seconds.
                                     # It is also the only automated form of the body-map lock's
                                     # standing order, "AND THEN RENDER A REPORT AND LOOK AT IT".
                                     # `-- --pdf <file>` for another report, `--page N` for the
                                     # compact layout (no text layer, so the page cannot be found
                                     # by searching for "Muscle Imbalance").
                                     # EXITS 1 if the reference page did not render or NO FLAGS
                                     # LIT — a blank figure beside a flagged reference page is the
                                     # failure to look for, and rule 2 says it must not read clean.
cd backend; npm run verify:reports              # can each role DOWNLOAD the reports it is entitled to?
cd backend; npm run verify:reports -- --hosted  # ...from the deployed instance (25/25 on 2026-10-05)
                                     # 5 reports x 5 roles, and it asserts the PDF's %%EOF
                                     # TRAILER rather than the status code. These routes STREAM:
                                     # startDoc() commits the response to being a PDF, so once
                                     # drawing has begun headersSent is true and the catch cannot
                                     # answer 500 — it calls res.end(). A mid-draw failure arrives
                                     # as HTTP 200 with a file that may not open.
                                     # WHY IT EXISTS: every PDF report answered 500 on hosted for
                                     # TWENTY-THREE DAYS (2026-09-12 to 2026-10-05) while SEVEN
                                     # guards reported green. pdfkit 0.18 -> 0.20.2 moved its
                                     # standard-font metrics behind the package `exports` map, so
                                     # Vercel's tracer stopped bundling them; pdfkit ITSELF was
                                     # traced, so the router mounted and it failed per-request
                                     # instead of at boot. Fixed by naming the directory in
                                     # backend/vercel.json includeFiles, which already did exactly
                                     # this for three other packages. THE SOURCE WAS NEVER WRONG —
                                     # jest, mutate, audit:access, verify:claims --hosted, e2e and
                                     # verify:schema all read source or call JSON endpoints, and
                                     # none of them downloads a file. Exits 2 when it cannot sign
                                     # in, so an unmeasured run never reads as a clean one.
                                     # See docs/SILENT_FAILURES.md 4a and docs/DEPLOY.md.
cd backend; npm run verify:claims    # check the OPERATIONAL claims against a RUNNING instance and
                                     # print the measured number for each. Needs `npm run dev`.
cd backend; npm run verify:claims -- --hosted   # ...against the deployed API (12/12 on 2026-10-07)
                                     # Every other guard checks the CODE - jest, `npm run map`,
                                     # `npm run mutate`, `npm run audit:access` all run against the
                                     # source or a local process. A whole class of claim is
                                     # invisible to all of them because it is only true or false of
                                     # a DEPLOYED system: SILENT_FAILURES 3r is the worked example,
                                     # where the login throttle was configured to count failures,
                                     # its own RateLimit header said failures, every test passed,
                                     # and the hosted instance counted REQUESTS for weeks. Reading
                                     # the code could never have said so; one request did.
                                     # Covers: the throttle counts failures and a success forgives
                                     # them; /auth/me is outside it; an athlete.view audit row
                                     # actually lands (§51 leans on that); the change marker is
                                     # honoured / clamped / falls back on garbage / cannot be
                                     # hidden by a future clock; and coach gets the feature while
                                     # still being refused the write. PACED deliberately - probing
                                     # the hosted API in a burst tripped Vercel's bot protection on
                                     # 2026-09-11 and locked this machine out for ~20 minutes;
                                     # VERIFY_PACE_MS raises the gap (use 1500 for hosted). The
                                     # throttle claims SKIP locally, because loopback is exempt
                                     # from the limiter by design and a green tick there would
                                     # mean nothing.
                                     # RUN IT ALONE AGAINST HOSTED (2026-10-07, DD 141). The login
                                     # throttle is keyed per IP, so the two throttle claims read a
                                     # counter that `verify:reports --hosted` (25 logins) and hosted
                                     # e2e also spend. Running them concurrently produced one
                                     # 11/12 that five re-runs could not reproduce — the worst thing
                                     # a check can emit, because there is nothing to diagnose and
                                     # nothing to dismiss. Those two claims now detect it (a drop
                                     # other than exactly 1 between consecutive failures, or `reset`
                                     # rising, which means the 15-minute window rolled mid-check) and
                                     # report NOT MEASURABLE with the readings, never FAIL — rule 2
                                     # pointing the direction it is usually not read in. Proven by
                                     # running a second paced caller alongside: `remaining 24 -> 22`,
                                     # both claims skipped with the remedy named.
cd backend; npm run mail:tick        # ONE scheduled-mail pass, then exit (§36). This is what an
                                     # OS scheduler runs; `npm run dev`'s in-process ticker does the
                                     # same thing hourly. MAIL_SCHEDULER=off disables the in-process
                                     # one for a deployment. See docs/DEPLOY.md.
cd backend/scripts; ./install-mail-task.ps1            # register the hourly Windows task (per-user).
                                                       # Runs windowless via run-hidden.vbs — a task action
                                                       # runs in the logged-on user's session, so pointing it
                                                       # at node.exe pops a console every hour. wscript still
                                                       # waits and still propagates the 0/1/2 exit code.
cd backend/scripts; ./install-mail-task.ps1 -ShowWindow # ...visible console instead, for debugging
cd backend/scripts; ./install-mail-task.ps1 -Uninstall # remove it
#   seeder.js runs ONLY when invoked directly (`if (require.main === module)`), so
#   `require()` is inert. It used to execute on import and cost a pinned norm plus
#   an audit trail. To check a file parses, use `node --check`, never `require()`.

# Day-to-day
npm run dev                # backend :5000 + frontend :3000 via concurrently
npm run dev:alt            # a SECOND instance on :3100 / :5100, beside the first.
                           # For when the default pair is held by somebody else's
                           # instance and freeing it is the wrong move — two people on
                           # one checkout, or a person inspecting while an agent runs
                           # e2e. THREE values move together (scripts/dev.js) or the
                           # second instance is subtly wrong rather than plainly
                           # broken: PORT, FRONTEND_URL (the backend's CORS allow-list
                           # must name the new web origin) and NEXT_PUBLIC_API_URL.
                           # Miss the second and every page renders its shell with
                           # empty panels, which looks exactly like the CSP failure and
                           # is not it; miss the third and the alternate frontend
                           # quietly drives the PRIMARY backend, so both instances
                           # share one session. This is NOT the CORS workaround gotcha
                           # 1 forbids — that is about widening CORS to paper over a
                           # STALE server; here the second origin is real and running.
                           # Verified in a real browser: :3100 called :5100 and nothing
                           # else, no CORS failure, cohort data rendered.
                           # Override for a third instance:
                           #   $env:AIRMS_WEB_PORT=3300; $env:AIRMS_API_PORT=5300; npm run dev
                           # 3100/5100 rather than 3001/5001 because `next dev` BUMPS to
                           # :3001 by itself, which is the exact confusion gotcha 1
                           # exists to stop; 3210 is taken by `npm run verify:csp`.
                           # WARNING: e2e / audit:access / verify:claims / verify:csp all
                           # target the DEFAULT pair. For an alt instance:
                           #   E2E_WEB=http://localhost:3100 `
                           #   E2E_API=http://localhost:5100/api npm run e2e
npm run dev:isn            # the ISN INSTALLATION, locally, on :3100 / :5100 —
                           # the same code with VISION_API_KEY cleared, which is
                           # the configuration an ISN server actually has
                           # (docs/DEPLOY_ISN.md). Runs BESIDE `npm run dev`, so
                           # the same report can be dropped into each and the
                           # difference observed rather than trusted.
                           #   npm run dev      :3000/:5000  provider configured,
                           #                                 mirrors Vercel
                           #   npm run dev:isn  :3100/:5100  no provider
                           # NOT a second version of the app and must not become
                           # one. Every ISN-mode behaviour is reached through
                           # isVisionConfigured(), so a divergence between the
                           # two can only ever be CONFIGURATION. An AIRMS_MODE
                           # flag with its own branches would be a simulation,
                           # and a simulation is where "works locally, fails
                           # there" lives — so the key is genuinely absent
                           # instead. dotenv cannot put it back: it does not
                           # override an already-set variable and '' counts as
                           # set. Measured, both running at once (2026-09-22):
                           #   :5000  configured=true  gemini-flash-lite-latest
                           #          expanded 38p -> 200, 518ms, 0 tokens
                           #   :5100  configured=false model=null
                           #          expanded 38p -> 200, 476ms, 0 tokens
                           #          compact 12p  -> 503,  17ms
                           # THE ONLY BEHAVIOURAL DIFFERENCE IS THE COMPACT
                           # LAYOUT. Since §114 an expanded report costs zero
                           # tokens on BOTH instances — the text layer wins even
                           # when a key is present — so the key now buys exactly
                           # one thing: the 12-page report ISN's older exports
                           # use. Re-measured 2026-09-28 on the THREE DEMO
                           # REPORTS through both at once (DD 112.8): 200 in
                           # ~230ms each, usage null on both, and the payloads
                           # are BYTE-IDENTICAL per report — 330/330 values
                           # against what is printed on the paper. "Configured"
                           # and "not configured" do not merely agree there,
                           # they emit the same bytes. Collides with dev:alt
                           # (same ports); the preflight refuses by name.
npm run dev:stop           # stop EVERY AIRMS dev server, both pairs. Kills the tree
                           # ROOTS, which is the whole point: killing the process that
                           # HOLDS the port stops the server but leaves `nodemon` alive
                           # ("app crashed - waiting for file changes before starting"),
                           # and nodemon restarts it the instant anything under
                           # backend/src changes. `npm run mutate` IS that — it edits a
                           # guard file, runs jest and restores it, 53 times — so running
                           # the mutation suite RESURRECTS every orphaned dev server on
                           # the machine at once. That is how two orphans with identical
                           # creation timestamps appeared after the ports had been
                           # verified free (2026-09-14). Reproduced deliberately: kill the
                           # listener -> :5000 free, nodemon idle; rewrite
                           # backend/src/utils/num.js byte-identically -> :5000 back.
                           # `taskkill /T` does not help — /T kills CHILDREN, and nodemon
                           # is the parent. It deliberately does NOT match shells: a
                           # command line containing "nodemon src/server.js" as an
                           # ARGUMENT matched the very PowerShell query searching for it,
                           # and killing somebody's terminal is worse than a stray server.
                           # Re-checks the ports afterwards and reports anything it could
                           # not explain rather than claiming success.
npm run dev:backend        # backend only
npm run dev:frontend       # frontend only

# Frontend type-check / lint
# `cd frontend; npx jest` IS NOT THE FRONTEND'S TEST SUITE (2026-09-29, DD 121.9).
# Several BACKEND guards read the frontend — systemMap inventories its npm scripts,
# codebaseHygiene checks the docs' quoted suite counts against it, guardCanaries
# demands a positive control from every corpus scanner including the frontend's. A
# frontend-only change shipped three backend failures across two commits because
# neither commit touched backend code and so neither ran `cd backend; npx jest`.
# Run BOTH before committing either.
#
# NEVER RUN `npm run mutate` AND `npx jest` AT THE SAME TIME (2026-10-08, §145).
# `mutate` EDITS SOURCE FILES IN PLACE — 116 of them, one at a time, restoring
# each in a finally — and several suites read those same files as TEXT
# (roleRouting, pageWiring, contrastPages, athleteDisclosure, codebaseHygiene).
# A concurrent jest therefore reads a file mid-mutation and fails on a defect
# that does not exist.
# MEASURED: 2 of 6 concurrent runs failed, 0 of 5 sequential ones did. One run
# reported 512 tests instead of 529, because a mutated file broke a whole suite
# at import.
# WHY THIS MATTERS MORE THAN IT SOUNDS: the failure names a REAL test and a REAL
# file, is gone on the re-run, and so reads exactly like §141's 11/12 — a
# one-off that will not reproduce, which is the worst thing a check can emit. It
# cost ~20 minutes here and the first instinct was to call it harness variance,
# which is the instinct §130.1 was corrected for. Run them one after the other.
cd frontend; npm run typecheck   # tsc --noEmit -p tsconfig.json. A NAMED script since
                                 # 2026-09-13 because CI needs one: `npm --prefix frontend
                                 # exec -- tsc` does NOT change the working directory
                                 # (only `run` honours --prefix), so that form resolves
                                 # tsconfig.json against the REPO ROOT and dies.
cd frontend; npm run lint  # next lint

cd frontend; npm run verify:layout # DOES THE PAGE STAY INSIDE THE SCREEN? 24 pages x THREE
                                  # widths (1440 / 1024 / 390 - the far side of both
                                  # @media breakpoints). Needs `npm run dev`; ~6 min,
                                  # serial. NOTHING ELSE MEASURES GEOMETRY and nothing
                                  # else leaves the desktop: contrast reads colours,
                                  # a11y reads roles, e2e drives behaviour, csp reads
                                  # the policy - all at one width. So a table that
                                  # takes the whole page sideways on a phone is
                                  # invisible to every one of them and looks perfect in
                                  # a screenshot. Written as a throwaway probe while
                                  # checking a padding change and kept because its
                                  # FIRST run found two shipping defects: /admin/activity
                                  # scrolled at 394>390 and /medical/sport-assessment
                                  # held 546px of content in a 390px viewport, both from
                                  # tables with no .table-wrap (DD 132). Reports the
                                  # SYMPTOM (body scrolls) beside the CAUSE (which child
                                  # escaped which card), so a finding names its own fix.
                                  # Also pins that no .card-title has inline children -
                                  # it is a flex container since 131, and flex collapses
                                  # the whitespace between items, so `Athletes <span>3`
                                  # would render "Athletes3". `-- --canary` forces one
                                  # card child to 150vw and INVERTS the verdict; a clean
                                  # canary fails. Not in CI (five live logins + seeded
                                  # data, same as verify:contrast). It measures OVERFLOW,
                                  # not ugliness - a six-column table squeezed to 40px a
                                  # column passes.

cd frontend; npm run verify:csp   # the CSP, in REAL CHROME against a PRODUCTION build
                                  # (needs `npm run build` then `npx next start -p 3210`,
                                  # or set CSP_WEB). 19 checks. Asserts THREE independent
                                  # things because any one alone passes against a broken
                                  # policy: zero securitypolicyviolation events (listener
                                  # registered BEFORE navigation - one added on `load`
                                  # misses every violation raised during parse), the page
                                  # actually HYDRATED, and the policy is the strict one
                                  # (nonce present and FRESH per request, no unsafe-inline
                                  # /unsafe-eval). Production build deliberately: `next dev`
                                  # needs 'unsafe-eval', so a dev run passes under a looser
                                  # rule and proves nothing. It has been SEEN TO FAIL -
                                  # 10/19 while routes were still statically prerendered,
                                  # with "rendered real content" passing on the same pages
                                  # whose "hydrated" failed. See DD 92.

# CI (.github/workflows/ci.yml, added 2026-09-13, DD 91.6 / 92.4)
#   Runs on push/PR to feat/mysql-migration and main. THREE jobs:
#     checks  - backend jest, frontend jest, typecheck, lint (~1 min)
#     mutate  - npm run mutate, separate because it exceeds 2 minutes
#     csp     - build + real Chrome + verify:csp, because the thing most likely
#               to reintroduce the blocked-hydration failure is a Next upgrade
#               changing how the bootstrap is emitted, silently
#   CI DOES NOT GATE THE DEPLOY, and that is worth knowing before trusting a
#   green tick (2026-10-06, DD 133.3). It runs on pushes to feat/mysql-migration,
#   which is the branch VERCEL DEPLOYS FROM — and Vercel's git integration builds
#   on push without waiting on GitHub Actions. So a red CI run is visible on the
#   production branch and deployed over. Measured: `verify:fixture` had been
#   failing there since a 2026-09-30 merge, and the deploys went out anyway.
#   Making the deploy wait on a green run is a change to how this project ships
#   and is JC's call.
#   NO database service: every backend suite is DB-free, so it needs no MySQL and
#   no secrets. audit:access / verify:claims / e2e need a LIVE instance and are
#   deliberately LEFT OUT rather than half-wired - a green tick that skipped them
#   would be a worse signal than no tick. Node is pinned by each package's
#   `engines` field, which is `>=22.0.0` with NO upper bound. This line used to
#   say ">=22 <23 ... the intended loud failure (DD 91.4)" and that was stale by
#   a whole decision: §91.4 proposed the ceiling, and §92.1 records JC REMOVING
#   it, because it guarantees a build break on a date nobody has diarised for a
#   runtime that would probably have worked. So there is no loud failure to wait
#   for. Re-adding the ceiling is one edit per package if a future Node ever
#   breaks the native PDF pipeline (pdfjs + @napi-rs/canvas, gotcha 6).

# Frontend production build
cd frontend; npm run e2e   # END-TO-END smoke: a real Chrome against the running
                           # servers (needs `npm run dev`). 194 checks - auth boundaries,
                           # SIGN IN ONCE AND STAY, plus the IDLE LOCK that makes it
                           # safe (section 10, DD 148). A device with a live session
                           # goes straight to its dashboard; signing out still lands
                           # on a usable form; a device left 30 min is signed out
                           # rather than resumed. JC settled this question THREE
                           # times (§137 redirect, §142 do not, §148 redirect + lock),
                           # so all three behaviours are pinned together - getting
                           # one right by breaking another is the failure mode here.
                           # The lock is CLIENT-side: a usability and shoulder-surfing
                           # control, NOT revocation. The JWT stays valid its full 7
                           # days and a stolen copy is unaffected.
                           # each role's pages rendering, the readiness tiles accounting
                           # for the squad, the body-map focus ring, the INFO TIP opening by pointer / keyboard /
                           # tap (section 4l, DD 131.3), no NaN/undefined/
                           # Invalid Date on any page, no band named by COLOUR alone
                           # ("Green" reads as "you are fine" - SILENT_FAILURES 3i), and the
                           # body map + charts actually drawing geometry. Section 9 covers
                           # the MEDICAL RAIL FOLD (§122): picking an athlete hides the
                           # search, the record gains the width (840px -> 1129px, measured
                           # rather than inferred from the class), and "/" still reaches the
                           # search box that no longer exists until it unfolds. An e2e check
                           # and not a jsdom one because jsdom computes no layout, so a
                           # mounted test could assert the markup and say nothing about
                           # whether anything moved. Uses puppeteer-core
                           # with the installed Chrome, so nothing is downloaded.
                           # See docs/SILENT_FAILURES.md 3f.
                           #
                           # AGAINST THE HOSTED INSTANCE (re-verified 2026-10-05, 113/113 —
                           # the WHOLE suite, matching the local run exactly, on the build
                           # that fixed the report downloads. It was 110/110 on 2026-09-11
                           # and 63/63 on 2026-09-06, each the whole suite at THAT date; the
                           # figure is quoted as a count, so it dates itself.
                           # NOTE WHAT 113/113 DOES NOT COVER: it was green for the whole
                           # twenty-three days every PDF report was answering 500 on this
                           # same instance. It drives PAGES and never downloads a file —
                           # `npm run verify:reports -- --hosted` is the one that does):
                           #   E2E_WEB=https://airms-web.vercel.app `
                           #   E2E_API=https://airms-api.vercel.app/api `
                           #   E2E_SETTLE=5000 npm run e2e
                           # E2E_SETTLE is REQUIRED there and defaults to 1200 for local.
                           # visit() waits networkidle2 plus a settle, because the panels
                           # fetch their own data once mounted - the network goes quiet
                           # BEFORE the page has content. 1200ms suits a local nodemon and
                           # is too short for a serverless API with a cold start: the first
                           # hosted run reported 7 failures, of which the giveaway was
                           # /athlete/dashboard measuring 125 chars in one section while a
                           # LATER section drew 155 body-map regions on that same route.
                           # Both cannot be true of the page, so the short read was the
                           # harness. At 5000ms the hosted content lengths match local
                           # EXACTLY (coach 5172, athlete 3333, history 3000); only
                           # /admin/audit differs, correctly, since the two databases hold
                           # different numbers of audit rows. Do NOT just raise the local
                           # default - it would add minutes to the run that gates a commit.

cd frontend; npm run build

# Unit tests (jest, in both packages — no linter configured for the backend)
cd backend; npx jest      # 76 suites / 1179 tests: cohorts, overallIndicator, permissions, rbac, pdfDraw,
                          # rateLimitReading (WHEN IS A HOSTED RATE-LIMIT READING WORTH A
                          # VERDICT. The login throttle is keyed per IP, so verify:claims'
                          # two throttle claims read a counter that `verify:reports
                          # --hosted` (25 logins) and hosted e2e also spend. One run
                          # reported 11/12 and five re-runs could not reproduce it — the
                          # worst thing a check can emit, since there is nothing to
                          # diagnose and nothing to dismiss. The predicate lives in
                          # scripts/lib/ apart from the script precisely so jest can reach
                          # it: verify:claims needs a live hosted instance, so an INVERTED
                          # predicate would skip ALWAYS, retiring the two claims that exist
                          # because SILENT_FAILURES 3r happened, while printing a
                          # reassuring "not measurable here" nobody would question. Pins
                          # both invalidating conditions — a drop other than exactly 1
                          # between consecutive failures, and `reset` RISING, which a drop
                          # test alone cannot see because a rolled window sends `remaining`
                          # back UP. Its own suffix-match case found a real weakness on
                          # first run: an unanchored `limit=` reads the number out of a
                          # hypothetical `burst-limit=5`, which is rule 5 one layer down.
                          # Three registered mutations. See DD 141),
                          # emailAddress (the address an activation code is SENT to. It was
                          # VARCHAR(160) UNIQUE and nothing else — "not-an-email", "jc@@isn",
                          # "a b@c.d" and "<script>@x.com" all validated and would have been
                          # stored, measured against the live model. §85 shortened the
                          # invitation TTL to 24h and §88 added a confirm step, BOTH citing
                          # the unvalidated address as the hazard, and neither checked it.
                          # A typo catcher, NOT an authenticity check — only the activation
                          # code proves an address. The "+" tag is preserved and tested:
                          # stripping it merges the two deliverable demo inboxes into the
                          # personal Gmail and silently breaks the one-email-per-sport demo.
                          # See DD 97.1),
                          # visionThrottle (WHICH endpoint draws a third-party QUOTA, and whether the cap is
                          # actually MOUNTED. /upload/screening/pdf/preview ships six rendered
                          # pages to the vision provider (~11,400 tokens/report) and had no
                          # limit of any kind; express-rate-limit was on /api/auth and nowhere
                          # else. 60/hour keyed per USER, not per IP — ISN is one outbound
                          # address, so an IP key hands the institution ONE budget (the §48 NAT
                          # lesson). The route file is read as TEXT because a limiter has the
                          # winAnsiSafe shape exactly: it is a valid middleware in isolation
                          # however many routes reference it, so every unit test passes while
                          # the guard does nothing. Loopback is deliberately NOT exempt here,
                          # unlike the auth throttle — a dev machine with VISION_API_KEY set
                          # draws on the same shared quota. NOTE: the original
                          # framing said this endpoint BILLS per call; it does not
                          # (Gemini free tier), corrected 2026-09-14. Exhausting a
                          # free quota is an OUTAGE, not an invoice. See DD 97.2),
                          # authHardening (two properties of the RUNNING process, not of any
                          # function: the JWT verifier NAMES its algorithm rather than
                          # inheriting the restriction from the key's type - not a live hole,
                          # since a string secret already limits jsonwebtoken to HMAC, but the
                          # protection would change underneath this code the day JWT_SECRET
                          # becomes a PEM; and the process EXITS 1 without JWT_SECRET rather
                          # than failing closed as a 500 on login alone. The second test
                          # SPAWNS a process and runs it from tests/ - server.js calls
                          # dotenv.config(), which resolves relative to CWD, so running it
                          # from backend/ restores the variable from the developer's own .env
                          # and the test asserts nothing. The first version did exactly that
                          # and passed. See DD 84c),
                          # scoreOrder (ONE reading order AND ONE VOCABULARY for the six
                          # tracked scores, across both packages - headline first: Total
                          # Score and Exercise Risks, then the three components Total
                          # Score is the mean of, then AIRMS's own derived indicator
                          # LAST. periodScores.js declares both; TrendStrip.tsx and
                          # ScreeningHistory.tsx each keep a copy because the two
                          # packages cannot import each other, and this reads both as
                          # text. Both renderers stopped sorting biggest-mover-first,
                          # which had buried Total Score at 4 of 6 under three of its
                          # own components. The two printed scores are spelled as
                          # HOLOMOTION prints them - 21 rests on laying the screen
                          # beside the PDF. ScreeningHistory's compact labels ("Ex.
                          # Risks") are an exception asserted STRING BY STRING: the
                          # obvious rule "a short label must be shorter than the full
                          # one" waves through "Injury Risk", which is shorter AND a
                          # different measure. See DD 83),
                          # decisionSupport (the worklist ranking AND the caller-held
                          # "since you last looked" marker - DD 79),
                          # screeningPeriods, cohortFocus, visionUsage, alerts, scheduler,
                          # bands, mailPrefs, holisticReport, programmeActivity, subitemAggregate,
                          # reliability, rescreenReminder, riskIndicators, recall,
                          # mailSendNow, lock, prescription, settingsChanges, symmetry,
                          # isnDirectory, accountLifecycle, athleteDisclosure, recompute,
                          # httpHardening, codebaseHygiene, reportRoutes, crossPackage, numRound,
                          # serverlessLifecycle (WORK SCHEDULED FOR AFTER THE RESPONSE,
                          # guarded as a CLASS rather than as the one instance.
                          # SILENT_FAILURES 3r was a correct component wired to a
                          # lifecycle hook the platform does not promise to run - only
                          # a deployed request can show it, so it is found late or
                          # never. Pins: no res.on('finish'/'close') anywhere;
                          # skipSuccessfulRequests is not re-enabled; post-import work
                          # is done IN-REQUEST where deferring is unsafe (asserted by
                          # BEHAVIOUR under both platforms, not by grepping for the
                          # constant), is BOUNDED rather than looping while another
                          # process holds the recompute lock, and is AWAITED at every
                          # call site. The line it draws, measured on the hosted API:
                          # work STARTED before the response survives (recordAudit's
                          # unawaited create lands), work SCHEDULED for after it may
                          # not (the rate-limit decrement did not). NOTE its comment
                          # stripper normalises \r\n FIRST - `.` does not match \r, so
                          # the first version was silently inert on every CRLF file in
                          # the repo while its own canary passed, because the canary
                          # checked a file written that day in LF),
                          # authThrottle (WHICH auth endpoints the brute-force limiter
                          # covers - reads routes/auth.js as TEXT and pins the exempt
                          # list to it in BOTH directions. An authenticated route
                          # missing from the list rations ordinary navigation; an
                          # UNAUTHENTICATED one added to it silently removes
                          # brute-force protection. See SILENT_FAILURES 3r),
                          # systemMap (docs/SYSTEM_MAP.md is current AND its sections are
                          # checked against independent counts - run `npm run map`),
                          # sharedFacts (the generated shared/facts.js is in sync in BOTH
                          # packages - run `npm run sync:shared` from the root if it fails),
                          # scriptImports (EVERY destructured require names something the
                          # target actually exports - added 2026-09-05 after the §56 sweep
                          # moved `median` and left scripts/measure-facts.js importing it
                          # from its old home. A dangling NAMED import resolves fine and
                          # only dies at the call, so neither `node --check` nor a require()
                          # smoke test sees it, and nothing under scripts/ is covered by any
                          # other suite. Static: it reads both files as text and never
                          # require()s the target, because several modules build a Sequelize
                          # instance at import time)
cd frontend; npx jest     # 34 suites / 577 tests (the run is pinned to UTC by
                          # jest.globalSetup.js - this machine sits IN the institution
                          # zone, which made the date tests pass for the wrong reason
                          # until mutation testing said so; see DD 62): lib/risk.ts, lib/screeningUploadStore.ts, bodymap-data/muscles.ts,
                          # components/charts (rendered via react-dom/server — no jsdom needed),
                          # lib/bands.ts, lib/athleteSearch.ts, lib/rank.ts,
                          # lib/screeningAlerts.indicators.ts, lib/cssTokens.ts, lib/periods.ts,
                          # lib/num.ts (ONE table run through both packages' toNum),
                          # lib/auth.ts (THE SESSION BOUNDARY — added 2026-09-17,
                          # DD 111.6. It had no test, which is awkward for the module
                          # that decides who the app thinks you are. `getSession()`
                          # ended in `JSON.parse(raw) as SessionUser` — a CAST, which
                          # asserts a shape rather than checking one — and the snapshot
                          # is written by us but STORED BY THE BROWSER, so it comes back
                          # as input. Measured in a real browser with role "superuser":
                          # the gate refused the page, asked landingPathFor where to send
                          # them, got undefined, handed it to the router, and threw
                          # "Cannot read properties of undefined (reading 'startsWith')" —
                          # a BLANK page on the original URL, token still set, no sign-out.
                          # Worse than the bug DD 111 was opened about, and INTRODUCED BY
                          # ITS FIX: 111.3 removed a fallback because "the type makes an
                          # unhandled role impossible", and the type reached no part of
                          # that path. A release that renames a role does this to every
                          # unexpired session. Pins: the role is checked and only the role
                          # (validating every field would force a sign-out on anyone
                          # holding a session an older build wrote), a refused snapshot is
                          # DISCARDED rather than ignored, and the /auth/me confirmation
                          # cache EXPIRES — see SILENT_FAILURES 3y), 
                          # lib/shared/facts.ts (the generated file matches its source, and
                          # matches the backend's copy), components/layout/DashboardLayout
                          # (jsdom - the access gate; opt in per file with a @jest-environment
                          # docblock, so the node suites are untouched. Also pins that the
                          # session is confirmed ONCE per load, not once per render: the
                          # effect listed `allowedRoles` - an ARRAY PROP every page passes
                          # as a literal - so /auth/me fired 3x per production page load.
                          # Compared by VALUE now; DD 80.2),
                          # components/dashboard/OverallRiskBadge (jsdom - THE HERO, added
                          # 2026-09-05. The first test above `lib/`, and it pins the locked
                          # CLINICAL decisions that are properties of the rendered page
                          # rather than of any function: a missing Total Score prints as a
                          # dash and a real 0 prints as 0 (§54/§57 - this is the screen a
                          # fabricated zero would have reached); green never reads "Safe"
                          # (§33) and no band is named by colour alone (SILENT_FAILURES 3i);
                          # the compact badge differs by GLYPH, not hue; a clinician override
                          # beats the computed band; a stale screening states its age but a
                          # historical one does not; the staff copy never addresses the
                          # reader as the at-risk athlete. All 9 mutations caught),
                          # app/pageWiring (SOURCE check, added 2026-09-06: every page that
                          # renders OverallRiskBadge or ScreeningAlertBanner passes the
                          # `audience` its ROLE requires. The badge suite pins what each
                          # value renders; nothing pinned that the pages pass the right one
                          # - and the prop DEFAULTS to 'staff', so omitting it on an athlete
                          # page reproduces the original shipped bug exactly, in the one
                          # direction where the words still scan as English. `compact` is
                          # exempt: it renders no prose. Brace-aware tag scan, because
                          # `historical={!!picked}` breaks a naive scan to the next '>'.
                          # All 4 mutations caught, including the OMITTED-prop case),
                          # components/layout/roleRouting (SOURCE check, added 2026-09-16:
                          # every role has a topbar label, a profile route and a
                          # landing page, AND each of those pages' allowedRoles
                          # admits that role. Topbar's two maps were typed
                          # `Record<string, string>` and both omitted `executive`
                          # — indexing a string-keyed record yields `string`,
                          # never `string | undefined`, so TS said nothing. The
                          # profile route came back undefined, `<Link
                          # href={undefined}>` THREW during render, and the
                          # account dropdown never mounted. SIGN OUT LIVES ONLY
                          # IN THAT DROPDOWN: an executive could not sign out and
                          # could not open their profile, on the DEPLOYED
                          # instance, from 2026-08-08 to 2026-09-16. Production
                          # fails too, differently — Next compiles the href check
                          # out, so the minified Link throws "Cannot destructure
                          # property 'auth' of 'e'" instead. Typing the maps
                          # `Record<Role, …>` makes a missing role a BUILD error,
                          # which is the stronger half; this test covers the half
                          # a type cannot — that the route pointed AT admits the
                          # role. See DESIGN_DECISIONS §111),
                          # components/dashboard/DecisionPanel (jsdom, added 2026-09-11:
                          # what the "what moved" list CLAIMS to cover. The heading has
                          # three forms and the server says which applies (`changesBasis`);
                          # printing "since you last looked" over a 7-day window converts
                          # "I have not shown you five weeks" into "there was nothing to
                          # show". A jsdom suite and NOT an e2e check for a measured
                          # reason: on seeded data nothing has moved inside the default
                          # window - 0 changes at 7 days, 36 at 90 - so e2e never renders
                          # the section and reports green past it. Also pins that the
                          # marker is keyed per USER (a shared clinic terminal would hand
                          # one reader's "seen" to the next) and that "Marked as read"
                          # reflects the CLICK rather than the presence of stored state -
                          # that last one was found in a real browser, not here, and the
                          # test was written afterwards. All 3 mutations caught. See
                          # DESIGN_DECISIONS 79)
```

Jest covers the pure logic: scoring/permissions (`backend/tests/`), the PDF
drawing toolkit (`backend/tests/pdfDraw.test.js` — renders reports headlessly
against a fake `res`, no DB needed), the holistic report's filter/filename logic
and drawing (`holisticReport.test.js` — mocks the models, so no DB), the band
vocabulary and the email opt-out (`bands.test.js`, `mailPrefs.test.js` — both
guard failure modes that are *silent*: a band comparison that disagrees between
two call sites, or a preference that reads as consent), the composite risk model
(`frontend/src/lib/risk.test.ts`) and the body-map muscle partition
(`frontend/src/components/dashboard/bodymap-data/muscles.test.ts`).

`isnDirectory.test.js` and `accountLifecycle.test.js` are both of the
silent-failure kind described next: an ambiguous name in the ISN directory makes
the demo walkthrough fall back to manual search with no error, and a role the
endpoint accepts but the form does not offer is uncreatable with nothing
anywhere saying so.

**The silent-failure suites are the point.** Three more were added for the same
reason — a wrong answer that looks like a right one: `reliability.test.js`
(the derived detectable-change threshold, which must *decline* rather than
invent one below `MIN_PAIRS`), `rescreenReminder.test.js` (a coach's recall
slice must never disagree with the institution's about who is overdue), and
`riskIndicators.test.js` + `frontend/src/lib/screeningAlerts.indicators.test.ts`,
which pin the two packages' indicator lists to each other and **assert the LDH
exclusion across every derived view** — a leaked indicator would render as an
ordinary row, so the constraint is asserted rather than left as an absence.

**PDF tests assert on the OUTPUT, and are proven by mutation.** `winAnsiSafe`
once shipped defined, exported, unit-tested and **never called** — the wiring
edit silently matched nothing, and every test passed, because a pure function is
correct whether or not anybody calls it. `tests/helpers/capturePdfText.js` now
patches `PDFDocument.prototype.text` *before* construction, which puts the
recorder **underneath** the instance-level guard, so an unwired guard fails;
`capturePaintOps` does the same for `fill`/`stroke`, since the dead-band outline
(§30a) leaves no trace in page text. Every such assertion was checked by
**breaking the code and watching it fail** — un-wiring `guardText`, refilling the
outlined bar, deleting the reason sub-line, removing `changeCell`'s zero case.
**When adding a PDF test, mutate the thing it guards and confirm it fails**; a
test nobody has seen fail is a guess about what it covers — and re-confirm
after any refactor of the test file, since a refactor can quietly neuter an
assertion. Write new cases through the `paintOf` / `textOf` lifecycle helpers
(both route through `startDoc`, deliberately: a bare `PDFDocument` would skip
the guard installation the tests exist to verify). Note also that
counting paint ops is a trap — the dead-band *zone* is itself a fill, so fill
counts coincide between opposite renderings; assert on the fill **colour**.

**Frontend coverage, stated accurately (2026-09-12).** There are end-to-end
tests (`cd frontend; npm run e2e`, 194 checks), FIVE jsdom component suites
— `DashboardLayout` (the access gate), `OverallRiskBadge` (the hero),
`ScreeningPanel` (§70.4's field resolution) and `DecisionPanel` (what the change
list CLAIMS to cover — DD 79.4, and it is a jsdom test rather than an e2e check
for a stated reason: on seeded data the section never renders, so e2e walks past
it and reports green) — and, since 2026-09-12, **the first test that mounts a
`page.tsx`**: `src/app/athlete/dashboard/page.test.tsx` (DD 85d).

**What mounting a page adds that none of the others can: the SPARSE PAYLOAD.**
e2e sees everything but only against the *seeded* database, where every field is
populated because the seeder populates it; a record from ISN is not obliged to be
that tidy. So that suite renders the page against an athlete with
`screening: null`, empty `risks` and no optional fields — where §54's
"an unknown value stays unknown" actually bites. It also pins, at runtime rather
than from source, that the page asks for its own record by **IC number** and
passes `audience="self"` so the hero does not address the athlete as staff.

Two traps it found, both worth knowing before writing the next one:

- **A page is not one fetch.** It renders a tree of components that each fetch
  their own data on mount (this route makes four calls), so a stub that answers
  every path with the page's own payload dies inside a child. The stub is a
  ROUTER whose default **throws** — a page that grows a fifth fetch must fail
  loudly rather than be handed a plausible wrong shape.
- **No `\b` anchors on a `textContent` assertion.** `textContent` concatenates
  across elements with no separator, so the real page reads
  `...flaggedYour latest screening...`. On a POSITIVE assertion that fails
  loudly; on a NEGATIVE one it passes against the very bug it guards
  (`not.toMatch(/\bthis athlete\b/)` is satisfied by `flaggedthis athlete`).
- **Stub `BodyMap` and `RiskRadar`.** Left real the suite took **25 seconds** and
  emitted a wall of `HTMLCanvasElement.prototype.getContext` errors; stubbed it
  runs in 0.9 s, and e2e already proves both draw geometry on that route.

`app/pageWiring.test.ts` still reads the pages as text for the `audience` wiring
across the other pages — the same technique `backend/tests/athleteDisclosure.test.js`
uses, and chosen because mounting `medical/dashboard` (1043 lines, many fetches)
is a large brittle investment to assert one prop. **It is not a substitute for
mounting a page**: it cannot see a prop computed at runtime, and it covers one
prop on two components. The other three dashboards are still covered by
`npm run e2e` or by nobody. The pattern for adding another page test is that
file plus `DashboardLayout.test.tsx`, including the trap that a router stub
returning a fresh object each render loops for ever.

**Route handlers are only tested where their logic has been extracted into a
util** (`holisticReport`), plus `reportRoutes.test.js` driving the real routers
with supertest. Anything touching a route body, a page or the import flow is
verified manually: run
`npm run dev`, log in with the demo credentials below, click through the affected
flow. Some paths are additionally checked by driving the util directly against the
dev database from a `node -e` script — see the verification notes in recent commit
messages for what that looked like.

## Clinical surfaces added 2026-08-23/24

Four things the system held but never showed, found by reviewing the dashboards
as a physiologist would rather than by reading the backlog:

- **Lateral symmetry is on screen** (`utils/symmetry.js`, extracted from
  `pdfDraw.js`). The printed report named which side was weaker and by how much;
  no dashboard did, and the body map's own rule paints the WORSE of L/R, which
  discards the side. Computed server-side and shipped as `lateralSymmetry`, not
  `symmetry` — that key is already the athlete's scalar score on the same object.
  **It was not actually on screen until 2026-09-09.** All four pages hand-lifted
  only `subitems` from the `.screening` sub-object, so this card and the Training
  Prescription card received `undefined` and drew nothing on every dashboard for
  seventeen days, while being documented here as shipped. `ScreeningPanel` now
  resolves those fields itself. See `DESIGN_DECISIONS.md §70.4` and
  `SILENT_FAILURES.md 3n` — **do not revert the resolution to flat props only.**
- **HoloMotion's own written Summary is on screen** (2026-09-09,
  `DESIGN_DECISIONS.md §70`). The numbered comment the instrument writes about
  each athlete was extracted, ground-truth-asserted and stored since the pipeline
  existed, and rendered only in the individual PDF — so the instrument's own
  verdict was reachable only by reading a PDF, which is the thing the mission
  statement exists to remove. Carried on the DETAIL payload only
  (`DETAIL_ATTRS`); the roster query is byte-identical to before. Reproduced
  verbatim and attributed, never paraphrased; `lib/reportSummary.ts` splits it
  into its printed points only when the pieces provably rejoin to the original.
  The seeder does **not** fabricate one — all 74 seeded rows are null on purpose.
- **The history calls its own changes** (`GET /screenings/reliability`). It drew
  six sparklines and refused to name any, because the detectable-change
  threshold was not on an athlete-scoped payload. Its own endpoint now, because
  the threshold is a fact about the PROGRAMME — the same six numbers govern the
  athlete's panels, the coach's arrows and the institution's change chart. It
  reports whether the threshold was **earned or assumed**, and on the seeded data
  it is assumed: 18 repeat pairs against the 20 needed.
- **The athlete's own 25-cell subitem table is on screen** (2026-10-09, JC,
  `DESIGN_DECISIONS.md §151`). JC held a photo of the HoloMotion app beside the
  dashboard and asked for what it shows. Two of its three blocks were already
  drawn — the gauges and the eight Exercise Risk indicators are both in
  `ScreeningPanel`. The **Physical Fitness Subitem Score** was not, in a system
  where **Total Score is literally its mean**: stored, aggregated at squad level,
  drawn on the admin heatmap, printed in the PDF, and never shown for one athlete.
  It was left out because "the BodyMap card beside this draws them" — true of the
  values, false of the **left/right split**, because the figure paints the WORSE
  of L and R (§4a) and discards the side. So the map answers *where* and
  `SubitemMatrix.tsx` answers *which side, by how much*. Tier palette, never the
  band one (§135); a cell with no reading is **dashed, not zero** (§54); gaps of
  ≥10 listed beneath on the same threshold the squad panel counts on.
  `subitems` is now resolved inside `ScreeningPanel` like every other field —
  it deliberately was not before, which is precisely how §70.4 misled.
- **Per-cell peer means on the subitem table**, built on JC's instruction over a
  stated objection. The objection shaped it: at 5–10 peers a per-CELL standard
  deviation is unstable, so the cells carry the group MEAN and nothing else — no
  tier, no z-score. `§33c` applies with more force at cell level, not less.
- **Medical staff have no import and no norms, and have a SPORT-level view instead**
  (2026-10-05, JC, `DESIGN_DECISIONS.md §123`). Eleven routes moved to
  `rbac('admin')`: nine cohort routes that were `rbac('admin', 'medical')` behind
  a `canEditNorms` gate, plus the two import routes. `canEditNorms` is **deleted**
  rather than left guarding an empty set — `rbac('admin')` is strictly stronger,
  and an authorisation branch nobody can reach looks exactly like one that works.
  `/medical/cohort-norms` and `/medical/data-upload` are gone; `/admin/thresholds`
  is admin-only.
  **`PERMISSION_KEYS` is now `['viewRecords']` alone.** `uploadData` and
  `editCohortNorms` were removed rather than left inert, because
  `/users/permission-meta` serves that list and the Personnel page renders a
  toggle per entry — a key nothing checks is a switch an admin can flip, labelled
  as a capability, that changes nothing. **Do not re-add a key without a route
  that reads it.**
  The norms removal **agrees with MASTER_CLARIFICATIONS' own module table**, which
  has always listed Module 4 as admin-owned while a capability list below it said
  otherwise. The import removal **contradicts** Chapter 4, which named Medical
  Staff on UC-24 / UC-29 / UC-32; `REPORT_TABLE_4-1.md` and MASTER_CLARIFICATIONS
  are updated to match the build rather than left to disagree with it.
  **`/medical/sport-assessment` reads `GET /athletes/analytics/screening?sport=…`**
  — the SAME endpoint the admin analytics page uses, with `medical` added to its
  rbac list. That is the design, not an economy: a second sport-scoped aggregator
  would let this screen, the admin's analytics and the team PDF disagree about how
  many Badminton athletes are elevated, with nothing to say which was right. **Do
  not build a second sport aggregate.** Six panels with the caveat each one's
  numbers need — never-screened counted APART from every band including green
  (§33), counts not percentages (a 14-athlete squad drawn as shares reads like
  140), "a mean is not the squad" over the region grid (§23), asymmetry as a COUNT
  past the threshold rather than a mean gap (the means are flat at 3–6 and hide
  the athletes worth finding), indicators with nobody above the watch line omitted
  rather than printed as zeros, every band named by its WORD (3i), and a cell with
  no reading dashed rather than tier-coloured (§54). The shortlist sorts
  band-first then indicator — a number alone puts a red athlete below an amber
  one. It links to `/medical/dashboard?athlete=<IC>` instead of growing its own
  detail view, because that is the audited path (`athlete.view`).
  **SIX GUARDS FIRED on the removal and none of it was caught by reading**:
  contrastPages (phantom pages — then AGAIN, because the comment explaining the
  removal quoted the entry syntax and `parseListed` reads that file as text,
  §118's trap inverted), navigationNames (USER_MANUAL's nav table is pinned
  cell-for-cell to the Sidebar), systemMap (page count), verify:a11y (`h1 → h3`:
  card titles are `<h2 className="card-title">` app-wide), and TWO mutation
  entries — one stale `find`, one **SURVIVED** because its only subject was the
  deleted re-export. That last one is the lesson worth keeping: **a guard whose
  coverage depends on the app containing an example retires itself silently while
  the registry keeps counting it.** Both re-export guards own fixtures now, and
  the resolver's WIRING is pinned by source text, because the fixture tests call
  it directly and so stayed green when the call site was removed — `winAnsiSafe`
  again.
- **A clinician's personal watchlist** (2026-09-06, `DESIGN_DECISIONS.md §66`).
  Module 6's last deferred item. **medical + admin only** — `coach` was in the
  allowed roles until `npm run audit:access` failed with *"a read-only role
  completed a write"*, and the LOCKED read-only property (`MASTER_CLARIFICATIONS
  §12`) was kept in preference to the feature; extending to coach is one line
  plus an audit category for preference writes, and is JC's decision because it
  changes what a locked role means. Stored as `settings` rows keyed
  `watchlist:<userId>`, **not** a `users` column: a User attribute is selected on
  every user query including `/auth/login`, so it would break any database that
  has not been migrated — and the hosted credentials are write-only (DEPLOY.md).
  `getSettings()` ignores unknown keys by construction, so these are invisible to
  the admin Settings page. **Not audited** — it is a working note about the
  reader, not an act on the institution's data; opening the record is still
  `athlete.view`. No account can read or edit another's, like `notify_prefs`.
- **The medical roster answers the question the role exists to ask** (2026-09-06,
  `DESIGN_DECISIONS.md §65`). The clinician's landing pane ranked the roster by
  HoloMotion's printed Exercise Risks score and its own subtitle said "the
  instrument's reading, not the cohort verdict — open an athlete for that". So
  the system's own verdict was reachable one athlete at a time, for the role
  whose job is deciding who to see next. `GET /athletes` now carries
  `latestBand` (the EFFECTIVE band, overrides applied, resolved SERVER-side so it
  cannot disagree with the athlete's own dashboard) and `lastScreenedAt`; the
  pane shows the split and a worst-first shortlist. Never-screened is counted
  APART from any band — collapsing them is the §33 reassurance failure, and an
  e2e check refuses it. Costs one light query: median 8 ms, payload 40.4 -> 44.2 KB.
- **The coach sees the recall they are already emailed about.** AIRMS mails each
  coach a monthly overdue list and the dashboard showed no trace of it, while
  rendering readiness in the present tense over months-old screenings. The data
  was already on the payload.

## Training Prescription — read from the text layer (2026-08-23)

The report's last pages carry HoloMotion's own two-week programme: day by day,
each exercise with reps, sets and rest. `utils/prescription.js` reads it and
`screenings.prescription` (JSON) stores it. **This needs no vision model** — the
prescription pages are ordinary text. No tokens, no extra pages transmitted, and
it works with no AI provider configured.

**This paragraph used to justify itself with "pages 1–6 are rendered graphics
with no text layer, which is why they need one". That was true of ONE layout and
was generalised to the format — see `DESIGN_DECISIONS.md §112`.** Measured across
17 real reports on 2026-09-21: the compact 12-page layout (`scripts/samples/thung.pdf`,
the first sample and the one the pipeline was built around) has **0** text items on
every page; all 15 of the 28- and 38-page reports carry a **complete** text layer on
the data pages, with every value labelled and column-aligned. `utils/textLayerExtract.js`
now reads them, and the technique this section describes was simply never pointed at
the data pages.

Parsed strictly, because the output is a programme somebody may follow — a row
read loosely looks complete and is wrong. Rows must match the printed shape or
are dropped, days are sliced before rows are matched, and reps keep their unit
so a 30-second hold is never shown as 30 repetitions. `null` means the report
carried none (the compact layout does not) rather than a failure, so no panel
appears. Verified: Nazwan's 38-page report yields 6 days / 48 exercises;
Thung's 12-page compact report yields null.

**Keep it distinct from the Training Focus card**, which is AIRMS's own
region-frequency heuristic and speaks about load rather than treatment. One is
the instrument's advice reproduced; the other is ours.

## Deployed instance (2026-08-23)

| | |
|---|---|
| Web | `https://airms-web.vercel.app` (Vercel project `airms-web`, root `frontend`) |
| API | `https://airms-api.vercel.app` (project `airms-api`, root cleared — deploy from `backend/`) |
| Database | Aiven managed MySQL 8.4.8, TLS **required** (`MYSQL_SSL=1` + `MYSQL_SSL_CA`) |

**A push to `feat/mysql-migration` deploys both projects** (restored
2026-08-24 — the webhook had been dead, which made every deploy need the CLI and
a short-lived token). Three settings hold it together and all three have been
wrong at some point:

| | `airms-api` | `airms-web` |
|---|---|
| Root Directory | `backend` | `frontend` |
| Production Branch | `feat/mysql-migration` | `feat/mysql-migration` |
| Git repo | `JaySee04/AIRMS` | `JaySee04/AIRMS` |

**Reconnecting the repo silently resets Production Branch to `main`**, and `main`
predates the MySQL migration — so the reconnect that fixes the webhook also arms
the MongoDB-against-MySQL failure. Re-set it in the same sitting. It is not
settable through `PATCH /v9/projects/:id` (that endpoint rejects the field);
`PATCH /v1/projects/:id/branch` with `{"branch": "..."}` works, as does the
dashboard.

Root Directory must be SET for a git build (which starts at the repo root, finds
no `vercel.json`, and fails with `No entrypoint found`) and must be UNSET for a
`npx vercel --prod` run from inside `backend/` or `frontend/` — the two cannot
both be satisfied. Git deploys are now the supported path. If you ever need the
CLI back, clear Root Directory first; deploying from the repo ROOT is not an
option on this machine (gotcha 7 below, OneDrive reparse points).

Four platform faults are documented in [`docs/DEPLOY.md`](docs/DEPLOY.md), each
of which presents as the same opaque `FUNCTION_INVOCATION_FAILED`: the wrong
branch deploying (`main` predates the MySQL migration, so the symptom was a
*MongoDB* error), Root Directory versus where you deploy from, Hobby plans
rejecting sub-daily crons (now `0 23 * * *` — survivable only because `isDue`
tests whether the due moment has passed rather than matching an hour), and
`mysql2` being traced out of the bundle because Sequelize resolves its dialect
with a dynamic require (fixed by passing `dialectModule`).

Two properties of the hosted instance differ from local and are stated in
DEPLOY.md rather than left to be discovered: uploads cap at **4.5 MB**, and
**"on-device redaction" becomes "pre-provider redaction"** — the browser uploads
the un-redacted PDF to the API, so the name still never reaches the vision
provider but does traverse a third-party host.

**The upload cap is the PLATFORM's and is now reported rather than assumed**
(2026-09-28, `DESIGN_DECISIONS.md §115.3`). Vercel refuses a >4.5 MB request
body before any AIRMS code runs, so nothing here can raise it. Measured file
sizes: compact 12-page **1.02 MB**, the three demo reports **2.05–2.11 MB**,
`nazwan.pdf` **7.58 MB**, a real 38-page report **13.67 MB** — 12 of the 15
expanded reports are 7.7–13.2 MB. **All of them fit the 20 MB an ISN-hosted
install accepts**, so this is a property of the demo deployment and not of the
system. `utils/uploadLimits.js` derives the limit from the environment
(`AIRMS_MAX_UPLOAD_BYTES` overrides — nginx's default `client_max_body_size` is
1 MB and would refuse every report), `/pdf/status` reports it as
`maxUploadBytes`, and the uploader refuses an oversize file **before** pushing
it at a host that will drop it. The message names the remedy rather than "file
too large", which invites somebody to re-export the report smaller and lose data
from the single source of truth.

**And since the same day the oversize report IMPORTS on the hosted instance
anyway** (`DESIGN_DECISIONS.md §115.5`). `frontend/src/lib/pdfSlice.ts` sends
the pages the extractor reads — 1–6 plus the last 20 — instead of the whole
file. The middle of an expanded report is Angle Change Tendency and Deviation
charts, which nothing in AIRMS reads, and that is where the weight sits:
**13.67 MB → 1.71 MB**, 7.58 MB → 1.70 MB, 2.11 MB → 1.77 MB. Verified through
the real endpoint with the hosted cap in force — whole file 413, sliced 200 in
653 ms, `method: text-layer`, zero tokens, prescription 6 days / 48 exercises —
and verified field by field against the unsliced extraction on three reports:
**identical**. It runs ONLY when the file does not already fit, so an ISN-hosted
install (20 MB) and the compact layout never touch it, and the operator is told
on the row what was sent. **`pdf-lib` is the cost** — the first frontend
dependency outside the framework and chart.js, imported dynamically so a normal
import never downloads it.

The tail window is 20 pages against a prescription that starts at page 35 of 38
— five times the room needed, because cutting it would silently drop a clinical
programme and the width costs ~80 KB. Narrower windows follow in a ladder, and
**every window keeps the same six data pages**: narrowing can lose the
prescription (an incomplete import) but never the pages every score comes from
(a wrong one). **Do not "simplify" the ladder to one window, and do not narrow
the head.**

## Account onboarding — invitation, not admin-typed passwords (2026-08-23)

There is **no self-registration** and there will not be. An administrator
creates an account with **no password**: one is generated, hashed and discarded
unread, so the account exists and nobody — including its creator — can sign in
as that person. The invitee receives a six-digit code and sets the first
password that ever really exists on the account.

The mechanism is the password-reset flow, unchanged. `utils/resetCodes.js` was
extracted from `routes/auth.js` so both share ONE definition of what a one-time
code is; two definitions is how an invitation ends up weaker than a reset
without anybody deciding it should be. What differs is deliberate: a **24-hour
TTL**, which is SP 800-63-4 (July 2025) Vol. A §3.8's ceiling for a confirmation
code sent to an email address. It was **7 days** until 2026-09-12, and before
2026-09-09 that was documented as being *the standard's own figure*, which was
wrong twice over — the 7-day number came from the superseded Rev 3 and applied
to a code handed over **in person**, a channel Rev 4 does not specify at all.

**Why the deviation was dropped rather than defended** (`DESIGN_DECISIONS.md
§85`): its usability case was that an expired code means "ask an administrator",
and that turned out to be false. **Measured 2026-09-12** — an
invited-but-never-activated account is `isActive`, so the ordinary
forgot-password flow works on it and issues a live 10-minute code with nobody
else involved. The remedy is self-service and was already built; the
`/activate` page was simply pointing at a person instead, and now links to it.
Second, the standard's 24 hours is for a *validated* address, and AIRMS's is
typed by an administrator and validated by nothing — so a typo puts a
credential-establishing code in a stranger's inbox for exactly as long as the
TTL says. An unvalidated address argues for the **shorter** window. Reverting is
one constant plus the `/activate` copy. What makes six digits enough across any
window is that the code is single-use, grants no access by itself, and is capped
at five attempts — the attempt limit, not the digit count. Plus an email
that says who invited them and why, names the self-service path, and an
**awaited** send because an administrator pressing invite needs to know it went.

`users.invited_at` / `users.activated_at` record it (`ALTER TABLE` both on an
existing dev DB). Both null = an account whose password somebody typed
directly, which is every seeded one. `POST /api/users` takes `invite: true`;
`POST /api/users/:id/invite` re-sends and kills the previous code. Roles on
that endpoint: medical, coach, admin, executive. The invitee lands on
`/activate`.

**Athletes are invited from the ROSTER, not from Personnel's role picker**
(2026-09-13, `DESIGN_DECISIONS.md §88`). `POST /api/athletes/:id/invite` (admin)
creates the account bound to the roster row it was called on. Until then there
was **no way to give an athlete a login at all** — `POST /api/users` refuses the
role and `seeder.js` was the only other source, so 60 of 62 roster athletes had
no account and an athlete added by importing their report got a dashboard nobody
could sign into. Adding `'athlete'` to `INVITABLE_ROLES` would NOT have fixed
it: `users.athleteId` is the binding, `POST /api/users` never sets it, and an
account with a null binding authenticates and is then refused from its own
record by the self-scope check — a working login onto a dashboard that resolves
nothing. **Do not "simplify" this into the Personnel role picker.** The IC is
picked from the roster via `AthleteSearchSelect`, never typed, and the
administrator confirms the email address before anything sends (the typo the
24-hour TTL was shortened for — §85 fixed the window, this fixes the typo).
`utils/invite.js` holds the one definition of what an invitation is; both routes
mint through it, and `accountLifecycle.test.js` pins the exclusion **to the
existence of the roster route**, so "not invitable here" can never again quietly
mean "can never sign in".

**All four roles are creatable from the page, and the two lists are pinned
(2026-09-01, `DESIGN_DECISIONS.md §42`).** The endpoint had accepted four roles
for weeks while the form offered two — the page carried its own narrowed
`type Role = 'coach' | 'medical'` — so the administrator could not create a
colleague or an executive without editing the database.
`tests/accountLifecycle.test.js` now pins `INVITABLE_ROLES` to the page's
options in the direction that fails silently (accepted-but-not-offered is
invisible; the reverse crashes). Adding a role means touching **both**, and the
test says so. The picker shows what the chosen role can and cannot reach, marked
for `admin`, because `admin` sits under `medical` in the list and the mistake
between them is quiet.

**Deactivation is immediate and guarded.** `middleware/auth.js` re-reads the
user row on every request and rejects an inactive one, so switching an account
off ends its session on the next click rather than at token expiry — the
property that matters when somebody leaves ISN. `PATCH /api/users/:id` accepts
`isActive` for **every** role (it used to return early for anything but medical
and coach, which left an executive impossible to switch off and the badge on the
page dead). Two refusals, because neither is undoable from the interface: you
cannot deactivate your own account, and the institution cannot be left with no
active administrator — the latter unreachable today and documented as such
rather than left looking load-bearing.

**Invite gating: `activatedAt || lastLoginAt`.** The control is offered only
while nobody can get into the account yet. Gating on `activatedAt` alone still
offered to "invite" a seeded account somebody signs into daily.

**The intended production sender is `injriskdashboard@isn.gov.my`** (JC,
2026-09-14). **Changing `SMTP_FROM` alone does not achieve it and fails
silently**: a provider only sends as the account it authenticated, so an
`isn.gov.my` From on a Gmail transport is REWRITTEN back to the Gmail address —
the config claims one sender, the recipient sees another, and the existing
consumer-domain warning goes *quiet* because the configured domain is no longer
a consumer one. `senderIdentity()` now reports that mismatch on the admin
Settings tile, checked BEFORE the consumer case so the screen cannot go green on
the configuration that broke it. Switching over needs `SMTP_HOST`, `SMTP_USER`,
`SMTP_PASS` and `SMTP_FROM` to move together — i.e. ISN's own SMTP credentials.

**Known limitation (until those credentials exist):** invitations send from a personal Gmail, which to a
clinician reads as phishing. Real use needs ISN's relay or a controlled domain
with SPF/DKIM; the mailer is env-driven, so it is configuration, not code.

## The three demo reports, and the ISN directory (2026-09-01)

Three real HoloMotion reports from the **2025-07-29** session are handed to
Dr Thung and Dr Hoo to upload: Nur Aina Danish (Total 77 / Risks 14), Nurin
Syazwani Binti Rusli (70 / 19), Nur Batrisyia Binti Yusof (68 / 21). All three
are in `backend/src/mock/isnDirectory.js` and deliberately **NOT** on the seeded
roster, so each report resolves `inRoster: false` and committing it both creates
the athlete and records their first screening — the whole ingestion path, end to
end.

Two properties are load-bearing and asserted in `tests/isnDirectory.test.js`:
the `name` must be what `parseNameFromFilename()` recovers from the supplied
filename (`matchInIsn` accepts only a UNIQUE hit and returns null on anything
ambiguous — silently), and `dateOfBirth` is set so the age DERIVED at the
screening date equals the age printed on that athlete's report. Age advances, so
the directory shows them a year older today; the upload takes the REPORT's age
regardless. Badminton / PELAPIS / Female puts them in Coach Demo's squad, one
short of `min_cohort_n`, so they score against the `sg` tier (Badminton /
Female, n=7) — the fallback ladder working, not a contrivance.

Verified against the hosted extractor: **138/138 values match the printed
reports** across all three (scalars, 8 indicators, 25 subitem cells, muscle
flags with sides, prescription, timestamp). ~2.1 MB each, under the 4.5 MB
hosted cap. The extracted name comes back `null` — that is the redaction
working, not a failure.

**Re-measured 2026-09-28, and these three no longer reach a model at all.** They
are 28-page expanded reports, so §112/§114 read them from the text layer: driven
through the real preview endpoint on BOTH local instances at once, all three
answered 200 in ~230 ms (the first call is 970 ms — module load, not work) with
`method: text-layer`, `summaryMethod: text-layer` and **`usage: null`**. The
Gemini-configured instance spends **zero tokens on them too**; its log never
reaches the provider. The :5000 and :5100 payloads are **byte-identical** per
report, which is the property `dev:isn` exists to make checkable.
**330/330 values** — 165 per instance, up from 138 because nothing is a
judgement call once it is read rather than inferred: both headline scores, the
three movement components, 8 indicators plus LDH, all 25 subitem cells, gender,
age, the timestamp to the second, every muscle flag with side AND in order, 6
prescription days / 48 exercises, and the Summary verbatim — including the stray
space in `"left flank , relatively"`, which is how HoloMotion prints it. Ground
truth was read off the PDFs, NOT from an earlier run of this pipeline: a run
compared against its own output proves only that it is deterministic.
**The check was proven able to fail**, and the first attempt to prove it could
not: the mutation edited `"overallActivityScore": 77` where the payload is
minified, matched nothing, and reported 330/330 green — this repo's own defect
class, inside the verification of it (`SILENT_FAILURES.md` 3l). Against
`"overallActivityScore":77` it reports the failure and exits 1.

## The stakeholder guide is generated and CHECKED (2026-09-01)

`docs/SYSTEM_GUIDE.md` → `SPIRiT-System-Guide.pdf` via **`cd backend; npm run
guide:pdf`**, which renders *and* verifies in one command. Doing those
separately is exactly how it shipped broken three times: `scripts/guide-to-pdf.js`
was a line printer, not a markdown renderer, and produced a document where every
block after a table ran off the page (the table left `doc.x` in its last
column), `**bold**` spanning two source lines printed its asterisks, `####` and
backticks printed raw, and table cells truncated mid-sentence.

`scripts/verify-guide-pdf.js` reads the RENDERED pdf back and fails on markdown
reaching the page or any text laid beyond the right margin. **Glyph
rasterisation is not available in this environment** (pdfjs cannot polyfill
`Path2D`), which is why those faults survived — the text-layer and geometry
checks are the substitute, and reproducing the defect makes the check report 41
overflowing items. Only Helvetica and Helvetica-Bold hydrate here (gotcha 7), so
emphasis is rendered with its markers stripped rather than slanted.

## Demo credentials (seeded)

**Every seeded account uses the same password: `airms2026`.** It was `<role>123`
until 2026-08-26. Handing a stakeholder five logins means five address/password
pairs to keep straight, and the pairing is what people get wrong, not the typing
— so there is one password and the address carries the role. Not a security
boundary: the dataset is fabricated, and real accounts are created by invitation
and set their own password under the full policy, which these fixtures
deliberately sit outside.

| Role | Email | Notes |
|---|---|---|
| athlete | `athlete@isn.gov.my` | (John Doe — the athlete key is now the IC number, e.g. `070202021001`; `npm run seed` prints each demo athlete's IC) |
| athlete | `thung@isn.gov.my` | (Thung Jin Seng — seeded as a deliberately STALE earlier assessment so importing the sample HoloMotion PDF visibly updates his dashboard to the printed values; extraction ground truth lives in `backend/scripts/verify-holomotion-extract.js`) |
| medical | `medical@isn.gov.my` | (Medical Demo 01) |
| medical (alert inbox) | `23005005@siswa.um.edu.my` | (Medical Demo 02 — real deliverable inbox; import-commit alerts land here so the email feature demos against a checkable inbox) |
| admin | `admin@isn.gov.my` | Admin User — **Dr Thung's role**; the admin surface was built at his request (`MASTER_CLARIFICATIONS` §12) |
| admin (SMTP demo) | `poseidonapollo11@gmail.com` | (real-Gmail account so the email-reset flow demos against an inbox you can check) |
| coach | `coach@isn.gov.my` | Coach Demo 01 — Badminton, the squad John Doe and Thung are in, so the coach view overlaps the athlete logins |
| executive | `executive@isn.gov.my` | (Executive Demo 01 — **read-only oversight**: admin analytics + PDF reports, and nothing that writes) |
| coach (deliverable inbox) | `poseidonapollo11+coach@gmail.com` | (Coach Demo 02 — same Badminton squad as Coach Demo 01 **on purpose**: the rescreen reminder sends one email per SPORT, not per coach, so the pair demonstrates that rule into a checkable inbox) |
| executive (deliverable inbox) | `poseidonapollo11+exec@gmail.com` | (Executive Demo 02 — so the digest's executive copy can be seen arriving; the `@isn.gov.my` addresses bounce) |

`airms2026` intentionally does not satisfy the 10-char + complexity password policy — the policy gates user-driven password setting via `change-password` / `reset-password`, not seeded fixtures.

## Architecture overview

Three-tier monorepo orchestrated by `concurrently` from the root `package.json`. Frontend and backend each maintain their own type definitions, with one exception: the **shared facts** below.

**`shared/facts.js` is the single source for the values both packages must agree on** (2026-09-04, `DESIGN_DECISIONS.md §53`): `INSTITUTION_TZ`, `ROLES`, `BANDS`, `BAND_RANK`, `BAND_LABEL`, `GENDERS`, `PROGRAMMES`, `AGE_GROUPS`, `GRAINS`, `RISK_AXIS_MAX`, `WATCH_THRESHOLD`, `HIGH_THRESHOLD`, `EXCLUDED_RISK_KEYS`, `RISK_INDICATORS`, `SMALL_COHORT`.

**`ROLES` joined the list on 2026-09-17 (`§111.6`)**, and how it got there is the
design working rather than a decision anybody made: the frontend needed the role
set as a runtime VALUE (a bare union cannot be enumerated, so nothing could ask
"is this role one of ours?" of a snapshot out of `localStorage`), that put the
same name in both packages, and `crossPackage.test.js` refused to pass. It had
been **three** copies — the `Role` union, the `User.role` ENUM, and the list two
backend suites wrote out to iterate roles. `User.role` now renders its ENUM from
the shared list; it is byte-identical, so no migration, but **the order is
load-bearing and the list is append-only** — MySQL stores an ENUM by index, so
reordering rewrites what existing rows mean. `routes/watchlist.js` had a
colliding `const ROLES = ['medical', 'admin']` — a *permission*, not the role set
— now `WATCHLIST_ROLES`, per that test's rule that a second meaning under a
shared name is the drift, not the duplication.

**Adding a fact takes TWO edits, and the second is easy to miss (2026-09-06, `DESIGN_DECISIONS.md §60`).** `shared/generate.js` renders each package from a **hand-written template naming every constant**, so adding a value to `shared/facts.js` alone is a **no-op** — and `npm run sync:shared` reports `already in sync`, because its staleness check compares the committed file against that same template. Add the constant to `shared/facts.js` **and** to both renderers in `shared/generate.js`, then sync. The backend suite has always caught a forgotten backend renderer; the FRONTEND half was unguarded until 2026-09-06 (proven by mutation: dropping a constant from the frontend template left backend 11/11 and frontend 19/19 green with the value missing from `facts.ts`). `frontend/src/lib/shared/facts.test.ts` now enumerates the source's keys against a **namespace import** rather than a written-down list, so both halves fail loudly.

**The risk-band boundaries are shared too** — `WATCH_THRESHOLD` (15) and `HIGH_THRESHOLD` (25), the Low/Watch/Elevated edges. They stood in **six** places, three of them bare `> 15` / `> 25` literals invisible to a name search, each with a comment asserting the others agreed. Comparison is strictly greater-than at both edges, so a boundary value takes the LOWER band (15 is Low, 25 is Watch). The frontend's **sport-tightened** thresholds (12/20) are deliberately NOT shared: dashboards tighten, PDFs print the standard bands and say so, and that divergence is a recorded decision — do not "fix" it by duplicating the sport→region map server-side. **Edit that file, then run `npm run sync:shared` from the project root**, which generates two COMMITTED files:

```
shared/facts.js  --->  backend/src/shared/facts.js       (CommonJS)
                 \-->  frontend/src/lib/shared/facts.ts  (TypeScript, with types)
```

**It is a generator and not an npm workspace for a deployment reason, which is not negotiable:** Vercel builds `airms-api` with Root Directory `backend` and `airms-web` with Root Directory `frontend`, so a package at the repository ROOT is in *neither* build context — it would resolve locally, pass every test, and fail on deploy. Each package must stay self-contained. **Do not "simplify" this into a workspace or a root-level import.**

Forgetting the sync is the one hazard the design trades for, so **both** test suites regenerate in memory and fail if either committed copy is stale (`backend/tests/sharedFacts.test.js`, `frontend/src/lib/shared/facts.test.ts`) — each checks BOTH files, because a stale copy in either package is the same bug. Hand-editing a generated file fails the same way. The DB columns read the same lists (`Athlete.gender`, `Athlete.program`, both `Screening` band columns), as does the import validator.

**Coercion is behaviour, not a fact, so it is NOT generated** — `backend/src/utils/num.js` and `frontend/src/lib/num.ts` each hold `toNum` / `numOr`, and `frontend/src/lib/num.test.ts` runs ONE table through both (2026-09-04, `DESIGN_DECISIONS.md §54`). It replaced **seventeen** private `num()` helpers carrying three different contracts: `''` was `null` in ten and **`0`** in four, `null` was `0` in one, and a non-numeric string gave **`NaN`** there. The rule is **an unknown value stays unknown** — null/undefined/blank/non-number/non-finite all give `null` — because a missing reading coerced to 0 is not a blank: it is a number and it gets DRAWN, and 0 reads as "no risk found" on a printed gauge and "perfectly balanced" on symmetry. Use `numOr(v, 0)` where a number is genuinely required, so the fabrication is visible at the call site. `mean` and `median` live there too (2026-09-04, `§56`): there were **three** medians and they disagreed on the EVEN case — the backend's rounded, the chart's did not, so `[70, 75]` was 73 on one side and 72.5 on the other, and **the scatter splits its quadrants on the median**. It is now EXACT, with the rounding moved to the two call sites that want whole days. **Do not add a new local `num()`, `mean()`, `median()` or `numOrNull()`, and do not push the rounding back inside `median`.** `round(v, dp)` lives there too and uses `toFixed`, NOT `Math.round(n * 10**dp)/10**dp` — they disagree on ~1.1% of values (77.85 is held as 77.8499…), and every cohort/period/subitem average on every dashboard and report is rounded through it (2026-09-04, `§57`). The §54 sweep searched for the NAME `num` and so missed `numOrNull`, which had the identical defect on `totalScore` and `cohortZ` — the two figures every hero leads with; guards therefore assert on BEHAVIOUR, not on identifiers.

**What is shared is FACTS, not presentation.** The indicator list's keys, order, region and HoloMotion's printed `reportLabel` are shared; each package's own display wording is not — the backend says `Joint Pain`, the frontend says `Joint pain`, deliberately. Each composes the shared list with its own labels and **throws at require time** if one is missing, because an unlabelled indicator would otherwise print `undefined` on a clinical report.

`backend/tests/crossPackage.test.js` enumerates every SCREAMING_CASE name declared in both packages and demands an answer for each — generated, pinned elsewhere, or explained as a collision. It found `ScreeningHistory.tsx` naming the bands `Green`/`Amber`/`Red` from a **fourth** private map on its first run (see `docs/SILENT_FAILURES.md` 3i).

**Backend** (`backend/`, Node + Express + Sequelize on MySQL, JWT auth on every protected route):
- Entry: `backend/src/server.js` mounts routes, connects to MySQL via Sequelize, registers CORS for both `:3000` and `:3001`
- RBAC enforced via `middleware/rbac.js` — `rbac('medical', 'admin')` style — on top of `middleware/auth.js` which verifies the `Authorization: Bearer <jwt>` header
- Models in `backend/src/models/` use Sequelize hooks for derived/computed behaviour (e.g. `User`'s `beforeSave` hashes a changed password) — derived values are persisted, not computed on read
- The canonical foreign key across tables is `athleteId` (VARCHAR) — its VALUES are now the athlete's **IC number** (12 digits, e.g. `"890202021001"`), replacing the old `ATH0001` scheme (A2, 2026-08-04). The column name stays `athleteId` (internal) and is serialised as `_id`; the UI labels it "IC Number". Engine-level FKs are defined in `models/index.js`
- Every response goes through `utils/serialize.js`, which aliases the numeric `id` to a stringified `_id` field and reassembles Athlete's flat columns into the nested `risks` / `myodynamia[]` / `tension[]` shape the frontend reads
- Module 2 is **Athlete Roster & Identity Management** (athlete CRUD keyed by IC number, roster search, event vocabulary, ISN directory lookup, clinician injury-status flag). It was **Injury & Recovery Logging** until the HoloMotion-only cut (2026-08-02) deleted the `Injury` and `SelfReport` models, `routes/injuries.js`, `routes/selfReports.js` and the self-report→injury promotion transaction. There is no injury table, no injury history and no athlete self-reporting; what survives is a single clinician-set flag on the Athlete row (`isInjured` / `injuryNote` / `injuryBy` / `injuryAt`), written by `PATCH /api/athletes/:id/injury` (medical + admin), whose purpose is cohort-norm eligibility. **The recast was ratified by JC on 2026-08-06** along with the UC-1–47 rewrite in `docs/fyp/REPORT_TABLE_4-1.md` — that file is the authority for Chapter 4. Module numbering is now settled; **still do not renumber or rename modules on your own**
- Module 5 (Analytics & Reporting) PDF generation streams `application/pdf` directly from `routes/screeningReports.js` using `pdfkit` (no temp files). Its injury-analytics half went with the same cut; what remains is screening-derived reporting (holistic / individual / team), plus two document exports: the **Activity Log** (`activity-log.pdf`) and the **Programme Activity KPI report** (`programme-activity.pdf`, added 2026-08-11 — coverage, throughput, within-athlete change, seasonality and activity-by-account, drawn from the same `utils/programmeActivity.js` the page reads so the screen and the document cannot quote different KPIs). **All pdfkit drawing (palette, gauges, radar, tables, body figure, the interpretation generator) lives in `utils/pdfDraw.js`** — the route file is routing, data fetching and page composition only. The **holistic** report went one step further (2026-08-10): its fetch and draw live in `utils/holisticReport.js` so the monthly digest can attach the identical bytes instead of a second definition of the report. `backend/tests/pdfDraw.test.js` and `holisticReport.test.js` render headlessly against a fake `res` / an in-memory doc, so PDF changes have smoke coverage without a DB
- **Screening Analytics shows the squad's SHAPE, not only its averages** (2026-08-11). Three graphics: a **squad body map** (the licensed per-athlete figure fed the cohort mean subitem table — the page had no anatomical view in a product built on body regions), a **risk-vs-movement scatter** with quadrants split on cohort medians (Total Score and Exercise Risks measure different halves of the report, so an athlete can move well and still score risky — 15 to 17 do depending on how ties on the median are counted, re-measured 2026-09-02, and no averaged panel surfaces them), and an **indicator distribution histogram** (a mean of 50 is produced equally by everyone at 50 and by half at 30 / half at 70). The analytics response now carries one `points` row per athlete for these. See `docs/DESIGN_DECISIONS.md §25`
- **PDF text is sanitised at the drawing boundary** (`winAnsiSafe` / `guardText` in `utils/pdfDraw.js`, 2026-08-18). pdfkit's built-in Helvetica is **WinAnsi**: a character outside that set measures **zero width** and prints as mojibake, without warning or throwing. The toolkit avoided arrow glyphs in code it authored, but text from the **database** was unprotected — `screenings.factors` carries a real `≥` and the coach-sport audit summary a real `→`, both fine on the web and unreadable once printed. `doc.text` is wrapped once in `startDoc`/`bufferDoc`, so every draw is covered and **already-stored rows are repaired** without a rescore. Do not "fix" this by editing the producers: the constraint belongs to pdfkit, and the dashboards render those glyphs correctly. `—`, `·`, `×`, `±` and `–` all render and are deliberately left alone. See `docs/DESIGN_DECISIONS.md §30f`
- **The holistic report draws its programme activity** (2026-08-18). An audit of which drawing primitives each report actually calls found the holistic report — the flagship admin document, and the one the monthly digest **attaches** — using 4 of 17, presenting as a *table* what Programme Activity draws as a **throughput chart** and as a *text list* what it draws as a **change chart**, off the identical data. Both are now drawn there too, chart-then-table in the same pairing and for the same stated reason: the chart answers "is this going up" at a glance, the table is what someone quotes in a meeting, and neither replaces the other. See `docs/DESIGN_DECISIONS.md §30`
- **The team report draws the squad's body** (`squadMuscleFigure` in `utils/pdfDraw.js`, 2026-08-18). The group was described anatomically twice — a muscle-flag hotspot bullet list and a numeric heatmap — and drawn never, in a product whose whole vocabulary is body regions and whose individual report opens with a front/back figure. It reuses that same licensed figure fed the group's **mean** subitems from `aggregateSubitems`, so the map cannot quote a different average from the heatmap printed beside it; the tier key was extracted to `tierLegend` rather than written twice. The mean-is-not-the-group caveat is drawn with it. Found by **printing six reports and reading them** — which also caught a `bar()` value column overprinting the row beneath it, and a change chart whose longest bar was a sub-threshold move labelled "steady" (the dead band is now part of the scale, drawn as a shaded zone, and bars inside it are outlined rather than filled — a chart that contradicted the §27 caveat printed directly above it). All three passed every unit test: they are properties of the rendered page, not of the values. See `docs/DESIGN_DECISIONS.md §30`
- **The subitem table is charted at squad level** (`utils/subitemAggregate.js` → Screening Analytics, 2026-08-11). The 25-cell Physical Fitness Subitem table is the densest thing HoloMotion produces — Total Score is literally its mean — and the admin dashboard aggregated none of it. Two panels: a 5×5 **heatmap** (tier-coloured from `lib/holomotionTiers.ts`, so a 74 is the same amber as every gauge), and **left–right asymmetry**, which nothing in AIRMS showed anywhere. Asymmetry is the only bilateral data the report carries and it was collapsed three ways — the body map paints the WORSE of L/R, the cohort composite averages every gap into `balance`, and the subitem table left the subtraction to the reader. The panel **counts athletes with a ≥10-point gap** rather than averaging gaps: the means are flat at 3–4 everywhere, the counts run 0–9. `weakerSide` is named for what a clinician acts on (it was `leans`, which returned "right" for a left-dominant squad). See `docs/DESIGN_DECISIONS.md §23`
- **The change chart draws BENEATH the columns, never instead of them** (§26, 2026-08-11; the switch-by-grain version it replaced is §38, below). Two periods draw a **change chart** — one diverging bar per metric on a shared DELTA axis, so "ROM fell 5.2 while stability rose 2.6" is visible where two headcount columns showed only headcount. This started as a slopegraph and was unusable: a shared VALUE scale needs commensurable metrics, and these cluster at 72–78 (movement), ~50 (indicator) and ~18 inverted (risks), so four lines collapsed into overlapping pixels — the §23 flattening mistake, reintroduced. The values cannot share a scale; the changes can. Bar direction is the ORIENTED gain (right is always better) while the printed number keeps its true sign. Line colour comes from the API's `direction`, never the sign of the delta, because exercise risks improve by going DOWN. One period shows its **composition** (the same rows one grain finer: year → quarters, quarter → months) rather than a number and an apology. See `docs/DESIGN_DECISIONS.md §26`
- **Direction of travel draws BOTH readings of a column, on two labelled axes** (2026-08-25, `DESIGN_DECISIONS.md §38`). The card used to render **four** different graphics depending on how many periods the filter produced — on the seeded data, Monthly/Quarterly/Yearly gave columns, a change chart and a block of text — because it switched idiom on a property of the FILTER rather than the data. Columns now serve every selection with something to compare, and §26's change chart is drawn BENEATH them rather than instead. **Both readings are drawn AT ONCE, on a shared period axis** (2026-09-13, `§95`): counts above against a real axis, the **normalised band mix** directly beneath with every column at 100%, one row of period labels serving both. Neither alone works — a count stack squashes a 4-athlete month into a sliver where the mix cannot be read, a share stack draws that month as tall as a 33-athlete one — but they are **not alternatives**, so the earlier answer (a toggle that rotated every 10s) was wrong: at any instant it showed one of them, and the comparison between them is the point. **The only switch on the card is now monthly/quarterly/yearly.** Removing the rotation also removed the WCAG 2.2.2 pause obligation and the `prefers-reduced-motion` branch — the accessible form of moving content is usually content that does not move. The average-score line is back OVER the columns with its own **labelled right-hand axis**, inked in the line's colour: the original fault was never that two series shared a plot, it was that the second had no axis, so its slope was an artefact of a scale nobody could see. Gridlines use a round-number step, not `max/4`. **Do not "simplify" this back to one chart type per grain** — that is the defect, not the design
- **The period axis is CONTINUOUS** (`utils/screeningPeriods.js`, 2026-08-11). Buckets are filled between the first and last period that has data, so a quarter with no screening is drawn with zero tests instead of vanishing — for a screening programme that gap IS the finding. Nothing is padded before the first screening. A period after a gap reports NO delta (its predecessor is empty), which replaced comparing across the gap as though the two were consecutive. `grainCounts` ships with every response so the grain buttons can show what each view would draw; one period renders as a summary, not a chart. See `docs/DESIGN_DECISIONS.md §24`
- **Seasonality** (`seasonality()` in `utils/screeningPeriods.js`, a section in the holistic report **and, since 2026-09-09, a panel on Programme Activity** — `DESIGN_DECISIONS.md §71`) answers Dr Thung's "*which quarter* is the risky one" by pooling every screening by quarter of the year with the year discarded. It had been on the page's payload since it was built and only the PDF drew it, which broke the stated property that the screen and the document cannot quote different KPIs off the same util. The panel mirrors `seasonTable`: ranked by SHARE not count, caveat **above** the numbers, a quarter with no screening drawn as "not screened" rather than 0%, and bars never band-coloured. Guarded by e2e section 4e. It **declines to name a season below two years of data** (`yearsCovered` / `sufficient`) and the report draws that caveat *before* the table — with one year, "Q3 is worst" is indistinguishable from "Q3 is when the weaker squads were screened", and this is the one output whose plausible failure is a confidently wrong institutional decision. Ranks by the *share* of flagged screenings, not the count, because throughput differs by quarter
- **"Is this change real?" has an answer now** (`utils/reliability.js`, 2026-08-12).
  Every direction-of-travel verdict used one hardcoded `noise = 2`, which nothing
  derived — the most-cited weakness of traffic-light systems generally (Robertson
  et al., *IJSPP* 2017). It now computes **typical error** (SD of within-athlete
  differences / √2) and **MDC95** (2.77 × TE) per score from repeat screenings and
  uses MDC95 as the dead band. Two deliberate honesty properties: the repeats are
  months apart so they contain real change as well as measurement error, making
  this an **upper bound** that under-calls change; and it **declines** below
  `MIN_PAIRS` (20) or when a score never moved, falling back to the documented 2
  and saying so on screen and in the PDF. On seeded data it correctly declines —
  18 pairs against 20. `PERIOD_SCORES` lives in `utils/periodScores.js` to break
  the require cycle. **Do not "fix" the decline by lowering the floor** — the
  whole point is that the threshold is earned or labelled as an assumption
- **Rescreen reminders** (`runReminderOnce` in `utils/scheduler.js`, 2026-08-16).
  A page only tells you something when somebody opens it, which is the wrong shape
  for a fact that decays on its own — so the recall list is emailed to **admin +
  medical** monthly, `never screened` listed apart from `overdue`. Reports against
  `rescreen_due_days` and **nothing else**: a reminder with its own threshold is
  how an email says "overdue" while the dashboard says "current". Marker-not-cron
  like the digest (`rescreen_reminder_last_sent`, day capped at 28, marked only
  after a successful send, marked even with no recipients), its own try-block on
  the shared tick, and a per-user opt-out (`rescreen_reminder`). `executive` is
  deliberately NOT a recipient — oversight, not the worklist. **Coaches get their
  own sport only**: the recall is computed ONCE on the full roster and each email
  is a *slice*, so a coach's copy cannot disagree with the institution's; one
  email per SPORT, not per coach; a coach with nothing to chase is skipped, while
  the institution-wide copy still sends when empty because "the roster is current"
  is itself the assurance
- **Rescreen recall** (`rescreenRecall` in `utils/programmeActivity.js`,
  2026-08-12). Coverage says whether an athlete was ever tested; recall says
  whether what we hold on them is still current, which is the question a
  screening programme actually runs on. `rescreen_due_days` (setting, default
  180) drives current / due-soon (last 20% of the interval) / overdue / **never**
  — and `never` is counted apart from `overdue` because it calls for a first
  assessment, not a call-back. Read across **all time**, never the report's
  from/to window: when someone was last seen is a fact about the athlete, and
  windowing it would report a screened athlete as never screened
- **Per-athlete trend + percentile framing (2026-08-12).** `ScreeningHistory`
  leads with **small-multiple sparklines** (one panel per score, each scaled to
  its own range) — the same non-commensurable-axis rule as §23/§26, which is why
  it is six panels and not one chart. It deliberately asserts no
  improving/declining verdict, because the detectable-change threshold is
  computed cohort-wide and is not on the athlete-scoped payload. The hero now
  reads the cohort standing as a **percentile** (`lib/rank.ts`, mid-rank
  `(r-0.5)/n`) beside the raw rank
- **Reading a clinical record is an act, and it is logged** (2026-09-04, `DESIGN_DECISIONS.md §51`). `GET /athletes/:id` writes an `athlete.view` row. It is the justification for leaving medical staff UNSCOPED — clinical cover is not organised by sport, so the answer is accountability rather than restriction, which only works if the accountability exists. Written after every permission check (a refused request logs nothing), skipped for an athlete reading their OWN record, counted as a READ in the staff rollup. `executive` is refused the raw record endpoints (`/athletes/:id`, `/screenings/athlete/:id`, `/screenings/:id/full`) but keeps the individual PDF, the AUDITED path to the same content. **Do not add `executive` back to those rbac lists, and do not remove `athlete` from them**: the self-scope check lives inside the handler and would become unreachable. See `docs/PERMISSIONS.md`
- **Accountability & transparency** (2026-08-10/11, `DESIGN_DECISIONS.md §20`). Append-only
  `AuditLog` rows for: `screening.import`, `screening.override`, `screening.reinstate`,
  `athlete.injury`, `athlete.view`, `norm.restore`, `norm.pin`, `norm.unpin`, `norm.member`,
  `settings.update`, `user.create`, `user.update`, `report.download`, `export.backup`,
  `mail.send`. Reads are logged because for a read-only role *reading is the only auditable
  act*, and they are counted **apart from** changes in Staff activity (`ACCESS_ACTIONS` in
  `routes/audit.js`) — summing them would let an account that only reads outrank the
  clinicians. Rows are written where the response commits to streaming, so a 403 or 404 logs
  nothing. Surfaced at **Admin → Activity Log** (`/admin/audit`, admin + executive) with
  filters, a Staff-activity rollup and a PDF export. Audit writes are **fire-and-forget** —
  logging must never fail the operation it describes — so a lost row is silent: the right
  trade for transparency logging, the wrong one for anything the institution must *prove*
- **Cohort norms can be PINNED** (2026-08-11, `DESIGN_DECISIONS.md §22`). A **pin** makes one saved set the norms *in force*; `recomputeCohorts` then HOLDS `stats`/`n`, so an import can no longer move the norm every athlete is scored against. `pinned_norm_version_id` is the switch the engine reads; pinning reuses the restore installer so the live `cohort_thresholds` rows genuinely ARE the snapshot. While pinned, recompute parks what the data *would* say in `fresh_stats`/`fresh_n` and `pinDrift()` surfaces the gap — a frozen norm with no staleness signal would be worse than none. Restoring over a pin and deleting the pinned version both 409; a cohort first seen after the pin is still created live (`added_since_pin`) because the pin must never leave an athlete unscoreable. `norm.pin` / `norm.unpin` are audited
- **The seeder derives Total Score from the subitems** (2026-08-19, `DESIGN_DECISIONS.md §34`). On a real report Total Score IS the mean of the 25-cell subitem table, so the seeder computes `0.4·mob + 0.4·stab + 0.2·sym` rather than drawing it independently (which had left the four movement components statistically unrelated in demo data). Both of the seeder's screening producers do this — the prior-snapshot block was missed by the first fix (§34d). `min_cohort_n` **stays at 5** — raising it pushes cohorts up to sport-only, comparing women against men, which trades sampling variance for systematic bias
- **Green is not "Safe", and a stale screening says so** (2026-08-19, `DESIGN_DECISIONS.md §33`). The green band reads **`No indicators flagged`** (`None flagged` compact): a screen that cannot predict injury cannot certify its absence, and since most athletes are low-risk, green is exactly where false reassurance lands. The hero also states the screening's **age and recall state** when not current, classified by `utils/recall.js` — extracted so the hero and the monthly recall email cannot disagree about who is overdue. Cohorts below `SMALL_COHORT` peers caveat themselves. Asymmetry is a **percentage** at the threshold (`NOTABLE_GAP_PCT`) but deliberately NOT in the composite's `balance`, which is z-scored and so already scale-free. **Do not present the seeded band split (38/9/9 of 56, measured 2026-09-02) as calibration evidence** — the seeder randomises the movement components independently, so their real-world collinearity is invisible here
- **The norms in force are PINNED, and the eligibility floors are off** (2026-08-19). `Pre-viva baseline 2026-08-25` snapshots all 49 cohorts and is pinned on BOTH the local and the hosted database (the 2026-08-19 version was lost to a reseed; a doc asserting a pin the system cannot show is worse than no pin), so an import can no longer move the reference every athlete is scored against; **re-verified 2026-09-05** by recomputing while pinned — `pinnedHeld: true`, **49 of 49** held, all 49 parking `fresh_stats` for `pinDrift()`. (This sentence read "50 of 50" beside "all 49 cohorts" for two weeks: the 50 belonged to the 2026-08-19 version that a reseed destroyed, and prose does not recompute. `npm run measure:facts` now prints the pin's live/snapshot/parked counts so the claim can be checked in one command instead of trusted.) Releasable from the same page. The three `norm_min_*` floors stay **0 (off)** on purpose: excluding low scores from a norm computed on those very scores is selection on the dependent variable — it censors the left tail, biases the mean up, shrinks the SD and over-flags whoever is left. Excluding the *injured* is different and stays, because injury is an external fact about whether a screening represents the athlete at all. See `docs/DESIGN_DECISIONS.md §32`
- **Norm eligibility is immediate.** Declaring an athlete injured
  (`PATCH /api/athletes/:id/injury`) or clearing their tick
  (`PATCH /api/cohorts/members/:athleteId`) rebuilds the cohort norms and rescores
  every indicator **in the same request** — it used to be deferred to "the next
  recompute", which made the exclusion real in the rules and invisible in the
  published norm. Both surfaces re-read the cohort rows afterwards, and a one-time
  `NormChangeNotice` modal discloses that the norm moves (dismissible for good)
- **Email.** Import alerts are grouped **one email per recipient** (medical see
  every flagged athlete, each coach only their own sport) — they were one email per
  *athlete*, so a 15-PDF batch sent 15 mails to every medical inbox. Injury
  declarations notify the sport's coach in **both** directions (`notify_injury`).
  A **monthly digest** (`utils/scheduler.js`) emails admin + executive: hourly tick
  against a persisted `digest_last_sent` month marker rather than a cron instant,
  so a process that was down when it came due sends late instead of never. It
  **attaches the holistic PDF** — fetch and draw live in `utils/holisticReport.js`
  so the email sends the same bytes the download does; a render failure downgrades
  to summary-only and the copy follows what actually got attached
- **Scheduled mail is observable and can be forced** (2026-08-19, `DESIGN_DECISIONS.md §35`). Every scheduled email worked; none could be seen working. A failed send reached only `console.error` — on a host designed to run unattended — so the outcome of the last attempt is now persisted (`digest_last_result`, `rescreen_reminder_last_result`) and rendered on the admin Settings tile, red when it failed: a month that quietly stopped arriving is otherwise indistinguishable from a month with nothing to say. **Send now** (`POST /api/cohorts/settings/mail/:kind/send-now`, admin) forces a run, because the existing control waits up to an hour; `force` skips the DUE check and **never** the institution's `*_enabled` switch, which would be a second gate contradicting the first. Audited as **`mail.send`**, not `settings.update` — it changes no setting and is the one control there that puts athlete-derived content in an inbox. Verified against a real send, a real SMTP failure (marker correctly NOT consumed), and by mutation-testing three guards.
- **The schedule is not tied to the web process** (2026-08-19, `DESIGN_DECISIONS.md §36`, [`docs/DEPLOY.md`](docs/DEPLOY.md)). A monthly obligation driven by a `setInterval` inside Express sends "late rather than never" — where late means *whenever somebody next opens the project*. `npm run mail:tick` (`src/mailTick.js`) runs one pass and exits, for an OS scheduler to drive; `tick()` was lifted to module level so the CLI and the interval share ONE definition. Making two tickers normal exposed that the scheduler's own "safe to run twice" comment was **false** — the marker is written only after a successful send, so two processes both read it unset and both send. Both sends now run under a compare-and-swap lock (`utils/lock.js`, `lock:*` keys in `settings`, 10-minute expiry so a crashed process cannot deadlock the digest); six simultaneous ticks produce one email. **Do not "simplify" the lock to `where: { value: token }`** — `Setting.value` is a JSON column, that matches nothing, and the lock then leaks silently while every test still passes.
- **Per-user email opt-out** (`utils/mailPrefs.js`, `users.notify_prefs`, on every
  profile page). **Two gates, in order:** the institution setting decides whether
  AIRMS sends this kind of mail at all, then the user decides if they still want
  it — a user cannot opt *in* to something an admin switched off. Opt-**out** shape
  like `User.permissions` (null = everything on), and only the opt-outs are stored,
  so adding the column could not silence an existing alert and a notification added
  later defaults to on. The endpoint addresses `req.user` only: there is
  deliberately no route by which one account can mute another's clinical alerts
- **Vision token usage** is captured per import (`utils/visionClient.js`
  normalises OpenAI-compatible `prompt/completion` and Anthropic `input/output`)
  and shown on the Activity Log row. A HoloMotion report costs ~11,400 tokens
  (~9,288 image + ~700 prompt + ~1,400 reply) at the default 6 pages
- **The seven shown risk indicators have one definition PER PACKAGE** — `utils/riskIndicators.js` on the backend and the `INDICATORS` list in `frontend/src/lib/screeningAlerts.ts` (2026-08-18). This list is not a display detail: it encodes Dr Thung's instruction that `spinalDiscHerniation` (LDH) is stored but **never** scored, charted, printed or named, so "which indicators are shown" and "LDH is excluded" are the same decision — and it had been hand-maintained in **eight** places (five backend, three frontend), each with a comment pointing at the others. `routes/athletes.js` held an inline copy *and* the shared import, one per handler. Two label vocabularies are kept on purpose and are not synonyms: `label` is the terse UI wording ("Knee"), `reportLabel` is HoloMotion's own printed wording ("Ligament Strain") so a clinician can check a line against the PDF in hand. `EXCLUDED_RISK_KEYS` names the exclusion as a value so it can be **asserted** rather than left as an absence; `riskIndicators.test.js` and `screeningAlerts.indicators.test.ts` pin the packages together. Verified byte-identical report output. See `docs/DESIGN_DECISIONS.md §31`
- **A failed request reveals nothing it was not asked to, and a query parameter has a SHAPE** (2026-09-02, `DESIGN_DECISIONS.md §48`). 49 handlers returned `err.message` on a 500, so `?from=not-a-date` answered "Incorrect DATETIME value" and `?gender[$ne]=Male` answered "Invalid value { '$ne': 'Male' }". `utils/httpError.js` decides once, on INTENT rather than status: a 4xx keeps its message, an `expose`d error keeps its message (the operator needs "Could not render any pages from the PDF"), everything else gets one generic sentence while the real error goes to stderr with its route. `utils/queryParams.js` rejects the array Express builds from `?p[]=` and the object from `?p[k]=` with a **400** — the array form had been a silent, undocumented multi-select — and `likeTerm` escapes `%` and `_`, which had made a search for `%` return the whole roster. **There is already an `express-rate-limit` on `/api/auth`** (30 failures / 15 min / IP) — do not add a second one *there*. (Since 2026-09-13 there is exactly one other limiter in the app, and it is a different kind of thing: `utils/visionThrottle.js` caps `POST /upload/screening/pdf/preview` at **60/hour keyed per USER**, because that is the only endpoint that can draw on a third-party quota. **Since 2026-09-28 it counts PROVIDER CALLS, not requests (§115.1)** — §112/§114 made "every call draws quota" false, and the cap was then wrong in both directions: an ISN install with no key was rationed to 60/hour while drawing *nothing*, and an expanded report that costs zero tokens was still counted. The gate reads and refuses without counting; the count happens **at the point of spend** — `reserveVisionCall(req)` is handed to the extractor as `reserveProviderCall` and claims the call immediately BEFORE it is made (§115.6), so there is no post-response refund (the `skipSuccessfulRequests` trap below) and no overshoot. Out of quota degrades differently per site: the Summary top-up is skipped and the report still imports; the compact layout is refused **429**, because it has no text to fall back on. Skipped entirely when no provider is configured. Measured live: three 38-page previews left the counter unmoved, one compact report advanced it by one. It is a **quota** cap, not a brute-force one — the route is already behind `auth` + `rbac` + `requirePermission` — and per-user rather than per-IP precisely because of the NAT lesson below. The other 67 endpoints stay unthrottled and that is still the right answer: they touch this institution's own database, and rating them would ration a clinician's ordinary navigation. See DD §97.2 and `docs/SECURITY.md` §1.) The auth limiter is database-backed (`utils/rateLimitStore.js`, 2026-09-10) because the in-process Map counted per serverless instance. **It does NOT use `skipSuccessfulRequests`** (removed 2026-09-11): that option un-counts a success from a `res.on('finish')` handler, i.e. after the response is flushed, and on Vercel post-response work is **deferred until the instance is thawed by another request** (measured: an unref'd 1.5s timer landed 7.25s later, on the next call) — so the decrement lands eventually and never in time, the next login having already read the un-decremented count. On the deployed API five successful logins took `remaining` 28 → 27 → 26 → 25 → 24 and never recovered, making the real policy "30 **requests**" while the header and every doc said "failures". The same limiter on a long-lived process holds flat at 999/999 — same code, same store, the host is the only variable. A clinic behind one NAT address would have locked itself out with correct passwords. A successful sign-in now **awaits `clearRateLimit()` inside the request** instead, and the key comes from one shared `authThrottleKey` so the reset provably clears the counter the limiter reads. Verified on the hosted API: failures 29→28→27→26, then the request after a success is back to a full window. See `SILENT_FAILURES.md` 3r. **`server.js`'s last-resort handler routes through `sendError` too** (2026-09-13, §91.1): it used to `console.error(err.stack)` and answer a flat 500, which reported body-parser's `status: 400` as a server fault, gave the API a FOURTH message vocabulary, and skipped the one structured `request.failed` line that `logger.js` calls the alert condition for the whole API. **Under Express 5 this is the catch-all for every unhandled async rejection in all 66 routes**, not just a body-parser backstop. Its log context is the ROUTER (`GET /api/athletes`), never `req.path` — `context` is not in `logger.js`'s FORBIDDEN_KEY list, so a full path would write an **IC number** into a third-party log viewer. See `SILENT_FAILURES.md` 3w
- **A screening belongs to ISN's calendar, and committing it twice is not a retest** (2026-09-02, `DESIGN_DECISIONS.md §45`). Two latent defects, both found by sweeping rather than by a bug report. Periods bucketed on `getUTC*()` while the frontend dated the same row in the VIEWER's zone — hosted, the API runs UTC and a clinician's browser runs MYT, so a screening between 00:00 and 07:59 local falls on the previous UTC day and, across a month end, is drawn in one column and dated into the next month. Both packages now name one `INSTITUTION_TZ = 'Asia/Kuala_Lumpur'`; re-bucketing all 74 rows in that zone was verified to move **none** of them, so it changes no published number. Separately, the screening commit was an unconditional INSERT against a NON-unique `(athlete_id, assessed_at)` index, so the same report committed twice appended an identical row that `consecutivePairs()` paired as a retest with a difference of **zero on every score** — two such commits take the dead band from the documented fallback of 2, correctly labelled an assumption, to a DERIVED 5.7–11.5. That is the failure `reliability.js` exists to prevent, reached by inflating the numerator rather than lowering the floor, and the demo hands **the same three reports to two people**. Fixed at both layers: the commit is idempotent on `(athleteId, assessedAt)`, and same-instant readings are collapsed before pairing. **Do not "simplify" either back** — and do not add a unique index without an `ALTER TABLE` on both the local and hosted databases
- **A scoped role's REFUSAL is an answer, and its payload is a grant** (2026-09-02, `DESIGN_DECISIONS.md §43`). Auditing the four non-admin roles by *calling* every endpoint as each of them (46 at the time) found the role model sound — every write refused for coach, executive and athlete; `executive` with no write reach anywhere — and two disclosures beneath it. A coach could separate a real IC number from an invented one, because their scope compares `sport` and so cannot refuse before the row is loaded: unknown gave 404, foreign gave 403. `notFoundStatusFor(user)` now returns **403 for coach and athlete** at all three scoped lookups (`/athletes/:id`, `/screening-reports/individual/:id.pdf`, `/screenings/:id/full`) and fails closed on a missing user — the IC encodes date of birth, birth state and sex, which is why `/teammates` withholds it. Separately, both athlete serialisers built their result by SPREADING the row, so `injuryNote` / `injuryBy` / `injuryAt` — the clinician's free text — shipped to coach and executive; they now take a `viewer` and strip those unless it is `medical` or `admin`. **`isInjured` stays for everyone**: it is a roster fact a coach needs and coverage rests on. `viewer` is optional and the omitted case **withholds**, so a forgetful call site under-discloses. Do not "tidy" the 404s back: a bare 404 elsewhere in those files is correct, because nothing a medical-only route looks up is scoped. `tests/athleteDisclosure.test.js` reads the route SOURCE for the wiring — the predicates are pure and pass whether or not anything calls them
- **Risk band vocabulary now comes from `shared/facts.js`** and is generated into `utils/bands.js` (backend) and `frontend/src/lib/bands.ts` (frontend) — see the shared-facts note in the architecture overview. Unified 2026-08-11 because six frontend files had their own map and the red band was "Immediate assessment" in the risk hero but "Immediate" in the trend legend and admin distribution bar; moved to one generated source 2026-09-04, which immediately found a **fourth** copy in `ScreeningHistory.tsx` spelling the bands `Green`/`Amber`/`Red`. The frontend module still exports BOTH a full `BAND_LABEL` and a compact `BAND_SHORT` deliberately — a legend has no room for the long form, and `BAND_SHORT` is local because the backend has no legend. Grain labels live in `lib/periods.ts` for the same reason (the grain KEYS are shared, their labels are not). Backend: (`BAND_RANK`,
  `BAND_LABEL`, `effectiveBand`, `atLeastAsBad`). `BAND_RANK` had stood in three
  files and `BAND_LABEL` in two; new code should call `effectiveBand(screening)`
  rather than inline `overrideBand || overallBand`, which is the one expression
  here that could be written backwards and silently ignore every clinical override
- Module 3 (Screening Data Ingestion) is **HoloMotion PDF only** (the Excel import was retired 2026-07-12; code archived in `archive/excel-upload/`). Two-step flow: `POST /api/upload/screening/pdf/preview` (extract, no commit) → `POST /api/upload/screening/pdf` (commit the previewed JSON). The uploader is batch-capable (sequential extraction). **Since 2026-09-22 extraction READS the report where it can and looks at it where it cannot (`DESIGN_DECISIONS.md §112`).** `utils/textLayerExtract.js` is tried first; when the report carries a text layer — all 15 of the 28-/38-page reports measured — every number is read **exactly** and only **page 1** is rendered for the model, for HoloMotion's written Summary, which the text layer cannot give up (it is letter-spaced and the word boundaries are gone; `looksLetterSpaced` declines it rather than mangling §70's verbatim text). When there is no text layer — the compact 12-page layout — the original six-page vision path runs **unchanged**. Measured end to end through the real endpoint: nazwan.pdf ingests in **3.5s for 2,490 tokens** against the documented ~11,400, with the values exact; thung.pdf falls through to vision and still reproduces **24/24** ground truth. The payload gains a `method` of `text-layer` or `vision` so an exact read and a model-read one are distinguishable after the fact. **Do not "simplify" this into text-only** — the compact layout has no text at all, and the fallback is the reason it still works. **The athlete's name is redacted on-device (page-1 OCR locates it, blacks out the value) before any image reaches the vision model** — so the sole direct identifier never leaves the machine (`utils/redactName.js`; see `docs/DESIGN_DECISIONS.md §18`). The operator then attaches each report to a roster athlete by **name search** (`AthleteSearchSelect`), which fills Athlete ID/sport/programme from the roster; the commit backfills the name server-side. The Excel **backup export** (`GET /api/export/backup.xlsx`, Module 4 — Cohort Norms & Governance) remains, and **since 2026-10-09 it is actually a backup** (`utils/backupWorkbook.js`, `DESIGN_DECISIONS.md §149`). It wrote **2 of 9 tables** from 2026-07-01 — athletes and muscle flags, the Excel-era data model it was built for and was never widened past. No screenings (18 history rows represented nowhere), no cohort norms (the ruler every band was measured against), no trail — and the scores it DID write carried **no `assessedAt`**, because that column lives on `screenings`. It now writes all nine tables plus a **Manifest** sheet of row counts. Two traps, both of which produce a file that opens cleanly: `XLSX.utils.json_to_sheet` stringifies with `String()`, so each of the **14 JSON columns** would land as the literal `[object Object]` — the old export looked healthy only because Athletes and MuscleFlags are the schema's only two tables with no JSON column; and `xlsx` **throws** past Excel's 32,767-character cell limit rather than truncating, which 500'd every backup on the live database, where `NormVersions.snapshot` measures **35,076**. Oversize cells are clipped with a loud invalid-JSON marker and NAMED in the manifest. Password hashes and reset material are deliberately excluded; `audit_logs` caps at 50,000 newest rows and says so when it bites. **Do not re-narrow it, and do not add a model without adding its sheet** — `tests/backupWorkbook.test.js` pins the plan against the model registry in the direction that fails silently

**Frontend** (`frontend/`, Next.js 15.5 App Router, **React 19**, **TypeScript 6**, plain CSS with variables):
- **TypeScript 7 is NOT available to this project** (2026-09-13, `DESIGN_DECISIONS.md §89`). Next 15.5 fails the build on it outright — the native compiler does not expose the JS compiler API Next needs — and every `@typescript-eslint` package under `eslint-config-next@15` declares `typescript: ">=4.8.4 <6.1.0"`, so TS 7 installs as `invalid` and the type-aware lint rules would run on an unsupported compiler. **6.0.3 is the ceiling until Next 16**, which is its own refused decision (§82.3). `npm outdated` will keep offering 7 — that is not an oversight.
- `src/types/css.d.ts` declares `*.css` for side-effect imports. TS 6 raises `TS2882` without it; `next-env.d.ts` covers CSS *modules* only and is generated, so the declaration cannot go there.
- Pages live under `frontend/src/app/<role>/<slug>/page.tsx` — the URL hierarchy is the role-based access boundary (`/athlete/*`, `/medical/*`, `/admin/*`)
- Every authenticated page wraps its content in `<DashboardLayout allowedRoles={[...]} title="...">` (`components/layout/`). The layout enforces client-side role gating; backend RBAC is the actual security
- Auth state is JWT in `localStorage`, managed via `lib/auth.ts` (`saveSession` / `getSession` / `clearSession`). API calls go through `lib/api.ts` which auto-attaches the bearer token. **`lib/api.ts` throws `ApiError` carrying the HTTP status**, and `isAuthError()` tells a refusal (401/403) from a network failure — a bare `Error` collapsed those into one, and they need opposite handling
- **`DashboardLayout` confirms the session with the SERVER, for every role** (2026-09-01). The gate reads `airms_user` from `localStorage`, which is a login-time snapshot the browser owns — it answers "what does this browser claim?", not "who is this?". Measured with a real browser against 20 protected routes: with no session every route already bounced to `/`, nothing painted, and all 46 API calls returned 401; as a coach, every admin/medical route bounced and every call 403'd. What did NOT hold was an **expired** token (7-day JWT: on day 8 the snapshot still said "admin", so the shell rendered and every panel failed 401 — a broken page instead of the sign-in screen) and a hand-edited snapshot, which rendered an empty admin shell. `/auth/me` on mount settles both; only `isAuthError` ends the session, because signing everyone out whenever the API blinks would be its own outage. **Since 2026-09-17 that confirmation is cached for 60 seconds per tab** (`§111.7`): this component mounts on every page, so it fired on every navigation — measured A/B against a production build, one admin opening five pages cost **7** calls and now costs **2**. It does not weaken the guarantee, which was only ever "within one navigation" and is already unbounded for anyone who sits on one page; the backend re-reads the user row on every request regardless. Keyed by token in `sessionStorage`, and marked **only when the server answers**, so a refusal or a network failure is never mistaken for a confirmation. Note the trap it exposed: with the cache in place, §80.2's mutation guard SURVIVED, because its test counted `/auth/me` calls as a proxy for effect re-runs and the cache separated the two — that test now mocks a reply that never arrives
- **Accessibility has four standing rules** (2026-10-14, `DESIGN_DECISIONS.md §164`). (1) **Every `.alert` box carries a live role** — `role="alert"` for an error, `role="status"` otherwise, written immediately before `className`; `src/app/alertRoles.test.ts` finds one without, including a class chosen in a ternary. (2) **A focus ring uses `var(--focus-ring)`, never `--brand-gold`** — the gold is 1.63:1 on a light card and was every ring in the app; `cssTokens.test.ts` computes the ratio in both themes and refuses a gold `outline`. (3) **A chart whose values are drawn rather than written gets `ChartTable`** ("Show as table") in `components/charts/Charts.tsx`; one whose values are already text does not. (4) **`verify:layout` sweeps 320px** — WCAG 1.4.10's 400% zoom, not a phone. `/accessibility` is the public statement and must stay honest: it says *partially conforms* and lists its gaps; re-measure before changing a claim on it. ISN's answer on *Pekeliling Pendigitalan Bil. 1/2025* decides whether Bahasa Melayu is required.
- **A drill-down keeps its state in the ADDRESS and leaves through ONE bar** (2026-10-13, `DESIGN_DECISIONS.md §163`). Page state that a reader opens and leaves — the medical record and the coach's squad member (`?athlete=`), Sport Assessment's sport (`?sport=`) — goes through `useUrlParam(name, 'push' | 'replace')` in `lib/useUrlParam.ts`: read on mount, written on change, following back/forward. `push` for a drill-down so BACK steps out of it, `replace` for a filter. The way out is `components/layout/BackBar.tsx`, sticky beneath the topbar and rendered from the moment something is **selected**, not once it has loaded. The sidebar link to the page already open dispatches `SECTION_HOME_EVENT` rather than navigating to itself, because a Next `<Link>` to the same pathname does not remount the page and the address and the screen then disagree. **Do not hand-write a fourth set of history effects, and do not gate the hook's first write on a "first run" ref** — StrictMode runs mount effects twice and that version erased deep links (§163). History is browser-only, so these are pinned by e2e §9b/§9c, not jsdom.
- Modules 1 and 6 (Athlete Dashboard & Overall Risk Indicator, Clinical & Squad Monitoring) share the same dashboard components (`BodyMap`, `RiskRadar`, `ScreeningPanel` — the embedded HoloMotion report with threshold strips; there are no standalone screening pages) and the same `classifyCompositeRisk()` from `lib/risk.ts` — the medical view is "the athlete dashboard with a clinician's affordances added"
- **Security headers are set in `next.config.js`** (2026-09-13, `DESIGN_DECISIONS.md §91.5`). The API had the full helmet set for months while the WEB APP — the half that actually paints names, ICs and clinical notes — sent none. Five now: `frame-ancestors 'none'` + `X-Frame-Options: DENY` (verified no `<iframe>`/`<embed>` anywhere; PDFs download via blob URL, never framed — and the controls a clickjack would bait include *declare injured* and *override a band*), `Referrer-Policy: strict-origin-when-cross-origin` (routes carry ICs), `nosniff`, and a `Permissions-Policy` denying camera/mic/geolocation. **The full CSP is in `src/middleware.ts`** (2026-09-13, `§92`), not next.config — it carries a per-request nonce, which a static header cannot. Declared in ONE place on purpose: two `Content-Security-Policy` headers are enforced as an *intersection*, so a second copy would silently change the effective policy. **`export const dynamic = 'force-dynamic'` in `src/app/layout.tsx` is REQUIRED by it and is the one-line rollback point** — with routes statically prerendered the HTML carries no nonce, and Chrome blocked all 16 inline scripts: pages rendered their server HTML and never hydrated, i.e. a dead page that looks alive. **Verify with `cd frontend; npm run verify:csp`** (real Chrome, production build — `next dev` needs `'unsafe-eval'`, so a dev run proves nothing). 20/20, and `npm run e2e` was 110/110 against that same hardened build on 2026-09-13 (the suite is 150 checks now) — both re-run against the HOSTED instance after deploy, not just locally. `connect-src` is derived from `NEXT_PUBLIC_API_URL` because web and API are always different origins; **if dashboards render but every panel is empty, check CORS/`FRONTEND_URL` before the CSP — the two failures look identical from the page.** `outputFileTracingRoot: __dirname` is also set: three lockfiles made Next infer the REPO ROOT as its build root, which is not the Vercel build context.
- Styling: a single `frontend/src/styles/globals.css` with CSS custom properties. Dark mode via `[data-theme="dark"]` on `<html>`. **Do not introduce CSS-in-JS, Tailwind, or component libraries.**
- **There is a design scale — use it (2026-08-16, `DESIGN_DECISIONS.md §29`).** Type `--fs-2xs|xs|sm|md|lg|xl|2xl`, radius `--r-xs|sm|md|lg` (+ `999px` for pills), spacing `--sp-xs|sm|md|lg|xl`. Named for ROLE, not size. The file previously held 31 distinct font-size literals and the markup another 160 inline ones that bypassed the stylesheet entirely — **do not add a new literal**; pick the nearest step, or change what the step means. `--radius` is an alias of `--r-md`, kept because it was already in use.
- **A risk colour has THREE roles, and only one of them is the colour itself (2026-09-29, `DESIGN_DECISIONS.md §120` and `§121`).**

  | token | role | example |
  |---|---|---|
  | `--risk-*` | the **fill** — a chip, a dot, a border, a heatmap cell | the band marker |
  | `--risk-*-ink` | text on the **card**, in the band's colour | *Watch*, *Mild asymmetry* |
  | `--on-risk-*` | text printed **on that fill** | the number inside the heatmap cell |

  `--risk-moderate` (`#c89b3c`) as TEXT on a light card measures **2.56:1** against AA's 4.5, and was being used that way on clinical labels; `--risk-moderate-ink` (`#8a6818`) is the text role. `--risk-low-ink` (`#397342`) exists for the same reason — `--risk-low` on `--risk-low-bg` is **4.48:1**, a fail by 0.02. **There is deliberately no `--risk-high-ink`**: red carries itself at 6.34 / 5.48, and a token with no measurement behind it would leave the next reader unable to tell which were needed.

  The `--on-risk-*` set is the one added in §121. Every consumer used a flat `#fff`, which is right for a dark fill and wrong for a light one — **and which fill is light depends on the theme**, because dark mode lightens every fill. So white was correct on the light theme's green and red and wrong on all four of dark's. Each token was chosen by measuring white AND a darkened tint of the fill's own hue and taking the better; it is not "white unless it fails" (light green carries white at 5.03 and cannot beat it with any dark ink). `TIER_INK` in `lib/holomotionTiers.ts` mirrors `TIER_COLOR`, and `BAND_META` in `lib/screeningAlerts.ts` carries all three as `color` / `ink` / `onCard`.

  **Three traps, all already sprung:**
  - **Never bind an ink token to `background` or any `border-*-color`** — a search-and-replace on `color: var(--risk-moderate)` also matches `border-left-color:` and duly recoloured four borders on the first attempt.
  - **A fallback on a token declared nowhere is not a fallback — it is the value** (§121.9). `var(--secondary, #c89b3c)` shipped the brand amber as text at 2.56:1 in both themes, and `var(--text-dim, #6b7a8d)` put white on a hover-tooltip chip at **4.38:1** where no browser sweep could reach it. `lib/cssTokens.test.ts` now reports this case as well as the unguarded one; a fallback on a token that *does* exist is still fine and still unreported.
  - **Measure the token, not the hue you remember.** `#6bb0e0` is obviously a light blue that white cannot sit on — and it is the **dark** theme's `--risk-undertrained`. Light's is `#2a6391`. Giving both a dark ink shipped **2.05:1** onto twelve heatmap cells as part of a contrast fix.

  **THREE COLOUR SYSTEMS, THREE JOBS (2026-10-06, `§135`).** Beyond the three
  *roles* above, there are three *systems*, and mixing them is the fault that
  keeps recurring:

  | system | job | tokens |
  |---|---|---|
  | **Band** | the cohort verdict — a clinical state | `--risk-low/moderate/high` |
  | **Tier** | HoloMotion's own 0-100 quality, 4 steps | `TIER_COLOR` |
  | **Series** | *how much of a thing*, no state implied | `--series-1..4` |

  **A COUNT IS NEVER PAINTED IN A STATUS HUE.** The rule sits at the top of the
  `--series-*` block and had been broken three times while written down — by
  three surfaces drawing ONE aggregate ("athletes flagged per muscle"): the
  admin's ranked bars had it right, the coach's hotspot list and Sport
  Assessment's flag list drew it `--risk-moderate`, so 2-of-14 and 9-of-14 were
  both the amber a band uses for "needs attention" on the same page. Pinned by
  `lib/cssTokens.test.ts` and one mutation — but the guard names THREE CALL
  SITES, not the rule: a fourth surface is not caught.

  **Two categories are not a scale.** Weak and tight are opposite findings;
  colouring them amber-vs-blue invites a ranking on an axis that does not exist.
  The admin dashboard's fix is the precedent — *"the colour carries nothing and
  the heading carries everything"*.

  **The tier scale borrows the band's hues on purpose, and "Good" is blue for a
  reason** — a 74 must read as the same amber on the heatmap as on the gauge
  beside it, which spends green/amber/red, so the fourth step needs a hue outside
  that set. Do not "fix" it into an orderable ramp: that makes tier and band more
  confusable, and `pdfDraw.js` keeps a written-out copy of these values.

  **Nothing here is guessed — re-measure with `cd frontend; npm run verify:contrast`** (needs `npm run dev`; ~52s; **24 pages × 2 themes = 48 visits**, 7924 text elements; **exits 1** on any finding *or any page it could not measure*, 2 if it could not run at all). It reads computed colours out of a real browser and resolves each surface with `elementsFromPoint` — an ancestor walk mis-reports anything positioned outside its parent's box, which is how `.histogram-n` was written into §120.5 as a defect at 1.04:1 when it measures 5.28.

  **Every visit must prove it was measured, and that is the load-bearing part** (§121.8). An expired session, a renamed route or a role that cannot reach a page all end on a screen with no contrast problems, so the sweep would report a confident green ZERO. Each visit asserts it landed on the route it asked for, in the theme it asked for, with enough text and elements to be that page. It earned its keep immediately: the list named `/executive/dashboard`, **which has never existed** — `executive` has no pages of its own and lands on `/admin/dashboard` — so the audit had been sweeping Next's 404 page and counting it clean, while missing **ten** real authenticated pages. "Eleven pages" was ten of twenty-one. `src/app/contrastPages.test.ts` now fails if the list and `src/app` disagree in either direction, or if a page is listed under a role its `allowedRoles` refuses.

  **Run `npm run verify:contrast -- --canary` before believing a clean result.** It forces every `.card` descendant to a near-white and requires the audit to report it (107 styles / 3197 instances across all 52); the verdict is inverted, so a canary that comes back clean fails. A clean run and a broken audit are indistinguishable otherwise — the §119 lesson. It verifies its own stylesheet attached **by effect** (does a real element compute to that colour), not by searching `cssText` for the hex — Chrome normalises that to `rgb(...)`, and the first version therefore never matched.

  **Two optimisations, one accepted and one reverted — do not retry the reverted one.** Flipping `data-theme` instead of re-navigating *seems* free and is not: elements keep computed colours from the theme the page BOOTED in, and it invented five failures including `.btn-outline` at 1.18:1 in "light" while holding dark's `#e8edf2`. What works is four concurrent visits, **each in its own `browser.createBrowserContext()`** — `localStorage` is per-origin, so plain tabs trample each other's token and four visits silently read another role's screen. Accepted because serial and concurrent agree exactly (8004 elements); `CONTRAST_JOBS=1` forces serial. **Not** in CI — it needs five live logins and a seeded database; against an empty one it would report a confident zero about pages that drew nothing. Related: `color-scheme` is declared per theme alongside `accent-color`; the latter paints only a CHECKED control, and without the former every unchecked checkbox, scrollbar and native dropdown renders in the browser's LIGHT styling inside a dark UI. And a bare `<button>` does **not** inherit `color` — the UA sets `buttontext` (black), which is how the signed-in user's own name sat at 1.36:1 on the dark topbar of all ten authenticated pages, in dark mode only.

**The FYP differentiator — `frontend/src/lib/risk.ts`:**

> **Status change 2026-07-16 — read this first.** ACWR / composite risk is no
> longer shown on ANY dashboard. JC removed it: the "SECONDARY · Training Load"
> card visually dominated the primary cohort-normed indicator, and the athlete
> was reading three competing verdicts at once. Removed from athlete + medical
> (hero, ACWR gauge, load stat tiles, Workload Trend chart) and from coach
> (readiness now derives from the HoloMotion band; ACWR + Risk-level columns
> gone).
>
> **Status change 2026-07-20.** Activity Tracking (the FYP I Module 1 — sRPE
> session logging, `/athlete/activity`) was **fully removed** — frontend page,
> Sidebar link, `Activity`/`RecoveryBaseline` backend models + routes, seeder
> data all deleted. It was `risk.ts`'s only training-load input, so the
> recovery-baseline auto-trigger and the medical prevention-insight card (both
> of which depended on `classifyCompositeRisk()`'s ACWR argument) were retired
> alongside it. **`risk.ts` is NOT deleted** — the composite risk model
> formula is a locked decision — but it currently has **no live callers
> anywhere in the app**. The full rebuild spec (and this feature's fuller
> history) is `docs/fyp/ACWR_REBUILD.md`. Do not "restore" the ACWR heroes or
> Activity Tracking without asking; do not delete `risk.ts` either.
>
> **Restructure, same day.** Rather than leave a hole at "Module 1" or drop to
> five modules, JC asked to redistribute the surviving feature set across a
> fresh six — the old Data Management module split into **Screening Data
> Ingestion** and **Cohort Norms & Governance**. Every "Module N" reference
> elsewhere in this file uses the **current** numbering (Module 1 = Athlete
> Dashboard & Overall Risk Indicator, ..., Module 6 = Clinical & Squad
> Monitoring). Full mapping: `docs/fyp/FYP2_MODULES_USECASES.md` Appendix A/B.

> **Status change 2026-08-11 — what the hero SHOWS changed, not the model.**
> The cohort-normed 0-100 indicator is no longer the hero's headline number.
> HoloMotion's own **Total Score, as printed on the report**, is — because it is
> the one value a clinician can check against the PDF in their hand, and because
> "what is 54?" was a question the abstract score could not answer. The indicator
> is still computed, still persisted and still drives ranking, alerts, report
> ordering and the coach table; it is simply not the thing displayed. In its place
> the hero shows a **signed per-component comparison against the cohort** plus a
> **two-sided reason list** (why assess / why not). Rationale, the evidence that
> HoloMotion's Total Score excludes injury risk entirely, and why raw Total Score
> alone was rejected: `docs/DESIGN_DECISIONS.md §21`.

It implements `classifyCompositeRisk()` which:
1. Computes a vulnerability score from the athlete's screening data (injury risk index, overall activity score, mobility, stability, symmetry)
2. **Personalises** the textbook Gabbett ACWR thresholds (0.8 / 1.3 / 1.5) by ±~15% based on vulnerability
3. **Escalates** the risk band when active injuries or muscle flags align with the current workload

Do not weaken this to plain Gabbett ACWR. If a refactor touches `risk.ts`, mention it in the response and re-check against `docs/MASTER_CLARIFICATIONS.md §6`.

## Locked decisions (cannot change without discussion)

From `docs/MASTER_CLARIFICATIONS.md §12`:

- The role model: FYP I shipped **3 roles** (athlete / medical / admin); **FYP II promotes `coach` to a first-class 4th role** (read-only, sport-scoped — squad readiness, team-report download, athlete screening detail, individual screening-PDF download for their sport's athletes). **A 5th role, `executive`, was added on JC's instruction 2026-08-08** — read-only institutional oversight (admin analytics + the three PDF reports) with no write access anywhere: no import, no norm edits, no roster or personnel changes, no settings, no backup export. It is deliberately NOT a "super admin": it has strictly fewer powers than `admin`, and naming it super-admin would misdescribe it. Adding *further* roles still needs discussion.
- The composite risk model formula
- sRPE method for load calculation (`load = duration × intensity`) — validated by Inoue (2022) for scale reliability and Yang (2024) for physiological correspondence. **Retired 2026-07-20** along with Activity Tracking (the only thing that computed it) — the formula itself stays locked/citable for the FYP report, it's just not implemented anywhere right now
- **The body map asset is `react-muscle-highlighter` (MIT, Sorooj Shehryar), and the attribution must stay.** Path data lives in `frontend/src/components/dashboard/bodymap-data/` with the MIT notice at the top of every file; `muscles.ts` re-slices it into HoloMotion's **22 muscle names rendered as 21 shapes** — `Middle Deltoid` aliases to `Lateral Deltoid`, the same anatomical head. Most are recovered from sub-paths the asset already draws separately; the rest are constructed from the **measured** bounding boxes of the atlas regions they lie across, and are **clipped to those regions at render time** (`MUSCLE_CLIPS` in `muscles.ts`, applied by `BodyMap.tsx`). Clipping is what keeps a constructed shape inside the body: it cannot be overshot, where a fraction of one parent box can. **Exactly five are the deep set** (`MARKER_MUSCLES`: Piriformis, Gluteus Minimus, Iliopsoas, Internal Oblique, Rectus Capitis Anterior) — dashed edge, and hidden entirely when unflagged, because a deep muscle drawn unflagged asserts an interior the figure is not otherwise showing. A deep muscle is drawn **where a clinician finds it**, not as a token fraction of one surface region (§160): the internal oblique spans crest to ribs, and the **iliopsoas is a wedge across the groin** — lower abdomen, under the inguinal ligament, into the top of the inner thigh — which is where Dr Thung places it and where HoloMotion's own figure shades it (§168). Its upper course from T12 lies behind the abdominal organs and is **not drawn**: on the surface it reads as an abdominal finding, and a flagged iliopsoas is a hip-flexor one. Check any change to it with `npm run bodymap:proof`, which lays HoloMotion's figure beside ours. **This attribution belongs in the FYP references section** — it is a licence obligation, not a style choice. What AIRMS may claim is the **re-slicing and the clinical mapping**, not the paths.
  **Mode grain matches data grain**: Muscle Flags draws the 22 muscles, ROM & Stability draws the 5 regions, because the subitem score genuinely is 5 regions.
  **`sideTagFor()` is load-bearing** (`muscles.ts`, with a pinned copy in `backend/src/utils/bodymap.js` for the PDF): the atlas keys its paths by PAGE side, and in a front view the subject's RIGHT is on the VIEWER'S LEFT, while in a back view the sides agree. Every painter — `BodyMap.tsx`, `pdfDraw.js`'s body figure, `bodymap-proof.js` — goes through it. It has been lost once already: its predecessor lived in a file the §152 revert deleted, and every front-view finding was drawn on the opposite side for seven weeks with every test green (§168). `BodyMap.sides.test.tsx` and `tests/bodymapSides.test.js` now measure where a side is DRAWN; do not reduce them to checking the helper's return value.
  **Regenerate `backend/src/utils/bodymapData.json`** if the figure source ever changes — the PDF reports draw from it.
  **An original redraw was tried and REVERTED on JC's verdict** (2026-10-09, §152): "use the old design for now please. This new one just reeks to me." Do not re-propose replacing the asset. History: `DESIGN_DECISIONS.md` §4 → §4a → §138 → §144 → §152.
- **Mode grain matches data grain.** Muscle Flags draws HoloMotion's 22 individual muscles; ROM & Stability draws the 5 regions, because the subitem score genuinely is 5 regions. Side cards list specifics either way, so the drawing is never the only carrier of a finding. See `docs/DESIGN_DECISIONS.md §4a`
- The Figma-derived UI (split login card, sidebar branding, topbar dropdown)
- The MySQL schema for `Athlete` and `Screening` (Sequelize models in `backend/src/models/`). There is no `Injury` model — it was deleted by the HoloMotion-only cut (2026-08-02), and what survives is a clinician-set flag on the Athlete row
- ACWR thresholds 0.8 / 1.3 / 1.5 as the baseline
- The escalation rules that set the band (below-cohort-mean, bottom-k, per-indicator outlier). **Changed 2026-08-11:** the below-mean rule now fires at `escalation_below_mean_z` (default **-0.5 SD**) instead of any `z < 0`. A sign test flagged ~half of every cohort by construction — 27 of 58 seeded athletes tripped it and 12 of the 14 ambers rested on it alone, one at z = -0.163. Recomputing moved the seeded distribution from 29/14/15 to 41 green / 13 amber / 4 red *at that time*; the seeder has changed since (§34) and the current split is **38/9/9 of 56** — run `npm run measure:facts` rather than quoting any of these

The live models are exactly: `User`, `Athlete`, `AthleteDiscipline`, `Screening`, `MuscleFlag`, `CohortThreshold`, `CohortNormVersion`, `Setting`, `AuditLog` (see `backend/src/models/index.js`).

`AuditLog` is append-only: rows are written by `utils/audit.js` from the routes that
perform an action and only ever read back. There is no update or delete path
anywhere, and the actor's name and role are **copied onto the row** rather than
joined from `users` — a trail that changes when someone is renamed or deleted is
not a trail. Its table is created by `npm run seed`, or by boot-time
`sequelize.sync()` **only when `SQL_SYNC=1`**.

**There are no injury enums to get wrong.** The `Injury` model and its enums are gone (2026-08-02), so the old "`Overuse` is a mechanism, not an `injuryType`" seeder trap cannot occur. `MASTER_CLARIFICATIONS.md §9` keeps the FYP I schema as a record, because the report and FDD still cite it.

## Environment

**Backend** (`backend/.env`, not committed):
```
PORT=5000
JWT_SECRET=...
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000,http://localhost:3001

MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD='...'             # wrap in single quotes if it contains # $ % ^
MYSQL_DATABASE=airms

# SMTP for the password-reset emails (UC-2). If unset the mailer falls back
# to a console transport that prints the email body to the backend terminal.
SMTP_HOST=smtp.gmail.com         # leave blank for the console-fallback dev mode
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=...@gmail.com          # any provider works; Gmail / Mailtrap / SendGrid all tested
SMTP_PASS=...                    # for Gmail use a 16-char App Password (NOT your normal password)
SMTP_FROM='AIRMS <...@gmail.com>'

# Vision provider for HoloMotion PDF (Module 3 — Screening Data Ingestion) ingestion — the sole screening
# import path (Excel import retired; archive/excel-upload/). If unset, the PDF
# uploader self-disables (backup export unaffected). Provider-agnostic:
# the 'openai' wire format covers OpenAI / Gemini / Qwen (DashScope) /
# OpenRouter / Ollama; 'anthropic' is the native format. Switch with env only.
# Gemini free tier (AI Studio key) via its OpenAI-compatible endpoint:
#   VISION_PROVIDER=openai
#   VISION_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
#   VISION_MODEL=gemini-flash-lite-latest   # verified 18/18 vs ground truth 2026-07-12
#   (gemini-2.0-flash has zero free quota; gemini-2.5-flash-lite is closed
#   to new users — use the -latest aliases)
# Ground-truth test once a key is set (from backend/):
#   npm run verify:vision -- "<path to thung jin seng_0122663031.pdf>"
VISION_PROVIDER=openai           # openai | anthropic
VISION_API_KEY=...               # leave blank to disable PDF ingestion
VISION_BASE_URL=                 # optional endpoint override (Qwen/OpenRouter/Ollama)
VISION_MODEL=gpt-4o-mini         # any vision-capable model id
VISION_MAX_PAGES=                # leading pages sent to the model (default 6 — covers
                                 # both compact & expanded HoloMotion layouts). Extraction
                                 # renders full pages of the data section (layout-robust),
                                 # not fixed crops — HoloMotion ships >1 page layout.
VISION_RENDER_SCALE=             # render scale 1-4 (default 2). Does NOT reduce Gemini
                                 # tokens: its crop unit is floor(min(w,h)/1.5), derived
                                 # from the image's own dimensions, so an A4 page is 2x3
                                 # = 6 tiles at every scale (measured 9,288 image tokens
                                 # at scales 1, 1.5, 2 and 3). VISION_MAX_PAGES is the
                                 # real lever — 1,548 tokens per page. Lowering the scale
                                 # only costs gauge legibility.
```

`MAIL_SCHEDULER=off` stops the backend's in-process hourly ticker, for a deployment whose OS scheduler runs
`npm run mail:tick` instead. Default is ON — the failure mode of a default-off switch is silence, which is
the one failure the scheduled mail exists to prevent. Running both is wasteful but not wrong: the sends take
a cross-process lock. See [`docs/DEPLOY.md`](docs/DEPLOY.md).

When you change `SMTP_*` values, restart the backend — the mailer transport is built once and cached.

**Frontend** (`frontend/.env.local`):
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## Known dev-environment gotchas

1. **Stale Next.js process holds port 3000** → new instance auto-bumps to 3001 → CORS blocks API calls. **`npm run dev` now REFUSES to start in this state** (`scripts/preflight-ports.js`, 2026-09-10): it names the port, the PID and the command to free it. **Check WHOSE process it is before killing it** (2026-09-14): the holder may be a second, deliberate instance rather than a stale one — an agent running `npm run e2e`, or a colleague. The refusal offers `npm run dev:alt` for that case, and only when the DEFAULT pair is what is blocked. The preflight reads `AIRMS_WEB_PORT` / `AIRMS_API_PORT`, so it guards the pair actually about to start rather than always 3000/5000. That is not tidiness — the old behaviour left the *stale* frontend answering `:3000`, which is exactly where `npm run e2e` and every browser probe point, so the suite would test the **previous build and pass**. It cost a false nine-failure report on 2026-09-09. Never edit CORS as a workaround; free the port.
2. **MySQL password with special characters** (`#`, `$`, `%`, `^`) must be wrapped in single quotes in `backend/.env` so `dotenv` doesn't interpret them.
3. **Seeder enum errors** — the classic offender (`Injury` enums) went with the model. The live enums to check seed data against are:
   - `User.role` — `athlete` | `medical` | `admin` | `coach` | `executive` (adding a value needs an `ALTER TABLE users MODIFY COLUMN role ENUM(...)` on an existing dev DB; a fresh clone gets it from `npm run seed`)
   - `cohort_thresholds` gained `fresh_stats` (JSON), `fresh_n` (INT), `fresh_at` (DATETIME) and `added_since_pin` (TINYINT default 0) for norm pinning on 2026-08-11 — `ALTER TABLE` them on an existing dev DB, same `SQL_SYNC=1` caveat
   - `screenings` gained a **UNIQUE** key on `(athlete_id, assessed_at)` on 2026-09-02 (§45): a duplicate screening is not a loud failure downstream, it is a *retest with a difference of zero on every score*, which can push the reliability engine over `MIN_PAIRS` into claiming a derived dead band it has not earned. `npm run seed` creates it from the model; an existing database needs it applied by hand. **Both the local and the hosted Aiven database now have it** (hosted applied 2026-09-04 — see `docs/DEPLOY.md`, since Vercel's sensitive env vars are write-only and it could not be run from here). Check first on any new database, because the ALTER fails if duplicates already exist:
     ```powershell
     cd backend; npm run migrate:screening-unique      # local (reads backend/.env)
     # hosted - one connection string, from the Aiven console:
     cd backend; npm run migrate:screening-unique -- --url "mysql://user:pass@host:12345/defaultdb" --ca ./ca.pem
     ```
     A managed-database password containing `@ : / # ? %` must be percent-encoded in the URL; the script says so
     rather than just reporting "Invalid URL", and `--insecure` skips certificate verification if the CA file is
     not to hand. It prints the target host (password removed) before doing anything, because running a migration
     against the wrong database is the mistake worth making loud.
     `scripts/migrate-screening-unique.js` does the duplicate pre-check, **refuses and names them** rather than half-applying, creates the index, verifies it, and is idempotent. All three branches were exercised against the real table (index dropped, duplicate planted, refusal confirmed, then creation) rather than only the no-op path. For the hosted database, set `MYSQL_HOST/USER/PASSWORD/DATABASE`, `MYSQL_SSL=1` and `MYSQL_SSL_CA` on the command.
     NULL `assessed_at` is exempt (MySQL treats NULLs as distinct), which is the wanted behaviour: an undated screening matches nothing, so it always inserts.
   - `users.notify_prefs` (JSON, per-user email opt-out, added 2026-08-10) likewise needs `ALTER TABLE users ADD COLUMN notify_prefs JSON NULL AFTER permissions` on an existing dev DB — boot-time `sequelize.sync()` only runs when `SQL_SYNC=1`. `NULL` is the correct default and means "every notification on"
   - `Athlete.gender` — `Male` | `Female`; `Athlete.sex` — `M` | `F` (two separate columns)
   - `Athlete.program` — `PODIUM` | `PELAPIS` | `OTHERS`
   - `MuscleFlag.flagType` — `myodynamia` | `tension`; `MuscleFlag.side` — `L` | `R` | `B`
   - `Screening.overallBand` / `overrideBand` — `green` | `amber` | `red`
   - `CohortThreshold.tier` — `spgd` | `spg` | `sg` | `s` | `all`; `CohortThreshold.status` — `pending` | `approved`
4. **`Access denied for user 'root'@'localhost'`** during seed/boot means either the password is wrong or MySQL isn't running. Confirm with `Get-NetTCPConnection -LocalPort 3306`.
5. **The prototype folder** `airms-prototype/` is the inherited HTML reference from prior students (Shewin, Keying). It is **not deployed**, but design copy and component layouts are cherry-picked from it. Don't delete it.
6. **HoloMotion PDF rendering uses a `canvas` npm alias** → `@napi-rs/canvas` (prebuilt, declared in `backend/package.json`). Do **not** `npm install canvas` (node-canvas) — it needs a native compiler and fails on this Windows/Node setup. The alias is what lets `pdfjs` render the image-only HoloMotion PDFs. See [docs/DESIGN_DECISIONS.md §13](docs/DESIGN_DECISIONS.md).
   **`pdfjs-dist` and `@napi-rs/canvas` are COUPLED — upgrade them TOGETHER or not at all** (2026-09-12, §82). Moving either one alone **segfaults** the render path: a hard native crash with no stack, not an exception you can catch. `pdfjs-dist 6.5.438 + @napi-rs/canvas 1.2.1` is the verified pair (moved together 2026-12-03 and checked with the three commands below: both redaction boxes exact, `verify:textlayer` exact, `bodymap:proof` lit). pdfjs 6 also removed `doc.destroy()` — teardown is `loadingTask.destroy()`.
   **Verify any change to this pipeline against a real report**, because no unit test can see it:
   ```powershell
   cd backend; node scripts/verify-redaction.js scripts/samples/thung.pdf   # expect ocr {144,258,96,20}
   cd backend; node scripts/verify-redaction.js scripts/samples/nazwan.pdf  # expect ocr {233,576,415,29}
   cd backend; npm run verify:vision -- scripts/samples/thung.pdf           # expect GROUND TRUTH REPRODUCED
   ```
   A `method` of `fallback:name-not-found` instead of `ocr` means the OCR stopped finding the name and the code is blanking a large region — it still reports `redacted: true`, so check the METHOD, not the flag. That is exactly what `tesseract.js` 6 and 7 do, which is why this project is pinned to 5.
7. **`Error: UNKNOWN, read (errno -4094)` from `next build` / `next lint`** — the repo lives inside OneDrive, and OneDrive's "Free up space" converts `node_modules` files into cloud reparse points that Node's ESM loader cannot read (even after hydration; plain `fs` reads work, the ESM fast path doesn't). Diagnose with `dir /s /a:l /b node_modules | find /c ":"` (counts reparse files); fix with `npm ci` in the affected package (rewrites plain files). It recurs whenever OneDrive frees space again — the durable fix is keeping OneDrive from dehydrating the project (right-click → "Always keep on this device") or moving the repo out of OneDrive. **OneDrive can also RESTORE deleted source files** (2026-11-08, DD §167): the two medical pages §123 removed came back byte-identical and untracked, which would have re-opened import and norm editing to medical staff on the next build. `git status --untracked-files=all` before a commit is the check; `systemMap.test.js`'s page count is what caught it.
8. **`npm run build` while `npm run dev` is running corrupts the dev server.** Both write `frontend/.next`. A production build wipes and rewrites the chunk files underneath the running dev server, whose in-memory manifest then points at files that no longer exist — every route 500s with **`Cannot find module './NNN.js'` from `.next/server/webpack-runtime.js`**, which is unrecognisable unless you have seen it. If the build runs second it fails instead, with `EINVAL: invalid argument, readlink '.next/package.json'` (it cannot delete a file the dev server holds), leaving BOTH broken. Two `next dev` instances on the same tree do the same thing. **Order matters:** stop dev → `rm -rf frontend/.next` → build → restart dev. Recovery is the same three steps; `.next` is gitignored and regenerates.

## Submission workflow

This repo has a sibling clean-snapshot repo at `..\AIRMS-submission\` for academic-submission purposes (no Claude artefacts). The sync script and reference guide are both gitignored:

- [`sync-to-submission.ps1`](sync-to-submission.ps1) — idempotent mirror + scrub script. Run when JC asks to "sync to submission" or similar.
- [`SUBMISSION_WORKFLOW.md`](SUBMISSION_WORKFLOW.md) — full how-to, the safety-net warning behaviour, and when to patch the script vs. hand-edit the submission.

Commit cadences are independent — JC will commit many times in this repo between each submission sync. Never push to the submission repo without explicit instruction; treat that as a destructive-by-default action.

8b. **Every wide `<table>` needs a `.table-wrap` around it, and nothing cheap
   catches a missing one.** `.card` clips nothing, so an over-wide table escapes
   its card and takes the whole PAGE sideways — hiding the right-hand column of
   every table on it, with nothing on screen saying so. Found shipping on two
   pages (2026-10-06, DD 132): `/admin/activity` scrolled at 394 > 390 and
   `/medical/sport-assessment` held **546px of content in a 390px viewport**.
   The rule was already written down here and in `globals.css`; it was simply
   unenforced, and every existing check runs at ONE desktop width. The one call
   site that scrolled correctly did it through a private
   `style={{ overflowX: 'auto' }}` — right on screen, invisible to a search for
   `table-wrap`, so there was nothing for the other sites to copy. **Use the
   class, never an inline overflow.** Verify with `cd frontend; npm run
   verify:layout`.

9. **Do NOT edit code by matching or slicing text through a shell heredoc.** Four
   separate defects on 2026-09-06 came from this one habit, and every one of them
   produced a file that parsed, linted and passed:
   - `\n` inside a heredoc became a real NEWLINE, splitting a regex across two
     lines (twice).
   - `\b` became a literal **BACKSPACE byte (0x08)**, so a guard's pattern could
     not match anything and reported "all clear" while two real defects sat in
     the tree. Invisible to `grep`, `sed`, an editor and a file read — `od -c` on
     the line was the only thing that showed it (`SILENT_FAILURES.md` 3l).
   - Slicing a file between two marker strings, where the second marker **also
     appeared inside the text being inserted**, so the indices inverted and a
     span of JSX was deleted (`DESIGN_DECISIONS.md` §68.4).
   - Quotes inside a `git commit -m "…"` message terminated the argument and git
     read the prose as pathspecs.

   Two more of the same family, added 2026-09-10:
   - `\\$&` in a heredoc arrived as `\$&`, producing an invalid regex — so the
     rule is not "heredocs mangle backslashes sometimes", it is **every**
     backslash in a heredoc is one layer away from meaning something else.
   - `curl -d '{\"email\":\"…\"}'` inside single quotes sends LITERAL
     backslashes. `express.json()` then rejects the body. Put the JSON in a
     variable first (`B='{"email":"…"}'; curl -d "$B"`), which is unambiguous and
     lets you echo what you actually sent.
     **This used to answer 500 and now answers 400** (2026-09-13, DD 91.1 /
     SILENT_FAILURES 3w). The 500 was the last-resort error handler flattening
     body-parser's `status: 400` — so the symptom "reads as a server bug you just
     introduced" was itself the bug, and it took a year and this note to be read
     as one. A malformed body now returns **400** with the parser's own message,
     and an oversized one **413**; if you see a 500 from a hand-built curl today,
     it is genuinely yours.

   Use the Edit/Write tools, which write bytes literally. Where a script is
   genuinely the right shape, hold patterns in a **string** (`new RegExp(SRC)`)
   rather than a literal, and never anchor a slice on text that also occurs in
   what you are inserting. `git commit -F <file>`, never `-m` with prose.
   `backend/tests/sourceHygiene.test.js` catches the invisible-character half of
   this in under a second, naming the file, line and character.

## Writing a check: the rules (2026-10-06, `docs/SILENT_FAILURES.md` "The rules")

<!-- Numbered 1-10 with a 9b, which is eleven rules. The NUMBERS are cited from
     DESIGN_DECISIONS and from several script headers, so they are stable
     identifiers rather than a count — 9b was inserted beside the rule it
     qualifies instead of renumbering everything after it. -->

**A broken check is worse than no check — it answers the question you stopped
asking.** Each rule below is here because breaking it already cost this project
something; the full version carries the instance for each.

1. **A check you have never seen fail is a guess.** Break the thing it guards,
   watch it go red, restore — then register it in `scripts/mutation-check.js` so
   the proof is *standing* rather than one-time.
2. **A check that could not measure must never read as clean.** Exit non-zero.
   An expired session, a renamed route, an unreachable host and a skipped case
   all end on a screen with no problems on it.
3. **Assert the artifact, not the transport.** When a response streams, the
   status is written *before* the work, so it cannot report what happens after.
4. **Ask "is this the thing I sent", not "is something there".** Identity, never
   presence — and note the digest is byte-identical across a deploy touching no
   file under `backend/src`, so "has it changed" is wrong in the other direction.
5. **Read the payload's real keys.** A wrong key reads as zero, and zero is the
   most believable wrong answer there is. Print the raw response once first.
6. **Hand a scoped actor its OWN data,** or you are testing the scope check.
   A correct refusal is indistinguishable from a broken capability in output.
7. **An upgrade is "shown to work" only where the environment differs** — by a
   check that exercises what the upgrade changed, off your laptop.
8. **One definition, or pin the copies to each other** in the direction that
   fails silently. The dangerous drift is the one where weakening a copy passes.
9. **Ask the system of record** — `information_schema`, the audit trail, the
   deployed function's stderr, `git log -S`. Not the working tree, not a doc,
   not an endpoint answering 200 for its own reasons.
9b. **Ancestry, not dates, when asking "which came first".** `git log --date`
    orders two branches by wall clock and reads a MERGE backwards;
    `git merge-base --is-ancestor` is what actually answers it. A check and the
    code it checks came apart this way: each branch was internally consistent,
    the merge produced a combination nobody had run, and by date it looked like
    somebody had shipped a check that was red from birth (§133.2).
10. **Drive every entry to a control, and prefer the awkward one.** Hover, focus
    and tap are three code paths wearing one name; a check that picks whichever
    gesture was easiest to automate is testing the convenience. The hard-to-
    automate gesture is usually the one the implementation forgot (4c / §131.6).
11. **Reproduce under a hypothesis before touching the code it accuses.** An
    intermittent failure names the file you just changed, and that coincidence
    is the trap. Make it happen on purpose or you have not diagnosed it;
    "harness variance" is a verdict to earn, not reach for. §145 — `roleRouting`
    started failing right after §142 rewrote that routing, and the cause was a
    concurrent `npm run mutate` editing source in place (2 of 6 concurrent runs
    failed, 0 of 5 sequential; the tell was a run reporting 512 tests instead of
    529). Cuts both ways: §130.1 reached for "variance" and it reproduced 4 in 5.

## Explaining a card: which words stay on it (2026-10-06, `DESIGN_DECISIONS.md §131`)

Page prose splits **three** ways. Two stay visible; only the third goes behind
`<InfoTip>`. Getting this wrong is not a styling mistake — a caveat moved into a
tip makes the **default state of the screen** the un-caveated reading, which is
§33's failure (green reading "Safe") with an affordance bolted on.

| | stays? | what it is | the test |
|---|---|---|---|
| **LABEL** | yes | units, sort order, what a row is. One clause. | without it the card is **unlabelled** — a tooltip cannot label |
| **CAVEAT** | yes | changes how a number is **read** | would a reader draw a **wrong conclusion** without this sentence? |
| **METHOD** | **no** | how it is built, why, what it refuses to say | does a reader who already knows the instrument lose anything? |

Caveats in practice: *"a squad average, not any one athlete"*, *"never screened
is counted apart"*, *"lines are medians, not fixed cut-offs"*, *"not a
fitness-to-play decision"*, *"a count, not how severe it is"*, and any statement
of whether a threshold was **measured or assumed**.

**A CAVEAT EARNS ITS PLACE BY BEING READ** (2026-10-06, §134). The test is not
"is the sentence there" but "would a tired reader take it in" — and for four
sentences of hedged prose the answer is no, which makes its presence worth
nothing. Write the clause, put the reasoning in the tip. Measured: the longest
caveat block per dashboard was 251–321 characters and is now 36–70, with the
safety property unchanged in every case. This is NOT "shorter is better" — the
coaching prescriptions on /coach/dashboard are 160 characters and were left
alone, because they are the content rather than commentary on it.

**Cards that sit side by side use `.card-row`** (`.card-row--wide` for a table or
a matrix). One definition: the pattern had been hand-written as an inline style
four times with three different minimums, so "when does this stack?" had four
answers. Do not add a fifth inline copy.

**Thirteen caveat phrases are PINNED** by `frontend/src/components/ui/InfoTip.test.tsx`,
which reads each page with every `<InfoTip>` block **and every comment** stripped.
Reword one and update the list; delete one and the test is the thing stopping you
doing it by accident. Do not quote a pinned phrase in a comment beside it — the
stripper handles it, but §118's trap is why the stripper exists.

**Writing a card:**

```tsx
<CardHead
  title="Left–Right Asymmetry"
  sub={<>Athletes with a gap of at least 10% · worst first</>}   {/* LABEL + CAVEAT */}
  info={<InfoTip label="Why a count rather than the mean gap">…</InfoTip>}  {/* METHOD */}
  actions={<button className="btn btn-sm">Download</button>}
/>
```

- `CardHead` is the **only** card header shape — `components/layout/CardHead.tsx`.
  It renders `<h2 className="card-title">`, which `verify:a11y` depends on; the
  level is deliberately not a prop.
- `InfoTip`'s `label` is the accessible name **and** the panel heading. Say what
  is inside: "Info" makes the reader press it to find out whether they needed to.
- It opens on **hover, focus AND click** — hover alone is unreachable on a touch
  screen and from the keyboard. **Do not "simplify" it to hover-only**, and do not
  replace the DOM-child panel with a detached one plus a grace timer: the timer is
  a race that a slow render loses (WCAG 1.4.13 hoverable).
- `MethodNote` is **deleted**. Do not reintroduce a second disclosure component.

**Verify with `cd frontend; npm run e2e`** (section 4l — pointer, keyboard and
tap paths, all three, because any one can break while the other two keep the
feature looking fine) and `npx jest src/components/ui/InfoTip.test.tsx`.

**A real pointer gesture in e2e hits whatever is on top.** Every other section
clicks through `page.evaluate(el.click())`, which is programmatic and goes
straight to the handler; §4l uses `page.hover()` / `page.click()`, so it first
asserts nothing is covering the button — an overlay would otherwise read as a
broken tip.

## Comments: which ones are load-bearing (2026-09-13, `DESIGN_DECISIONS.md §99.2`)

This codebase is comment-heavy **on purpose** — the comments are a large part of
what makes it defensible in a viva, and `SILENT_FAILURES.md` cross-references
them. A tidying pass that strips them to hit a density target deletes the
defence to make the diff look neat. The test for whether one earns its place:

> **A comment that would still be true if the code beneath it were deleted is
> describing the code — cut it. A comment carrying a number, a date, a refused
> alternative or a measurement is carrying evidence — keep it.**

**Cut freely:** anything restated by the next line or two. `{/* Coaches */}`
above a card headed "Coaches"; `{/* Body map */}` above `<BodyMap>`. Ten of
these went on 2026-09-13. Also cut the *same* rationale repeated at the util, the
call site and in DESIGN_DECISIONS — keep it in the util, point at it from the
call site.

**Do not cut:**
- a **measured** defect and its numbers (the four malformed addresses the User
  model accepted; `remaining` 29→28→27→26; 138/138 extraction values);
- a **"do not simplify this"** warning — each one marks a change somebody
  already tried and that broke something (the lock's `where: { value: token }`,
  the shared-facts generator, §70.4's field resolution);
- a **limitation stated honestly** (`SectionHeading`'s heading-level note, the
  audit log's fire-and-forget trade);
- `bodymap-data/*.ts`'s `// Neck` / `// Trapezius` part labels. They look
  exactly like the restating comments above and are the opposite: they name
  which anonymous SVG path blob is which body part, and nothing else in those
  files does.

**Run `npm run mutate` after any comment pass.** Several guards' `find` strings
are exact source lines that sit next to comments; the mutation run is what
proves an edit did not disturb one.

**A comment can also SATISFY a test, and `tests/proseBlindness.test.js` is the
standing guard** (2026-09-28, `DESIGN_DECISIONS.md §118`). ~13 tests read source
as TEXT — the technique that catches the `winAnsiSafe` shape — and the needle can
be sitting in the prose. It happened twice in one day: a comment reading
"`providerCalls: 1` alone also matches" kept an assertion green after `npm run
mutate` flipped the code to `0` (§115), and a comment reading "reads `env.NAME`"
put an environment variable called **NAME** into the generated inventory
(§117.5). The guard re-checks every positive `toContain`/`toMatch` on file text
against a COMMENT-STRIPPED copy, and proved itself by planting
`expect(UPLOAD_ROUTES).toContain('Deliberately does NOT echo the filename
back')` — a comment-only string — which the suite reported as **37/37 passed**
and nothing else objected to. **So: when writing a comment next to code a test
asserts on, do not quote the asserted string in it.** A test asserting a comment
is intentional must name its variable `raw`, which is the exemption.

## Working norms for this repo

- The user (JC) writes terse messages. Soft pushback ("Erm…", "Well…") usually means he sees a problem you don't — listen, don't argue.
- **WHEN JC CHANGES A LOCKED DECISION, THE RULE CHANGES — REWRITE IT, DO NOT ANNOTATE IT** (2026-10-08, his words: *"when I tell you to change it, that means the rules have changed no? So rewrite the rules and redo the thing"*). §144 was first recorded by striking through the old lock and bolting a **REPLACED** note onto it, in six files. That leaves the repository stating a rule it does not follow, with the real rule in a footnote — and the next reader has to reconstruct the current position from an argument about a previous one.
  **The split is by FILE TYPE, and it is the part that was missed:**
  - A **rules** file states the rule **in force**, positively, as if it had always been so: `CLAUDE.md`, `MASTER_CLARIFICATIONS.md`, `FYP_RUBRICS.md`, `REFERENCES.md`, `REPORT_EDIT_PACK.md`, `VIVA_*.md`, `README.md`. Rewrite these. Point at the decision log for the history; do not carry it here.
  - A **decision log** keeps the history — that is its whole job: `DESIGN_DECISIONS.md`, `SILENT_FAILURES.md`. Supersede with a banner and keep the original reasoning intact, including the estimate that turned out wrong.
  **And do not hand JC a to-do that falls out of a change he ordered.** "Remove the attribution from your report" was his job only because I stopped at the repo boundary; every instruction telling him to ADD it was in these files and mine to fix. If the rule changed, change everything the rule reaches, then say what is left that only he can do — and that list should be short and genuinely his.
- Module 1 (Athlete Dashboard & Overall Risk Indicator) is an FYP showcase and is audit-fixed. Touch its components (`WorkloadChart.tsx`, `RiskRadar.tsx`, `risk.ts`, the dashboard pages) with the smallest possible surface. **`BodyMap.tsx` and its `bodymap-data/` are the exception since 2026-10-08** — JC ordered the figure redrawn, so its geometry is ordinary work now, governed by the body-map lock in the locked-decisions list rather than by this bullet. **`WorkloadChart.tsx` no longer renders on any dashboard** as of 2026-07-16 (see the risk.ts status note above) — it is retained for the ACWR rebuild path. **Activity Tracking (the FYP I Module 1) was fully removed 2026-07-20**, and the six-module set restructured the same day to fill the gap — there is no longer an activity page to protect.
- The 6-module FDD is the scope ceiling. Do not propose features outside it.
- Do not propose swapping the tech stack, charting library, or styling approach without explicit discussion. The **body map asset is locked** (react-muscle-highlighter, MIT, attribution preserved) — re-slicing it into HoloMotion's vocabulary is ordinary work; replacing it is not.
- When a memory entry mentions a specific file or function, verify it still exists before acting — memory can lag behind the code.
