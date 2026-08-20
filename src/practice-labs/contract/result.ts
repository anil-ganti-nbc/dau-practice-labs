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
});

export type PracticeResult = z.infer<typeof practiceResultSchema>;
export type PracticeResultInput = z.input<typeof practiceResultSchema>;

export interface PracticeResultExpectation {
  labId?: string;
  conceptId?: string;
  lessonId?: string;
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
