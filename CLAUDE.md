# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Product doctrine

**Tekiō tells me what's missing.** Before proposing, designing, or building
any feature, apply `tekio.rfcs/doctrine.md` — it carries
the purpose statement, the principles, the hard caps (max 4 menu sections; the
6-week shelf expiry), the five-question brief checklist, and the Core/Fold/Shelf
ledger for every surface. It is imported below so it is always in context.

@../tekio.rfcs/doctrine.md

## Where the specifications live

**`petrovsco/tekio.rfcs`**, cloned as a sibling at `Projects/tekio.rfcs`. This
repo holds code. The plan — one numbered RFC per unit of work — and the standing
reference that says what the product already claims both live there:
`doctrine.md`, `design-system.md`, `code-review.md`, `grounding-inventory.md`
and `grounding/`.

They were `docs/` here until 2026-09-10 and moved with their history. Numbers
did not change, only their padding: brief 71 is RFC 0071. Source comments that
cite a brief now name the path in the specs repo, so a citation stays greppable
across both checkouts.

**Two repositories, two commits.** Work that changes both the plan and the code
is committed in both, in the same session, neither one left dirty. Never copy an
RFC back into this repo for convenience — a copied spec disagrees with itself
within a week.

## Reviewing code

**Before `/code-review` or `/simplify` on this repo, read
`tekio.rfcs/code-review.md`.** It is the list of things a good
generic React reviewer gets wrong here — the deliberate decisions that look like
defects (open RLS policies left beside the owner ones until the lock, no router, `any` at the database
edge), where the real risk is (any number claiming physiological meaning is
grounded and needs `/ground`, not an opinion), and what `npm run lint` and
`npm run knip` already cover so a review need not. It is a link rather than an
import on purpose: a reviewer opens it, every other session does not pay for it.

## Branching and versioning

**Push to `develop`.** `master` holds the last released state and is not pushed
to directly any more. Everything — code, docs, roadmap briefs — lands on
`develop`, which is where the next release is assembled. `master` moves again
only when a version is released onto it (2.0.0 went out on 2026-09-05).

**Every push bumps `version` in `package.json`**, in the same commit as the
change it ships. If it is worth pushing, it is worth a version.

| Bump | For |
|---|---|
| **patch** (2.0.0 → 2.0.1) | the automatic bump — every push, whatever it carries: fixes, features, redesigns, roadmap and other documentation edits |
| **minor** (2.0.1 → 2.1.0) | only when Peter names the release in a message; until then its features ride in as patches |
| **major** (2.x.y → 3.0.0) | only when Peter says in a message that a whole concept is validated |

The minor and major digits are his call, never a judgement call made here — a
big-feeling change is still a patch bump until he names the release. (Until
2.0.0 shipped, features bumped the minor digit automatically; since 2026-09-05
only the patch digit moves on its own.)

**Tags:** minor and major bumps get an annotated tag (`v2.1.0`, `v2.0.0`) pushed
with the commit. Patch bumps are not tagged.

**Where each branch deploys** (one Vercel project, `bubolazi-projects/tekio`):

| Branch | URL | Vercel target |
|---|---|---|
| `master` | https://app.tekio.fyi (the old tekio.shamatoff.com redirects here) | production |
| `develop` | https://stg-app.tekio.fyi (the old stg-tekio.shamatoff.com redirects here) | preview |

`tekio.fyi` is the public landing site, served since 2026-10-06 from its own
repository `petrovsco/tekio.site` by the Vercel project `tekio-site`, and
`www.tekio.fyi` redirects to it permanently. DNS lives in the `tekio.fyi`
Cloudflare zone as DNS-only CNAMEs to Vercel.

Both sit behind the same cookie gate in [middleware.ts](middleware.ts) —
`BASIC_AUTH_ENABLED` is one environment variable covering Preview *and*
Production, so a change to it changes both. Vercel Authentication is off; that
gate is the only door. Staging talks to the **same Supabase project as
production**, on purpose: the staging build is somebody's daily app while the
product has one user, so a row tagged `origin = 'staging'` is real training
data, not a test row, and is never deleted by its tag.

**Two builds, one schema.** Because both builds share the tables, a migration is
a production change whichever branch asked for it. Expand now (new tables,
nullable or defaulted columns, wider constraints); contract after the release
(drops, renames, narrowing — anything the build on `master` still reads). What
exists only so the two builds can run side by side is queued in the release's
schema-drops brief, and removing it at step 6 below *is* the release sweep: it
removes schema, never rows. The full policy is
[supabase/README.md](supabase/README.md#two-builds-one-schema--the-migration-policy);
the reasoning is `tekio.rfcs/rfcs/done/0024-staging-shared-database-safety.md`,
and marking which build wrote a row is
`tekio.rfcs/rfcs/done/0037-row-origin-tagging.md`.

**Releasing a version.** Seven steps, in this order — 2.0.0 went out this way on
2026-09-05 and 2.1.0 on 2026-09-30, and the reasoning behind each one is
roadmap/050-release-procedure.md (`tekio.rfcs/rfcs/done/0050-release-procedure.md`).
The landing site added two actions on 2026-10-02, the plan's tag in step 2 and
the site's redeploy in step 4; their reasoning is
`tekio.rfcs/rfcs/done/0084-public-landing-site.md` §3:

1. **Pre-flight on `develop`** — `npm run build`, `npm run test`, `npm run check:docs`, and `node scripts/check-links.mjs` in `tekio.rfcs`, all green.
2. **Registry** — in `tekio.rfcs/rfcs/releases.md` set the release to `released <date>`, and retag or untag every brief still marked `**Release:**` for it that is not in `done/`, saying so in its status line. Then tag that commit in `tekio.rfcs` with the annotated tag `vX.Y.Z` and push the tag: the landing site reads this repo and that one at the newest release tag.
3. **Version** — bump `package.json` to the release version; commit as `release: X.Y.Z — <theme> (vX.Y.Z)`.
4. **Ship** — push `develop`, then `git push origin develop:master` (fast-forward; `master` has never carried a merge commit), then the annotated tag `vX.Y.Z`. Then redeploy the landing site's production (Vercel project `tekio-site`, team `bubolazi-projects`) so it rebuilds against the two new tags: the Vercel connector's `create_deployment` with the site's current production deployment as `deploymentId` and `target: production`, or `vercel redeploy` on that deployment. Nothing else redeploys it.
5. **Verify production** — `vercel inspect app.tekio.fyi` gives the deployment id, and `vercel api "/v13/deployments/<id>?teamId=<team>"` (or, with no CLI installed, the Vercel connector's `get_deployment` on `app.tekio.fyi`, team `bubolazi-projects` — one call) must show `meta.githubCommitSha` equal to `master`, the alias `app.tekio.fyi`, and a 401 from the gate; the gate credentials are Vercel Secrets, so opening the site to read the version at the foot of Settings needs whoever holds them.
6. **Post-release** — take the briefs that waited on the release off `blocked`; run the release sweep — the release's schema-drops queue (2.1.0's was `tekio.rfcs/rfcs/done/0080-release-2-1-0-schema-drops.md`) as one tracked migration — applied with `apply_migration`, the file is named after the version Supabase stamps on it (`list_migrations`), not one chosen beforehand — under the policy in [supabase/README.md](supabase/README.md#two-builds-one-schema--the-migration-policy) — and never delete rows by their `origin` tag, they are real data; move finished briefs to `done/` and repoint their links.
7. **Open the next release** section in `releases.md`.

## Commands

```bash
npm run dev          # Start Vite dev server
npm run build        # TypeScript check + Vite build + the API bundle
npm run typecheck    # Type-check only — `tsc -b`, both project configs, the check build runs
npm run lint         # ESLint (flat config in eslint.config.js)
npm run knip         # Dead files, exports and dependencies (knip.jsonc)
npm run perf         # First-paint bundle size vs the committed baseline (needs a build)
npm run perf:update  # Re-baseline, deliberately
npm run perf:startup # Time Home's answer in a real browser (signed in once with -- --sign-in)
npm run api:client   # Regenerate the API's OpenAPI description and the typed client
npm run test         # Run all tests once (Vitest)
npm run test:watch   # Vitest in watch mode
npm run preview      # Preview production build locally
```

To run a single test file: `npx vitest run src/test/utils.test.ts`

`lint` is **deliberately not part of `build`** — it takes ~32 s against the
build's ~13 s, and Vercel runs the build on every push. Run it before a commit
that changes `src/`. It is mechanical checks only (roadmap 023 item 1);
judgement about whether code is *good* stays with `/simplify` and
`/code-review`.

`knip` reports dead files, exports and dependencies; it never deletes. Its
findings are triaged by hand into candidate A1 of
roadmap/048 (`tekio.rfcs/rfcs/done/0048-simplification-candidates.md`), which is the brief
that does the deleting — so `knip` reporting zero is what says A1 is finished.

`perf` measures only what `dist/index.html` fetches before it can draw — the
entry chunk plus the stylesheet, not the lazy chunks, because a chart bundle
that loads when you open a chart costs the first paint nothing. It fails at
baseline + 5 %. Run `npm run build` first; re-baseline with `perf:update` in the
same commit as the change that moved the number, and say why.
[scripts/perf-baseline.json](scripts/perf-baseline.json) is the committed
record: **322.26 kB first paint** (2026-10-23: the app reads and writes only through the API, so `@supabase/postgrest-js` left it, RFC 0094 step 4) **and 1039 ms to the Home read** (2026-09-08). That
second number is the one doctrine §6 cares about — it is measured after
`bootstrap()` has returned, not at DOMContentLoaded — and it is wall-clock
against the live database, so read the trend, not the digit. Home answers only
a signed-in person, so the run opens the app in a saved browser profile, signed
in once by hand with `npm run perf:startup -- --sign-in --url <address>`. Every
run takes `--url`: the app opens through `GET /api/start`, which `vite preview`
does not serve, so it times a deployed build such as staging.

## Environment Setup

Copy `.env.example` to `.env` and fill in:
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

## Architecture

**Stack**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4 (via `@tailwindcss/vite` plugin — no `tailwind.config.js`), Zustand 5, the typed API client `@tekio/client`, Recharts, dnd-kit. No router — see *Routing and navigation* below.

### Accounts

Sign-in is an email link through Supabase Auth (`tekio.rfcs/rfcs/0003-lock-the-database.md`).
[src/lib/session.ts](src/lib/session.ts) holds the token, in the first-paint chunk;
[src/lib/auth.ts](src/lib/auth.ts) is `@supabase/auth-js`, loaded lazily — a returning
visitor's stored token starts Home's load before the library arrives. The API files every
query under the id read from the same token claims as the database's
`app.current_user_id()`: `app_metadata.user_id` when the login adopted rows written
before accounts, else the login's own id. Until the lock runs at a release sweep, the
old open policies still stand beside the owner policies, because the build on `master`
signs nobody in.

### State management

Two Zustand stores:

- **`useAppStore`** ([src/store/app.ts](src/store/app.ts)) — holds all domain data (weights, bodyweight, cardio, mobility, sports, donations, sleep, sauna, cold) plus CRUD actions and `bootstrap()` which loads everything in parallel on startup. Also owns the global `editModal` and `toast` state.
- **`usePrefs`** ([src/store/prefs.ts](src/store/prefs.ts)) — controls which sections appear in the drawer menu / home tab, and their sort order. Loaded as part of `bootstrap()`.

### The reads (`packages/core/`)

The product's reads live in an npm workspace package, `@tekio/core`
([packages/core/src/index.ts](packages/core/src/index.ts)): the coverage read
(`adaptations.ts`), the fused Home and readiness read (`fusedRead.ts`), set
validation (`sets.ts`), observed HRmax (`hrMax.ts`), the grounded constants they
stand on (`constants/`), and the domain types they take (`types.ts`, re-exported
by [src/types/index.ts](src/types/index.ts)). Nothing in it imports React, the
database or a browser global; its own `tsconfig.json` has no DOM, so the build
fails if one creeps in. The web app imports it from `@tekio/core`; the API of
`tekio.rfcs/rfcs/done/0094-one-api-shared-core.md` will serve the same reads to the
phone apps and the agent. The package is TypeScript source with no build step:
Vite, Vitest and `tsc -b` read it as they read `src/`. Its tests still run from
`src/test/`, in the one `npm run test`.

**Published for clients in other repositories** (`tekio.rfcs/rfcs/0116-web-and-api-repositories.md`):
`@tekio/core` and `@tekio/client` are bundled by
[scripts/pack-packages.mjs](scripts/pack-packages.mjs) and published to GitHub Packages as
`@petrovsco/tekio-core` and `@petrovsco/tekio-client`, at this repository's version, by
[.github/workflows/publish-packages.yml](.github/workflows/publish-packages.yml) on every push
to `develop` or `master`. A client installs them under an npm alias, so its imports read
`@tekio/core` as here. The shapes the API answers beside the reads (the opening load, the
settings, the plans' patches) live in `@tekio/core`'s `shapes.ts`, so a client never needs
`@tekio/db`.

### The API (`packages/api/`)

`@tekio/api` ([packages/api/src/app.ts](packages/api/src/app.ts)) is the HTTP API of
`tekio.rfcs/rfcs/done/0094-one-api-shared-core.md`: Hono with `@hono/zod-openapi`, so
`/api/openapi.json` is generated from the route definitions. It serves the three reads,
`GET /api/read/home`, `/api/read/adaptations` and `/api/read/readiness`, each taking
`date`, the person's own day (a server cannot know it); `GET /api/start`, every row the
web app opens with in one answer; and the capture routes:
`POST /api/weights` and `PATCH`/`DELETE /api/weights/{id}`, for each other log
(`cardio`, `sport`, `sleep`, `sauna`, `cold`, `bodyweight`, `donations`, `mobility`)
`POST /api/<log>` and `PUT`/`DELETE /api/<log>/{id}`, and the morning's
`PUT /api/readiness/{date}/morning-hrv` and `/check-in`, all built in
[packages/api/src/capture.ts](packages/api/src/capture.ts); and the plans,
`/api/plans/lifts` and `/api/plans/sessions` in the same three shapes, with
`PATCH /api/plans/lifts` to group or move lifts and `PUT .../{id}/logged` to point a
plan at the entry it became, and `DELETE /api/plans/missed?before=` to clear plans left unlogged ([packages/api/src/plans.ts](packages/api/src/plans.ts)); and the settings and the calls beside the logs, `PATCH /api/profile`, `PUT /api/sections`, `PATCH /api/sections/{key}`, `GET`/`POST /api/sync/garmin`, `GET /api/sync/runs/{id}` and `POST /api/error-reports`, which alone needs no token ([packages/api/src/settings.ts](packages/api/src/settings.ts)). A write waits for Auth to
accept the token, an edit or delete first checks the entry is the caller's own, and an
entry refused for what it holds (`KnownError` from `@tekio/core`) comes back as a 400
with its reason. A call carries the Supabase
access token as a bearer token; the rows load through `loadReadRows` from `@tekio/db`
with a client sending that token, so the database policies decide, while Supabase Auth
checks the token. It runs as one Vercel function, [api/index.ts](api/index.ts), which
`vercel.json` sends every `/api/*` address to, and the cookie gate in
[middleware.ts](middleware.ts) skips `/api/`. Vercel cannot load the workspace packages
as TypeScript source, so `npm run build` ends by bundling the API with esbuild into
`api/_bundle.mjs` ([scripts/build-api.mjs](scripts/build-api.mjs)), which the function
imports; the bundle is build output and is not committed.
The function runs in Dublin (`"regions": ["dub1"]` in `vercel.json`), beside the
Supabase project in eu-west-1: every read is several round trips to the database, so
the function sits next to it rather than next to the default US region.

The reads' answers are described field by field in
[packages/api/src/readShapes.ts](packages/api/src/readShapes.ts), each schema typed as the
core type it describes, so the build fails when the two disagree. `@tekio/client`
([packages/client/src/index.ts](packages/client/src/index.ts)) is the typed client:
`openapi-fetch` over types generated from the description. `npm run api:client` writes
`packages/client/openapi.json` and `src/schema.ts`, both committed; a test fails when they
no longer match the routes, so a route change is committed with the regenerated pair.

### Data layer (`src/lib/db/`)

One file per domain, and none of them talks to the database: since 2.2.62 the app reads and writes only through the API (RFC 0094 step 4). Each file calls `api` from [src/lib/api.ts](src/lib/api.ts), the typed `@tekio/client` sending the session's token, which turns a 400's reason back into a `KnownError`. The opening load ([start.ts](src/lib/db/start.ts)) is one `GET /api/start`, which reads every row in one database call, the function `start_rows` ([supabase/migrations](supabase/migrations/)), because after a few idle minutes each separate request paid the database's cold cost on its own, and writes the profile row and the default sections only on a first sign-in and is read again after a Garmin sync and after a lift's first log writes its muscle links. The loaders, the row ↔ entry mappers and every write live in a second workspace package, `@tekio/db` ([packages/db/src/index.ts](packages/db/src/index.ts)), taking the client and the user id as a `Db` argument, which the API calls with the caller's token. It was timed before the direct road was deleted: from a phone each table's query waited on the round trip to the database, a median about 650 ms in all on 2026-10-23, while from Dublin the same queries answer in tens of milliseconds. `npm run dev` serves `/api` from `packages/api` itself (the `devApi` plugin in [vite.config.ts](vite.config.ts)), so local writes reach the same routes. Key points:

- **Weights** ([packages/db/src/weights.ts](packages/db/src/weights.ts), reached through the API from [src/lib/db/weights.ts](src/lib/db/weights.ts)): The DB is normalized: `training_sessions` → `session_exercises` → `session_sets`. The in-memory `WeightEntry.id` maps to `session_exercise.id`. Exercises are auto-created via `getOrCreateExerciseRow` ([packages/db/src/exercises.ts](packages/db/src/exercises.ts)), the one place a typed name becomes a row. Sessions are auto-created/cleaned up by `getOrCreateSession` / `deleteWeightEntry`. Its writes live in `@tekio/db` so the API logs a lift exactly as the app does; they take a `WriteDb`, which adds the row origin and a lazy loader for the lift catalogue (`@tekio/core/catalogue`, kept off the first paint).
- **Section config** ([packages/db/src/sections.ts](packages/db/src/sections.ts)): `user_section_config` table. On first load, `GET /api/start` seeds the defaults via upsert with `ignoreDuplicates: true`.

### No programs, no cycle

The Program feature — training plans, the 6-week cycle, the week-6 deload,
Today's Plan on Weights — was removed in 2.1.17 to be rebuilt later
(`tekio.rfcs/rfcs/done/0087-remove-program.md`). Home and Adaptations never read
it: their windows are their own (`MUSCLE_WINDOW_DAYS`). Its tables stay in the
database until the 2.2.0 release sweep, because the build on `master` still
reads them.

### Routing and navigation

There is no router. Navigation is purely state-based: `tab` state in `App.tsx` determines which tab component renders. The `AppShell` wraps all tabs with a sticky header, a slide-in `Drawer` (hamburger menu), and a `BottomNav`. React Router was removed in 2.0.58 (roadmap 023 item 0, candidate A8 of 048) because it carried a single catch-all route and no navigation API was ever called — 37 kB on first paint doing nothing. Real web addresses would bring it back; that is about ten lines in `App.tsx`.

### UI components

Reusable primitives in [src/components/ui/](src/components/ui/): `Card`, `Button` (with `Btn`, `DelBtn`, `EditBtn`), `Input` (`Inp`), `Modal`, `SmartInput` (autocomplete), `HistoryList` (filterable list), `Chip`, `Toast`, `EditModal` (unified edit form for all entry types), `SetsGrid`.

`EditModal` is a single component that handles editing for all entry types using the `EditModalTarget` discriminated union from [src/types/index.ts](src/types/index.ts).

### Deployment

Deployed to Vercel. [middleware.ts](middleware.ts) implements optional staging protection (cookie-based auth gate) activated by setting `BASIC_AUTH_ENABLED=true` in Vercel environment variables. Set `VITE_NOINDEX=true` to inject a `noindex` meta tag at build time.

## House rules (from modus)

The house rules are committed copies in [.claude/rules/modus/](.claude/rules/modus/),
which Claude Code loads from the checkout, so they reach cloud sessions too. The
modus plugin refreshes them at session start; edit a rule in modus, never here.

### No personal context in this repo

Stated in full as well, because this repo is **public** and a reader may never
open `.claude/rules/`. It is the one rule here that cannot afford to be
invisible.

**Tekiō is a product, not somebody's personal app.** It has exactly one user
today because it is still an experiment, and that is a temporary state, not the
design. So this repo holds product information and product code — never
information about the person currently using it:

- **No people.** No names, ages, birth years or relationships as *context*.
  Naming an author, a co-author or who decided something is fine — that is task
  management. Naming whose body, whose data or whose habits a feature is shaped
  around is not.
- **No real body, health or employment data.** Bodyweights, HRmax readings,
  sleep scores, calorie or protein targets, employers, career plans. Where a
  realistic figure is needed for a fixture, a design mock or a test, **invent one
  and mark it invented** — see [design/home-canvas/DATA.md](design/home-canvas/DATA.md).
- **State the shape, not the instance.** The test: would the sentence still be
  true for a different user? "A wrist-optical spike can sit 20 bpm above a real
  peak" is product knowledge. The same sentence with a person's 214 in it is not.
- **Never name a private knowledge base.** No repo name, org, URL or path.
  Tooling that must reach one (`/ground` step 4) reads
  `~/.claude/modus/personal-os` and is **silently inert** when that file is
  absent, which on most machines it is.

Repo specifics for those rules: this repo is the working directory, so all paths
are repo-relative — run `npm run build` here; "main branch" means `develop`
(see Branching and versioning above — every push bumps the version too);
roadmap briefs go to `tekio.rfcs/rfcs/` (the context guard is pointed there via
`CTX_GUARD_ROADMAP_DIR` in `.claude/settings.local.json`). Every brief
carries a `**Label:**` line — bug / infra / feature / backlog — defined in
`tekio.rfcs/rfcs/README.md`.

**Reference-only docs** — these state what *is* and must never grow a follow-up,
a "proposed edit" or a next step; those go to `tekio.rfcs/rfcs/` instead:
`tekio.rfcs/doctrine.md` (decisions),
`tekio.rfcs/code-review.md` (what a reviewer needs),
`tekio.rfcs/grounding-inventory.md` (an index of the 75
numbers), `tekio.rfcs/grounding/` (the verbatim scout blocks a brief
outgrew), `tekio.rfcs/design-system.md` (the visual
language), [supabase/README.md](supabase/README.md) and
[scripts/garmin-sync/README.md](scripts/garmin-sync/README.md) (how things work).
