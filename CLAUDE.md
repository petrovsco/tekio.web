# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**This is the web app** (app.tekio.fyi), one client of the Tekiō API. Since
2026-12-20 the API, the reads, the database layer and the migrations live in
**`petrovsco/tekio.api`**, and the Android app in
`petrovsco/tekio.android` (`tekio.rfcs/rfcs/done/0116-web-and-api-repositories.md`).
This repo's history up to 2.2.89 was carried over from tekio.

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

**Where each branch deploys** (Cloudflare Workers, account "Petrovs Co.", since 2026-12-30):

| Branch | URL | Worker | Uploaded by |
|---|---|---|---|
| `master` | https://app.tekio.fyi | `tekio-web` | hand, at a release |
| `develop` | https://stg-app.tekio.fyi | `tekio-web-staging` | every push, by Cloudflare |

[wrangler.jsonc](wrangler.jsonc) describes both. Their addresses are set by hand
and never stand in that file. Cloudflare builds `develop` itself: the branch, the
commands and the build's values are at the
Worker, under Settings > Builds, not in this repository. A green "Workers Builds"
check on the commit means the push is live there. Other branches get no preview,
because the repository is public.
A release uploads a clean `master` by hand, after the API's:

```bash
npm ci --ignore-scripts
VITE_ENV=production VITE_NOINDEX=true npm run build
npx wrangler deploy --env production --message "$(git rev-parse HEAD)"
```

The way back from a bad upload is `npx wrangler rollback --env staging` (or
`production`).

`tekio.fyi` is the public landing site, from `petrovsco/tekio.site` (Worker
`tekio-site`), and `www.tekio.fyi` redirects to it permanently.

Both addresses sit behind the same sign-in gate, [gate.ts](gate.ts), the only
door. Each Worker has its own `BASIC_AUTH_USER` and `BASIC_AUTH_PASSWORD` as
secrets, and with either missing nobody gets in. Staging talks to the **same Supabase project as
production**, on purpose: the staging build is somebody's daily app while the
product has one user, so a row tagged `origin = 'staging'` is real training
data, not a test row, and is never deleted by its tag.

**Two builds, one schema.** Both builds share the tables, so the schema moves
only in tekio, under its migration policy (`supabase/README.md` there): expand
now, contract after the release. The web app never assumes a column or a route
the build on `master` would not have.

**Releasing a version.** The release procedure lives in tekio's CLAUDE.md and
covers this repository too: the same version is released from both, `develop`
fast-forwarded onto `master` here as there, with the annotated tag `vX.Y.Z` in
each. The API ships first, so the web build on `master` never calls a route its
API lacks.

## Commands

```bash
npm run dev          # Start Vite dev server
npm run build        # TypeScript check + Vite build
npm run typecheck    # Type-check only — `tsc -b`, the check the build runs
npm run lint         # ESLint (flat config in eslint.config.js)
npm run knip         # Dead files, exports and dependencies (knip.jsonc)
npm run perf         # First-paint bundle size vs the committed baseline (needs a build)
npm run perf:update  # Re-baseline, deliberately
npm run perf:startup # Time Home's answer in a real browser (signed in once with -- --sign-in)
npm run api:types    # Write the API's types at the commit `tekioApi` pins (see below)
npm run test         # Run all tests once (Vitest)
npm run test:watch   # Vitest in watch mode
npm run preview      # Preview production build locally
```

To run a single test file: `npx vitest run src/test/utils.test.ts`

`lint` is **deliberately not part of `build`** — it takes ~32 s against the
build's ~13 s, and staging is built on every push. Run it before a commit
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
record: **295.92 kB first paint** (2026-12-30: every screen draws what the API computes, so the reads left the bundle, RFC 0118) **and 1039 ms to the Home read** (2026-09-08). That
second number is the one doctrine §6 cares about — it is measured after
`bootstrap()` has returned, not at DOMContentLoaded — and it is wall-clock
against the live database, so read the trend, not the digit. Home answers only
a signed-in person, so the run opens the app in a saved browser profile, signed
in once by hand with `npm run perf:startup -- --sign-in --url <address>`. Every
run takes `--url`: the app opens through `GET /api/start`, which `vite preview`
does not serve, so it times a deployed build such as staging.

## Environment Setup

None is needed: the app holds no key and no address but its own. `.env.example`
lists the two values that change a local run.

## Architecture

**Stack**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4 (via `@tailwindcss/vite` plugin — no `tailwind.config.js`), Zustand 5, `openapi-fetch` for the typed API calls, Recharts, dnd-kit. No router — see *Routing and navigation* below.

### Accounts

Sign-in is our own (`tekio.rfcs/rfcs/0119-own-sign-in.md`): an 8-digit code by email,
answered in [SignIn.tsx](src/components/layout/SignIn.tsx) on the device that asked. The
session's key is in a cookie that no script can read, so **the app cannot know whether
somebody is signed in: it asks for its rows at once, and only the API's `SIGNED_OUT` shows
the sign-in screen**. No other answer, and no silence, may sign anybody out.
[src/lib/session.ts](src/lib/session.ts) carries that word through the page, and to the
browser's other tabs; [src/lib/auth.ts](src/lib/auth.ts) holds the calls, loaded lazily, and
takes the new key that is due once a day. A passkey (a finger, a face or a screen lock) is
the quick way back in: [src/lib/passkeys.ts](src/lib/passkeys.ts), apart from the other
calls because it brings a library. It is offered once on each device, right after a sign-in
with a code, and never required; closing the browser's own window is not a fault. Every
passkey belongs to `tekio.fyi`, so none works on `localhost`. *My account*
([AccountTab.tsx](src/components/tabs/AccountTab.tsx)) lists the passkeys and the signed-in
devices and ends them, changes the email and deletes the account. For all but signing a
device out and renaming a passkey the API wants a proof from
the last 10 minutes that it is the person, and **only the API counts them**: the change is
asked for first, and "Is it you?" comes up when the answer is `FRESH_SIGN_IN_NEEDED`
([AccountSheets.tsx](src/components/tabs/account/AccountSheets.tsx)). `npm run dev` signs in against staging's API: the proxy in
[vite.config.ts](vite.config.ts) puts staging's address on this page's own requests,
because the API takes a sign-in from no other.

### State management

Two Zustand stores:

- **`useAppStore`** ([src/store/app.ts](src/store/app.ts)) — holds all domain data (weights, bodyweight, cardio, mobility, sports, donations, sleep, sauna, cold) plus CRUD actions and `bootstrap()` which loads everything in parallel on startup. Also owns the global `editModal` and `toast` state.
- **`usePrefs`** ([src/store/prefs.ts](src/store/prefs.ts)) — controls which sections appear in the drawer menu / home tab, and their sort order. Loaded as part of `bootstrap()`.

### The reads and the API (`petrovsco/tekio.api`)

**This app computes no read.** Every figure, colour step and sentence about the
person's training comes from the API's views, ready to print
(`tekio.rfcs/rfcs/done/0118-views-from-the-api.md`). A change to one is made in
tekio.api and shows here once it is deployed. Any number claiming physiological
meaning lives there and is grounded there (`/ground`), never here.

**Its types are the API's own.** `npm run api:types` reads the OpenAPI
description of tekio.api at the commit `tekioApi` names in
[package.json](package.json) and writes [src/api/schema.ts](src/api/schema.ts),
and beside it the body map's figure (`bodyMap.json`), whose zones the views name.
Both are committed; a test fails when they and the pin disagree. To use a new
route or field: merge it in tekio.api, let it deploy, then
`npm run api:types -- <commit>`. The app's names for the shapes are in
[src/types/index.ts](src/types/index.ts). There is no shared package: the two
that bridged the split, `@petrovsco/tekio-core` and `@petrovsco/tekio-client`,
are not used since 2.2.106. What the app keeps of its own is what a form does
while it is typed in: the day ([src/lib/day.ts](src/lib/day.ts)), the sets
([src/lib/sets.ts](src/lib/sets.ts)) and how a date or a duration is written.

**`/api/*` stays on this origin.** [worker.ts](worker.ts) hands every `/api/*`
request, unchanged and ungated, to the API's own Worker of the same environment
(the `API` binding in [wrangler.jsonc](wrangler.jsonc)). So the app needs no CORS and every address in use,
the assistant connector's included, keeps working. `npm run dev` proxies
`/api` the same way, to staging's API unless `VITE_API_ORIGIN` says otherwise;
it writes to the shared database, as staging does.

### Data layer (`src/lib/db/`)

One file per domain, and none of them talks to the database: the app reads and writes only through the API. Each file calls `api` from [src/lib/api.ts](src/lib/api.ts), the typed client ([src/api/client.ts](src/api/client.ts)), which turns a 400's reason back into a `KnownError`. The opening load ([start.ts](src/lib/db/start.ts)) is one `GET /api/start`, every row in one answer, read again after a Garmin sync and after a lift's first log writes its muscle links. Home, Adaptations and the readiness sheet draw the views the API prints, `GET /api/view/home`, `/api/view/adaptations` and `/api/view/readiness` ([views.ts](src/lib/db/views.ts)): Home's is asked for beside the start, the readiness sheet's once Home shows, Adaptations' when its tab opens, and each again whenever a row or setting it reads changes ([src/store/homeView.ts](src/store/homeView.ts), [src/store/adaptationsView.ts](src/store/adaptationsView.ts), [src/store/readinessView.ts](src/store/readinessView.ts)); Home's muscle and quality sheets draw `/api/view/muscle` and `/api/view/quality`, asked for when they open ([src/hooks/useSheetView.ts](src/hooks/useSheetView.ts)); Cardio's history and chart draw `/api/view/cardio` and `/api/view/cardio/progress` ([src/hooks/useCardioView.ts](src/hooks/useCardioView.ts)), Mobility draws `/api/view/mobility`, Profile `/api/view/profile` and the week sheet's line `/api/view/week`; Weights and the muscle sheet's log flow draw `/api/view/weights`, `/lifts` (what a typed name is matched against, [src/lib/liftNames.ts](src/lib/liftNames.ts)), `/lift` and `/muscle/lifts`, and ask `POST /api/view/one-rep-max` and `/finish` about the sets on the form ([src/hooks/useWeightsView.ts](src/hooks/useWeightsView.ts)); all of these keep their last answer in [src/hooks/useKeptView.ts](src/hooks/useKeptView.ts); a view waits for a setting still being written ([src/lib/db/user.ts](src/lib/db/user.ts)), because settings show before they are saved; the day's plan comes with Home's view, asked for again when it changes. What the app still works out itself is what a form shows while it is typed in, such as a set's problem or a pace (`tekio.rfcs/rfcs/done/0118-views-from-the-api.md`).

**A save of health data may be refused until the person says yes** (`tekio.rfcs/rfcs/0120-privacy-policy.md`): the API answers 403 `CONSENT_NEEDED`, and [src/lib/healthConsent.ts](src/lib/healthConsent.ts) asks once, over whatever is open, then sends the same call again. No form knows about it; a "Not now" reaches it as `NotAgreed`, already said, so it only keeps what was typed. The words are the API's.

### No programs, no cycle

The Program feature — training plans, the 6-week cycle, the week-6 deload,
Today's Plan on Weights — was removed in 2.1.17 to be rebuilt later
(`tekio.rfcs/rfcs/done/0087-remove-program.md`). Home and Adaptations never read
it: their windows are their own (`MUSCLE_WINDOW_DAYS`). Its tables stay in the
database until the 2.2.0 release sweep, because the build on `master` still
reads them.

### Routing and navigation

There is no router. Navigation is purely state-based: `tab` state in `App.tsx` determines which tab component renders. The `AppShell` wraps all tabs with a sticky header, a slide-in `Drawer` (hamburger menu), and a `BottomNav`. React Router was removed in 2.0.58 (roadmap 023 item 0, candidate A8 of 048) because it carried a single catch-all route and no navigation API was ever called — 37 kB on first paint doing nothing. Real web addresses would bring it back; that is about ten lines in `App.tsx`. Two addresses are pages of their own, for somebody who may not be signed in, and load nobody's rows: `/undo` ("It was not me", from an email) and `/delete-account` (how to, for Google Play).

### UI components

Reusable primitives in [src/components/ui/](src/components/ui/): `Card`, `Button` (with `Btn`, `DelBtn`, `EditBtn`), `Input` (`Inp`), `Modal`, `SmartInput` (autocomplete), `HistoryList` (filterable list), `Chip`, `Toast`, `EditModal` (unified edit form for all entry types), `SetsGrid`.

`EditModal` is a single component that handles editing for all entry types using the `EditModalTarget` discriminated union from [src/types/index.ts](src/types/index.ts).

### Deployment

Two Cloudflare Workers, described under "Where each branch deploys" above. [worker.ts](worker.ts) runs the sign-in gate ([gate.ts](gate.ts)) in front of the files in `dist/` and hands `/api/*` to the API. Set `VITE_NOINDEX=true` to inject a `noindex` meta tag at build time.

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
language), and in tekio its `supabase/README.md` and
`scripts/garmin-sync/README.md` (how things work).
