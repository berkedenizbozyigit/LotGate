# Extraction evaluation — 2026-12-12

Real extraction (`gpt-6.1-terra` and `gpt-6.2-sol`, two independent reads)
on the ten authentic certificates in `tests/fixtures/manifest.ts`. Run with
`pnpm eval:extraction`; raw results are written to `test-results/`.

These results describe these ten documents only. Nothing here measures
scanned Thermo Fisher certificates, other suppliers or other layouts.

## Result (final prompt, all ten documents)

| Certificate | Pages | Product code expected → extracted | Lot expected → extracted | Evidence: code / lot | Expiration expected → both reads | Latency | Cost |
|---|---|---|---|---|---|---|---|
| Duchefa C1006 (6562) | 1 | C1006 → C1006 | 018381 → 018381 | exact / label | 28-02-2027 → same | 4.9 s | $0.0134 |
| Duchefa C1006 (6923) | 1 | C1006 → C1006 | 019176 → 019176 | label / exact | 31-03-2028 → same | 7.2 s | $0.0131 |
| Thermo A955 | 2 | A955 → A955 | 2600027 → 2600027 | exact / exact | none → none | 7.7 s | $0.0240 |
| Thermo A955 | 2 | A955 → A955 | 265275 → 265275 | exact / exact | none → none | 5.0 s | $0.0236 |
| Thermo A955 | 2 | A955 → A955 | 262400 → 262400 | exact / exact | none → none | 5.3 s | $0.0237 |
| Thermo A509 | 2 | A509 → A509 | 1126055 → 1126055 | exact / exact | 07/13/2028 → same | 5.9 s | $0.0237 |
| Thermo 40118 | 1 | 40118 → 40118 | A0408127 → A0408127 | exact / exact | none → none | 5.8 s | $0.0108 |
| Thermo 25538 | 1 | 25538 → 25538 | A0348299 → A0348299 | exact / exact | none → none | 5.7 s | $0.0106 |
| Thermo 45618 | 1 | 45618 → 45618 | A0465848 → A0465848 | exact / exact | none → none | 5.4 s | $0.0101 |
| Thermo 44780 | 1 | 44780 → 44780 | A0462505 → A0462505 | exact / exact | none → none | 4.6 s | $0.0121 |

"exact" is `EXACT_VALUE` (filled highlight on the value); "label" is
`FIELD_REGION` (outline on the field label, value confirmed by eye).

- Identifiers: 10 of 10 product codes and 10 of 10 lots accepted by both
  reads and equal to the value printed on the page.
- Decisions: 30 of 30 correct. Each extraction was judged by the policy
  against its own target (MATCH), another lot of the same product (MISMATCH)
  and another product (MISMATCH). The policy is deterministic, so this
  follows from the 20 correct identifiers; it is not 30 separate
  observations.
- Certificate number: never returned as product code or lot (four documents
  print one).
- Retest date: never returned as expiration date (five documents print a
  suggested retest date; one prints an expiry phrase with no date).
- Latency: 4.6 to 7.7 s per document in this run, both reads in parallel;
  3.4 to 7.7 s across all runs below.
- Repeats: each A955 certificate was read three times and the other Thermo
  Fisher certificates twice (see Spend). Every read returned the same product
  code and lot. The Duchefa pair was read once here.

## Spend

Cost is computed from the token usage the API reported and OpenAI's list
prices on the day (terra $1/$5, sol $2/$10 per million input/output tokens);
it is not read from a billing statement.

| Run | Documents | Cost |
|---|---|---|
| Baseline prompt, three A955 | 3 | $0.0698 |
| Baseline prompt, eight Thermo Fisher | 8 | $0.1370 |
| Final prompt, all ten | 10 | $0.1650 |
| Total | 42 model calls | $0.3718 of the $3.00 ceiling |

The harness stops before a document whenever the spend so far plus twice
the dearest document seen would pass the ceiling, and refuses to run with a
model it has no price for. The ceiling applies to one invocation: across the
three runs the total was held by lowering `EVAL_CEILING_USD` by hand each
time. A single call's cost is not capped by the API.

## Prompt change

The baseline prompt already read all eight Thermo Fisher documents
correctly. Two general rules were then made explicit (a certificate or
registration number is not an identifier; only a date labelled expiration or
expiry is an expiration date) and "catalog/catalogue number" was added as a
name for the product code. The re-run shows no regression. The rules name no
supplier. The deployed site still runs the baseline prompt; the baseline
rows are the evidence for that build, the table above for this working tree.

## Not covered by real extraction

- Missing or ambiguous evidence: no document in this set produced a
  disagreement or a missing identifier, so the manual-review UI was checked separately using local test state.
- "Batch Number" as a label appears only on the Duchefa certificates.
- Evidence location on the Thermo Fisher files relies on their embedded
  text, which is the page itself; scans would behave like the Duchefa ones.
- No Thermo Fisher certificate has been uploaded through the application.
  Upload, storage, the viewer and the highlights are verified in the browser
  for the Duchefa pair only.

## Documents

Permission to redistribute the Thermo Fisher PDFs was not checked, so they
are ignored by git and fetched with `pnpm fixtures:fetch`. The five static
files re-download byte-identical to the manifest. The three A955 links
render a new PDF per request (same content, different checksum, size within
a few bytes), so for those the manifest checksum describes the evaluated
copy only and a re-download is checked by its content.

## Recommended demo scenarios

1. **A955.** Operator target 2600027. Upload 265275, confirm the simulated
   correction, then upload 2600027. Verified through release in Chromium
   using local Supabase and real extraction. See [the pitch](../../DEMO.md).
2. **Duchefa C1006.** Target 019176. Upload 018381, then 019176 after
   confirming the correction. The isolated browser test passed. On each
   scan one identifier is located by its field label.
