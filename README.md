# method.

**Better ways to work.** Show how you work. Shape what happens next.

An accounts-payable operator demonstrates an invoice exception, reviews a draft procedure, and steers a proposed improvement. The example is historical INV-100. The preview runs against a separate synthetic queue.

**[Open the live Cloud Run app](https://changedesk-236241165518.asia-southeast1.run.app/)** · **[Watch the narrated 2:50 demo](https://changedesk-236241165518.asia-southeast1.run.app/watch.html)** · [Download the demo from GitHub](https://github.com/ryanteoyx/unwork/raw/refs/heads/main/public/method-walkthrough.mp4)

[Excel workbooks, screen recording and judge guide](docs/demo/README.md)

## Try the review

1. Download the [sample invoice queue](public/Invoice-queue.xlsx). In **Invoice exceptions**, upload the workbook or use the built-in queue. Choose **Review Excel walkthrough** to watch the 21-second [historical INV-100 example](public/INV-100.xlsx). Open its saved, timestamped Gemini observations, check supplier policy §4.2, then choose **Finish method review**. To request a fresh Gemini interpretation of a different video, use **Record or upload your own workflow**.
2. With the unedited sample, read the initial impact preview. INV-101 and INV-102 qualify for review, with S$2,000 of invoice value in scope.
3. Enter **Start with Straits Components only**. The revised pilot covers INV-101 (S$1,000). INV-102 is deferred by scope, while INV-103 still lacks an accepted receipt.
4. Download the draft SOP and improvement plan. Inspect the prior version, undo, or reset.

The app does not edit an ERP, approve an invoice, release funds or deploy a workflow. The five-minute handling assumption is synthetic. Invoice value is not savings.

## Run locally

Requires Node.js 22 or newer. The app uses native ES modules and has no production package dependencies.

```sh
npm test
npm start
```

Open http://localhost:8080. Without a server-side Gemini credential the app offers a labelled sample preview. To enable live feedback and recording analysis, set `GEMINI_API_KEY` in the server environment. Never put that key in the repository, browser bundle or an upload. Screen capture needs HTTPS or localhost, a supported browser and an explicit share selection. Only use a recording you have permission to send to Gemini.

### Runtime configuration

| Variable | Purpose |
|---|---|
| PORT | HTTP port (8080 by default) |
| GEMINI_API_KEY | Server-side event-project Gemini credential |
| GEMINI_MANAGED_AGENT | Optional override for the managed-agent identifier |
| GEMINI_AGENT_MODEL | Optional override for the managed-agent model |
| CHANGEDESK_MODE | Set to fixture to force the labelled deterministic rehearsal |
| GEMINI_VIDEO_MODEL | Optional video-understanding model for fresh uploads. The saved seed records its original model separately. |
| VIDEO_RUN_BUDGET | Maximum recording analysis attempts per running instance (15 by default). |
| LIVE_RUN_BUDGET | Maximum live proposal requests per running server process. A restart resets this allowance; this is not a billing cap. |

## How it works

- The evidence panel separates observed actions, an approved source policy, model interpretation and human corrections. A scoped pilot never rewrites the company policy.
- Gemini video understanding interprets the recording. The managed agent receives observations and source references rather than video bytes.
- The managed agent can read the work context and call a bounded preview function. The server requires a successful preview tool call before presenting a new live proposal. Counts and money come from code using integer cents.
- A saved initial managed proposal is used only for the matching sample observations. When a judge imports the Excel template, the server binds those rows to their review and recalculates the saved rule against them. The original tool log remains labelled as historical. Its provenance is labelled; operators can submit fresh feedback to the live agent. A failed live call does not silently become a successful AI result.
- The evaluator preserves duplicate, price, supplier-verification, receipt and history controls. A Markdown handoff records the current proposal and its supporting evidence.
- Sessions are temporary and local to a running server instance. The supported event setup uses one Cloud Run instance; save the plan to retain a result across restarts.

## Deployment

The Dockerfile runs the same HTTP service on Cloud Run. Use a dedicated runtime service account with access only to the Gemini key secret. Set minimum instances to zero, maximum instances to one, and use Secret Manager to supply the key. Review the relevant charges and quota in the event project. No persistent database is required.

All case inputs and demonstration materials are synthetic. Source is licensed under MIT.

[Managed Agent implementation and live integration checks](docs/managed-agent.md)

[Design rationale and Mobbin references](docs/design-references.md)

[Architecture, evaluation scenarios and operating limits](docs/architecture-and-evaluations.md)

[Submission links and project description](docs/demo/Submission.md)
