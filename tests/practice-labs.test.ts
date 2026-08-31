import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHUDBOX_LAB_ID,
  CHUDBOX_PRACTICE_RESULT_TYPE,
  DAU_PRACTICE_RESULT_TYPE,
  EXAMPLE_CHUDBOX_REQUEST,
  EXAMPLE_CHUDBOX_RESULT,
  EXAMPLE_FAB_REQUEST,
  adaptChudboxResultMessage,
  appendPracticeQuery,
  buildChudboxLaunchUrl,
  canLaunchLab,
  createPracticeResultMessage,
  decodeChudboxPracticeQuery,
  decodePracticeRequest,
  encodeChudboxPracticeQuery,
  encodePracticeRequest,
  fromChudboxResult,
  getCompatibleLabs,
  matchPracticeResult,
  parseIncomingPracticeMessage,
  parseLabResultMessage,
  parsePracticeRequest,
  parsePracticeResult,
  toChudboxPayload,
} from "@/practice-labs";

test("valid practice request", () => {
  const parsed = parsePracticeRequest(EXAMPLE_CHUDBOX_REQUEST);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.labId, "chudbox");
    assert.equal(parsed.data.conceptId, "mus-rhythm");
    assert.equal(parsed.data.parameters?.tempo, 120);
  }
});

test("malformed practice request", () => {
  const missing = parsePracticeRequest({
    ...EXAMPLE_CHUDBOX_REQUEST,
    conceptId: "",
  });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.code, "invalid");

  const guitar = parsePracticeRequest({
    ...EXAMPLE_CHUDBOX_REQUEST,
    guitar: "7-string",
  });
  assert.equal(guitar.ok, false);
  if (!guitar.ok) assert.equal(guitar.code, "invalid");
});

test("unsupported schema version", () => {
  const parsed = parsePracticeRequest({
    ...EXAMPLE_CHUDBOX_REQUEST,
    schemaVersion: 2,
  });
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.code, "unsupported-version");

  const result = parsePracticeResult({
    ...EXAMPLE_CHUDBOX_RESULT,
    schemaVersion: 99,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.code, "unsupported-version");
});

test("valid result", () => {
  const parsed = parsePracticeResult(EXAMPLE_CHUDBOX_RESULT);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.completed, true);
    assert.equal(parsed.data.attempts, 2);
    assert.equal(parsed.data.selfRating, 4);
  }
});

test("malformed result", () => {
  const missing = parsePracticeResult({
    ...EXAMPLE_CHUDBOX_RESULT,
    completed: "yes",
  });
  assert.equal(missing.ok, false);

  const mastery = parsePracticeResult({
    ...EXAMPLE_CHUDBOX_RESULT,
    masteryScore: 0.91,
  });
  assert.equal(mastery.ok, false);
  if (!mastery.ok) assert.equal(mastery.code, "invalid");
});

test("URL encode/decode round-trip", () => {
  const encoded = encodePracticeRequest(EXAMPLE_CHUDBOX_REQUEST);
  assert.equal(encoded.ok, true);
  if (!encoded.ok) return;
  assert.match(encoded.data, /^[A-Za-z0-9_-]+$/);
  const decoded = decodePracticeRequest(encoded.data);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.deepEqual(decoded.data, EXAMPLE_CHUDBOX_REQUEST);
  }

  const withUnicode = encodePracticeRequest({
    ...EXAMPLE_CHUDBOX_REQUEST,
    goal: "Build a riff on D♯ / E♭",
  });
  assert.equal(withUnicode.ok, true);
  if (withUnicode.ok) {
    const round = decodePracticeRequest(withUnicode.data);
    assert.equal(round.ok, true);
    if (round.ok) assert.equal(round.data.goal, "Build a riff on D♯ / E♭");
  }

  const junk = decodePracticeRequest("%%%not-base64%%%");
  assert.equal(junk.ok, false);
  if (!junk.ok) assert.equal(junk.code, "malformed");
});

test("Chudbox compatibility and adaptation", () => {
  const encoded = encodeChudboxPracticeQuery(EXAMPLE_CHUDBOX_REQUEST);
  assert.equal(encoded.ok, true);
  if (!encoded.ok) return;

  const payload = toChudboxPayload(EXAMPLE_CHUDBOX_REQUEST);
  assert.equal("labId" in payload, false);
  assert.equal(payload.tempo, 120);
  assert.equal(payload.patternLength, 16);
  assert.equal(payload.conceptId, "mus-rhythm");

  const decoded = decodeChudboxPracticeQuery(encoded.data);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.data.labId, CHUDBOX_LAB_ID);
    assert.equal(decoded.data.parameters?.tempo, 120);
    assert.equal(decoded.data.parameters?.patternLength, 16);
  }

  const launch = buildChudboxLaunchUrl("https://chudbox.local/app", EXAMPLE_CHUDBOX_REQUEST);
  assert.equal(launch.ok, true);
  if (launch.ok) {
    assert.equal(launch.data.startsWith("https://chudbox.local/app?practice="), true);
  }

  const adapted = fromChudboxResult({
    conceptId: "mus-rhythm",
    lessonId: "mus-rhythm",
    completed: true,
    attempts: 1,
    timeSpentMs: 12000,
  });
  assert.equal(adapted.ok, true);
  if (adapted.ok) {
    assert.equal(adapted.data.labId, "chudbox");
    assert.equal(adapted.data.schemaVersion, 1);
  }

  const message = adaptChudboxResultMessage({
    type: CHUDBOX_PRACTICE_RESULT_TYPE,
    result: {
      conceptId: "mus-rhythm",
      lessonId: "mus-rhythm",
      completed: true,
      attempts: 1,
      timeSpentMs: 12000,
      selfRating: 3,
    },
  });
  assert.equal(message.ok, true);
  if (message.ok) {
    assert.equal(message.data.type, DAU_PRACTICE_RESULT_TYPE);
    assert.equal(message.data.adaptedFrom, "chudbox");
    assert.equal(message.data.result.labId, "chudbox");
  }

  const both = parseLabResultMessage({
    type: CHUDBOX_PRACTICE_RESULT_TYPE,
    result: {
      conceptId: "mus-rhythm",
      lessonId: "mus-rhythm",
      completed: false,
      attempts: 0,
      timeSpentMs: 10,
    },
  });
  assert.equal(both.ok, true);

  const generic = parseIncomingPracticeMessage(createPracticeResultMessage(EXAMPLE_CHUDBOX_RESULT));
  assert.equal(generic.ok, true);
});

test("planned lab cannot launch", () => {
  assert.equal(canLaunchLab("chudbox"), true);
  assert.equal(canLaunchLab("fab-lab"), false);
  assert.equal(canLaunchLab("compiler-workbench"), false);
  assert.equal(canLaunchLab("packet-lab"), false);
  assert.equal(canLaunchLab("movement-bench"), false);
  assert.equal(canLaunchLab("pipeline-playground"), false);
  assert.equal(canLaunchLab("clank-systems-handbook"), true);
  assert.equal(canLaunchLab("no-such-lab"), false);

  const encoded = encodePracticeRequest(EXAMPLE_FAB_REQUEST);
  assert.equal(encoded.ok, true);
});

test("compatible lab resolution", () => {
  const music = getCompatibleLabs("mus-foundations", "mus-rhythm");
  assert.equal(music.some((lab) => lab.labId === "chudbox"), true);
  assert.equal(music.some((lab) => lab.labId === "fab-lab"), false);

  const metal = getCompatibleLabs("dm-construction", "dm-riff-cell");
  assert.equal(metal.some((lab) => lab.labId === "chudbox"), true);

  const fab = getCompatibleLabs("semi-process", "semi-wafer");
  assert.deepEqual(
    fab.map((lab) => lab.labId),
    ["fab-lab"],
  );
  assert.equal(canLaunchLab(fab[0]!.labId), false);

  const none = getCompatibleLabs("unknown-course", "zzz");
  assert.deepEqual(none, []);
});

test("incorrect lesson or concept result is rejected", () => {
  const parsed = parsePracticeResult(EXAMPLE_CHUDBOX_RESULT);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const wrongLesson = matchPracticeResult(parsed.data, {
    labId: "chudbox",
    conceptId: "mus-rhythm",
    lessonId: "mus-meter",
  });
  assert.equal(wrongLesson.ok, false);
  if (!wrongLesson.ok) assert.equal(wrongLesson.code, "mismatch");

  const wrongConcept = matchPracticeResult(parsed.data, { conceptId: "dm-blast" });
  assert.equal(wrongConcept.ok, false);

  const origin = parseLabResultMessage(createPracticeResultMessage(EXAMPLE_CHUDBOX_RESULT), {
    origin: "https://evil.example",
    allowedOrigins: ["https://chudbox.local"],
  });
  assert.equal(origin.ok, false);
  if (!origin.ok) assert.equal(origin.code, "origin");
});

test("appendPracticeQuery keeps existing search and hash", () => {
  assert.equal(appendPracticeQuery("https://lab.example/app", "abc"), "https://lab.example/app?practice=abc");
  assert.equal(
    appendPracticeQuery("https://lab.example/app?x=1#desk", "abc"),
    "https://lab.example/app?x=1&practice=abc#desk",
  );
});
