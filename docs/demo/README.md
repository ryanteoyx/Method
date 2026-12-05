# Try Method with an invoice exception

Method helps finance operators turn the judgment they use at work into an automation proposal their technical team can test. An operator shows how they handle one exception. Method finds other cases where the same rule could apply, then lets the operator change the rule and see who would be affected.

[Watch the narrated demo](https://ryanteoyx.github.io/Method/) or follow the steps below in the live app. No sign-in is required.

## Where to look in the demo

| What the judges assess | Evidence |
|---|---|
| Use of Gemini and Google services | **0:42–1:02** shows Gemini linking actions to the Excel recording. The [Cloud Run workspace](https://changedesk-236241165518.asia-southeast1.run.app/) hosts the app. |
| Technical merit | **2:23–2:43** explains the division of work. The Managed Agent reads context and requests a preview. Code checks the same queue and totals invoice value. The [tool checks](../../test/agent-integrity.test.mjs) and [workbook tests](../../test/queue-upload.test.mjs) show what gets verified. |
| Execution | **2:08–2:23** shows the operator reviewing the revised implementation plan. Repeat the complete flow below and download the handoff. |
| Wow factor | **1:02–2:08** shows one demonstrated exception leading to two more eligible invoices. A fact only the operator knows narrows the pilot from S$2,000 to S$1,000 while the receipt and approval controls stay in place. |

## Try the live workflow

1. **Show one decision.** [Open Method](https://changedesk-236241165518.asia-southeast1.run.app/) and choose **Review Excel walkthrough**. In the recording, 100 units were ordered and 40 arrived. The operator checks whether the 40 billed units can enter human review. Choose **Show recorded steps**, then **Finish method review**.
2. **See what else qualifies.** Method checks a separate pending queue. Straits and Harbour qualify, covering two invoices worth S$2,000. Meridian stays on hold because it has no accepted receipt.
3. **Add what the agent couldn’t know.** Enter “Harbour is renegotiating its agreement. Start with Straits Components only and keep the existing controls.” The revised proposal covers one invoice worth S$1,000. Harbour is deferred and Meridian stays on hold.
4. **Take the plan to engineering.** Choose **Review handoff** to inspect the proposed rule, safeguards and first implementation test.

**Try a different result.** Download the [sample invoice queue](https://changedesk-236241165518.asia-southeast1.run.app/Invoice-queue.xlsx), change **Accepted** for INV-101 from 40 to 0, and upload the saved workbook on the opening screen. Repeat the walkthrough. Only Harbour should qualify initially. A Straits-only pilot should then show zero eligible invoices.

The Excel recording demonstrates the original decision. The queue workbook supplies the separate invoices being tested. The opening rule comes from a saved Managed Agent run. New feedback normally calls the live agent, and code calculates eligibility against the selected rows. All data is synthetic.

## Files behind the demo

| File | How to use it |
|---|---|
| [Historical invoice workbook](../../public/INV-100.xlsx) | Follow INV-100 through **Invoice**, **Receipt**, **Supplier** and **Review log**. The workbook opens before the operator decision so you can repeat the walkthrough. |
| [Excel screen recording](../../public/recording-demo.mp4) | Watch the operator compare 40 billed units with 40 received on an order of 100, check the supplier terms and record a decision to send the invoice for manual review. To get a fresh interpretation, download this MP4 and choose **Record or upload your own workflow** in Method. |
| [Invoice queue workbook](Invoice-queue.xlsx) | Inspect the eight separate queue records used to test the proposal. The workbook is a reference copy of the [runtime queue](../../data/fixtures.json). Upload your edited workbook to test those rows in your own session. |
| [Supplier billing policy §4.2](../../data/approved-sop.md) | Check why a partial delivery can enter review and which controls still apply. The policy is supplied separately from the observation of the operator. |
| [Saved observations](../../public/recording-demo.json) and [Managed Agent result](../../data/saved-proposal.json) | Inspect the recording timestamps, media fingerprint, tools and calculated preview behind the built-in example. |
| [Example handoff](../../public/method-example-handoff.md) | See the format of the proposed implementation plan. Generate the plan for your own session from the review screen. |

## Presentation materials

- [Watch the 2:50 captioned Excel demo](https://ryanteoyx.github.io/Method/)
- [Editable PowerPoint with five embedded product recordings](Method-Excel-deck.pptx)
- [Timed narration script](Voiceover-script.md) and [printable cue cards](Voiceover-cues.pdf)

The video follows one synthetic invoice queue across several sessions. Processing waits are shortened. The player includes captions and a transcript.

## If the live provider is slow

The Excel recording and its saved, verified opening proposal are available without a new model call. Feedback normally calls the live Managed Agent. If it times out, Method keeps the previous version. The captioned demo includes an earlier successful feedback run on the same synthetic queue. The optional fixture preview is labeled and does not call Gemini.

[Slide-by-slide guide](Scene-guide.md)
