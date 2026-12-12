# PROJECT-CONTEXT.md — LotGate

Shared baseline for engineering sessions. `AGENTS.md` holds the binding rules;
this file describes what exists. It contains no credentials, links to private
files or environment values, and must stay that way.

## Purpose

LotGate verifies that a supplier's Certificate of Analysis belongs to the
product code and batch an operator intends to ship. A mismatch blocks the
shipment and prepares a correction request; a replacement certificate goes
through the same verification; only an approver can release.

Built for a one-day hackathon, with production-oriented structure.

## Stack

Next.js 16 App Router (`cacheComponents`), React 19, strict TypeScript,
Tailwind CSS 4, Zod 4, Supabase (PostgreSQL, Auth, Storage), OpenAI Responses
API with Structured Outputs, react-pdf on PDF.js, Vitest, Playwright, pnpm,
Vercel. Run `make help` for the commands; `make ci` is the gate.

## Architecture

A modular monolith in three layers. Dependencies point downwards only.

| Layer | Path | Holds |
|---|---|---|
| Domain | `src/domain/` | Pure functions, no I/O, no React. All decisions. |
| Server | `src/server/` | Supabase access, extraction, the workflow service. `server-only`. |
| App | `src/app/` | Routes, server actions, components. Displays stored results. |

Domain modules:

- `certificate.ts`, `reads.ts`: the extraction contract (six fields) and
  reconciliation of two independent model reads. A field is `accepted` only
  when both reads agree; otherwise `unverified` (`missing` or `disagreement`).
- `identifiers.ts`, `policy.ts`: identifier normalization (trim and upper
  case; leading zeros are significant) and the deterministic policy. Any
  differing identifier gives `MISMATCH`; both equal gives `MATCH`; anything
  else gives `MANUAL_REVIEW`.
- `workflow.ts`: the state machine (`AWAITING_CERTIFICATE`, `ELIGIBLE`,
  `BLOCKED`, `CORRECTION_REQUESTED`, `MANUAL_REVIEW`, `RELEASED`) and which
  role may take which action.
- `correction-request.ts`: drafts the correction request text.
- `evidence-location.ts`: where an extracted value can be shown in a
  document (see below). A reading aid; it never feeds the policy.
- `run-comparison.ts`, `run-selection.ts`: differences between two
  verification runs, and which run is on screen.

Server:

- `extraction/extract-certificate.ts`: sends the PDF to two models and
  returns reconciled fields. The operator's target is never sent.
- `shipments/shipment-service.ts`: the only path by which a shipment changes
  state. The domain decides; the update lands only if the shipment is still in
  the state the decision was made on. Every step writes an audit event.
- `shipments/shipment-queries.ts`: reads for the pages, including a
  short-lived link per stored certificate.
- `auth/current-actor.ts`, `supabase/`: the signed-in staff member and the
  two Supabase clients (session client under row-level security; admin client
  for writes and file links, server only).

App:

- `/login`, `/` (shipment list and creation), `/shipments/[id]` (workspace).
- `shipments/[id]/workspace.tsx` holds the view state (selected certificate,
  selected field, page). `inspector.tsx` renders the stored decision.
  `certificate-viewer.tsx` is the only file that imports PDF.js and is loaded
  in the browser only. `pdf-text.ts` converts PDF.js text items into page
  fractions for the domain locator.
- `ui/`: design-system primitives, header, status indicator.

## Data and access

Tables: `profiles`, `shipments`, `certificates`, `verification_runs`,
`correction_requests`, `audit_events` (see `supabase/migrations/`). Row-level
security lets signed-in staff with a profile read; all writes go through the
server. Certificates live in a private storage bucket with no storage
policies; the server mints 300-second links after the row-level reads pass.
Roles: `operator` and `approver`.

## Domain rules that must hold

- AI extracts; code decides. AI never authorizes a release.
- Expected product code and batch never reach the extraction model.
- Missing, disagreeing or unverifiable identifiers require manual review.
- Leading zeros are preserved everywhere.
- No extracted document value is hardcoded in application logic. Unit tests
  of logic use invented values; only authentic public certificates are used
  as documents. `tests/fixtures/manifest.ts` lists them with source, checksum
  and the values printed on them; nothing under `src/` may import it. The
  Thermo Fisher files are fetched with `pnpm fixtures:fetch` and not
  committed. No synthetic certificates.
- Supplier delivery is simulated and labelled as such.
- React components display stored comparison results; they do not re-evaluate
  the policy.
- Release is decided server-side from the shipment's current state. Viewing an
  earlier certificate offers no release control.

## Evidence location

`locateEvidence(pages, field, value)` returns one of three levels:

- `EXACT_VALUE`: the extracted value is printed exactly once in the
  document's embedded text. Only letter case and spacing are forgiven;
  look-alike characters are never swapped. Drawn as a filled highlight.
- `FIELD_REGION`: the value was not found once, but a recognized label for
  the field (for example "Batch number", "Lot no") was: it fills its cell, has
  text beside it on its line, and is the only candidate. Drawn as a dashed
  outline on the label and described as needing visual confirmation. It makes
  no claim about the value. For the batch only, a label damaged by
  OCR is still accepted when it starts with "Batch" or "Lot" followed by a
  number-like suffix; "Batch size" is not.
- `PAGE_ONLY`: neither was established. The page is given when known.

Boxes are page fractions, so they stay aligned at any zoom.

## Design system (Olive)

Tokens live in `src/app/globals.css`: warm paper canvas, olive brand
surfaces, restrained status colours (verified, blocked, review, error), a Sun
evidence colour, Geist for text, Newsreader for editorial headings, IBM Plex
Mono for identifiers. Light theme only. Reuse `src/app/ui/primitives.tsx`
(`Button`, `IconButton`, `Input`, `Panel`, `TechnicalValue`, `Divider`) and
`StatusIndicator`. See `AGENTS.md` for what not to introduce.

## Engineering standards

Strict TypeScript with no `any`; Zod for external contracts; small named
functions; business logic out of components; tests for decision logic.
Commits follow `type(scope): summary` with dash bullets. A pre-commit hook
(`.githooks/pre-commit`) runs gitleaks with `.gitleaks.toml` and refuses
commits that contain secrets. Environment variables are validated in
`src/server/env.ts`; their values live only in `.env.local` and in the
hosting provider's settings.

## Testing

- `make check`: lint, type check, unit tests (domain, service with fakes, and
  the locator and policy against the real certificates).
- `pnpm test:live`: extraction against the real model. Paid.
- `pnpm eval:extraction`: real extraction on every fixture, with an estimated
  budget guard and a report (`tests/evaluation/REPORT.md`). Paid.
- `pnpm test:e2e`: the full demo path in a browser against the real services.
  Paid, and it creates a shipment record.

## Completed phases

| Phase | Content |
|---|---|
| 0–1 | Scaffold, decision core (identifiers, reads, policy), Makefile |
| 2 | Certificate extraction with two independent model reads |
| 3 | Supabase schema, workflow service, sign-in, staff-only access |
| 4 | Shipment workspace UI and end-to-end demo test |
| 4A, 4A.1 | Olive design system, application shell, contrast fixes |
| 4B, 4B.1 | PDF.js viewer, evidence location levels, inspector hierarchy, certificate history and run comparison |
| 5A | Ten public certificates, extraction evaluation and isolated browser rehearsals. See DEMO.md. |

## Deployment

Hosted on Vercel as project `lotgate`, with the environment variables set in
the project settings. Supabase hosts the database, auth and storage. Work
happens on phase branches merged to `main` through pull requests.

## Known limitations

- Preview builds can pass without runtime credentials. Check sign-in separately.
- Evidence location depends on each PDF's embedded text. On scans with poor
  OCR many values fall back to a label or to the page; extraction returns no
  coordinates.
- A field label is outlined, not the row or the value beside it.
- Manual review was checked by setting an isolated test shipment to that
  state, including the required reason and role restrictions. None of the
  ten PDFs triggered this path naturally.
- Both roles navigated the two-page A955 certificate and opened its
  predecessor in Chromium against local Supabase.
- Supplier communication is simulated.
- Some tool on the development machine creates numbered copies of files
  (`name 2.ext`), including inside `.next` and `.git`. Copies in `.next` break
  the type check until removed.
