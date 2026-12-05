# Method

Method helps finance operators turn the judgment they use at work into an automation proposal their technical team can test. An operator shows how they handle one exception. Method finds other cases where the same rule could apply, then lets the operator change the rule and see who would be affected.

[Watch the 2:50 founder demo](https://changedesk-236241165518.asia-southeast1.run.app/watch.html) · [Try the live workspace](https://changedesk-236241165518.asia-southeast1.run.app/) · [Open the judge guide](docs/demo/README.md)

## Try the invoice review

1. **Show one decision.** [Open Method](https://changedesk-236241165518.asia-southeast1.run.app/) and choose **Review Excel walkthrough**. In the recording, 100 units were ordered and 40 arrived. The operator checks whether the 40 billed units can enter human review. Choose **Show recorded steps**, then **Finish method review**.
2. **See what else qualifies.** Method checks a separate pending queue. Straits and Harbour qualify, covering two invoices worth S$2,000. Meridian stays on hold because it has no accepted receipt.
3. **Add what the agent couldn’t know.** Enter “Harbour is renegotiating its agreement. Start with Straits Components only and keep the existing controls.” The revised proposal covers one invoice worth S$1,000. Harbour is deferred and Meridian stays on hold.
4. **Take the plan to engineering.** Choose **Review handoff** to inspect the proposed rule, safeguards and first implementation test.

**Try a different result.** Download the [sample invoice queue](https://changedesk-236241165518.asia-southeast1.run.app/Invoice-queue.xlsx), change **Accepted** for INV-101 from 40 to 0, and upload the saved workbook on the opening screen. Repeat the walkthrough. Only Harbour should qualify initially. A Straits-only pilot should then show zero eligible invoices.

All data is synthetic. The figures are invoice value eligible for human review. No invoices are approved or paid, and the proposed rule is never deployed.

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
