import { z } from "zod";
import {
  PRACTICE_SCHEMA_VERSION,
  SOURCE_APP_DAU,
  err,
  formatZodError,
  ok,
  versionGate,
  type PracticeParseResult,
} from "./versions";

export const jsonRecordSchema = z.record(z.string(), z.unknown());

/**
 * schemaVersion 1 request. Handshake fields are optional so a frozen
 * consumer (Handbook v0.1, Chudbox) can ignore them. DAU still creates
 * the session locally even if the lab never echoes these values.
 */
export const practiceRequestSchema = z.strictObject({
  schemaVersion: z.literal(PRACTICE_SCHEMA_VERSION),
  sourceApp: z.string().min(1).default(SOURCE_APP_DAU),
  labId: z.string().min(1),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.string().min(1),
  goal: z.string().min(1),
  initialState: jsonRecordSchema.optional(),
  parameters: jsonRecordSchema.optional(),
  allowedTools: z.array(z.string().min(1)).optional(),
  constraints: jsonRecordSchema.optional(),
  completionCriteria: jsonRecordSchema.optional(),
  sessionId: z.string().min(1).optional(),
  nonce: z.string().min(1).optional(),
  exerciseId: z.string().min(1).optional(),
  exerciseVersion: z.string().min(1).optional(),
  issuedAt: z.string().min(1).optional(),
  expiresAt: z.string().min(1).optional(),
  returnOrigin: z.string().min(1).optional(),
});

export type PracticeRequest = z.infer<typeof practiceRequestSchema>;
export type PracticeRequestInput = z.input<typeof practiceRequestSchema>;

export function parsePracticeRequest(value: unknown): PracticeParseResult<PracticeRequest> {
  const gated = versionGate(value);
  if (gated) return gated;
  const parsed = practiceRequestSchema.safeParse(value);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok(parsed.data);
}
