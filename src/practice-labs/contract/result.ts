import { z } from "zod";
import {
  PRACTICE_SCHEMA_VERSION,
  err,
  formatZodError,
  ok,
  versionGate,
  type PracticeParseResult,
} from "./versions";

const primitiveMeta = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/**
 * schemaVersion 1 result. Mastery, SRS, quiz scores, and extra keys fail.
 * Handshake fields are optional: Handbook v0.1 does not echo them. DAU
 * correlates using the session it created at launch.
 */
export const practiceResultSchema = z.strictObject({
  schemaVersion: z.literal(PRACTICE_SCHEMA_VERSION),
  labId: z.string().min(1),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(5).optional(),
  metadata: z.record(z.string().max(64), primitiveMeta).optional(),
  sessionId: z.string().min(1).optional(),
  nonce: z.string().min(1).optional(),
  exerciseId: z.string().min(1).optional(),
  exerciseVersion: z.string().min(1).optional(),
});

export type PracticeResult = z.infer<typeof practiceResultSchema>;
export type PracticeResultInput = z.input<typeof practiceResultSchema>;

export interface PracticeResultExpectation {
  labId?: string;
  conceptId?: string;
  lessonId?: string;
  sessionId?: string;
  nonce?: string;
  exerciseId?: string;
  exerciseVersion?: string;
}

export function parsePracticeResult(value: unknown): PracticeParseResult<PracticeResult> {
  const gated = versionGate(value);
  if (gated) return gated;
  const parsed = practiceResultSchema.safeParse(value);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok(parsed.data);
}

export function matchPracticeResult(
  result: PracticeResult,
  expected: PracticeResultExpectation,
): PracticeParseResult<PracticeResult> {
  if (expected.labId && result.labId !== expected.labId) {
    return err("mismatch", `Result labId ${result.labId} does not match expected ${expected.labId}.`);
  }
  if (expected.conceptId && result.conceptId !== expected.conceptId) {
    return err("mismatch", `Result conceptId ${result.conceptId} does not match expected ${expected.conceptId}.`);
  }
  if (expected.lessonId && result.lessonId !== expected.lessonId) {
    return err("mismatch", `Result lessonId ${result.lessonId} does not match expected ${expected.lessonId}.`);
  }
  if (expected.sessionId && result.sessionId && result.sessionId !== expected.sessionId) {
    return err("mismatch", `Result sessionId ${result.sessionId} does not match expected ${expected.sessionId}.`);
  }
  if (expected.nonce && result.nonce && result.nonce !== expected.nonce) {
    return err("stale", "Result nonce does not match the open session.");
  }
  if (expected.exerciseId && result.exerciseId && result.exerciseId !== expected.exerciseId) {
    return err("mismatch", `Result exerciseId ${result.exerciseId} does not match expected ${expected.exerciseId}.`);
  }
  if (expected.exerciseVersion && result.exerciseVersion && result.exerciseVersion !== expected.exerciseVersion) {
    return err("mismatch", `Result exerciseVersion ${result.exerciseVersion} does not match expected ${expected.exerciseVersion}.`);
  }
  return ok(result);
}

export function parseAndMatchPracticeResult(
  value: unknown,
  expected: PracticeResultExpectation = {},
): PracticeParseResult<PracticeResult> {
  const parsed = parsePracticeResult(value);
  if (!parsed.ok) return parsed;
  return matchPracticeResult(parsed.data, expected);
}
