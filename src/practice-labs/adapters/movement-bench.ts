import { z } from "zod";
import { parsePracticeRequest, type PracticeRequest } from "../contract/request";
import { matchPracticeResult, type PracticeResult } from "../contract/result";
import {
  appendPracticeQuery,
  decodeJsonUrlSafe,
  encodeJsonUrlSafe,
} from "../contract/transport";
import {
  DAU_PRACTICE_RESULT_TYPE,
  PRACTICE_SCHEMA_VERSION,
  SOURCE_APP_DAU,
  err,
  formatZodError,
  ok,
  versionGate,
  type PracticeParseErr,
  type PracticeParseResult,
} from "../contract/versions";

export const MOVEMENT_BENCH_LAB_ID = "movement-bench";
export const MOVEMENT_BENCH_PRACTICE_RESULT_TYPE = "movement-bench:practice-result";

/**
 * Movement Bench validates `sourceApp` against the literal `"dau"` and enforces
 * the same DAU id conventions as chudbox (horo-* concepts, {conceptId}-{5|10|20|30}
 * lessons). Verified against live movement-bench source plus the cross-repo
 * conformance suite.
 */
export const MOVEMENT_BENCH_SOURCE_APP = "dau";

/** Bounds enforced by movement-bench's payload schema; pre-checked here for clear errors. */
export const MOVEMENT_BENCH_GOAL_MIN = 8;
export const MOVEMENT_BENCH_GOAL_MAX = 240;

const DAU_CONCEPT_ID_RE = /^horo-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAU_LESSON_ID_RE = /^horo-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const MOVEMENT_BENCH_PRACTICE_TYPES = [
  "train-math",
  "regulate",
  "escapement",
  "identify",
  "complication",
  "free",
] as const;

export type MovementBenchPracticeType = (typeof MOVEMENT_BENCH_PRACTICE_TYPES)[number];

export const movementBenchPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(MOVEMENT_BENCH_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type MovementBenchPayload = z.infer<typeof movementBenchPayloadSchema>;

export const movementBenchResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type MovementBenchResult = z.infer<typeof movementBenchResultSchema>;

function numberParam(parameters: PracticeRequest["parameters"], key: string): number | undefined {
  const value = parameters?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function toMovementBenchPayload(request: PracticeRequest): MovementBenchPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: MOVEMENT_BENCH_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as MovementBenchPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromMovementBenchPayload(payload: MovementBenchPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: MOVEMENT_BENCH_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring movement-bench's published payload bounds so
 * hosts get a precise error at launch time instead of a rejection inside the lab.
 */
export function validateMovementBenchBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!DAU_CONCEPT_ID_RE.test(request.conceptId)) {
    return err(
      "invalid",
      `Movement Bench conceptId must be a horo-* id, got ${request.conceptId}.`,
    );
  }
  if (
    !DAU_LESSON_ID_RE.test(request.lessonId) ||
    !request.lessonId.startsWith(`${request.conceptId}-`)
  ) {
    return err(
      "invalid",
      `Movement Bench lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!MOVEMENT_BENCH_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Movement Bench practiceType must be one of ${MOVEMENT_BENCH_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < MOVEMENT_BENCH_GOAL_MIN || goal.length > MOVEMENT_BENCH_GOAL_MAX) {
    return err(
      "invalid",
      `Movement Bench goal must be ${MOVEMENT_BENCH_GOAL_MIN}-${MOVEMENT_BENCH_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodeMovementBenchPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== MOVEMENT_BENCH_LAB_ID) {
    return err("invalid", `Movement Bench adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateMovementBenchBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toMovementBenchPayload(request.data)));
}

export function decodeMovementBenchPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = movementBenchPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Movement Bench schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromMovementBenchPayload(parsed.data));
}

export function buildMovementBenchLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeMovementBenchPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromMovementBenchResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = movementBenchResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: MOVEMENT_BENCH_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptMovementBenchResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "movement-bench";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Movement Bench practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== MOVEMENT_BENCH_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not movement-bench:practice-result.");
  }
  const adapted = fromMovementBenchResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, {
    labId: MOVEMENT_BENCH_LAB_ID,
    ...expected,
  });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "movement-bench",
  });
}
