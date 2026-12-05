const $ = (id) => document.getElementById(id);
const svgPaths = {
  reset: '<path d="M3 10a8 8 0 1 1 2 7"/><path d="M3 4v6h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  book: '<path d="M3 5c4-1 6-1 9 1 3-2 5-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  spark:
    '<path d="M13 2c1.1 5.4 3.1 7.4 8 8.5-5 1-6.9 3.2-8 8.5-1.1-5.3-3.1-7.4-8-8.5C10 9.4 12 7.4 13 2zM5 15v6m-3-3h6"/>',
  scope:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
  tune: '<path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
  up: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  enter: '<path d="M19 5v8H5m5-5-5 5 5 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h5"/>',
};
const icon = (name) =>
  '<svg focusable="false" aria-hidden="true" viewBox="0 0 24 24">' +
  (svgPaths[name] || "") +
  "</svg>";
document
  .querySelectorAll("[data-icon]")
  .forEach((n) => (n.innerHTML = icon(n.dataset.icon)));
const el = (tag, cls, txt) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt !== undefined) n.textContent = txt;
  return n;
};
const button = (label, cls, fn) => {
  const n = el("button", cls, label);
  n.type = "button";
  n.onclick = fn;
  return n;
};
const empty = (n) => n.replaceChildren();
const curr = (v) => !Number.isFinite(v) ? "Unverified amount" :
  "S$" +
  new Intl.NumberFormat("en-SG", { maximumFractionDigits: 2 }).format(v / 100);
const stamp = (n) =>
  Math.floor(Math.max(0, Number(n) || 0) / 60) +
  ":" +
  String(Math.floor(Math.max(0, Number(n) || 0) % 60)).padStart(2, "0");
const broadInterpretation =
  "Preferred suppliers can separately bill accepted partial deliveries. Is that the rule behind this example?";
const approved =
  "Preferred suppliers may submit separate invoices for accepted partial deliveries. An invoice may enter review before the whole order arrives when its billed quantity is covered by accepted receipts that are still unallocated.";
const reviewBoundary = "The supplied policy allows an eligible invoice to enter human review. Automatic release, approval and payment are outside this proposal. All existing controls still apply.";
const matchesInvoiceContext = () => !customEvidence || (evidence?.applicableToDemo === true && Boolean(data?.receipt));
const safe = (x) => String(x || "").trim();
let progressTimer = null;
let revisionFailed = false,
  lastFailedFeedback = "",
  stepEdits = {};
let data = null,
  history = [],
  feedbackLog = [],
  baseEvidence = null,
  evidence = null,
  interpretation = broadInterpretation,
  interpretationStatus = "Inferred · please confirm",
  pending = false,
  generation = 0,
  formReply = "",
  activeAbort = null,
  toastTimer = null,
  renderErrors = "",
  savedMode = null,
  customEvidence = false,
  recorderMount = null,
  ineligibleRecording = false,
  booted = false;
function toast(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 2400);
}
function announce(s, error = false) {
  clearInterval(progressTimer);
  progressTimer = null;
  const n = $("feedback-notice");
  n.className = error ? "error" : "";
  n.textContent = s;
  n.hidden = !s;
  formReply = s;
}
function dlg(title, kicker, fill, actions = []) {
  const d = $("detail");
  d.classList.remove("handoff-dialog");
  $("dialog-title").textContent = title;
  $("dialog-kicker").textContent = kicker;
  const b = $("dialog-body");
  empty(b);
  fill(b);
  const a = $("dialog-actions");
  empty(a);
  actions.forEach((o) =>
    a.append(
      button(o.label, o.primary ? "dialog-primary" : "dialog-secondary", o.fn),
    ),
  );
  if (!d.open) d.showModal();
}
$("close-dialog").onclick = () => $("detail").close();
$("detail").addEventListener("click", (e) => {
  if (e.target === $("detail")) {
    const q = e.target.getBoundingClientRect();
    if (
      e.clientX < q.left ||
      e.clientX > q.right ||
      e.clientY < q.top ||
      e.clientY > q.bottom
    )
      e.target.close();
  }
});
function piece(parent, tag, txt, cls) {
  const n = el(tag, cls, txt);
  parent.append(n);
  return n;
}
function pair(parent, k, v) {
  piece(parent, "h3", k);
  piece(parent, "p", v);
}
function modeLabel(m, revision = data?.revisionMode) {
  return m === "saved-managed-agent"
    ? revision === "live-managed-agent"
      ? "Saved Gemini · live feedback"
      : "Saved Gemini · fixture feedback"
    : m === "live-managed-agent"
      ? "Live Managed Agent"
      : m === "fixture-preview"
        ? "Fixture preview"
        : "Checking agent";
}
function labelStatus(c) {
  if (c.status === "eligible") return "Included · ready for review";
  if (c.status === "deferred") return "Deferred by your scope";
  if (c.status === "completed") return "Completed";
  if (c.status === "held" && c.reason === "No accepted delivery on record.") return "Still waiting · no receipt";
  return c.status === "unchanged" ? "Unchanged" : "Control retained";
}
function tagStatus(c) {
  return el(
    "span",
    "outcome " +
      (String(c.status).match(/^(eligible|deferred|held|completed)$/)
        ? c.status
        : "held"),
    labelStatus(c),
  );
}
async function post(path, body, signal) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  let result;
  try {
    result = await r.json();
  } catch {
    throw new Error("The server did not return a proposal. Please try again.");
  }
  if (!r.ok) {
    const error = new Error(
      typeof result.error === "string"
        ? result.error
        : result.message || "The request did not finish. Please try again.",
    );
    error.status = r.status;
    throw error;
  }
  return result;
}
function metaObservations() {
  return Array.isArray(evidence?.observations) ? evidence.observations : [];
}
function stepAction(o) {
  return o.action || o.text || o.description || "";
}
function stepKey(o) {
  return String(o.id || "step-" + o.timestamp_seconds);
}
function corrections() {
  return metaObservations()
    .filter((o) => stepEdits[stepKey(o)])
    .map((o) => ({
      observationId: stepKey(o),
      originalAction: stepAction(o),
      correctedAction: stepEdits[stepKey(o)],
    }));
}
function editRecordedStep(o) {
  let field;
  dlg(
    "Correct this procedure step",
    "Operator feedback · " + stamp(o.timestamp_seconds),
    (p) => {
      pair(p, "Original evidence", stepAction(o));
      const l = el("label", "", "Your correction");
      field = el("textarea");
      field.maxLength = 600;
      field.value = stepEdits[stepKey(o)] || stepAction(o);
      l.append(field);
      p.append(l);
      piece(
        p,
        "p",
        "The original evidence is preserved. The handoff records your correction and the next feedback request will include it.",
        "minor",
      );
    },
    [
      {
        label: "Save correction",
        primary: true,
        fn: () => {
          const v = safe(field.value);
          if (!v) {
            field.focus();
            return;
          }
          if (v === stepAction(o)) delete stepEdits[stepKey(o)];
          else stepEdits[stepKey(o)] = v;
          feedbackLog.push({
            type: "Procedure correction",
            text: stamp(o.timestamp_seconds) + " · " + v,
            version: data?.version || 1,
          });
          $("detail").close();
          drawEvidence();
          toast("Draft updated in this page. Send feedback or download the SOP to keep your edit.");
        },
      },
    ],
  );
}
function drawEvidence() {
  const steps = $("steps");
  empty(steps);
  const obs = metaObservations();
  $("step-origin").textContent = evidence?.label || "Evidence unavailable";
  for (const o of obs.slice(0, 4)) {
    const li = el("li");
    const seeker = button(stamp(o.timestamp_seconds), "timestamp", () =>
      document.dispatchEvent(
        new CustomEvent("unwork-seek", {
          detail: { seconds: Number(o.timestamp_seconds) || 0 },
        }),
      ),
    );
    seeker.setAttribute(
      "aria-label",
      "Play recording at " + stamp(o.timestamp_seconds),
    );
    const summary = el("span", "", stepEdits[stepKey(o)] || stepAction(o));
    if (stepEdits[stepKey(o)])
      summary.append(el("small", "edited-origin", "Corrected by you"));
    li.append(seeker, summary);
    steps.append(li);
  }
  if (!obs.length)
    steps.append(
      el(
        "li",
        "muted",
        "No observations are available for this recording yet.",
      ),
    );
  $("interpretation-text").textContent = interpretation;
  $("read-interpretation").hidden = !obs.length || interpretation.length < 130;
  $("interpretation-origin").textContent = interpretationStatus;
  $("confirm").textContent = interpretationStatus
    .toLowerCase()
    .includes("confirmed")
    ? "✓ Confirmed"
    : "That’s right";
  $("confirm").disabled =
    !obs.length ||
    interpretationStatus.toLowerCase().includes("confirmed") ||
    pending;
  $("edit").disabled = !obs.length || pending;
  $("view-sop").disabled = !obs.length;
}
function showCase(c) {
  dlg(c.id + " · " + c.supplier, "Potential impact", (p) => {
    p.append(tagStatus(c));
    pair(p, "Why this outcome?", c.reason);
    pair(
      p,
      "Source quantities",
      String(c.ordered) +
        " ordered · " +
        c.accepted +
        " accepted · " +
        c.billed +
        " billed",
    );
    pair(p, "Invoice value", curr(c.amountMinor));
    piece(
      p,
      "p",
      "This preview cannot approve an invoice or authorise a payment.",
      "minor",
    );
  });
}
function row(c, prev) {
  const r = button("", "invoice-row", () => showCase(c));
  if (prev && prev.status !== c.status) r.classList.add("is-changed");
  const left = el("span", "row-info"),
    avatar = el("span", "file-icon");
  avatar.innerHTML = icon("file");
  const inner = el("span");
  inner.append(
    el("span", "row-title", c.supplier),
    el(
      "span",
      "invoice-id",
      c.id + " · " + c.accepted + "/" + c.billed + " accepted/billed",
    ),
  );
  left.append(avatar, inner);
  r.append(left, tagStatus(c));
  r.setAttribute(
    "aria-label",
    c.id + " " + c.supplier + " · " + labelStatus(c) + ". " + c.reason,
  );
  return r;
}
function updateControls() {
  const has = !!data?.receipt,
    can = has && !pending && !ineligibleRecording;

  $("save").disabled = ineligibleRecording
    ? !metaObservations().length || pending
    : !can || revisionFailed;
  $("preview-handoff").disabled = $("save").disabled;
  $("open-plan").disabled = $("save").disabled;
  $("feedback").disabled = !can;
  $("send").disabled = !can || !$("feedback").value.trim();
  $("scope-chip").disabled = !can;
  $("clarify-chip").disabled = !can;
  $("why").disabled = !has;
  $("more-cases").disabled = !has;
  $("proposal").classList.toggle("pending", pending);
  $("feedback-form").setAttribute("aria-busy", String(pending));
  $("confirm").disabled =
    pending ||
    interpretationStatus.toLowerCase().includes("confirmed") ||
    !metaObservations().length;
  $("edit").disabled = pending || !metaObservations().length;
  syncJourney();
}
function pilotName(r) {
  return r?.scope?.kind === "supplier_ids"
    ? r.scopeLabel.replace(/ pilot$/, "") + " only"
    : "Preferred suppliers";
}
function implementationFor(r) {
  if (!r)
    return {
      title: "Awaiting proposal",
      step: "The plan will follow the calculated preview.",
    };
  const named = r.scope.kind === "supplier_ids";
  return {
    title: named ? "Supplier-specific pilot" : "Preferred-supplier pilot",
    step: named
      ? "Test the proposed rule with " +
        r.scopeLabel.replace(/ pilot$/, "") +
        " only. Keep other suppliers on the current process."
      : "Test accepted partial deliveries for Preferred suppliers, then review the results with accounts payable.",
  };
}
function draw() {
  $("queue-origin").textContent=data?.queueSource ? data.queueSource.name+" · "+data.queueSource.count+" uploaded rows · Rule tested against this queue" : "Current invoice queue · synthetic data";
  drawEvidence();
  const receipt = data?.receipt,
    prior = history[history.length - 1],
    changed = !!prior && !!receipt;
  $("export-title").textContent = ineligibleRecording
    ? "Save draft SOP"
    : "Save improvement plan";
  $("export-version").hidden = !changed;
  $("source").hidden = ineligibleRecording && customEvidence;
  $("scope-line").hidden = ineligibleRecording;
  $("stats").hidden = ineligibleRecording;
  $("impact-panel").hidden = ineligibleRecording;
  $("implementation").hidden = ineligibleRecording;
  $("rule-compare").hidden = ineligibleRecording;
  $("source-row").hidden = ineligibleRecording;
  const plan = implementationFor(receipt);
  $("implementation-title").textContent = plan.title;
  $("implementation-step").textContent = plan.step;
  $("open-plan").disabled = !receipt || pending || revisionFailed;
  $("cite-recording").disabled = !metaObservations().length;
  $("cite-recording-label").textContent = customEvidence
    ? "Uploaded recording"
    : "INV-100 recording";
  $("proposed-behaviour").textContent =
    receipt?.scope?.kind === "supplier_ids"
      ? "Send covered partial invoices from " +
        receipt.scopeLabel.replace(/ pilot$/, "") +
        " to review."
      : "Send covered partial invoices from Preferred suppliers to review.";
  document.body.classList.toggle("is-revised", changed);
  $("why").disabled = ineligibleRecording || !receipt;
  $("export-version").textContent = data ? "v" + data.version : "";
  const engine = $("engine-status");
  engine.textContent = data
    ? modeLabel(data.mode)
    : pending
      ? "Preparing preview"
      : "No proposal";
  $("version").textContent = data
    ? "Revision " + String(data.version).padStart(2, "0")
    : "Draft";
  $("proposal-title").textContent = ineligibleRecording
    ? evidence?.operationalInsight
      ? "An insight from this recording"
      : evidence
        ? "No matching invoice recommendation."
        : "Analyze your recording to begin."
    : data?.scope?.kind === "supplier_ids" && data.scope.values?.length === 1
      ? "Review partial deliveries from " +
        receipt.scopeLabel.replace(/ pilot$/, "") +
        "."
      : "Review invoices for partial deliveries.";
  $("scope").textContent = receipt ? pilotName(receipt) : "Awaiting proposal";
  $("case-count").textContent = receipt?.affectedCount ?? "—";
  $("value").textContent = receipt ? curr(receipt.totalMinor) : "—";
  $("minutes").textContent = receipt ? receipt.minutes + " min" : "—";
  $("proposal-summary").textContent = ineligibleRecording
    ? evidence?.operationalInsight ||
      (evidence
        ? "The recording is separate from the prepared invoice queue. Load the example to explore its impact."
        : "Choose Analyze with Gemini to generate a draft procedure. No invoice impact has been calculated for this clip.")
    : data?.message ||
      (pending
        ? "Checking the pending queue against the approved supplier policy…"
        : "No proposal has been calculated yet.");
  $("reason-details").hidden = ineligibleRecording;
  $("clip-improvement").hidden =
    !ineligibleRecording || !evidence?.recommendedImprovement;
  $("clip-improvement-text").textContent =
    evidence?.recommendedImprovement || "";
  const cases = $("cases");
  empty(cases);
  if (receipt)
    for (const c of receipt.cases.slice(0,3)) {
      cases.append(
        row(
          c,
          prior?.receipt?.cases.find((o) => o.id === c.id),
        ),
      );
    }
  else {
    piece(
      cases,
      "p",
      pending
        ? "Preparing the impact preview…"
        : ineligibleRecording
          ? "The sample queue does not apply to this recording."
          : "A calculated preview will appear here.",
      "empty-cases",
    );
  }
  const strip = $("change-strip");
  empty(strip);
  strip.hidden = !changed;
  if (changed) {
    const old = prior.receipt,
      newR = receipt;
    const caption = piece(strip, "strong", "Refined with your input");
    if (typeof data.user_feedback === "string" && data.user_feedback) {
      caption.title = data.user_feedback;
    }
    piece(strip, "div", old.scopeLabel + " → " + newR.scopeLabel);
    const diffs = newR.cases.filter(
      (c) => old.cases.find((o) => o.id === c.id)?.status !== c.status,
    );
    if (diffs.length) {
      const sum = diffs
        .map(
          (c) =>
            c.id +
            " " +
            (c.status === "deferred"
              ? "deferred"
              : c.status === "eligible"
                ? "now in scope"
                : labelStatus(c).toLowerCase()),
        )
        .join(" · ");
      piece(strip, "span", sum, "delta-summary");
    }
    for (const [id, before, after] of [
      ["case-count", String(old.affectedCount), String(newR.affectedCount)],
      ["value", curr(old.totalMinor), curr(newR.totalMinor)],
      ["minutes", old.minutes + " min", newR.minutes + " min"],
    ]) {
      if (before !== after) {
        const val = $(id);
        val.replaceChildren(
          el("span", "past-metric", before),
          el("span", "metric-arrow", " → "),
          el("span", "current-metric", after),
        );
        val.setAttribute("aria-label", before + " to " + after);
      }
    }
    const action = el("div", "tools");
    action.append(
      button("Previous revisions", "", () => showPrevious()),
      button("Undo scope change", "", () => undo()),
    );
    strip.append(action);
    if (pending)
      action.querySelectorAll("button").forEach((x) => (x.disabled = true));
  }
  if (!changed)
    for (const id of ["case-count", "value", "minutes"])
      $(id).removeAttribute("aria-label");
  updateControls();
}
function showPrevious() {
  if (!history.length) return;
  dlg("Previous revisions", "Proposal history", (p) => {
    for (const rev of [...history].reverse()) {
      const section = el("section", "prior-revision");
      p.append(section);
      pair(
        section,
        "Revision " + String(rev.version).padStart(2, "0"),
        pilotName(rev.receipt),
      );
      piece(
        section,
        "p",
        rev.receipt.affectedCount +
          " affected · " +
          curr(rev.receipt.totalMinor) +
          " entering review.",
      );
      piece(section, "p", implementationFor(rev.receipt).step, "minor");
      for (const c of rev.receipt.cases.slice(0, 3))
        piece(
          section,
          "p",
          c.id + " · " + c.supplier + " — " + labelStatus(c),
          "minor",
        );
    }
  });
}
function busy(s) {
  pending = true;
  announce(s);
  updateControls();
}
function followActivity(activityId, sessionId, token) {
  const t0 = Date.now();
  let reading = false;
  const tick = async () => {
    if (reading || !pending || token !== generation) return;
    reading = true;
    try {
      const q = new URLSearchParams({ sessionId, activityId });
      const r = await fetch("/api/activity?" + q.toString(), {
        cache: "no-store",
        signal: activeAbort?.signal,
      });
      if (!r.ok) return;
      const x = await r.json();
      if (!pending || token !== generation || data?.sessionId !== sessionId)
        return;
      const msg = x.events
        ?.filter((e) => typeof e.label === "string")
        .at(-1)?.label;
      $("feedback-notice").textContent =
        (msg || "Waiting for the recommendation service") +
        " · " +
        Math.floor((Date.now() - t0) / 1000) +
        "s";
    } catch {
    } finally {
      reading = false;
    }
  };
  progressTimer = setInterval(tick, 1200);
  tick();
}
function animateImpact(from, to) {
  if (!from || !to || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  const id = to.sessionId + ":" + to.version;
  const begin = performance.now(),
    duration = 250;
  const fields = [
    [
      "case-count",
      from.receipt.affectedCount,
      to.receipt.affectedCount,
      String,
    ],
    ["value", from.receipt.totalMinor, to.receipt.totalMinor, curr],
    ["minutes", from.receipt.minutes, to.receipt.minutes, (n) => n + " min"],
  ];
  const nodes = fields
    .map(([key, a, b, fmt]) => [
      document.querySelector("#" + key + " .current-metric"),
      a,
      b,
      fmt,
    ])
    .filter(([node, a, b]) => node && a !== b);
  const ticks = (t) => {
    if (!data || data.sessionId + ":" + data.version !== id) return;
    const pct = Math.min(1, Math.max(0, (t - begin) / duration)),
      ease = 1 - Math.pow(1 - pct, 3);
    for (const [node, a, b, fmt] of nodes)
      node.textContent = fmt(Math.round(a + (b - a) * ease));
    if (pct < 1) requestAnimationFrame(ticks);
  };
  document.documentElement.classList.remove("refine-pulse");
  void document.documentElement.offsetWidth;
  document.documentElement.classList.add("refine-pulse");
  setTimeout(
    () => document.documentElement.classList.remove("refine-pulse"),
    275,
  );
  requestAnimationFrame(ticks);
}
function responseValid(a) {
  const r = a?.receipt;
  return (
    a?.kind === "proposal" &&
    a.sessionId &&
    Number.isFinite(a.version) &&
    a.receipt &&
    Array.isArray(a.receipt.cases) &&
    Number.isFinite(a.receipt.totalMinor) &&
    Number.isFinite(a.receipt.affectedCount) &&
    Number.isFinite(r.minutes) && typeof r.scopeLabel === "string" &&
    ["supplier_group","supplier_ids"].includes(r.scope?.kind) &&
    r.cases.length > 0 && r.cases.every(c => c && typeof c.id === "string" && typeof c.supplier === "string" && typeof c.reason === "string" && (Number.isSafeInteger(c.amountMinor) || (c.amountMinor === null && ["held","completed"].includes(c.status))) && ["eligible","deferred","held","completed","unchanged"].includes(c.status))
  );
}
async function initialize(mode = null, keepNotes = false) {
  if(!queueValid){announce("Choose a valid queue first.",true);return}
  const n = ++generation;
  revisionFailed = false;
  lastFailedFeedback = "";
  activeAbort?.abort();
  activeAbort = new AbortController();
  const signal = activeAbort.signal;
  data = null;
  history = [];
  if (!keepNotes) feedbackLog = [];
  savedMode = mode;
  ineligibleRecording = false;
  renderErrors = "";
  pending = true;
  draw();
  announce("Preparing the impact preview…");
  try {
    const a = await post(
      "/api/recommend",
      {
        ...(customEvidence
          ? {
              evidenceSource: "upload",
              recordingProof: evidence?.recordingProof,
            }
          : {}),
        ...(mode ? { mode } : {}),
        ...(importedQueue ? {queue:importedQueue} : {}),
      },
      signal,
    );
    if (n !== generation) return;
    if (!responseValid(a))
      throw Error("The service returned an incomplete proposal.");
    data = a;
    rememberSession(a.sessionId);
    savedMode =
      a.mode === "fixture-preview" || a.revisionMode === "fixture-preview"
        ? "fixture-preview"
        : null;
    announce("");
  } catch (e) {
    if (n !== generation || e.name === "AbortError") return;
    renderErrors = e.message;
    if (customEvidence && e.status === 422 && /recording|clip|evidence/i.test(e.message)) {
      ineligibleRecording = true;
      announce(e.message + " Your recording procedure is still available to save.", true);
      return;
    }
    announce("The proposal could not load. " + e.message, true);
    const note = $("feedback-notice");
    note.append(
      document.createTextNode(" "),
      button("Retry", "inline-link", () => initialize(mode)),
      document.createTextNode(" · "),
      button("Use fixture preview", "inline-link", () =>
        initialize("fixture-preview"),
      ),
    );
  } finally {
    if (n === generation) {
      pending = false;
      draw();
    }
  }
}
async function revise(text) {
  if (!data || pending || ineligibleRecording || !safe(text)) return;
  const n = generation,
    old = data,
    feedback = safe(text);
  revisionFailed = false;
  lastFailedFeedback = "";
  busy("Updating from your feedback…");
  const live =
    data.mode === "live-managed-agent" ||
    data.revisionMode === "live-managed-agent";
  const activityId = live ? crypto.randomUUID() : null;
  if (activityId) followActivity(activityId, data.sessionId, n);
  try {
    const a = await post(
      "/api/revise",
      {
        sessionId: data.sessionId,
        version: data.version,
        feedback,
        ...(activityId ? { activityId } : {}),
        operatorInterpretation: {
          text: interpretation,
          status: interpretationStatus,
        },
        operatorCorrections: corrections(),
      },
      activeAbort?.signal,
    );
    if (n !== generation) return;
    if (a.sessionId !== old.sessionId) throw Error("The response belongs to another session.");
    if (a.kind === "proposal") {
      if (!responseValid(a) || a.version <= old.version || a.parent_version !== old.version)
        throw Error(
          "The new preview was incomplete. Your previous proposal is still available.",
        );
      history.push(old);
      feedbackLog.push({
        text: feedback,
        version: a.version,
        type: "Pilot feedback",
      });
      data = a;
      announce("");
      $("proposal").classList.remove("fresh");
      requestAnimationFrame(() => {
        const card = $("proposal");
        card.classList.add("fresh");
        animateImpact(old, a);
        if (
          matchMedia("(max-width: 740px)").matches &&
          card.getBoundingClientRect().bottom < 0
        ) {
          card.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
            block: "start",
          });
        }
      });
      $("feedback").value = "";
    } else if (["clarification", "explanation"].includes(a.kind)) {
      if (a.version !== old.version || !safe(a.message)) throw Error("The response did not match the current revision.");
      feedbackLog.push({
        text: feedback,
        response: a.message,
        version: data.version,
        type: a.kind,
      });
      announce(a.message);
      $("feedback").value = "";
      $("feedback").focus();
    } else {
      throw Error("No usable revision was returned.");
    }
  } catch (e) {
    if (n !== generation || e.name === "AbortError") return;
    revisionFailed = true;
    lastFailedFeedback = feedback;
    announce("No new revision is displayed. " + e.message, true);
    $("feedback-notice").append(
      document.createTextNode(" "),
      button("Retry feedback", "inline-link", () => revise(lastFailedFeedback)),
      document.createTextNode(" · "),
      button("Keep current version", "inline-link", () => {
        revisionFailed = false;
        lastFailedFeedback = "";
        announce("Retained the previous proposal.");
        updateControls();
      }),
      document.createTextNode(" · "),
      button("Start a fixture preview", "inline-link", () =>
        initialize("fixture-preview"),
      ),
    );
  } finally {
    if (n === generation) {
      pending = false;
      draw();
    }
  }
}
async function undo() {
  if (!history.length || pending || !data) return;
  const n = generation;
  busy("Restoring the previous proposal…");
  try {
    const a = await post(
      "/api/undo",
      { sessionId: data.sessionId, version: data.version },
      activeAbort?.signal,
    );
    if (n !== generation) return;
    if (!responseValid(a) || a.sessionId !== data.sessionId || a.version !== history.at(-1)?.version)
      throw Error("Could not verify the restored version.");
    history.pop();
    data = a;
    feedbackLog.push({
      text: "Restored " + a.receipt.scopeLabel,
      version: a.version,
      type: "Undo",
    });
    announce("Previous pilot scope restored.");
  } catch (e) {
    if (n === generation && e.name !== "AbortError")
      announce("Undo failed. " + e.message, true);
  } finally {
    if (n === generation) {
      pending = false;
      draw();
    }
  }
}
$("feedback").addEventListener("input", updateControls);
$("feedback").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    revise(e.currentTarget.value);
  }
});
$("feedback-form").onsubmit = (e) => {
  e.preventDefault();
  revise($("feedback").value);
};
for (const [id, txt] of [
  ["scope-chip", "Start with Straits Components only"],
  ["clarify-chip", "Keep this small"],
])
  $(id).onclick = () => {
    $("feedback").value = txt;
    revise(txt);
  };
$("confirm").onclick = () => {
  interpretationStatus =
    interpretationStatus === "Corrected by you"
      ? "Corrected and confirmed by you"
      : "Confirmed by you";
  feedbackLog.push({
    type: "Interpretation confirmed",
    text: interpretation,
    version: data?.version || 1,
  });
  drawEvidence();
  toast("Confirmed in this page. Send feedback or download the SOP to keep this confirmation.");
};
$("edit").onclick = () => {
  let field;
  dlg(
    "Edit the interpretation",
    "Operator feedback",
    (p) => {
      piece(
        p,
        "p",
        "Record your understanding of the procedure. To narrow the pilot or change its impact, use the feedback box.",
      );
      const l = el("label", "", "Your interpretation");
      field = el("textarea");
      field.value = interpretation;
      field.maxLength = 1000;
      l.append(field);
      p.append(l);
    },
    [
      {
        label: "Save interpretation",
        primary: true,
        fn: () => {
          if (!field.value.trim()) {
            field.focus();
            return;
          }
          interpretation = safe(field.value);
          interpretationStatus = "Corrected by you";
          feedbackLog.push({
            type: "Interpretation corrected",
            text: interpretation,
            version: data?.version || 1,
          });
          $("detail").close();
          drawEvidence();
          toast("Correction added to this draft. Send feedback or download the SOP to keep it.");
        },
      },
    ],
  );
};
$("read-interpretation").onclick = () =>
  dlg("Interpretation", interpretationStatus, (p) => {
    piece(p, "p", interpretation);
    piece(
      p,
      "p",
      "Use Edit to record your correction. A confirmation records your interpretation for this handoff.",
      "minor",
    );
  });
$("source").onclick = () =>
  dlg("Partial delivery billing", "Supplied source · approved policy", (p) => {
    piece(p, "p", "Synthetic supplier policy · version 2 · §4.2", "minor");
    piece(p, "p", approved);
    piece(
      p,
      "p",
      "Duplicate, unit-price, supplier-verification and payment-approval controls remain in force. Standard suppliers retain the full-order requirement.",
    );
    piece(
      p,
      "p",
      "The operator can limit a pilot without changing this policy.",
      "minor",
    );
  });
$("view-sop").onclick = () =>
  dlg(
    "Your working method",
    "Evidence review",
    (p) => {
      piece(p, "p", evidence?.label || "Current recording");
      const list = el("ol");
      for (const o of metaObservations()) {
        const item = el("li");
        const jump = button(stamp(o.timestamp_seconds), "timestamp", () => {
          $("detail").close();
          document.dispatchEvent(
            new CustomEvent("unwork-seek", {
              detail: { seconds: Number(o.timestamp_seconds) || 0 },
            }),
          );
        });
        jump.setAttribute(
          "aria-label",
          "Play recording at " + stamp(o.timestamp_seconds),
        );
        item.append(jump, document.createTextNode(" " + stepAction(o)));
        list.append(item);
        if (stepEdits[stepKey(o)])
          piece(
            item,
            "p",
            "Corrected by you — " + stepEdits[stepKey(o)],
            "edited-origin",
          );
        item.append(
          document.createTextNode(" "),
          button("Correct step", "inline-link step-edit", () =>
            editRecordedStep(o),
          ),
        );
      }
      p.append(list);
      pair(p, interpretationStatus, interpretation);
      if (evidence?.operationalInsight)
        pair(p, "Operational insight from Gemini", evidence.operationalInsight);
      if (evidence?.recommendedImprovement)
        pair(
          p,
          "Original Gemini suggestion · unapproved",
          evidence.recommendedImprovement,
        );
      if (matchesInvoiceContext()) {
        pair(p, "Allowed in this proposal · human review only", reviewBoundary);
        pair(p, "Supported by supplied SOP §4.2", approved);
      }
      piece(
        p,
        "p",
        "Review this draft before using it operationally.",
        "minor",
      );
    },
    [
      {
        label: "Save draft SOP",
        primary: true,
        fn: () => download("Method-draft-SOP.md", sopMarkdown()),
      },
    ],
  );
$("why").onclick = () =>
  dlg("Why this improvement", "Recommendation rationale", (p) => {
    pair(
      p,
      "Repeated friction",
      "The sample queue contains pending invoices whose billed quantities have already been accepted. The baseline holds them for the whole order.",
    );
    pair(
      p,
      "Supported by evidence",
      "The supplied Preferred-supplier policy permits a separately billed accepted delivery to enter review. The historical recording is a separate example and never counts toward this queue.",
    );
    pair(
      p,
      "A bounded change",
      "Preview one review rule against this supplied queue, retaining the receipt, duplicate, price and supplier-verification controls. No invoice is paid or approved.",
    );
    if (data)
      pair(
        p,
        "Current pilot",
        data.receipt.scopeLabel +
          " · " +
          data.receipt.affectedCount +
          " affected · " +
          curr(data.receipt.totalMinor),
      );
  });
$("time-info").onclick = () =>
  dlg("How handling time is estimated", "Synthetic assumption", (p) => {
    piece(
      p,
      "p",
      "Each affected pending invoice is assumed to avoid five minutes of repeated handling. This estimate is illustrative and has not been measured.",
    );
    if (data)
      piece(
        p,
        "p",
        data.receipt.affectedCount +
          " invoices × 5 minutes = " +
          data.receipt.minutes +
          " estimated minutes.",
      );
    piece(
      p,
      "p",
      "The invoice value shown is the amount that could enter review. It is separate from time saved.",
      "minor",
    );
  });
$("more-cases").onclick = () => {
  if (!data) return;
  dlg("Additional invoice controls", "Potential impact", (p) => {
    piece(
      p,
      "p",
      "These additional synthetic cases test the boundaries of the proposal.",
    );
    for (const c of data.receipt.cases.slice(3)) {
      pair(p, c.id + " · " + c.supplier, c.reason);
    }
  });
};
$("cite-policy").onclick = () => $("source").click();
$("cite-recording").onclick = () => {
  const observations = metaObservations();
  if (!observations.length) return;
  setStage("method");
  const ref =
    observations.find((o) => /receipt/i.test(stepAction(o))) || observations[0];
  document
    .querySelector("#recording-panel")
    .scrollIntoView({ block: "nearest" });
  document.dispatchEvent(
    new CustomEvent("unwork-seek", {
      detail: { seconds: ref.timestamp_seconds },
    }),
  );
};
$("open-plan").onclick = () => $("preview-handoff").click();
$("engine-status").onclick = () =>
  dlg("How this proposal was generated", "Run details", (p) => {
    if (data) {
      pair(p, "Current mode", modeLabel(data.mode));
      piece(
        p,
        "p",
        data.mode === "saved-managed-agent"
          ? "The opening rule comes from a saved Managed Agent run on the original example. " + (data.queueSource ? "Method recalculated the rule against your uploaded rows. The original tool log describes the saved run. " : "") +
              (data.revisionMode === "live-managed-agent"
                ? "Feedback runs live through the Managed Agent."
                : "This session uses fixture logic for feedback.")
          : data.mode === "live-managed-agent"
            ? "A Gemini Managed Agent interpreted the operational context. The application calculated the invoice outcomes and value."
            : "This run uses a deterministic fixture interpreter and real preview calculations. No Managed Agent generated this proposal.",
      );
      if (Array.isArray(data.tools) && data.tools.length)
        pair(
          p,
          "Recorded tools",
          data.tools
            .map((t) =>
              typeof t === "string" ? t : t.name || t.tool || "Recorded call",
            )
            .join(" → "),
        );
      if (data.interactionId)
        piece(p, "p", "Interaction " + data.interactionId, "receipt-code");
    } else piece(p, "p", renderErrors || "No completed proposal is available.");
    pair(
      p,
      "Evidence",
      evidence?.label || "No recording analysis is available.",
    );
    piece(
      p,
      "p",
      "All workflow changes here are previews using synthetic queue data.",
      "minor",
    );
  });
function sopMarkdown() {
  const a = [
    "# Your working method",
    "",
    evidence?.label || "Recording observations unavailable.",
    "",
    "## Recording evidence",
    ...metaObservations().map(
      (o) =>
        "- " +
        stamp(o.timestamp_seconds) +
        " · " +
        stepAction(o) +
        (stepEdits[stepKey(o)]
          ? "\n  - Corrected by you — " + stepEdits[stepKey(o)]
          : ""),
    ),
    "",
    ...(evidence?.operationalInsight
      ? [
          "## Operational insight from the recording",
          evidence.operationalInsight,
          "",
        ]
      : []),
    ...(evidence?.recommendedImprovement
      ? [
          "## Original Gemini suggestion · unapproved",
          evidence.recommendedImprovement,
          "",
        ]
      : []),
    ...(matchesInvoiceContext() ? ["## Allowed in this proposal · human review only",reviewBoundary,""] : []),
    "## Operator interpretation",
    "Status — " + interpretationStatus,
    "",
    interpretation,
    "",
    "## Approved supplier policy",
    "Synthetic supplier policy, version 2, §4.2 (supplied synthetic policy).",
    "",
    approved,
    "",
    "Duplicate, unit-price, supplier-verification and payment-approval controls remain in force. Standard suppliers retain the full-order requirement.",
  ];
  return (
    !matchesInvoiceContext()
      ? a.slice(0, a.indexOf("## Approved supplier policy"))
      : a
  ).join("\n");
}
function planMarkdown() {
  if (!data || pending || ineligibleRecording || revisionFailed) return "";
  const r = data.receipt,
    example = r.cases.find((c) => c.status === "eligible") || r.cases[0];
  const text = [
    "# Draft improvement plan — not deployed",
    "",
    "Update the partial-delivery review rule.",
    "",
    "Proposal version " + data.version + " · " + modeLabel(data.mode),
    "",
    "Queue: "+(data.queueSource ? data.queueSource.name+" ("+data.queueSource.count+" uploaded rows)" : "Built-in synthetic queue"),
    "",
    "## Pilot scope",
    pilotName(r),
    "",
    data.message,
    "",
    "## Potential impact",
    r.affectedCount +
      " affected invoice" +
      (r.affectedCount === 1 ? "" : "s") +
      " · " +
      curr(r.totalMinor) +
      " invoice value. These are invoice amounts considered for review and do not represent savings.",
    "",
    ...r.cases.map(
      (c) =>
        "- " +
        c.id +
        " · " +
        c.supplier +
        " · " +
        curr(c.amountMinor) +
        " · " +
        labelStatus(c) +
        " — " +
        c.reason,
    ),
    "",
    "## Assumptions",
    r.affectedCount +
      " affected × 5 synthetic minutes per invoice = " +
      r.minutes +
      " estimated minutes. No measured saving. One entity, one order line per invoice, exact unit price; no tax, freight, returns or FX.",
    "",
    "## Human feedback history",
    ...(feedbackLog.length
      ? feedbackLog.map(
          (h) =>
            "- v" +
            h.version +
            " · " +
            h.type +
            " — " +
            h.text +
            (h.response ? " → " + h.response : ""),
        )
      : ["No operator feedback recorded."]),
    "",
    "## Implementation plan",
    implementationFor(r).title,
    "",
    implementationFor(r).step,
    "",
    "Limit the implementation pilot to " +
      r.scopeLabel.replace(/ pilot$/, "") +
      ". Preserve all existing controls. An implementer should validate case outcomes with the process owner before enabling any change.",
    "",
    "Acceptance example — " +
      example.id +
      " (" +
      example.supplier +
      "): expected " +
      labelStatus(example) +
      ". " +
      example.reason,
    "",
    "---",
    "",
    sopMarkdown(),
  ].join("\n");
  return text;
}
function exportPlan() {
  const text = planMarkdown();
  if (text) download("Method-improvement-plan-v" + data.version + ".md", text);
}
// Only render the handful of Markdown constructs our handoff generator emits.
// Every word, including user and model input, is inserted as text.
function renderHandoff(parent, markdown) {
  let list;
  for (const line of markdown.split("\n")) {
    if (!line.trim()) {
      list = null;
      continue;
    }
    if (line === "---") {
      parent.append(el("hr"));
      list = null;
      continue;
    }
    if (line.startsWith("## ")) {
      piece(parent, "h3", line.slice(3));
      list = null;
      continue;
    }
    if (line.startsWith("# ")) {
      piece(parent, "h3", line.slice(2), "document-banner");
      list = null;
      continue;
    }
    if (line.trimStart().startsWith("- ")) {
      if (!list) {
        list = el("ul", "document-list");
        parent.append(list);
      }
      const item = piece(list, "li", line.trimStart().slice(2));
      if (line.startsWith("  ")) item.className = "document-nested";
      continue;
    }
    list = null;
    piece(parent, "p", line);
  }
}
$("preview-handoff").onclick = () => {
  if ($("save").disabled) return;
  const isSop = customEvidence && ineligibleRecording;
  const text = isSop ? sopMarkdown() : planMarkdown();
  if (!text) return;
  const filename = isSop
    ? "Method-draft-SOP.md"
    : "Method-improvement-plan-v" + data.version + ".md";
  dlg(
    isSop ? "Your working method" : "Improvement plan · v" + data.version,
    "Handoff preview",
    (p) => renderHandoff(p, text),
    [
      {
        label: isSop ? "Download draft SOP" : "Download improvement plan",
        primary: true,
        fn: () => download(filename, text),
      },
      { label: "Back to review", fn: () => $("detail").close() },
    ],
  );
  $("detail").classList.add("handoff-dialog"); syncJourney();
  $("dialog-body").scrollTop = 0;
};
function download(name, txt) {
  const url = URL.createObjectURL(
    new Blob([txt + "\n"], { type: "text/markdown;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Downloaded " + name);
}
$("save").onclick = () => {
  if (customEvidence && ineligibleRecording && metaObservations().length)
    download("Method-draft-SOP.md", sopMarkdown());
  else exportPlan();
};
async function reset(keepQueue=false) {
  if(keepQueue!==true){queueGeneration++;importedQueue=null;queueValid=true;$("queue-file").value="";$("queue-status").textContent=queueDefault;$("clear-queue").hidden=true}
  generation++; activeAbort?.abort(); resetting=true;
  if ($("detail").open) $("detail").close();
  clearSession(); sourcePicked=false; reviewOpened=false; resumedUpload=false; customEvidence=false;
  ineligibleRecording=false; revisionFailed=false; pending=false; history=[]; feedbackLog=[]; stepEdits={}; data=null;
  $("feedback").value=""; $("return-notice").hidden=true; $("reason-details").open=false;
  evidence=baseEvidence; interpretation=baseEvidence?.interpretation || broadInterpretation; interpretationStatus="Inferred · please confirm";
  await recorderMount?.reset?.(); resetting=false; announce(""); setStage("capture",false); draw(); toast("Ready for a new recording.");
}
$("reset").onclick = () => {
  if (!sourcePicked && !customEvidence) {
    reset();
    return;
  }
  dlg(
    "Reset this workspace?",
    "Demo controls",
    (p) =>
      piece(
        p,
        "p",
        "Starting over clears this recording and its draft from the workspace. Download anything you want to keep first.",
      ),
    [
      { label: "Reset workspace", primary: true, fn: reset },
      { label: "Keep reviewing", fn: () => $("detail").close() },
    ],
  );
};
async function evidenceChanged(next) {
  if (!booted || resetting) return;
  if (next && baseEvidence && next.media_sha256===baseEvidence.media_sha256 && next.source===baseEvidence.source) {
    if (!customEvidence) return;
    selectSample(); return;
  }
  generation++; activeAbort?.abort(); if ($("detail").open) $("detail").close();
  clearSession(); data=null; pending=false; revisionFailed=false; renderErrors=""; history=[]; feedbackLog=[]; stepEdits={};
  customEvidence=true; resumedUpload=false; sourcePicked=Boolean(next); reviewOpened=false;
  evidence=next; ineligibleRecording=true; interpretation=next?.interpretation||""; interpretationStatus="Inferred · please confirm";
  $("feedback").value=""; $("return-notice").hidden=true; announce("");
  setStage(next?"method":"capture",true); if(!next) document.querySelector(".capture-new").open=true; draw();
  if(next?.applicableToDemo===true && safe(next.recordingProof)) await initialize(savedMode,true);
}
let stage="capture", sourcePicked=false, reviewOpened=false, resumedUpload=false, resetting=false;
const SESSION_KEY="method.work.session.v1";
function clearSession(){try{sessionStorage.removeItem(SESSION_KEY)}catch{}}
function rememberSession(id){try{sessionStorage.setItem(SESSION_KEY,id)}catch{}}
function readSession(){try{return sessionStorage.getItem(SESSION_KEY)}catch{return null}}
function syncJourney(){
  $("nav-method").disabled=!sourcePicked;
  $("nav-review").disabled=!sourcePicked || !reviewOpened;
  $("nav-handoff").disabled=!sourcePicked || !reviewOpened || $("preview-handoff").disabled;
  $("continue-capture").hidden=!sourcePicked;
  $("to-review").disabled=!sourcePicked;
  $("opportunity-note").hidden=!sourcePicked || !data?.receipt;
  $("opportunity-copy").textContent=data?.receipt ? "Potential improvement found · "+data.receipt.affectedCount+" pending "+(data.receipt.affectedCount===1?"invoice qualifies":"invoices qualify")+" for review." : "";
  $("preview-handoff").firstChild.textContent=ineligibleRecording?"Review procedure ":"Review handoff ";
  $("unavailable-video").hidden=!resumedUpload;
  $("use-example").disabled=!booted || !baseEvidence || !queueValid;
  const active=$("detail").open && $("detail").classList.contains("handoff-dialog")?"handoff":stage;
  for(const n of ["capture","method","review","handoff"]){const btn=$("nav-"+n); if(n===active)btn.setAttribute("aria-current","step");else btn.removeAttribute("aria-current")}
}
function setStage(next, push=true, focus=true){
  if(!["capture","method","review"].includes(next))next="capture";
  if(next!=="capture"&&!sourcePicked)next="capture";
  if(next==="review"&&!reviewOpened)next="method";
  stage=next; document.body.dataset.stage=stage;
  document.body.dataset.custom=String(customEvidence && !resumedUpload);
  for(const id of ["capture","method","review"])$(id+"-stage").hidden=id!==stage;
  const recorder=$("recording-panel"),slot=$(stage==="method"&&!resumedUpload?"method-slot":"capture-slot");
  if(recorder.parentNode!==slot) slot.append(recorder);
  if(stage!=="method")recorder.querySelector("video")?.pause();
  const marker={methodStage:stage,methodSource:sourcePicked||customEvidence?(customEvidence?"upload":"demo"):null};
  if(push && window.history.state?.methodStage!==stage)window.history.pushState(marker,"",location.pathname+location.search);
  else window.history.replaceState(marker,"",location.pathname+location.search);
  syncJourney();
  if(focus){window.scrollTo(0,0);$(stage==="capture"?"capture-title":stage==="method"?"evidence-title":"proposal-title").focus({preventScroll:true})}
}
async function selectSample(){
  if(!baseEvidence)return;
  if(customEvidence){generation++;activeAbort?.abort();pending=false;resetting=true;await recorderMount?.reset?.();resetting=false;clearSession();data=null;history=[];feedbackLog=[];stepEdits={};reviewOpened=false}
  if(!sourcePicked||customEvidence){evidence=baseEvidence;interpretation=baseEvidence.interpretation||broadInterpretation;interpretationStatus="Inferred · please confirm"}
  customEvidence=false;resumedUpload=false;sourcePicked=true;ineligibleRecording=false;$("return-notice").hidden=true;draw();setStage("method");
  if(!data&&!pending) await initialize(savedMode,true);
}
async function openReview(){
  if(!sourcePicked)return;
  reviewOpened=true;setStage("review");
  if(data||pending)return;
  if(customEvidence && (evidence?.applicableToDemo!==true || (!resumedUpload && !safe(evidence?.recordingProof)))){
    ineligibleRecording=true;draw();announce(evidence?.applicableToDemo===true?"Analyze the clip again to verify it before calculating invoice impact.":"This recording has its own procedure. No invoice impact was calculated.");return;
  }
  await initialize(savedMode,true);
}
let importedQueue=null,queueValid=true,queueGeneration=0;
const queueDefault=$("queue-status").textContent;
async function replaceQueue(file){
 const tok=++queueGeneration;queueValid=false;importedQueue=null;
 if(sourcePicked||customEvidence||data||pending)await reset(true);
 if(tok!==queueGeneration)return;
 $("clear-queue").hidden=!file;syncJourney();
 if(!file){queueValid=true;$("queue-status").textContent=queueDefault;syncJourney();return}
 $("queue-status").textContent="Reading invoice rows…";
 try{const {readQueue}=await import("/queue-xlsx.js"), q=await readQueue(file);
 const valid=await post("/api/validate-queue",{queue:q});if(tok!==queueGeneration)return;
 importedQueue=q;queueValid=true;$("queue-status").textContent=valid.name+" · "+valid.count+" rows ready to test";}
 catch(e){if(tok!==queueGeneration)return;$("queue-status").textContent="Queue could not be loaded. "+e.message}
 syncJourney();
}
$("queue-file").onchange=e=>replaceQueue(e.target.files[0]);
$("clear-queue").onclick=()=>{$("queue-file").value="";replaceQueue(null)};
let walkToken=0;
const walkthrough=$("walk-dialog"), walkVideo=$("walk-video");
$("use-example").onclick=()=>{if(!queueValid||!booted)return;walkToken++;$("walk-status").textContent="Watch the receipt check, then open the saved Gemini observations.";$("walk-steps").disabled=false;walkthrough.showModal();walkVideo.currentTime=0;walkVideo.play().catch(()=>{});};
$("walk-close").onclick=()=>walkthrough.close();
walkthrough.addEventListener("close",()=>{walkVideo.pause();walkToken++});
async function showWalkSteps(){
 if(!walkthrough.open||$("walk-steps").disabled)return;
 const token=walkToken;walkVideo.pause();$("walk-steps").disabled=true;
 $("walk-status").textContent="Loading saved Gemini observations and matching recording timestamps…";
 try{const [r]=await Promise.all([fetch("/recording-demo.json",{cache:"no-store"}),new Promise(r=>setTimeout(r,850))]);
 if(!r.ok)throw Error("Saved observations are unavailable.");const result=await r.json();
 if(!Array.isArray(result.observations)||!result.observations.length)throw Error("No saved observations were found.");
 if(token!==walkToken||!walkthrough.open)return;baseEvidence=result;walkthrough.close();await selectSample();}
 catch(e){if(token!==walkToken)return;$("walk-status").textContent=e.message;$("walk-steps").disabled=false}
}
$("walk-steps").onclick=showWalkSteps;walkVideo.onended=showWalkSteps; $("to-review").onclick=openReview;
$("continue-capture").onclick=()=>setStage("method"); $("nav-handoff").onclick=()=>$("preview-handoff").click();
for(const id of ["capture","method","review"])$("nav-"+id).onclick=()=>setStage(id);
window.addEventListener("popstate",e=>{if($("detail").open)$("detail").close();setStage(e.state?.methodStage||"capture",false)});
$("detail").addEventListener("close",syncJourney);
function returned(note){$("return-notice").textContent=note;$("return-notice").hidden=false}
async function restoreSession(id,marker){
  const a=await post("/api/resume",{sessionId:id});
  if(!responseValid(a.current)||a.current.sessionId!==id)throw Error("The previous proposal could not be verified.");
  data=a.current;history=Array.isArray(a.history)?a.history.filter(v=>responseValid(v)&&v.sessionId===id):[];
  customEvidence=a.evidenceSource==="upload";resumedUpload=customEvidence;sourcePicked=true;reviewOpened=true;ineligibleRecording=false;
  evidence=customEvidence?a.evidence:baseEvidence;
  if(!evidence)throw Error("The original recording evidence was unavailable.");
  interpretation=a.interpretation?.text||evidence?.interpretation||broadInterpretation;interpretationStatus=a.interpretation?.status||"Inferred · please confirm";
  stepEdits=Object.fromEntries((a.corrections||[]).map(c=>[c.observationId,c.correctedAction]));
  feedbackLog=(a.turns||[]).map(t=>({version:t.revision,text:t.operator_feedback,response:t.response,type:t.kind==="proposal"?"Pilot feedback":t.kind}));
  savedMode=data.mode==="fixture-preview"||data.revisionMode==="fixture-preview"?"fixture-preview":null;
  draw();setStage(marker?.methodStage||"review",false,false);
  if(a.busy){returned("A previous request is still finishing. Refresh to load its result.");pending=true;updateControls()}
  else if(data.queueSource){$("queue-status").textContent="Restored queue: "+data.queueSource.name+" · "+data.queueSource.count+" rows. Re-select a workbook to replace it.";$("clear-queue").hidden=false;returned("Restored your invoice review and its uploaded queue.");}
  else returned(customEvidence?"Restored your verified review. Uploaded video playback requires selecting the original file again.":"Restored your invoice review.");
}
async function start() {
  draw();
  announce("Loading the recording and queue…");
  try {
    const r = await fetch("/recording-demo.json", { cache: "no-cache" });
    if (r.ok) baseEvidence = await r.json();
  } catch {}
  evidence = baseEvidence;
  interpretation = baseEvidence?.interpretation || broadInterpretation;
  drawEvidence();
  try {
    const { mountRecording } = await import("/recording.js");
    recorderMount = await mountRecording($("recording-panel"), {
      onAnalysis: evidenceChanged,
    });
  } catch {
    const panel = $("recording-panel");
    if (!panel.childNodes.length)
      panel.append(
        el("div", "recording-placeholder", "Recording player unavailable."),
      );
  }
  booted = true;
  savedMode=new URLSearchParams(location.search).get("mode")==="fixture"?"fixture-preview":null;
  announce("");
  const marker=window.history.state, id=readSession();
  if(id){try{await restoreSession(id,marker);return}catch(e){clearSession();data=null;sourcePicked=false;customEvidence=false;resumedUpload=false;returned(e.status===410?"The previous review expired. Choose a recording to start again.":"The previous review could not be restored. Choose a recording to start again.")}}
  else if(marker?.methodSource==="demo"&&baseEvidence){sourcePicked=true;setStage(marker.methodStage==="capture"?"capture":"method",false,false);draw();return}
  else if(marker?.methodSource==="upload")returned("Select the original video again. Unsubmitted uploads do not survive a page refresh.");
  setStage("capture",false,false);draw();
}
start();
