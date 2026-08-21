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

export const ML_LAB_ID = "ml-lab";
export const ML_PRACTICE_RESULT_TYPE = "ml-lab:practice-result";

/**
 * Ml validates `sourceApp` against the literal `"dau"` and enforces the
 * DAU id conventions for semiconductor concepts (`semi-*`, lessons
 * `{conceptId}-{5|10|20|30}`). All graded content is conceptual; the fact base
 * lives in ml-lab's own content bank, sourced from the DAU semi curriculum.
 */
export const ML_SOURCE_APP = "dau";

/** Bounds enforced by ml-lab's payload schema; pre-checked here for clear errors. */
export const ML_GOAL_MIN = 8;
export const ML_GOAL_MAX = 240;

const ML_CONCEPT_ID_RE = /^ml-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ML_LESSON_ID_RE = /^ml-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const ML_PRACTICE_TYPES = [
  "gradient",
  "traineval",
  "neuron",
  "attention",
  "scenarios",
  "free"
] as const;

export type MlPracticeType = (typeof ML_PRACTICE_TYPES)[number];

export const mlPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(ML_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type MlPayload = z.infer<typeof mlPayloadSchema>;

export const mlResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type MlResult = z.infer<typeof mlResultSchema>;

export function toMlPayload(request: PracticeRequest): MlPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: ML_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as MlPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromMlPayload(payload: MlPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: ML_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring ml-lab's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validateMlBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!ML_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Ml conceptId must be a ml-* id, got ${request.conceptId}.`);
  }
  if (!ML_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Ml lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!ML_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Ml practiceType must be one of ${ML_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < ML_GOAL_MIN || goal.length > ML_GOAL_MAX) {
    return err(
      "invalid",
      `Ml goal must be ${ML_GOAL_MIN}-${ML_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodeMlPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== ML_LAB_ID) {
    return err("invalid", `Ml adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateMlBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toMlPayload(request.data)));
}

export function decodeMlPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = mlPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Ml schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromMlPayload(parsed.data));
}

export function buildMlLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeMlPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromMlResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = mlResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: ML_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptMlResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "ml-lab";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Ml practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== ML_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not ml-lab:practice-result.");
  }
  const adapted = fromMlResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: ML_LAB_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "ml-lab",
  });
}
