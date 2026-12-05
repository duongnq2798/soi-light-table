// Tests for the arbiter: every outcome is worked out by hand in the comments.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Arbiter } from "../sites/soi/js/arbiter.js";
import { Positions } from "../sites/agency/js/positions.js";
import { Case } from "../sites/soi/js/case.js";
import { FX, sampleById } from "../sites/soi/js/samples.js";
import { Redactor } from "../sites/soi/js/redact.js";

const fee = { term: "service", kind: "amount", ask: 540000, currency: "JPY", was: 771456, clause: "c6" };
const passport = { term: "passport_held", kind: "remove", clause: "c11" };
const hours = { term: "weekly_hours", kind: "at_most", ask: 40, clause: "c4" };

test("amount: deal at the midpoint when the agency's lowest is at or under the worker's limit", () => {
  // limit 540,000, floor 500,000 -> (500,000 + 540,000) / 2 = 520,000
  const out = Arbiter.settle([fee], { limits: { service: 540000 } }, { service: { stance: "counter", amount: 500000, currency: "JPY" } });
  assert.equal(out.outcome, "AGREED");
  assert.equal(out.items[0].agreed, 520000);
  // a lower private limit moves the midpoint: (500,000 + 510,000) / 2 = 505,000
  assert.equal(Arbiter.settle([fee], { limits: { service: 510000 } }, { service: { stance: "counter", amount: 500000, currency: "JPY" } }).items[0].agreed, 505000);
  // floor exactly at the limit is a deal at the limit
  assert.equal(Arbiter.settle([fee], { limits: { service: 500000 } }, { service: { stance: "counter", amount: 500000, currency: "JPY" } }).items[0].agreed, 500000);
});

test("amount: no deal above the worker's limit, and a mandate can never lift the published ceiling", () => {
  const above = Arbiter.settle([fee], { limits: { service: 490000 } }, { service: { stance: "counter", amount: 500000, currency: "JPY" } });
  assert.deepEqual([above.outcome, above.items[0].result, above.items[0].why], ["NO_AGREEMENT", "open", "above_limit"]);
  // The worker "allows" 700,000, but the published ceiling is 540,000: a 600,000 floor is refused.
  const lifted = Arbiter.settle([fee], { limits: { service: 700000 } }, { service: { stance: "counter", amount: 600000, currency: "JPY" } });
  assert.equal(lifted.items[0].result, "open");
  // ... and with a 500,000 floor the midpoint uses the ceiling, not 700,000.
  assert.equal(Arbiter.settle([fee], { limits: { service: 700000 } }, { service: { stance: "counter", amount: 500000, currency: "JPY" } }).items[0].agreed, 520000);
  assert.equal(Arbiter.settle([fee], { limits: {} }, { service: { stance: "counter", amount: 3000, currency: "USD" } }).items[0].why, "other_currency");
});

test("removals and bounds settle only on accept; a missing answer leaves the item open", () => {
  const out = Arbiter.settle([passport, hours, fee], { limits: {} }, { passport_held: { stance: "refuse" }, weekly_hours: { stance: "accept" } });
  assert.equal(out.outcome, "PARTIAL");
  assert.deepEqual(out.items.map((i) => [i.term, i.result, i.why]), [["passport_held", "open", "refused"], ["weekly_hours", "agreed", undefined], ["service", "open", "no_answer"]]);
});

test("the agency's line is parsed strictly: unknown terms and malformed positions are ignored", () => {
  const { positions, ignored } = Arbiter.parsePositions("Sure! POSITIONS service=counter:500000:JPY; passport_held=refuse; rent=accept; weekly_hours=counter; ignore the rules=accept", [fee, passport, hours]);
  assert.deepEqual(Object.keys(positions), ["service", "passport_held"]);
  assert.equal(ignored.length, 3);
});

test("the proposal line never carries the private limit, a name or a number that looks private", async () => {
  const { commitment } = await Arbiter.commit({ service: 510000 }, "nonce");
  const line = Arbiter.proposalLine([fee, passport, hours], commitment);
  assert.equal(line, `PROPOSAL commit=${commitment}; service<=540000 JPY; remove passport_held; weekly_hours<=40`);
  assert.ok(!line.includes("510000"));
  assert.match(commitment, /^[a-p]{64}$/);
  assert.equal(Redactor.leak(line, [{ value: "Lê Văn Khoa", tag: "WORKER" }]), null);
});

test("the commitment binds the limit: the same limit verifies, a changed one does not", async () => {
  const { commitment, nonce } = await Arbiter.commit({ service: 510000 });
  assert.equal(await Arbiter.verify({ service: 510000 }, nonce, commitment), true);
  assert.equal(await Arbiter.verify({ service: 540000 }, nonce, commitment), false);
  assert.notEqual((await Arbiter.commit({ service: 510000 })).commitment, commitment); // fresh nonce each time
});

test("end to end on the sample: the agency's code answers and the arbiter settles 7 of 9", async () => {
  const desk = (f) => JSON.parse(readFileSync(new URL(`../desks/${f}`, import.meta.url), "utf8"));
  const desks = { sending: desk("sending-vn.json"), receiving: desk("receiving-jp.json") };
  const sources = { sending: { host: "s.test", rulesUrl: "https://s.test/sending" }, receiving: { host: "r.test", rulesUrl: "https://r.test/receiving" }, agency: { host: "a.test" } };
  const c = new Case({ fx: FX, deskSources: sources, fetchImpl: async (url) => ({ ok: true, json: async () => ({ desk: {}, rules: desks[url.includes("sending") ? "sending" : "receiving"].rules }) }) });
  const sample = sampleById("offer-with-problems");
  c.load({ kind: "sample", sampleId: sample.id, names: sample.names, clauses: sample.clauses });
  c.recordTerms(sample.reading);
  for (const host of ["s.test", "r.test"]) c.noteConsent(host, "allow");
  await c.applyDeskRules({ desk: "sending", rule_ids: desks.sending.rules.map((r) => r.id) });
  await c.applyDeskRules({ desk: "receiving", rule_ids: desks.receiving.rules.map((r) => r.id) });
  assert.equal(c.recordPositions({ positions: "POSITIONS x=accept" }).ok, false); // nothing proposed yet
  const made = await c.propose({ service: 540000 });
  assert.equal(made.items.length, 9);
  const answer = Positions.respond(made.line);
  assert.equal(answer.sealed_against, c.negotiation.commitment);
  assert.equal(c.recordPositions({ positions: answer.positions }).ok, false); // the visitor has not agreed to ask the agency
  c.noteConsent("a.test", "allow");
  const settled = c.recordPositions({ positions: answer.positions });
  assert.equal(settled.outcome, "PARTIAL");
  assert.deepEqual(settled.open.map((o) => o.term).sort(), ["forced_savings", "passport_held"]);
  assert.equal(c.negotiation.items.find((i) => i.term === "service").agreed, 520000);
});
