// The Soi page: a contract on a light table.
//
// One object, App.page, owns the case and draws it. The page's own controls and the
// agents' actions (site-actions.js) call the same operations on App.page.case.
// All text from a contract, a desk or an agency goes into the page as text nodes only.
import { Case, DESK_KEYS } from "./case.js";
import { RAISE, Money } from "./checks.js";
import { Redactor } from "./redact.js";
import { SAMPLES, FX, sampleById } from "./samples.js";
import { M, fmt, glue, LANGS } from "./messages.js";
import { CONFIG } from "./config.js";
import { PREVIEW } from "./preview.js";
import { FACTS, PHOTOS } from "./facts.js";
import { Pages } from "./pages.js";

const HOLD_MS = 600;
const STEPS = ["read", "sending", "receiving", "agency"];

/** Build an element. Children are nodes or strings; strings become text nodes. */
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "hidden" || key === "open" || key === "disabled") node[key] = Boolean(value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export class Page {
  constructor() {
    this.lang = Page.firstLang();
    this.level = Page.firstLevel();
    this.case = new Case({
      storage: Page.tabStorage(),
      fx: FX,
      deskSources: CONFIG.desks,
      fetchImpl: (url, init) => fetch(url, init),
    });
    this.engine = null;
    this.ready = new Promise((resolve) => { this.markReady = resolve; });
    this.running = false;
    this.finishedAt = null;
    this.steps = Object.fromEntries([...STEPS, "negotiate"].map((step) => [step, { ui: "idle", sent: "", says: "", blocked: null, card: null }]));
    this.showOriginal = false;
    this.route = { kind: "model", reason: "" };
    if (!this.case.restore()) this.loadSample(SAMPLES[0].id, { silent: true });
    // The room is dark until the lamp has been held; a restored case with terms was already lit.
    this.setRoom(this.case.terms ? "lit" : "dark");
    this.case.onChange((what) => this.onCaseChange(what));
  }

  static firstLang() {
    try {
      const saved = sessionStorage.getItem("soi.lang");
      if (LANGS.includes(saved)) return saved;
    } catch { /* storage blocked */ }
    return (navigator.language || "en").toLowerCase().startsWith("vi") ? "vi" : "en";
  }

  /** How "What this cannot tell you" is worded: plain words unless the visitor asked for the technical account. */
  static firstLevel() {
    try { return sessionStorage.getItem("soi.level") === "tech" ? "tech" : "plain"; } catch { return "plain"; }
  }

  static tabStorage() {
    try { return window.sessionStorage; } catch { return null; }
  }

  setRoom(state) {
    document.documentElement.dataset.room = state;
  }

  t(key, params) {
    return fmt(M[this.lang][key] ?? key, params);
  }

  /** The model the visitor's own setup uses. callerModel() is the network file's model, not theirs. */
  modelName() {
    return this.engine?.modelOverride || this.engine?.callerModel?.() || "";
  }

  /** "scripted" while the keyless demo router answers; "model" once the visitor's own model does. */
  readerKind() {
    const llm = this.engine?.top?.llm;
    if (llm && !llm.publisherFunded) return "model";
    // The site's default router: a real model behind the reader proxy, unless it just fell back.
    if (CONFIG.readerRouter !== CONFIG.scriptedRouter && this.route.kind === "model") return "funded";
    return "scripted";
  }

  /** Told by the router wrapper which one answered the last model call. */
  noteRoute(kind, reason = "") {
    if (this.route.kind === kind && this.route.reason === reason) return;
    this.route = { kind, reason };
    this.renderLamp();
  }

  // --- numbers as people read them ----------------------------------------------------

  money(amount, currency) {
    const n = new Intl.NumberFormat(this.lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: currency === "USD" ? 2 : 0 }).format(amount);
    const unit = { JPY: this.lang === "vi" ? "yên" : "yen", USD: "USD", VND: this.lang === "vi" ? "đồng" : "VND" }[currency] || currency;
    return `${n} ${unit}`;
  }

  time(date) {
    return new Intl.DateTimeFormat(this.lang === "vi" ? "vi-VN" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(date);
  }

  // --- loading contracts --------------------------------------------------------------

  loadSample(id, { silent = false } = {}) {
    const sample = sampleById(id);
    if (!sample) return { ok: false, reason: "There is no such sample." };
    this.resetRun();
    const result = this.case.load({ kind: "sample", sampleId: sample.id, title: sample.title.vi, lang: sample.lang, names: sample.names, clauses: sample.clauses });
    if (!silent) this.render();
    return result;
  }

  loadPasted(text, worker, agency) {
    const names = [];
    if (worker && worker.trim()) names.push({ value: worker.trim(), tag: "WORKER" });
    if (agency && agency.trim()) names.push({ value: agency.trim(), tag: "AGENCY" });
    this.resetRun();
    const result = this.case.load({ kind: "pasted", title: "", lang: "vi", names, clauses: Case.split(text) });
    this.render();
    return result;
  }

  resetRun() {
    this.finishedAt = null;
    for (const step of [...STEPS, "negotiate"]) this.steps[step] = { ui: "idle", sent: "", says: "", blocked: null, card: null };
  }

  /** The agency step applies only when the contract's agency is the one whose site Soi knows. */
  agencyKnown() {
    return this.case.source.sampleId === "offer-with-problems";
  }

  onCaseChange(what) {
    if (what === "erased") { this.setRoom("dark"); this.resetRun(); this.engine?.consent?.clear(); this.engine?.resetHistory?.(); this.setStatus(this.t("status_erased")); }
    if (what === "agency") this.fresh = "agency";
    if (what === "desk") {
      const counts = Object.fromEntries(DESK_KEYS.map((key) => [key, this.case.desks[key].findings.length]));
      this.fresh = DESK_KEYS.find((key) => counts[key] !== (this.seenCounts?.[key] ?? 0)) || null;
      this.seenCounts = counts;
    }
    this.render();
    // The button that opened the erase dialog is gone, so give the keyboard a place to land.
    if (what === "erased") document.querySelector("#sheet .empty h2")?.focus();
    if (what === "desk" || what === "agency") this.sweep();
    // Notes that just arrived are marked for one render, so only they get the stamp.
    this.fresh = null;
  }

  // --- the run: one step per turn, each with its own consent ---------------------------

  attach(engine, trace) {
    this.engine = engine;
    this.trace = trace;
    engine.onConsent = (info) => this.askConsent(info);
    this.defaultReview = engine.onActionConfirm;
    engine.onActionConfirm = (items) => this.review(items);
    this.markReady();
    this.render();
  }

  stepMessage(step) {
    const terms = this.case.terms || {};
    const program = { titp: "technical intern training", ssw: "specified skilled worker" }[terms.program] || "work-abroad";
    const months = terms.contract_months ? `${terms.contract_months} months` : "unstated length";
    const reply = this.lang === "vi" ? "Reply in Vietnamese." : "Reply in English.";
    if (step === "negotiate") {
      return `Step: negotiate\nSend the agency this proposal unchanged, then record its POSITIONS line on the page.\nRequest: "${this.case.negotiation.line}"\n${reply}`;
    }
    if (step === "read") {
      return `Step: read\nAsk term_reader to read the contract on the page and record its terms. Then pass on, in one or two sentences, what term_reader says the contract does not state.\n${reply}`;
    }
    const request = {
      sending: `Rules on service fee, brokerage fee, deposit, contract content and where to ask, for a ${program} contract of ${months}, Vietnam to Japan.`,
      receiving: `Rules on penalty, passport, private life, savings, wage deduction, working hours, overtime, where to ask and program change, for a ${program} worker in Japan.`,
      agency: `What does a worker pay in total for your ${terms.contract_months || 36}-month technical intern program in Japan? Do you ask for a deposit? Who keeps the passport?`,
    }[step];
    const what = step === "agency"
      ? "Ask the agency's own assistant, then record what it said on the page."
      : `Ask the ${step}-side rules desk, then record the rule ids it gives on the page.`;
    return `Step: ${step}\n${what}\nRequest: "${request}"\n${reply}`;
  }

  async run() {
    if (this.running) return;
    if (!this.case.clauses.length) { this.setStatus(this.t("lamp_empty")); return; }
    this.running = true;
    this.setRoom("lit");
    this.resetRun();
    for (const key of ["sending", "receiving", "agency"]) this.case.forget(key);
    this.case.negotiation = null;
    this.render();
    await this.ready;
    try {
      for (const step of STEPS) {
        if (step !== "read" && !this.case.terms) break;
        if (step === "agency" && !this.agencyKnown()) { this.steps.agency.ui = "skipped"; continue; }
        this.steps[step].ui = "working";
        this.setStatus(this.t(step === "read" ? "status_read" : "status_ask", { label: this.stepLabel(step) }));
        this.renderAsked();
        this.steps[step].says = await this.turn(this.stepMessage(step), step);
        this.steps[step].ui = "done";
        this.render();
      }
      this.finishedAt = new Date();
      this.setStatus(this.t("status_done", { time: this.time(this.finishedAt) }));
    } catch (error) {
      this.setStatus(this.t("status_stopped", { reason: String(error?.message || error) }));
      for (const step of STEPS) if (this.steps[step].ui === "working") this.steps[step].ui = "failed";
    } finally {
      this.running = false;
      this.render();
      if (this.finishedAt) document.querySelector("#slip-title")?.focus({ preventScroll: true });
    }
  }

  /** Run one turn of the agent network and return the front agent's answer. */
  async turn(message, step) {
    let text = "";
    const stream = this.engine.streamTurn(message, {});
    for await (const event of stream) {
      if (event.type === "agent.output.delta" && event.visibility === "user") {
        text += event.delta;
        this.steps[step].says = text;
        this.renderSays(step);
      } else if (event.type === "turn.completed") {
        text = event.result?.text || text;
      }
    }
    return text.trim();
  }

  // --- consent: the exact request, before any contact ----------------------------------

  siteByHost(host) {
    return Object.entries(CONFIG.desks).find(([, site]) => site.host === host)?.[0] || null;
  }

  askConsent(info) {
    const key = this.siteByHost(info.peerOrigin);
    const step = key && this.steps[key] ? key : null;
    const leak = Redactor.leak(info.requestText || "", this.case.names);
    if (leak) {
      // Fail closed: a request that still carries something private is never shown as sendable.
      if (step) { this.steps[step].blocked = leak; this.steps[step].sent = ""; }
      this.case.noteConsent(info.peerOrigin, "decline");
      return Promise.resolve("decline");
    }
    return new Promise((resolve) => {
      const answer = (decision) => {
        if (step) { this.steps[step].card = null; this.steps[step].sent = decision === "decline" ? "" : info.requestText; }
        this.extraCard = null;
        this.case.noteConsent(info.peerOrigin, decision);
        if (decision !== "decline") this.setStatus(this.t("status_ask", { label: info.peerLabel }));
        resolve(decision);
      };
      const card = { info, answer };
      if (step) this.steps[step].card = card; else this.extraCard = card;
      this.setStatus(this.t("status_wait", { label: info.peerLabel }));
      this.renderAsked();
      const title = document.querySelector(".ask-card h3");
      if (this.steps.negotiate.ui === "working") title?.scrollIntoView({ block: "center" });
      // Bring the whole card, buttons included, into view inside the column, then focus it.
      document.querySelector(".ask-card")?.scrollIntoView({ block: "nearest" });
      title?.focus({ preventScroll: true });
    });
  }

  /**
   * A partner's bridge did not answer inside this page in time. The runtime can reach it
   * in the partner's own window instead, but only from the visitor's click. Show that
   * choice where the visitor is looking; skipping it fails closed.
   */
  askWindow({ url, origin, brand, signal }) {
    const host = new URL(origin).host;
    const key = this.siteByHost(host);
    const step = key && this.steps[key] ? key : null;
    return new Promise((resolve, reject) => {
      const card = { label: step ? CONFIG.desks[step].label : brand || host, host, blocked: false };
      const clear = () => {
        if (step) this.steps[step].windowCard = null; else this.extraWindow = null;
        this.renderAsked();
      };
      card.skip = () => { signal?.removeEventListener("abort", card.skip); clear(); reject(new Error("Action window cancelled; action not started.")); };
      card.open = () => {
        const popup = window.open(url, "_blank", "popup,width=700,height=650");
        if (!popup) { card.blocked = true; this.renderAsked(); return; }
        signal?.removeEventListener("abort", card.skip);
        clear();
        this.setStatus(this.t("status_ask", { label: card.label }));
        resolve(popup);
      };
      signal?.addEventListener("abort", card.skip, { once: true });
      if (step) this.steps[step].windowCard = card; else this.extraWindow = card;
      this.setStatus(this.t("status_window", { label: card.label }));
      this.renderAsked();
      document.querySelector(".window-card h3")?.focus();
    });
  }

  windowCard(card) {
    return h("div", { class: "ask-card window-card", role: "group", "aria-labelledby": "window-title" },
      h("h3", { id: "window-title", tabindex: "-1", text: this.t("win_title", { label: card.label }) }),
      h("p", { text: this.t("win_text") }),
      card.blocked ? h("p", { class: "field-error", role: "alert", text: this.t("win_blocked") }) : null,
      h("div", { class: "ask-actions" },
        h("button", { class: "btn btn-primary", type: "button", text: this.t("win_open"), onclick: card.open }),
        h("button", { class: "btn", type: "button", text: this.t("win_skip"), onclick: card.skip })),
    );
  }

  /** Ask one party again, in a turn of its own, after it was skipped, declined or unreachable. */
  async retry(step) {
    if (this.running || !this.case.terms) return;
    this.running = true;
    this.steps[step] = { ui: "working", sent: "", says: "", blocked: null, card: null };
    this.case.forget(step);
    this.render();
    this.setStatus(this.t("status_ask", { label: this.stepLabel(step) }));
    try {
      this.steps[step].says = await this.turn(this.stepMessage(step), step);
      this.steps[step].ui = "done";
      this.finishedAt = new Date();
      this.setStatus(this.t("status_done", { time: this.time(this.finishedAt) }));
    } catch (error) {
      this.steps[step].ui = "failed";
      this.setStatus(this.t("status_stopped", { reason: String(error?.message || error) }));
    } finally {
      this.running = false;
      this.render();
    }
  }

  // --- confirmation before anything that cannot be undone ------------------------------

  async review(items) {
    const own = items.length === 1 && items[0].origin === location.origin && items[0].action === "erase_case";
    if (!own) return this.defaultReview(items);
    const check = this.case.checkErase();
    if (!check.ok) throw new Error(check.reason);
    return this.openEraseDialog(check, items[0]);
  }

  openEraseDialog(check, item) {
    return new Promise((resolve) => {
      const title = h("h2", { id: "erase-title", tabindex: "-1", text: this.t("erase_title") });
      const dialog = h("dialog", { class: "confirm", "aria-labelledby": "erase-title" },
        title,
        h("p", { text: this.t("erase_sentence") }),
        h("dl", {},
          h("dt", { text: this.t("erase_clauses") }), h("dd", { text: String(check.clauses) }),
          h("dt", { text: this.t("erase_findings") }), h("dd", { text: String(check.findings) })),
        h("details", {}, h("summary", { text: this.t("tech") }),
          h("pre", { text: item ? `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}` : "erase_case (irreversible)" })),
        h("div", { class: "confirm-actions" },
          h("button", { class: "btn btn-danger", text: this.t("erase_confirm"), onclick: () => dialog.close("confirm") }),
          h("button", { class: "btn", text: this.t("erase_decline"), onclick: () => dialog.close("decline") })),
      );
      dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "confirm"); });
      document.body.append(dialog);
      dialog.showModal();
      title.focus();
    });
  }

  /** The page's own Erase button: the same check, dialog and operation as the agent's action. */
  async eraseFromButton() {
    const check = this.case.checkErase();
    if (!check.ok) return;
    if (await this.openEraseDialog(check, null)) this.case.erase();
  }

  // --- drawing ------------------------------------------------------------------------

  setStatus(text) {
    this.status = text;
    const node = document.querySelector("#lamp-status");
    if (node) node.textContent = text;
  }

  stepLabel(step) {
    return this.t(`step_${step}`);
  }

  render() {
    document.documentElement.lang = this.lang;
    this.renderChrome();
    this.renderLamp();
    this.renderAsked();
    this.renderSheet();
    this.renderSlip();
    this.renderPreview();
    this.renderStories();
  }

  renderChrome() {
    const set = (selector, text) => { const node = document.querySelector(selector); if (node) node.textContent = text; };
    set("#proof-wide", this.t("proof_wide"));
    set("#proof-narrow", this.t("proof_narrow"));
    set("#proof-link", this.t("proof_link"));
    set("#brand-sub", this.t("brand_sub"));
    set("#question", this.t("question"));
    set("#lead", this.t("lead"));
    set("#model-button", this.t("model_button"));
    set("#asked-heading", this.t("asked_heading"));
    set("#limits-title", this.t("limits_title"));
    set("#privacy-title", this.t("privacy_title"));
    set("#console-title", this.t("console_title"));
    set("#console-note", this.t("console_note"));
    set("#footer-text", this.t("footer"));
    set("#trust-tags", this.t("trust_tags"));
    set("#trust-numbers", this.t("trust_numbers"));
    set("#trust-erase", this.t("trust_erase"));
    set("#trust-source", this.t("trust_source"));
    set("#level-label", this.t("level_label"));
    document.querySelector("#trust")?.setAttribute("aria-label", this.t("trust_label"));
    for (const button of document.querySelectorAll("[data-level]")) {
      button.textContent = this.t(`level_${button.dataset.level}`);
      button.setAttribute("aria-pressed", String(button.dataset.level === this.level));
    }
    document.querySelector("#table")?.setAttribute("aria-label", this.t("table_label"));
    const list = (selector, items) => {
      const node = document.querySelector(selector);
      if (node) node.replaceChildren(...items.map((item) => h("li", { text: glue(item) })));
    };
    const plain = this.level === "plain";
    list("#limits-list", M[this.lang][plain ? "limits_plain" : "limits"]);
    list("#privacy-list", M[this.lang][plain ? "privacy_plain" : "privacy"]);
    for (const button of document.querySelectorAll("[data-lang]")) {
      button.setAttribute("aria-pressed", String(button.dataset.lang === this.lang));
    }
    const choose = document.querySelector("#choose");
    if (choose) {
      choose.setAttribute("aria-label", this.t("choose_label"));
      choose.replaceChildren(
        ...SAMPLES.map((sample) => h("button", {
          class: "chip", type: "button", "aria-pressed": String(this.case.source.sampleId === sample.id),
          text: sample.label[this.lang], disabled: this.running, onclick: () => this.loadSample(sample.id),
        })),
        h("button", {
          class: "chip", type: "button", "aria-pressed": String(this.case.source.kind === "pasted"),
          text: this.t("paste_chip"), disabled: this.running, onclick: () => this.openPaste(),
        }),
      );
    }
  }

  renderLamp() {
    const lamp = document.querySelector("#lamp");
    if (!lamp) return;
    const label = this.running ? this.t("lamp_running") : this.finishedAt ? this.t("lamp_again") : this.t("lamp_idle");
    lamp.querySelector(".lamp-label").textContent = label;
    lamp.setAttribute("aria-busy", String(this.running));
    lamp.dataset.phase = this.running ? "running" : this.finishedAt ? "done" : "idle";
    lamp.setAttribute("aria-disabled", String(this.running || !this.case.clauses.length));
    if (!this.status) this.setStatus(this.t("status_idle"));
    const reader = document.querySelector("#reader-line");
    if (reader) {
      const kind = this.readerKind();
      const llm = this.engine?.top?.llm;
      // replaceChildren() writes a null as the text "null": leave the button out instead.
      reader.replaceChildren(...[
        kind === "funded" ? this.t("reader_funded")
          : kind === "scripted" ? (this.route.kind === "scripted" && this.route.reason ? this.t("reader_fallback", { why: this.route.reason }) : this.t("reader_scripted"))
            : this.t("reader_model", { model: this.modelName() || "your model", host: Page.hostOf(llm?.baseUrl) }),
        kind !== "model" ? " " : null,
        kind !== "model" ? h("button", { class: "linklike", type: "button", text: this.t("reader_switch"), onclick: () => this.openConsole() }) : null,
      ].filter((part) => part !== null));
    }
  }

  static hostOf(url) {
    try { return new URL(url).host; } catch { return String(url || ""); }
  }

  openConsole() {
    const panel = document.querySelector("#console");
    panel.open = true;
    panel.scrollIntoView({ block: "start" });
    document.querySelector("#console-title")?.focus({ preventScroll: true });
  }

  // "Who was asked": one lamp per step, lit only when that party really answered.
  stepView(step) {
    const ui = this.steps[step];
    if (ui.card || ui.windowCard) return { lamp: "waiting", text: this.t("st_waiting") };
    if (ui.blocked) return { lamp: "off", text: this.t("st_blocked", { why: ui.blocked }) };
    if (step === "read") {
      if (this.case.terms) return { lamp: "lit", text: this.t("st_read", { fees: this.case.terms.fees.length, practices: this.case.terms.practices.length }) };
      if (ui.ui === "working") return { lamp: "working", text: this.t("status_read") };
      return { lamp: "unlit", text: ui.ui === "done" || ui.ui === "failed" ? this.t("st_notread") : this.t("st_idle") };
    }
    if (step === "agency") {
      if (ui.ui === "skipped" || (!this.agencyKnown() && ui.ui === "idle" && this.finishedAt)) return { lamp: "off", text: this.t("st_skipped_agency") };
      const agency = this.case.agency;
      if (agency.state === "answered") {
        const differs = agency.comparison.filter((c) => c.verdict === "differs").length;
        return { lamp: "lit", text: differs ? this.t("st_answered", { differs }) : this.t("st_answered_same") };
      }
      if (agency.state === "declined") return { lamp: "off", text: this.t("st_declined") };
      if (ui.ui === "working") return { lamp: "working", text: this.t("st_asking") };
      if (agency.state === "asked") return { lamp: "unlit", text: this.t("st_asked") };
      return { lamp: "unlit", text: this.t("st_idle") };
    }
    const desk = this.case.desks[step];
    if (desk.state === "applied") return { lamp: "lit", text: this.t("st_applied", { rules: desk.cited.length, raise: desk.findings.filter((f) => RAISE.has(f.verdict)).length }) };
    if (desk.state === "nothing") return { lamp: "off", text: this.t("st_nothing") };
    if (desk.state === "declined") return { lamp: "off", text: this.t("st_declined") };
    if (desk.state === "unavailable") return { lamp: "off", text: this.t("st_unavailable") };
    if (ui.ui === "working") return { lamp: "working", text: this.t("st_asking") };
    if (desk.state === "asked") return { lamp: ui.ui === "done" ? "off" : "unlit", text: ui.ui === "done" ? this.t("st_nothing") : this.t("st_asked") };
    return { lamp: "unlit", text: this.t("st_idle") };
  }

  renderAsked() {
    const list = document.querySelector("#asked");
    if (!list) return;
    const items = STEPS.map((step) => {
      const view = this.stepView(step);
      const site = CONFIG.desks[step];
      const ui = this.steps[step];
      const rejected = step !== "read" && step !== "agency" ? this.case.desks[step].rejected.length : 0;
      return h("li", { class: "asked-item", "data-step": step, "data-lamp": view.lamp },
        h("span", { class: `seal seal-${site?.seal || "ring"}`, "aria-hidden": "true" }),
        h("div", { class: "asked-body" },
          h("p", { class: "asked-name", text: this.stepLabel(step) }),
          site ? h("p", { class: "asked-host ledger" }, h("bdi", { text: site.host })) : null,
          h("p", { class: "asked-state", text: view.text }),
          rejected ? h("p", { class: "asked-warn", text: this.t("rejected", { n: rejected }) }) : null,
          ui.sent ? h("p", { class: "asked-sent" }, h("span", { class: "asked-tag", text: this.t("sent_label") }), " ", h("bdi", { class: "ledger", text: ui.sent })) : null,
          h("details", { class: "asked-says", "data-says": step, hidden: !ui.says, open: Boolean(ui.says) && (this.running || view.lamp !== "lit") },
            h("summary", { text: this.t("agent_says") }), h("p", { class: "says-text", text: ui.says })),
          ui.card ? this.consentCard(ui.card) : null,
          ui.windowCard ? this.windowCard(ui.windowCard) : null,
          !this.running && view.lamp === "off" && this.case.terms && step !== "read" && (step !== "agency" || this.agencyKnown())
            ? h("button", { class: "btn btn-small", type: "button", text: this.t("ask_again"), onclick: () => this.retry(step) }) : null,
        ),
      );
    });
    if (this.extraWindow) items.push(h("li", { class: "asked-item", "data-lamp": "waiting" }, h("span", { class: "seal seal-ring", "aria-hidden": "true" }), h("div", { class: "asked-body" }, this.windowCard(this.extraWindow))));
    if (this.extraCard) items.push(h("li", { class: "asked-item", "data-lamp": "waiting" }, h("span", { class: "seal seal-ring", "aria-hidden": "true" }), h("div", { class: "asked-body" }, this.consentCard(this.extraCard))));
    list.replaceChildren(...items);
  }

  renderSays(step) {
    const node = document.querySelector(`[data-says="${step}"]`);
    if (!node) return;
    node.hidden = false;
    node.querySelector(".says-text").textContent = this.steps[step].says;
  }

  consentCard({ info, answer }) {
    return h("div", { class: "ask-card", role: "group", "aria-labelledby": "ask-title" },
      h("h3", { id: "ask-title", tabindex: "-1", text: this.t("ask_title", { label: info.peerLabel }) }),
      h("p", {}, glue(M[this.lang].ask_origin).split("{host}")[0], h("bdi", { class: "ledger", text: info.peerOrigin }), glue(M[this.lang].ask_origin).split("{host}")[1] || ""),
      h("p", { text: this.t("ask_sends") }),
      h("blockquote", { class: "ask-request ledger" }, h("bdi", { text: info.requestText })),
      h("p", { class: "ask-keeps", text: this.t("ask_keeps") }),
      h("div", { class: "ask-actions" },
        h("button", { class: "btn btn-primary", type: "button", text: this.t("ask_allow"), onclick: () => answer("allow") }),
        h("button", { class: "btn", type: "button", text: this.t("ask_decline"), onclick: () => answer("decline") }),
        h("button", { class: "linklike", type: "button", text: this.t("ask_always"), onclick: () => answer("always") })),
    );
  }

  // The sheet: every clause, with what was found beside the clause that states it.
  renderSheet() {
    const sheet = document.querySelector("#sheet");
    if (!sheet) return;
    if (!this.case.clauses.length) {
      sheet.replaceChildren(h("div", { class: "empty" },
        h("span", { class: "seal seal-ring", "aria-hidden": "true" }),
        h("h2", { tabindex: "-1", text: this.t("sheet_empty_title") }),
        h("p", { text: this.t("sheet_empty_text") }),
        h("button", { class: "btn btn-primary", type: "button", text: SAMPLES[0].label[this.lang], onclick: () => this.loadSample(SAMPLES[0].id) })));
      return;
    }
    const sample = this.case.source.sampleId ? sampleById(this.case.source.sampleId) : null;
    const hasEnglish = this.lang === "en" && this.case.clauses.some((c) => c.en);
    const useEnglish = hasEnglish && !this.showOriginal;
    const removed = this.case.clauses.reduce((n, c) => n + Redactor.redact(c.text, this.case.names).removed.reduce((a, r) => a + r.count, 0), 0);
    const head = h("header", { class: "sheet-head" },
      h("h2", { class: "sheet-title", text: sample ? sample.title[this.lang] : "" }),
      sample ? h("p", { class: "sheet-fiction", text: this.t("fictional") }) : null,
      h("p", { class: "sheet-redaction", text: this.t("redaction_note", { n: removed }) }),
      hasEnglish ? h("label", { class: "toggle" },
        h("input", { type: "checkbox", checked: this.showOriginal ? "" : null, onchange: (event) => { this.showOriginal = event.target.checked; this.renderSheet(); } }),
        " ", this.t("show_original")) : null,
    );
    if (hasEnglish) head.querySelector("input").checked = this.showOriginal;
    const groups = this.groups();
    this.freshIndex = 0;
    const wrap = document.querySelector(".sheet-wrap");
    if (wrap) wrap.dataset.lit = String(DESK_KEYS.some((key) => this.case.desks[key].state === "applied"));
    const rows = this.case.clauses.map((clause) => {
      const mine = groups.filter((g) => g.clause === clause.id);
      const agency = this.agencyNotes().filter((n) => n.clause === clause.id);
      const state = mine.some((g) => RAISE.has(g.verdict)) || agency.length ? "raise" : mine.length ? "clear" : "plain";
      const text = useEnglish && clause.en ? clause.en : clause.text;
      return h("section", { class: "clause", id: `clause-${clause.id}`, "data-state": state },
        h("div", { class: "clause-text ledger", lang: useEnglish && clause.en ? "en" : clause.lang },
          h("span", { class: "clause-id", "aria-hidden": "true", text: clause.id }),
          h("p", {}, ...this.marked(text, this.marksFor(clause.id)))),
        h("div", { class: "clause-notes" }, ...mine.map((g) => this.noteFor(g)), ...agency.map((n) => this.agencyNote(n))),
      );
    });
    sheet.replaceChildren(head, ...rows);
  }

  /** Findings grouped so that two rules on the same term of the same clause make one note. */
  groups() {
    const out = new Map();
    for (const finding of this.case.findings()) {
      if (!finding.clause) continue;
      const rule = this.case.desks[finding.desk].rules.find((r) => r.id === finding.rule_id);
      if (!rule) continue;
      const key = `${finding.clause}:${rule.check.term}:${finding.verdict}`;
      if (!out.has(key)) out.set(key, { clause: finding.clause, term: rule.check.term, verdict: finding.verdict, items: [] });
      out.get(key).items.push({ finding, rule });
    }
    return [...out.values()].sort((a, b) => Number(RAISE.has(b.verdict)) - Number(RAISE.has(a.verdict)));
  }

  /** The numbers to highlight in a clause: the ones a finding to raise is about. */
  marksFor(clauseId) {
    const terms = this.case.terms;
    if (!terms) return [];
    const values = [];
    const flagged = new Set(this.groups().filter((g) => g.clause === clauseId && RAISE.has(g.verdict)).map((g) => g.term));
    for (const fee of terms.fees) if (fee.clause === clauseId && flagged.has(fee.kind)) values.push(fee.amount);
    if (terms.weekly_hours?.clause === clauseId && flagged.has("weekly_hours")) values.push(terms.weekly_hours.value);
    if (terms.overtime_premium_percent?.clause === clauseId && flagged.has("overtime_premium_percent")) {
      values.push(terms.overtime_premium_percent.value + 100, terms.overtime_premium_percent.value);
    }
    return values;
  }

  /** Split text into nodes, wrapping the first occurrence of each number in <mark>. */
  marked(text, values) {
    let parts = [text];
    for (const value of values) {
      const digits = String(Math.round(value));
      const groupsOf3 = [];
      for (let end = digits.length; end > 0; end -= 3) groupsOf3.unshift(digits.slice(Math.max(0, end - 3), end));
      const pattern = new RegExp(`(?<![\\d.,])${groupsOf3.join("[.,\\s]?")}(?![\\d])`);
      let done = false;
      parts = parts.flatMap((part) => {
        if (done || typeof part !== "string") return [part];
        const match = part.match(pattern);
        if (!match) return [part];
        done = true;
        return [part.slice(0, match.index), h("mark", { text: match[0] }), part.slice(match.index + match[0].length)];
      });
    }
    return parts.filter((part) => part !== "");
  }

  verdictText(group) {
    const first = group.items[0];
    if (group.verdict === "over" && first.finding.numbers?.limit === 0) return this.t("v_over_zero");
    return this.t(`v_${group.verdict}`);
  }

  numbersLine(finding) {
    const n = finding.numbers;
    if (finding.verdict === "unclear") return this.t("n_missing", { what: this.missing(finding.missing) });
    if (!n) return "";
    if (n.charged !== undefined) {
      const original = n.original.map((o) => this.money(o.amount, o.currency)).join(" + ");
      if (n.limit === 0 && finding.verdict === "over") return `${this.t("n_contract")}: ${original} · ${this.t("n_none_allowed")}`;
      const converted = n.fx_used ? ` ≈ ${this.money(n.charged, n.currency)}` : "";
      const months = n.months_allowed !== undefined ? ` (${this.t("n_months", { n: n.months_allowed })})` : "";
      const parts = [`${this.t("n_contract")}: ${original}${converted}`];
      if (n.limit > 0 || finding.verdict === "within") parts.push(`${this.t("n_ceiling")}: ${this.money(n.limit, n.currency)}${months}`);
      if (n.excess && n.limit > 0) parts.push(`${this.t("n_over_by")}: ${this.money(n.excess, n.currency)}`);
      return parts.join(" · ");
    }
    const label = finding.verdict === "under" || (finding.verdict === "within" && /percent/.test(n.unit)) ? this.t("n_floor") : this.t("n_ceiling");
    return `${this.t("n_contract")}: ${n.stated} · ${label}: ${n.limit} (${n.unit})`;
  }

  fxLine(finding) {
    const n = finding.numbers;
    if (!n?.fx_used || n.limit === 0) return null;
    const cur = n.original.find((o) => o.currency !== n.currency)?.currency;
    if (!cur || n.currency !== "JPY") return null;
    const rate = new Intl.NumberFormat(this.lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: cur === "VND" ? 5 : 2 }).format(1 / FX.per[cur]);
    return this.t("n_fx", { rate, cur, date: FX.date, source: FX.source });
  }

  missing(list = []) {
    return list.map((key) => this.t(key.startsWith("exchange_rate") ? "miss_exchange_rate" : `miss_${key}`)).join(", ");
  }

  noteFor(group) {
    const { finding, rule } = group.items[0];
    const site = CONFIG.desks[finding.desk];
    const fx = this.fxLine(finding);
    const fresh = this.fresh && finding.desk === this.fresh;
    return h("aside", { class: fresh ? "note note-fresh" : "note", style: fresh ? `--i:${this.freshIndex++}` : null, "data-verdict": group.verdict },
      h("p", { class: "note-verdict" },
        h("span", { class: `seal seal-${site.seal}`, "aria-hidden": "true" }),
        h("span", { text: this.verdictText(group) })),
      this.numbersLine(finding) ? h("p", { class: "note-numbers ledger", text: this.numbersLine(finding) }) : null,
      ...group.items.map((item, index) => this.ruleBlock(item.rule, site, index === 0 ? fx : null)),
    );
  }

  ruleBlock(rule, site, fx = null) {
    return h("div", { class: "note-rule" },
      h("p", { class: "note-plain", text: rule.plain[this.lang] || rule.plain.en }),
      h("details", {},
        h("summary", { text: this.t("rule_words") }),
        h("blockquote", { class: "ledger", lang: rule.quote_lang }, h("bdi", { text: rule.quote })),
        rule.quote_en && this.lang === "en" ? h("p", { class: "note-translation", text: `${this.t("rule_translation")}: ${rule.quote_en}` }) : null,
        h("p", { class: "note-source" },
          h("a", { href: rule.source.url, rel: "noopener noreferrer", target: "_blank", text: `${rule.source.title}, ${rule.source.locator}` }),
          " ", h("span", { text: this.t("from_desk", { desk: site.label }) })),
        fx ? h("p", { class: "note-fx", text: fx }) : null),
    );
  }

  /** Where the agency's spoken answer differs from the written contract, by clause. */
  agencyNotes() {
    const terms = this.case.terms;
    const said = this.case.agency.said;
    if (!terms || !said) return [];
    const notes = [];
    for (const item of this.case.agency.comparison) {
      if (item.verdict !== "differs") continue;
      let clause = null;
      if (item.subject === "fees_total") clause = terms.fees.find((f) => f.kind === "service")?.clause || terms.fees.find((f) => f.kind !== "deposit")?.clause;
      if (item.subject === "deposit") clause = terms.fees.find((f) => f.kind === "deposit")?.clause;
      if (item.subject === "passport_held") clause = terms.practices.find((p) => p.kind === "passport_held")?.clause;
      if (clause) notes.push({ clause, item });
    }
    return notes;
  }

  agencyValue(item, value) {
    if (item.subject === "passport_held") return this.t(value ? "passport_other" : "passport_worker");
    return this.money(value.amount, value.currency);
  }

  agencyNote({ item }) {
    const fresh = this.fresh === "agency";
    return h("aside", { class: fresh ? "note note-fresh" : "note", style: fresh ? `--i:${this.freshIndex++}` : null, "data-verdict": "differs" },
      h("p", { class: "note-verdict" },
        h("span", { class: "seal seal-triangle", "aria-hidden": "true" }),
        h("span", { text: `${this.t("v_differs")}: ${this.t(`subj_${item.subject}`)}` })),
      h("p", { class: "note-numbers ledger", text: `${this.t("agency_said")}: ${this.agencyValue(item, item.said)} · ${this.t("agency_contract")}: ${this.agencyValue(item, item.contract)}` }),
      h("details", {},
        h("summary", { text: this.t("said_label") }),
        h("blockquote", { class: "ledger" }, h("bdi", { text: this.case.agency.said.quote }))),
      h("p", { class: "note-plain", text: this.t("agency_claim") }),
    );
  }

  // The slip: what to ask before signing, written for the person who signs.
  question(group, months = this.case.terms?.contract_months) {
    const { finding } = group.items[0];
    const n = finding.numbers || {};
    if (group.verdict === "unclear") return this.t("q_unclear", { what: this.missing(finding.missing) });
    const params = {
      charged: n.original ? n.original.map((o) => this.money(o.amount, o.currency)).join(" + ") : "",
      limit: n.currency ? this.money(n.limit, n.currency) : n.limit,
      excess: n.excess ? this.money(n.excess, n.currency) : "",
      months: months ?? "",
      stated: n.stated,
    };
    return this.t(`q_${group.term}`, params);
  }

  slipModel() {
    const groups = this.groups();
    const raise = groups.filter((g) => RAISE.has(g.verdict));
    const all = this.case.findings();
    const rulesOf = (predicate) => DESK_KEYS.flatMap((key) => this.case.desks[key].rules.filter(predicate).map((rule) => ({ rule, site: CONFIG.desks[key] })));
    const absent = all.filter((f) => f.verdict === "absent").map((f) => ({ rule: this.case.desks[f.desk].rules.find((r) => r.id === f.rule_id), site: CONFIG.desks[f.desk] })).filter((x) => x.rule);
    const unasked = DESK_KEYS.filter((key) => this.case.desks[key].state !== "applied").map((key) => this.t("slip_partial_desk", { label: glue(this.stepLabel(key)) }));
    return {
      raise,
      agency: this.case.agency.comparison.filter((c) => c.verdict === "differs"),
      where: rulesOf((rule) => rule.topic === "where_to_ask"),
      know: rulesOf((rule) => rule.check.kind === "info" && rule.topic !== "where_to_ask"),
      absent,
      unasked,
      asked: DESK_KEYS.filter((key) => this.case.desks[key].state === "applied").map((key) => CONFIG.desks[key].host),
    };
  }

  // --- asking the agency to change the contract ----------------------------------------

  /** Send the proposal and let the arbiter settle the agency's answer. One turn, one consent card. */
  async negotiate() {
    if (this.running || !this.agencyKnown()) return;
    const limits = {};
    for (const input of document.querySelectorAll("[data-limit]")) {
      const value = Number(input.value);
      if (input.value !== "" && Number.isFinite(value)) limits[input.dataset.limit] = value;
    }
    const made = await this.case.propose(limits);
    if (!made.ok) { this.setStatus(made.reason); return; }
    this.running = true;
    this.steps.negotiate = { ui: "working", sent: "", says: "", blocked: null, card: null };
    this.render();
    this.setStatus(this.t("status_ask", { label: this.stepLabel("agency") }));
    try {
      this.steps.negotiate.says = await this.turn(this.stepMessage("negotiate"), "negotiate");
      this.steps.negotiate.ui = "done";
      this.setStatus(this.t("status_negotiated"));
    } catch (error) {
      this.steps.negotiate.ui = "failed";
      this.setStatus(this.t("status_stopped", { reason: String(error?.message || error) }));
    } finally {
      this.running = false;
      this.render();
      document.querySelector("#negotiation-title")?.focus({ preventScroll: true });
    }
  }

  itemLine(item) {
    const name = this.t(`term_${item.term}`);
    if (item.result === "agreed") {
      if (item.kind === "amount") {
        return `${name}: ${this.t("neg_agreed_amount", { agreed: this.money(item.agreed, item.currency), was: this.money(item.was, item.currency), floor: this.money(item.floor, item.currency), limit: this.money(Math.min(this.case.negotiation.limits[item.term], item.ask), item.currency) })}`;
      }
      if (item.kind === "remove") return `${name}: ${this.t("neg_agreed_remove")}`;
      // A bare number reads as nothing: say it in the term's own unit when there is one.
      const unit = `value_${item.term}`;
      const value = M[this.lang][unit] ? this.t(unit, { value: item.ask }) : item.ask;
      return `${name}: ${this.t("neg_agreed_value", { value })}`;
    }
    return `${name}: ${this.t(`neg_open_${item.why}`, { floor: item.floor !== undefined ? this.money(item.floor, item.currency) : "" })}`;
  }

  negotiationPart() {
    if (!this.agencyKnown()) return null;
    const negotiation = this.case.negotiation;
    const items = negotiation?.state === "settled" ? negotiation.items : this.case.raiseItems();
    if (!items.length) return null;
    if (negotiation?.state === "settled") {
      const agreed = negotiation.items.filter((item) => item.result === "agreed");
      const open = negotiation.items.filter((item) => item.result !== "agreed");
      return h("section", { class: "slip-part negotiation", "data-outcome": negotiation.outcome },
        h("h3", { id: "negotiation-title", tabindex: "-1", text: this.t(`neg_outcome_${negotiation.outcome}`, { agreed: agreed.length, open: open.length }) }),
        agreed.length ? h("ul", { class: "neg-list neg-agreed" }, ...agreed.map((item) => h("li", { text: this.itemLine(item) }))) : null,
        open.length ? h("ul", { class: "neg-list neg-open" }, ...open.map((item) => h("li", { text: this.itemLine(item) }))) : null,
        h("p", { class: "slip-note", text: this.t("neg_not_binding") }),
        h("details", {},
          h("summary", { text: this.t("neg_seal_title") }),
          h("p", { class: "slip-note", text: this.t("neg_seal_text") }),
          h("p", { class: "ledger neg-seal" }, h("bdi", { text: `commit=${negotiation.commitment}` })),
          h("p", { class: "ledger neg-seal" }, h("bdi", { text: `limits=${JSON.stringify(negotiation.limits)} nonce=${negotiation.nonce}` }))),
        h("button", { class: "btn btn-small", type: "button", text: this.t("neg_again"), disabled: this.running, onclick: () => { this.case.negotiation = null; this.render(); } }),
      );
    }
    const amounts = items.filter((item) => item.kind === "amount");
    return h("section", { class: "slip-part negotiation" },
      h("h3", { id: "negotiation-title", tabindex: "-1", text: this.t("neg_title") }),
      h("p", { text: this.t("neg_text", { n: items.length }) }),
      ...amounts.flatMap((item) => [
        h("label", { for: `limit-${item.term}`, text: this.t("neg_limit_label", { term: this.t(`term_${item.term}`), ceiling: this.money(item.ask, item.currency) }) }),
        h("input", { id: `limit-${item.term}`, class: "neg-input ledger", type: "number", inputmode: "numeric", min: "0", max: String(item.ask), step: "1000", value: String(item.ask), "data-limit": item.term }),
      ]),
      h("button", { class: "btn btn-primary", type: "button", text: this.t("neg_button", { n: items.length }), disabled: this.running, onclick: () => this.negotiate() }),
    );
  }

  renderSlip() {
    const slip = document.querySelector("#slip");
    if (!slip) return;
    const anyDesk = DESK_KEYS.some((key) => this.case.desks[key].state === "applied");
    if (!anyDesk || (this.running && this.steps.negotiate.ui !== "working")) { slip.hidden = true; slip.replaceChildren(); return; }
    const model = this.slipModel();
    const count = model.raise.length + model.agency.length;
    const section = (title, nodes) => (nodes.length ? h("section", { class: "slip-part" }, h("h3", { text: title }), ...nodes) : null);
    const ruleLine = ({ rule, site }) => h("li", {},
      h("span", { text: rule.plain[this.lang] || rule.plain.en }), " ",
      h("a", { class: "slip-source", href: rule.source.url, rel: "noopener noreferrer", target: "_blank", text: `${rule.source.title}, ${rule.source.locator}` }));
    const kind = this.readerKind();
    const reader = kind === "scripted" ? this.t("slip_reader_scripted") : this.t("slip_reader_model", { model: kind === "funded" ? "claude-haiku-5-5" : this.modelName() || "model" });
    slip.hidden = false;
    slip.replaceChildren(...[
      h("h2", { id: "slip-title", tabindex: "-1", text: this.t("slip_title") }),
      h("p", { class: "slip-open", text: count ? this.t("slip_open_raise", { n: count }) : this.t("slip_open_clear") }),
      model.unasked.length ? h("p", { class: "slip-partial", text: this.t("slip_open_partial", { what: model.unasked.join("; ") }) }) : null,
      section(this.t("slip_raise"), [h("ol", { class: "slip-questions" }, ...model.raise.map((group) => h("li", {},
        h("p", { class: "slip-q", text: this.question(group) }),
        h("p", { class: "slip-ref" },
          h("a", { href: `#clause-${group.clause}`, text: this.t("clause_ref", { n: group.clause.replace(/^c/, "") }) }), " · ",
          ...group.items.flatMap((item, index) => [index ? "; " : "", h("a", { href: item.rule.source.url, rel: "noopener noreferrer", target: "_blank", text: `${item.rule.source.title}, ${item.rule.source.locator}` })])))))].filter(() => model.raise.length)),
      this.negotiationPart(),
      section(this.t("slip_agency"), model.agency.map((item) => h("p", { class: "slip-agency ledger", text: `${this.t(`subj_${item.subject}`)}: ${this.t("agency_said")} ${this.agencyValue(item, item.said)} · ${this.t("agency_contract")} ${this.agencyValue(item, item.contract)}` }))),
      section(this.t("slip_where"), model.where.length ? [h("ul", {}, ...model.where.map(ruleLine))] : []),
      section(this.t("slip_know"), model.know.length ? [h("ul", {}, ...model.know.map(ruleLine))] : []),
      section(this.t("slip_clear"), model.absent.length ? [h("ul", {}, ...model.absent.map(ruleLine)), h("p", { class: "slip-note", text: this.t("slip_clear_note") })] : []),
      h("p", { class: "slip-proof ledger", text: this.t("slip_proof", { time: this.time(this.finishedAt || new Date()), desks: model.asked.join(", "), reader }) }),
      h("div", { class: "slip-actions" },
        h("button", { class: "btn btn-primary", type: "button", text: this.t("slip_print"), onclick: () => window.print() }),
        h("button", { class: "btn", type: "button", text: this.t("slip_save"), onclick: () => this.saveSlip() }),
        h("button", { class: "btn btn-danger-quiet", type: "button", text: this.t("slip_erase"), onclick: () => this.eraseFromButton() })),
    ].filter(Boolean));
  }

  // --- the preview beside the lamp -------------------------------------------------------

  /** A desk's date as people write it. */
  day(iso) {
    return new Intl.DateTimeFormat(this.lang === "vi" ? "vi-VN" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  }

  /**
   * What the slip will say, before anything is sent. For a sample it is that sample's own
   * result, worked out by this page's code (tools/preview.mjs); for a pasted contract it is
   * the first sample's, and says so. Once a run has finished it points to the real slip.
   */
  renderPreview() {
    const card = document.querySelector("#preview");
    if (!card) return;
    const anyDesk = DESK_KEYS.some((key) => this.case.desks[key].state === "applied");
    if (anyDesk && !this.running) {
      const model = this.slipModel();
      const n = model.raise.length + model.agency.length;
      card.dataset.state = "done";
      card.replaceChildren(
        h("p", { class: "preview-kicker", text: this.t("preview_done_kicker") }),
        h("h2", { id: "preview-title", text: n ? this.t("preview_done_raise", { n }) : this.t("preview_done_clear") }),
        h("a", { class: "btn btn-primary preview-go", href: "#slip", text: this.t("preview_done_link"), onclick: (event) => { event.preventDefault(); document.querySelector("#slip")?.scrollIntoView({ block: "start" }); document.querySelector("#slip-title")?.focus({ preventScroll: true }); } }),
      );
      return;
    }
    const pasted = this.case.source.kind === "pasted";
    const sample = sampleById(this.case.source.sampleId) || SAMPLES[0];
    const data = PREVIEW.samples[sample.id];
    if (!data) { card.hidden = true; return; }
    card.hidden = false;
    card.dataset.state = "preview";
    const desk = (item) => CONFIG.desks[item.desk];
    const source = (item) => h("a", { href: item.rule.source.url, rel: "noopener noreferrer", target: "_blank", text: `${item.rule.source.title}, ${item.rule.source.locator}` });
    const ref = (item) => h("p", { class: "slip-ref" }, this.t("clause_ref", { n: item.clause.replace(/^c/, "") }), " · ", source(item));
    const asGroup = (item) => ({ verdict: item.verdict, term: item.term, items: [{ finding: { verdict: item.verdict, numbers: item.numbers, clause: item.clause, desk: item.desk } }] });
    const body = data.raise
      ? [
        h("ol", { class: "slip-questions preview-questions" }, ...data.items.map((item) => h("li", {}, h("p", { class: "slip-q", text: this.question(asGroup(item), data.months) }), ref(item)))),
        data.raise > data.items.length ? h("p", { class: "preview-more", text: this.t("preview_more", { n: data.raise - data.items.length }) }) : null,
      ]
      : [
        h("p", { class: "preview-note", text: this.t("preview_clear_note") }),
        h("ul", { class: "preview-clear" }, ...data.items.map((item) => h("li", {},
          h("p", { class: "preview-term" }, h("span", { class: `seal seal-${desk(item)?.seal || "ring"}`, "aria-hidden": "true" }), h("span", { text: this.t(`term_${item.term}`) })),
          h("p", { class: "note-numbers ledger", text: this.numbersLine({ verdict: item.verdict, numbers: item.numbers }) }),
          ref(item)))),
      ];
    card.replaceChildren(
      h("p", { class: "preview-kicker", text: this.t(pasted ? "preview_kicker_pasted" : "preview_kicker", { name: sample.label[this.lang] }) }),
      h("h2", { id: "preview-title", text: data.raise ? this.t("preview_title_raise", { n: data.raise }) : this.t("preview_title_clear") }),
      ...body,
      h("p", { class: "preview-proof", text: this.t("preview_proof", { date: [...new Set(Object.values(PREVIEW.as_of))].map((iso) => this.day(iso)).join(" / ") }) }),
    );
  }

  /**
   * The photo sections below the table. The photos are illustrations; every number on them
   * is the first sample's own result (tools/preview.mjs) or a published figure (facts.js).
   */
  renderStories() {
    const root = document.querySelector("#stories");
    if (!root) return;
    const set = (selector, text) => { const node = root.querySelector(selector); if (node) node.textContent = glue(text); };
    const count = (value) => new Intl.NumberFormat(this.lang === "vi" ? "vi-VN" : "en-US").format(value);
    const sample = PREVIEW.samples[SAMPLES[0].id];
    const item = (term) => sample?.items.find((i) => i.term === term);
    const card = (seal, ...body) => h("div", { class: "float-card" }, h("span", { class: `seal seal-${seal}`, "aria-hidden": "true" }), h("div", { class: "float-body" }, ...body));
    const ref = (i) => h("p", { class: "float-ref" }, this.t("clause_ref", { n: i.clause.replace(/^c/, "") }), " · ", h("a", { href: i.rule.source.url, rel: "noopener noreferrer", target: "_blank", text: i.rule.source.locator }));

    for (const tag of root.querySelectorAll("[data-tag]")) tag.textContent = this.t("photo_tag");
    set("#people-kicker", this.t("people_kicker"));
    set("#people-title", this.t("people_title"));
    set("#people-text", this.t("people_text"));
    set("#people-note", this.t("people_note"));
    root.querySelector("#img-worker")?.setAttribute("alt", this.t("alt_worker"));
    const service = item("service");
    const passport = item("passport_held");
    root.querySelector("#people-cards")?.replaceChildren(...[
      service && card(CONFIG.desks[service.desk].seal,
        h("p", { class: "float-kicker", text: this.t(`term_${service.term}`) }),
        h("p", { class: "float-big ledger", text: this.money(service.numbers.charged, service.numbers.currency) }),
        h("p", { class: "float-line", text: `${this.t("n_ceiling")}: ${this.money(service.numbers.limit, service.numbers.currency)}` }),
        ref(service)),
      passport && card(CONFIG.desks[passport.desk].seal,
        h("p", { class: "float-kicker", text: this.t(`term_${passport.term}`) }),
        h("p", { class: "float-line float-strong", text: this.t(`v_${passport.verdict}`) }),
        ref(passport)),
    ].filter(Boolean));

    const fee = FACTS.vn_intern_fee_average;
    set("#family-kicker", this.t("family_kicker"));
    set("#family-title", this.t("family_title"));
    set("#family-text", this.t("family_text", { amount: this.money(fee.value, fee.currency) }));
    set("#family-source", this.t("family_source", { n: count(fee.respondents), source: fee.source[this.lang] }));
    root.querySelector("#img-family")?.setAttribute("alt", this.t("alt_family"));
    const first = sample?.raise ? sample.items[0] : null;
    root.querySelector("#family-cards")?.replaceChildren(...(first ? [card(CONFIG.desks[first.desk].seal,
      h("p", { class: "float-kicker", text: this.t("family_card_kicker") }),
      h("p", { class: "float-question", text: this.question({ verdict: first.verdict, term: first.term, items: [{ finding: { verdict: first.verdict, numbers: first.numbers, clause: first.clause, desk: first.desk } }] }, sample.months) }),
      ref(first))] : []));

    const crowd = FACTS.vn_workers_in_japan;
    set("#crowd-kicker", this.t("crowd_kicker"));
    set("#crowd-number", count(crowd.value));
    set("#crowd-label", this.t("crowd_label"));
    set("#crowd-source", this.t("crowd_source", { source: crowd.source[this.lang] }));
    set("#crowd-text", this.t("crowd_text"));
    set("#crowd-cta", this.t("crowd_cta"));
    const alts = M[this.lang].alt_grid;
    root.querySelectorAll("#mosaic img").forEach((img, index) => img.setAttribute("alt", alts[index] || ""));

    const names = [...new Map(PHOTOS.map((p) => [p.by, p])).values()];
    const credits = root.querySelector("#story-credits");
    if (credits) {
      const [before, after] = this.t("credits").split("{names}");
      credits.replaceChildren(before, ...names.flatMap((p, index) => [index ? ", " : "", h("a", { href: p.url, rel: "noopener noreferrer", target: "_blank", text: `${p.by} (${p.site})` })]), after);
    }
  }

  saveSlip() {
    const text = document.querySelector("#slip").innerText.replace(/\n{3,}/g, "\n\n");
    const link = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), download: "soi-before-you-sign.txt" });
    document.body.append(link);
    link.click();
    URL.revokeObjectURL(link.href);
    link.remove();
  }

  /** The light passes down the sheet once, each time a party's answer is applied. */
  sweep() {
    const beam = document.querySelector("#beam");
    if (!beam) return;
    beam.classList.remove("beam-run");
    void beam.offsetWidth; // restart the animation
    beam.classList.add("beam-run");
  }

  // --- paste dialog -------------------------------------------------------------------

  openPaste() {
    const text = h("textarea", { id: "paste-text", rows: "10", required: true });
    const worker = h("input", { id: "paste-worker", type: "text", autocomplete: "off" });
    const agency = h("input", { id: "paste-agency", type: "text", autocomplete: "off" });
    const error = h("p", { class: "field-error", role: "alert", hidden: true });
    const files = h("input", { id: "paste-files", type: "file", accept: "image/jpeg,image/png,image/webp,application/pdf", multiple: true });
    const fileStatus = h("p", { class: "paste-note", role: "status" });
    const readPages = h("button", { class: "btn", type: "button", text: this.t("paste_read_pages"), onclick: async () => {
      if (!files.files.length) { fileStatus.textContent = this.t("paste_no_files"); return; }
      readPages.disabled = true;
      fileStatus.textContent = this.t("paste_reading");
      try {
        const result = await Pages.transcribe([...files.files]);
        text.value = (text.value.trim() ? text.value.trim() + "\n\n" : "") + result.text;
        fileStatus.textContent = this.t(result.truncated ? "paste_read_truncated" : "paste_read_done", { n: files.files.length });
        text.focus();
      } catch (failure) {
        fileStatus.textContent = failure.code ? this.t(failure.code) : String(failure.message || failure);
      } finally {
        readPages.disabled = false;
      }
    } });
    const dialog = h("dialog", { class: "confirm paste", "aria-labelledby": "paste-title" },
      h("form", { method: "dialog", onsubmit: (event) => {
        if (event.submitter?.value !== "ok") return;
        const result = this.loadPasted(text.value, worker.value, agency.value);
        if (!result.ok) { event.preventDefault(); error.hidden = false; error.textContent = result.reason; text.focus(); }
      } },
        h("h2", { id: "paste-title", text: this.t("paste_title") }),
        h("label", { for: "paste-files", text: this.t("paste_files_label") }), files,
        h("p", { class: "paste-note", text: this.t("paste_files_note") }),
        h("div", {}, readPages), fileStatus,
        h("label", { for: "paste-text", text: this.t("paste_text") }), text, error,
        h("label", { for: "paste-worker", text: this.t("paste_worker") }), worker,
        h("label", { for: "paste-agency", text: this.t("paste_agency") }), agency,
        h("p", { class: "paste-note", text: this.t("paste_note") }),
        h("div", { class: "confirm-actions" },
          h("button", { class: "btn btn-primary", value: "ok", text: this.t("paste_submit") }),
          h("button", { class: "btn", value: "cancel", formnovalidate: true, text: this.t("paste_cancel") }))),
    );
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  // --- the lamp: hold to light --------------------------------------------------------

  bindLamp() {
    const lamp = document.querySelector("#lamp");
    let timer = null;
    let fired = false;
    const blocked = () => this.running || !this.case.clauses.length;
    const fire = () => { fired = true; stop(false); this.run(); };
    const start = () => {
      if (blocked() || timer) return;
      fired = false;
      lamp.dataset.holding = "true";
      timer = setTimeout(fire, HOLD_MS);
    };
    const stop = (early = true) => {
      if (timer) clearTimeout(timer);
      timer = null;
      delete lamp.dataset.holding;
      if (early && !fired && !blocked()) {
        this.setStatus(this.t("lamp_hint"));
        lamp.classList.remove("lamp-nudge");
        void lamp.offsetWidth;
        lamp.classList.add("lamp-nudge");
      }
    };
    lamp.addEventListener("pointerdown", (event) => { if (event.button === 0) start(); });
    lamp.addEventListener("pointerup", () => stop(true));
    lamp.addEventListener("pointerleave", () => { if (timer) stop(true); });
    lamp.addEventListener("pointercancel", () => { if (timer) stop(false); });
    lamp.addEventListener("contextmenu", (event) => event.preventDefault());
    lamp.addEventListener("keydown", (event) => {
      if (event.repeat) return;
      if (event.key === "Enter") { event.preventDefault(); if (!blocked()) fire(); }
      if (event.key === " ") { event.preventDefault(); start(); }
    });
    lamp.addEventListener("keyup", (event) => { if (event.key === " ") stop(true); });
    // A click with no pointer (a screen reader's activation) confirms at once; a plain mouse click does not.
    lamp.addEventListener("click", (event) => {
      if (event.detail === 0 && !fired && !blocked()) fire();
      if (blocked() && !this.running) this.setStatus(this.t("lamp_empty"));
    });
  }

  bindChrome() {
    for (const button of document.querySelectorAll("[data-lang]")) {
      button.addEventListener("click", () => {
        this.lang = button.dataset.lang;
        try { sessionStorage.setItem("soi.lang", this.lang); } catch { /* storage blocked */ }
        this.status = this.finishedAt ? this.t("status_done", { time: this.time(this.finishedAt) }) : "";
        this.render();
        this.setStatus(this.status || this.t("status_idle"));
      });
    }
    document.querySelector("#model-button")?.addEventListener("click", () => this.openConsole());
    for (const button of document.querySelectorAll("[data-level]")) {
      button.addEventListener("click", () => {
        this.level = button.dataset.level;
        try { sessionStorage.setItem("soi.level", this.level); } catch { /* storage blocked */ }
        this.renderChrome();
      });
    }
    this.bindLamp();
    this.bindTorch();
  }

  /** The light in the visitor's hand: a soft disc that follows the pointer over the table. */
  bindTorch() {
    const table = document.querySelector("#table");
    const torch = document.querySelector("#torch");
    if (!table || !torch || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    table.addEventListener("pointermove", (event) => {
      const box = table.getBoundingClientRect();
      x = event.clientX - box.left;
      y = event.clientY - box.top;
      table.dataset.torch = "on";
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; torch.style.transform = `translate3d(${x}px, ${y}px, 0)`; });
    });
    table.addEventListener("pointerleave", () => { table.dataset.torch = "off"; });
  }
}

export class App {
  static page = null;

  static start() {
    App.page = new Page();
    App.page.bindChrome();
    App.page.render();
    return App.page;
  }
}

// Draw at once in a browser. Node tests import this file without a document.
if (typeof document !== "undefined") {
  App.start();
}
