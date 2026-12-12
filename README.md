# LotGate

**A certificate can pass every quality test and still cover the wrong batch.** LotGate helps industrial quality teams catch that error before an approver releases a shipment.

## [Try LotGate in your browser](https://lotgate.vercel.app/demo)

**Judges can start here.** No installation, account, API key or file upload is required.

1. Select **Verify certificate**. Product A955 matches, but lot 265275 differs from the expected 2600027. Release is blocked.
2. Select **Confirm correction request**, then **Verify replacement**. The replacement matches. The operator still cannot release the shipment.
3. Select **Switch to approver** and **Approve demo release**. Review the history or select **Start over**.

This replay runs the actual comparison rules on previously extracted values from two real PDFs. You can inspect both originals. The replay simulates both roles and sends no messages, calls no models and saves no shipments.

[Five-slide overview](docs/LotGate-Deck.pdf) · [Demo walkthrough](DEMO.md) · [Evaluation results](tests/evaluation/REPORT.md) · [Live app — staff sign-in required](https://lotgate.vercel.app)

![Both certificates identify product A955. The first covers lot 265275. Only the replacement covers the requested lot 2600027.](docs/lot-comparison.png)

## Follow a shipment

An operator enters the expected product code and lot. In our demo the operator expects **A955 / 2600027**. The PDFs come from Thermo Fisher Scientific. The shipment is a demonstration and supplier delivery is simulated.

1. **Inspect the evidence.** Upload the [first certificate](https://assets.thermofisher.com/api/ecertificate/420c915a-dee5-4aaf-9a29-e62a9b431a0b). The PDF viewer highlights lot **265275** on page one. LotGate blocks release.
2. **Request a correction.** The operator checks and confirms the draft request. Upload the [replacement](https://assets.thermofisher.com/api/ecertificate/cb8612d8-82a8-457b-80cb-7fd4e7dd1694). LotGate repeats the checks and keeps both documents for comparison.
3. **Review and release.** Both identifiers now match. A separate approver reviews the evidence and decides whether to release the shipment. The audit trail records the sequence.

## Who decides?

Two independent [model calls](src/server/extraction/extract-certificate.ts) read the PDF without seeing the operator’s target. Structured outputs carry six fields. Only product code and lot determine identity. The [reconciliation step](src/domain/reads.ts) requires two nonempty, agreeing reads. The [policy](src/domain/policy.ts) and [workflow](src/domain/workflow.ts) enforce the following rules in order.

| Evidence | Outcome | Next step |
| --- | --- | --- |
| Either verified identifier differs | Blocked | Request a corrected PDF |
| Both verified identifiers match | Eligible | An approver may release |
| Otherwise | Manual review | Upload clearer evidence or require a written reason for an approver override |

The [PDF locator](src/domain/evidence-location.ts) can highlight a unique value, outline a field label, or point to a page when available. The reviewer should verify ambiguous locations visually. LotGate checks document identity. It does not authenticate signatures, validate laboratory results or connect to a physical dispatch system.

## What we tested

On **10 public certificates** from Duchefa Biochemie and Thermo Fisher Scientific, both reads agreed with the printed values for **20 of 20 identifiers**. The final evaluation took **4.6–7.7 seconds per PDF**. For each extraction we checked the correct target, a different lot and a different product. All **30 policy decisions** matched expectations. These comparisons reuse ten extractions and measure performance on this sample only.

Both supplier workflows passed in Chromium with isolated Supabase data. We tested manual review using local workflow state because none of the ten PDFs produced an ambiguous identifier. [See the report, including limitations and cost estimates.](tests/evaluation/REPORT.md)

## Developer setup (optional)

[Open the hosted demo](https://lotgate.vercel.app/demo) to skip setup. Only developers reproducing live PDF extraction and staff sign-in need the full stack.

<details>
<summary>Run the full application locally and verify the build</summary>

### Local setup

Use Node.js 24+, the pnpm version in [package.json](package.json), Docker and the Supabase CLI. The application uses Next.js, TypeScript, Supabase Auth, Postgres, private Storage, the OpenAI Responses API and PDF.js.

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env.local
supabase start
```

Use a **fresh, isolated checkout**. Populate the Supabase URL, publishable key and server-only secret in `.env.local` from the local stack. Confirm the URL points to loopback. Supply your own OpenAI key and two distinct models that support PDFs and structured outputs. Add these four variables for dedicated test accounts.

```dotenv
DEMO_OPERATOR_EMAIL=operator@example.com
DEMO_OPERATOR_PASSWORD=
DEMO_APPROVER_EMAIL=approver@example.com
DEMO_APPROVER_PASSWORD=
```

Set strong, unique passwords before running the seed script. It resets matching accounts and revokes their existing sessions. Keep credentials out of Git.

```sh
pnpm seed:demo-users
pnpm fixtures:fetch
pnpm dev
```

Open [localhost:3000](http://localhost:3000) in separate browser profiles for the two roles. The repository includes two Duchefa PDFs. The fetch command retrieves eight more directly from the supplier. [Fixture sources and checksums](tests/fixtures/manifest.ts) are separate from application logic.

### Verification

- `make check` runs lint, type checking and offline tests. `make ci` adds a production build.
- `pnpm eval:extraction` calls paid models on available fixtures. Its budget estimate cannot guarantee a hard spending cap.
- **Before running browser tests**, confirm the shell and `.env.local` use only isolated test credentials, remove any deployed `E2E_BASE_URL` override and install Chromium with `pnpm exec playwright install chromium`. Both `pnpm test:e2e` and `pnpm test:live` make paid calls and can create and release shipment records. A localhost web server can still point to a hosted database.

</details>

Built by Buildhub for Orchestra Hackathon · Heavy Industry
