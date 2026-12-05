# Where Gemini runs

The review workspace uses two separate capabilities. Recording interpretation uses Gemini video analysis. The proposal and feedback use the hosted **Antigravity Managed Agent**, configured through the [Gemini Interactions API](https://aistudio.google.com/docs/antigravity-agent). Only synthetic invoice records are supplied in the demo.

## What the agent decides

The server sends the operator’s feedback and the current proposal to the agent. The agent requests `get_work_context` to read recording observations, operator corrections, the approved SOP and the queue. It may ask a question, explain a hold, or propose a pilot scope. For a proposal, it must request `preview_improvement` with the supported rule and supplier scope.

The application checks the tool arguments and calculates case outcomes in code, using integer cents. A completed provider response must have both a context call and a successful preview before it can produce a new proposal. Tool continuations carry the provider interaction ID, environment ID and the same function declarations. The agent cannot execute a payment, deploy a rule or edit an ERP.

## What was verified

A real run with the event-project key on 5 December 2026 produced the following results using the supplied synthetic queue. These initial integration checks did not include recording observations. The packaged recording and its saved proposal have a separate provenance record.

| Operator request | Tools the hosted agent requested | Checked result |
| --- | --- | --- |
| Recommend an initial improvement | Context and preview | Two invoices, S$2,000 of invoice value. |
| Start with Straits Components only | Context and preview | One invoice, S$1,000. Harbour was deferred by scope and missing receipt remained held. |
| Keep this small | Context | Asked which supplier to include. Generated no new scope or preview. |

The initial and revision calls took approximately 42 and 25 seconds in this check. Latency varies.

## What is live or saved

- **Saved Managed Agent** means a completed provider run for the packaged recording. Its observation hash is checked before reuse. Run `node scripts/prepare-demo-proposal.mjs` with a server-side event-project Gemini API key to regenerate it.
- **Live Managed Agent** means a completed Interactions API turn with verified application tool calls. Request failure preserves the previous proposal.
- **Sample preview** means the local fixture interpreter interpreted the feedback. No model call occurred. Its computed impacts use the same evaluator.
- Invoice outcomes in every mode are previews. The downloaded plan is a real file, and no workflows are activated.

The default agent is `antigravity-preview-09-2026`, backed by `gemini-4-hydrogen`. The application supports the server environment settings `GEMINI_MANAGED_AGENT` and `GEMINI_AGENT_MODEL`. Pass credentials via `GEMINI_API_KEY` or `GOOGLE_API_KEY` on the server. Never put the key in a public file or browser bundle.
