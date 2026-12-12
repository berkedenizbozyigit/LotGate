# LotGate · 90-second demo

Use two browser profiles, operator and approver. Sign in before presenting.
Use an isolated demo database. Supplier delivery is simulated. Both PDFs are
original public certificates. The operator supplies the shipment target.

Run `pnpm fixtures:fetch` with Node 24+ before the demo. Open
`tests/fixtures/thermo-fisher/`. Use A955 and target lot 2600027.

### 0–15 seconds · Create shipment

“Would you ship this batch if the supplier's certificate passed every test?
There’s one more question. Did they test the batch we’re actually shipping?
I'm entering the product and lot our operator expects.”

### 15–35 seconds · Upload a955-265275.pdf

“These are real certificates from Thermo Fisher. Two models independently
read the document without seeing the target. The product matches. Look at
the lot number on page one. It says 265275. We need 2600027. LotGate
blocks this shipment and shows exactly where the discrepancy came from.”

### 35–55 seconds · Confirm correction request

“The operator reviews the correction request before confirming it. For
this demo we're simulating supplier delivery. Here's the replacement.”

Upload a955-2600027.pdf. Point out the new lot and the earlier certificate.

### 55–75 seconds · Switch to the approver

“The corrected lot matches. The operator still can't release the shipment.
A separate approver reviews the evidence and makes that decision. The
history keeps both certificates, the correction and the approval.”

Open the same shipment in the approver profile and click Approve release.

### 75–90 seconds · Show the audit trail

“We checked ten public certificates from two suppliers. All thirty scripted
comparisons returned the expected result. That's a small evaluation. Our
next step is a pilot with a quality team using their incoming documents.
The goal is to catch the wrong certificate before a truck leaves.”

### Recovery

If the network stalls, switch to the local rehearsal recording and say so.
For the scanned alternative use C1006, target 019176, then Duchefa 6562
and 6923 in order. An outline around a field label means verify the value
beside it visually. Never present an ambiguous result as a match.
