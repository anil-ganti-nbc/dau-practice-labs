import { PRACTICE_SCHEMA_VERSION, SOURCE_APP_DAU } from "./contract/versions";
import type { PracticeRequest } from "./contract/request";
import type { PracticeResult } from "./contract/result";
import { HANDBOOK_EXERCISE_VERSION, HANDBOOK_LAB_ID } from "./adapters/handbook";

/** Illustrative DAU IDs for the skeleton. Not a dump of the live lesson catalog. */
export const EXAMPLE_CHUDBOX_REQUEST: PracticeRequest = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  sourceApp: SOURCE_APP_DAU,
  labId: "chudbox",
  conceptId: "mus-rhythm",
  lessonId: "mus-rhythm",
  practiceType: "construct",
  goal: "Build a one-bar pulse with kick, snare, and hi-hat.",
  parameters: { tempo: 120, patternLength: 16 },
  allowedTools: ["kick", "snare", "hi-hat"],
  constraints: { swing: false },
  completionCriteria: { minAttempts: 1 },
};

export const EXAMPLE_CHUDBOX_RESULT: PracticeResult = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  labId: "chudbox",
  conceptId: "mus-rhythm",
  lessonId: "mus-rhythm",
  completed: true,
  attempts: 2,
  timeSpentMs: 84000,
  selfRating: 4,
};

export const EXAMPLE_FAB_REQUEST: PracticeRequest = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  sourceApp: SOURCE_APP_DAU,
  labId: "fab-lab",
  conceptId: "semi-wafer",
  lessonId: "semi-wafer",
  practiceType: "trace",
  goal: "Trace wafer preparation before the first pattern.",
};

/** Wire shape Handbook v0.1 actually emits. No sessionId, no nonce. */
export const EXAMPLE_HANDBOOK_REQUEST: PracticeRequest = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  sourceApp: SOURCE_APP_DAU,
  labId: HANDBOOK_LAB_ID,
  conceptId: "scheduler",
  lessonId: "inc-materialization",
  practiceType: "investigate",
  goal: "Open probes, freeze a hypothesis, then reveal what the archive says.",
  exerciseId: "inc-materialization",
  exerciseVersion: HANDBOOK_EXERCISE_VERSION,
};

export const EXAMPLE_HANDBOOK_RESULT: PracticeResult = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  labId: HANDBOOK_LAB_ID,
  conceptId: "scheduler",
  lessonId: "inc-materialization",
  completed: true,
  attempts: 1,
  timeSpentMs: 42000,
  metadata: { incident: "inc-materialization", frozen: true, correct: null },
};
