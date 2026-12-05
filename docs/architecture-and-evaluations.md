# How Method verifies an improvement

Method previews one accounts-payable rule against a synthetic queue. Its output is a reviewable plan. It has no ERP connector, approval authority or payment function.

| Stage | Who decides | How the result is checked |
| --- | --- | --- |
| Observe | Gemini extracts actions, timestamps and invoice facts from the uploaded clip. | The server checks the structure, timestamps and evidence against the sample case. It issues a short-lived handle to the original analysis. Missing evidence prevents attaching the sample invoice queue. |
| Understand | The operator reviews and corrects the draft procedure. | The agent receives original observations and separately attributed corrections. An operator edit cannot replace approved policy. |
| Recommend | Gemini Managed Agent reads the context and requests a pilot scope. | An application function validates the scope, applies invoice controls and computes eligible cases and SGD value in integer cents. |
| Refine | The agent requests a new preview or asks a clarifying question. | Only the latest verified preview can create a revision. Receipt validation checks the exact queue, scope, statuses, IDs and totals. Visible scope summaries use that receipt. A clarification retains the current revision. |
| Handoff | The operator inspects or downloads the current plan. | The UI exports the current receipt, source observations, corrections, assumptions and unchanged controls. A failed revision preserves the previous proposal and requires an explicit retry or keep decision. |

## Reproduce the checks

Run `npm run check` with Node 22 or later. No secrets, network calls to Google or paid model use are needed. GitHub Actions runs the same command on pushes and pull requests. The HTTP scenarios run on a temporary local port.

The six reference scenarios cover opening the broad pilot, narrowing to Straits, clarifying an ambiguous request, explaining the missing receipt, widening the pilot and undoing. Every scenario checks the exact amount, eligible invoice IDs, revision, five holds and completed history. The evaluation answer key is never sent to Gemini. Provider transport tests use controlled responses to exercise the managed-agent protocol, invalid or superseded tool results, recording validation and failure handling.

To check a hosted service with real Gemini, run the following explicitly. The opening uses the labelled saved provider result. The short run then makes one live feedback request. Omitting `--smoke` exercises four live feedback turns including clarification and widening. Each turn can make multiple provider requests and incur charges.

```sh
node scripts/evaluate.mjs --live --base https://changedesk-236241165518.asia-southeast1.run.app --smoke --out /tmp/method-live.json
```

The report identifies the execution mode, scenarios completed and observed latency. A missing live receipt, wrong mode, wrong value, wrong hold, failed response or skipped dependent case fails the run. These scenarios are acceptance checks on a small known queue. They do not measure general accounting accuracy or establish a production success rate.

## Operational limits

The service runs on one Cloud Run instance. Sessions and recording verification handles are temporary and can disappear after an instance restart. Export a handoff to keep it. The public demo has finite per-instance allowances; a restart can reset them. They are not an account spending cap. Provider timeouts and upstream quotas can still interrupt a live revision. The saved walkthrough and explicitly labelled fixture mode remain available. The application logs the turn outcome and elapsed time without recording prompts, invoice content, proof handles or credentials in its own turn log.

The demo covers distinct order lines, exact unit prices and whole-unit quantities. Ambiguous shared receipt allocations stay held for review. Real ERP integrations, durable approvals, accounting reconciliation, identity, multi-tenant isolation and production billing controls are outside its scope.

For a separate real video extraction check, run `node scripts/evaluate-recording.mjs --base <trusted-service-url>`. It uploads the packaged synthetic clip, verifies the live source and tests that its returned handle opens the preview. Optionally supply `--unrelated <path-to-synthetic-mp4>` to verify that another clip cannot open the invoice pilot. Each clip incurs a video-analysis request. The subsequent preview in this test is explicitly fixture mode to isolate recording verification from agent evaluation. Extraction can still misread pixels; matching the extracted facts cannot prove the truth of those facts in a real business system.

## Hosted acceptance run, 5 December 2026

Cloud Run revision `changedesk-00007-pdz` passed all [six hosted scenarios](evaluation-results/2026-12-05-managed-agent.json). The opening reused the saved provider analysis and proposal. Narrowing, clarification, explanation and widening each used live Gemini. Undo restored the earlier verified revision. The four model turns took about 21–28 seconds each in this run.

The [fresh recording checks](evaluation-results/2026-12-05-video.jsonl) also passed. The synthetic invoice yielded four observations and a verified match. The unrelated synthetic clip yielded two observations and no invoice match. Each is one observed provider run. A previous deployment had a live provider request end without a decision, so keep the captioned walkthrough available if the service is slow or unavailable.

In a separate [upload-to-revision check](evaluation-results/2026-12-05-upload-to-revision.json), a fresh upload produced a live initial recommendation. Asking to pilot only with Harbour Industrial kept INV-102 worth S$1,000 and deferred Straits. Both context and preview tools ran. This also tested a different supplier from the one in the film.
