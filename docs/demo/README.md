# Replay the Excel case

[Open Method](https://changedesk-236241165518.asia-southeast1.run.app/) and choose **Review Excel walkthrough**. This opens a genuine Microsoft Excel recording and its saved Gemini observations. No sign-in or personal data is needed.

| File | How to use it |
|---|---|
| [Historical invoice workbook](../../public/INV-100.xlsx) | Follow INV-100 through **Invoice**, **Receipt**, **Supplier** and **Review log**. The workbook opens before the operator decision so you can repeat the walkthrough. |
| [Excel screen recording](../../public/recording-demo.mp4) | Watch the operator compare 40 billed units with 40 received on an order of 100, check the supplier terms and record a decision to send the invoice for manual review. To get a fresh interpretation, download this MP4 and choose **Record or upload your own workflow** in Method. |
| [Invoice queue workbook](Invoice-queue.xlsx) | Inspect the eight separate queue records used to test the proposal. The workbook is a reference copy of the [runtime queue](../../data/fixtures.json). Editing it does not change the app. |
| [Supplier billing policy §4.2](../../data/approved-sop.md) | Check why a partial delivery can enter review and which controls still apply. The policy is supplied separately from the observation of the operator. |
| [Saved observations](../../public/recording-demo.json) and [Managed Agent result](../../data/saved-proposal.json) | Inspect the recording timestamps, media fingerprint, tools and calculated preview behind the built-in example. |
| [Example handoff](../../public/method-example-handoff.md) | See the format of the proposed implementation plan. Generate the plan for your own session from the review screen. |

## What to check

1. INV-100 is the historical case used to demonstrate the work. It is excluded from the preview queue.
2. Open the proposed review. INV-101 and INV-102 qualify under the supplier policy, totalling S$2,000 of invoice value. INV-103 stays on hold because there is no accepted receipt.
3. Enter **Harbour Industrial is renegotiating its agreement. Pilot with Straits Components first and retain existing controls.**
4. The Straits-only pilot should show one invoice and S$1,000. Harbour is deferred by scope. Meridian still requires a receipt. Download the draft plan to see the proposed rule and safeguards.

All data is fictional. The app accepts video recordings as analysis input. The Excel workbooks are source and reference materials. No ERP write, payment or automatic approval occurs.

## Presentation materials

- [Watch the 2:50 captioned Excel demo](https://changedesk-236241165518.asia-southeast1.run.app/watch.html)
- [Editable PowerPoint with five embedded product recordings](Method-Excel-deck.pptx)
- [Timed narration script](Voiceover-script.md) and [printable cue cards](Voiceover-cues.pdf)

The published cut is silent with captions for review and voiceover recording. Its edit compresses labeled processing waits. The Excel recording was analyzed on Cloud Run. The edit brings together actual product sessions using the same synthetic invoice queue.

## If the live provider is slow

The Excel recording and its saved, verified opening proposal are available without a new model call. Feedback normally calls the live Managed Agent. If it times out, Method keeps the previous version. The captioned demo includes an earlier successful feedback run on the same synthetic queue. The optional fixture preview is labeled and does not call Gemini.
