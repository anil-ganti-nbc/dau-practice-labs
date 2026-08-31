import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  DAU_PRACTICE_RESULT_TYPE,
  EXAMPLE_HANDBOOK_RESULT,
  HANDBOOK_LAB_ID,
  PRACTICE_EVIDENCE_KEY,
  PRACTICE_SCHEMA_VERSION,
  cancelPracticeSession,
  canLaunchLab,
  createHandbookSession,
  createPracticeHost,
  createPracticeResultMessage,
  createPracticeSession,
  ingestPracticeMessage,
  loadPracticeEvidence,
  memoryKv,
  parsePracticeRequest,
  parsePracticeResult,
  practiceEvidenceDoesNotTouchSrs,
  practiceSessionDoesNotTouchSrs,
} from "@/practice-labs";
const PROGRESS_STORAGE_KEY = "dau-progress-v1";

void DAU_PRACTICE_RESULT_TYPE;

function hostWithClock(now = 1_000_000) {
  let t = now;
  let n = 0;
  const sessions = memoryKv();
  const evidence = memoryKv();
  const learner = memoryKv();
  return {
    host: createPracticeHost({
      sessions,
      evidence,
      learner,
      now: () => t,
      randomId: () => `id-${++n}`,
    }),
    sessions,
    evidence,
    learner,
    advance(ms: number) {
      t += ms;
    },
  };
}

function handbookWire(over: Record<string, unknown> = {}) {
  return createPracticeResultMessage({
    ...EXAMPLE_HANDBOOK_RESULT,
    ...over,
  });
}

describe("practice handshake isolation", () => {
  it("does not touch SRS storage keys", () => {
    assert.equal(practiceEvidenceDoesNotTouchSrs(), true);
    assert.equal(practiceSessionDoesNotTouchSrs(), true);
    assert.equal(PRACTICE_EVIDENCE_KEY, "dau-practice-evidence-v1");
    assert.notEqual(PRACTICE_EVIDENCE_KEY, PROGRESS_STORAGE_KEY);
  });

  it("session and evidence modules never import progress or SRS", () => {
    for (const name of ["../src/practice-labs/session.ts", "../src/practice-labs/evidence.ts", "../src/practice-labs/adapters/handbook.ts"]) {
      const src = readFileSync(fileURLToPath(new URL(name, import.meta.url)), "utf8");
      assert.doesNotMatch(src, /scheduleReview|useProgress|from ["\'].*\/(progress|srs)/);
    }
  });
});

describe("positive Handbook v0.1 round trip", () => {
  it("accepts a thin Handbook result and records evidence without mastery", () => {
    const { host, evidence } = hostWithClock();
    const launched = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      host,
    );
    assert.equal(launched.ok, true);
    if (!launched.ok) return;
    assert.match(launched.data.launchUrl, /^https:\/\/handbook\.example\/labs\/inc-materialization\?practice=/);
    assert.equal(launched.data.request.sessionId, launched.data.session.sessionId);
    assert.equal(canLaunchLab(HANDBOOK_LAB_ID), true);

    const ingested = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(ingested.ok, true);
    if (!ingested.ok) return;
    assert.equal(ingested.data.session.status, "completed");
    assert.equal(ingested.data.evidence.labId, HANDBOOK_LAB_ID);
    assert.equal(ingested.data.evidence.exerciseId, "inc-materialization");
    assert.equal(ingested.data.evidence.completed, true);
    assert.equal("mastery" in ingested.data.evidence, false);
    assert.equal("intervalDays" in ingested.data.evidence, false);

    const stored = loadPracticeEvidence(evidence);
    assert.equal(stored.records.length, 1);
    assert.equal(stored.records[0]?.sessionId, launched.data.session.sessionId);
    assert.equal(host.learner.getItem("dau-practice-learner-v1")?.startsWith("learner-"), true);
  });

  it("records completed:false as failed evidence, still not mastery", () => {
    const { host } = hostWithClock();
    const launched = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      host,
    );
    assert.equal(launched.ok, true);
    const ingested = ingestPracticeMessage(handbookWire({ completed: false }), "https://handbook.example", host);
    assert.equal(ingested.ok, true);
    if (!ingested.ok) return;
    assert.equal(ingested.data.session.status, "failed");
    assert.equal(ingested.data.evidence.completed, false);
  });
});

describe("negative ingest", () => {
  function launchedHost() {
    const env = hostWithClock();
    const launched = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      env.host,
    );
    assert.equal(launched.ok, true);
    return { ...env, launched: launched.ok ? launched.data : null };
  }

  it("rejects missing origin", () => {
    const { host } = launchedHost();
    const r = ingestPracticeMessage(handbookWire(), undefined, host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "origin");
  });

  it("rejects wrong origin", () => {
    const { host } = launchedHost();
    const r = ingestPracticeMessage(handbookWire(), "https://evil.example", host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "origin");
  });

  it("rejects wildcard allow-lists at session create", () => {
    const { host } = hostWithClock();
    const r = createPracticeSession(
      {
        labId: "chudbox",
        exerciseId: "riff",
        exerciseVersion: "1",
        conceptId: "mus-rhythm",
        lessonId: "mus-rhythm",
        practiceType: "construct",
        goal: "x",
        launchUrl: "https://chudbox.example/app",
        allowedOrigins: ["*"],
        returnOrigin: "https://dau.example",
      },
      host,
    );
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "origin");
  });

  it("rejects malformed envelopes", () => {
    const { host } = launchedHost();
    const r = ingestPracticeMessage({ nope: true }, "https://handbook.example", host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "malformed");
  });

  it("rejects mastery fields on the wire", () => {
    const parsed = parsePracticeResult({ ...EXAMPLE_HANDBOOK_RESULT, masteryScore: 0.9 });
    assert.equal(parsed.ok, false);
    if (!parsed.ok) assert.equal(parsed.code, "invalid");
  });

  it("rejects unsupported versions", () => {
    const parsed = parsePracticeResult({ ...EXAMPLE_HANDBOOK_RESULT, schemaVersion: 2 });
    assert.equal(parsed.ok, false);
    if (!parsed.ok) assert.equal(parsed.code, "unsupported-version");
  });

  it("rejects concept / lesson / lab mismatch", () => {
    const { host } = launchedHost();
    const wrongConcept = ingestPracticeMessage(handbookWire({ conceptId: "other-concept" }), "https://handbook.example", host);
    assert.equal(wrongConcept.ok, false);
    if (!wrongConcept.ok) assert.equal(wrongConcept.code, "mismatch");
    const wrongLesson = ingestPracticeMessage(handbookWire({ lessonId: "inc-other" }), "https://handbook.example", host);
    assert.equal(wrongLesson.ok, false);
    if (!wrongLesson.ok) assert.equal(wrongLesson.code, "mismatch");
    const wrongLab = ingestPracticeMessage(handbookWire({ labId: "chudbox" }), "https://handbook.example", host);
    assert.equal(wrongLab.ok, false);
    if (!wrongLab.ok) assert.equal(wrongLab.code, "mismatch");
  });

  it("rejects a result with no open session", () => {
    const { host } = hostWithClock();
    const r = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "no-session");
  });
});

describe("lifecycle", () => {
  it("duplicate result after success is rejected and does not double-write evidence", () => {
    const { host, evidence } = hostWithClock();
    createHandbookSession({ baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" }, host);
    const first = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(first.ok, true);
    const second = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(second.ok, false);
    if (!second.ok) assert.equal(second.code, "duplicate");
    assert.equal(loadPracticeEvidence(evidence).records.length, 1);
  });

  it("stale nonce is rejected", () => {
    const { host } = hostWithClock();
    createHandbookSession({ baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" }, host);
    const r = ingestPracticeMessage(handbookWire({ nonce: "forged" }), "https://handbook.example", host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "stale");
  });

  it("expired session is rejected", () => {
    const env = hostWithClock();
    createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example", ttlMs: 1_000 },
      env.host,
    );
    env.advance(5_000);
    const r = ingestPracticeMessage(handbookWire(), "https://handbook.example", env.host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "expired");
  });

  it("cancelled session rejects a later result", () => {
    const { host } = hostWithClock();
    const launched = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      host,
    );
    assert.equal(launched.ok, true);
    if (!launched.ok) return;
    const cancelled = cancelPracticeSession(launched.data.session.sessionId, host);
    assert.equal(cancelled.ok, true);
    const r = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "cancelled");
  });

  it("reload keeps the open session and accepts the first result", () => {
    const sessions = memoryKv();
    const evidence = memoryKv();
    const learner = memoryKv();
    const hostA = createPracticeHost({
      sessions,
      evidence,
      learner,
      now: () => 1_000_000,
      randomId: () => "stable-1",
    });
    createHandbookSession({ baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" }, hostA);
    const hostB = createPracticeHost({
      sessions,
      evidence,
      learner,
      now: () => 1_000_100,
      randomId: () => "stable-2",
    });
    const r = ingestPracticeMessage(handbookWire(), "https://handbook.example", hostB);
    assert.equal(r.ok, true);
  });

  it("a new launch cancels the previous open session for that lab", () => {
    const { host } = hostWithClock();
    const first = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      host,
    );
    const second = createHandbookSession(
      { baseUrl: "https://handbook.example", returnOrigin: "https://dau.example" },
      host,
    );
    assert.equal(first.ok && second.ok, true);
    if (!first.ok || !second.ok) return;
    const stale = ingestPracticeMessage(
      handbookWire({ sessionId: first.data.session.sessionId }),
      "https://handbook.example",
      host,
    );
    assert.equal(stale.ok, false);
    if (!stale.ok) assert.equal(stale.code, "cancelled");
    const fresh = ingestPracticeMessage(handbookWire(), "https://handbook.example", host);
    assert.equal(fresh.ok, true);
  });
});

describe("optional handshake fields stay v1-compatible", () => {
  it("parses a v1 request without session fields", () => {
    const parsed = parsePracticeRequest({
      schemaVersion: PRACTICE_SCHEMA_VERSION,
      sourceApp: "dead-air-university",
      labId: "chudbox",
      conceptId: "mus-rhythm",
      lessonId: "mus-rhythm",
      practiceType: "construct",
      goal: "Build a pulse.",
    });
    assert.equal(parsed.ok, true);
  });

  it("parses a Handbook-shaped result without session fields", () => {
    const parsed = parsePracticeResult(EXAMPLE_HANDBOOK_RESULT);
    assert.equal(parsed.ok, true);
    if (parsed.ok) assert.equal(parsed.data.sessionId, undefined);
  });
});
