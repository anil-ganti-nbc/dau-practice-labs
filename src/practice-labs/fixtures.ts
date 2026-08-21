import { PRACTICE_SCHEMA_VERSION, SOURCE_APP_DAU } from "./contract/versions";
import type { PracticeRequest } from "./contract/request";
import type { PracticeResult } from "./contract/result";

/** Illustrative DAU IDs for the skeleton. Not a dump of the live lesson catalog. */
export const EXAMPLE_CHUDBOX_REQUEST: PracticeRequest = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  sourceApp: SOURCE_APP_DAU,
  labId: "chudbox",
  conceptId: "mus-rhythm",
  lessonId: "mus-rhythm-10",
  practiceType: "rhythm-grid",
  goal: "Build a one-bar pulse with kick, snare, and hi-hat.",
  parameters: { tempo: 120, patternLength: 16 },
  allowedTools: ["play", "steps", "lanes", "mute", "solo"],
  constraints: { lockTempo: true },
  completionCriteria: { selfReport: true },
};

export const EXAMPLE_CHUDBOX_RESULT: PracticeResult = {
  schemaVersion: PRACTICE_SCHEMA_VERSION,
  labId: "chudbox",
  conceptId: "mus-rhythm",
  lessonId: "mus-rhythm-10",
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
