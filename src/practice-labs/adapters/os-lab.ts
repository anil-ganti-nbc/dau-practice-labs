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

export const OS_LAB_ID = "os-lab";
export const OS_PRACTICE_RESULT_TYPE = "os-lab:practice-result";

/**
 * Os validates `sourceApp` against the literal `"dau"` and enforces the
 * DAU id conventions for semiconductor concepts (`semi-*`, lessons
 * `{conceptId}-{5|10|20|30}`). All graded content is conceptual; the fact base
 * lives in os-lab's own content bank, sourced from the DAU semi curriculum.
 */
export const OS_SOURCE_APP = "dau";

/** Bounds enforced by os-lab's payload schema; pre-checked here for clear errors. */
export const OS_GOAL_MIN = 8;
export const OS_GOAL_MAX = 240;

const OS_CONCEPT_ID_RE = /^os-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OS_LESSON_ID_RE = /^os-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const OS_PRACTICE_TYPES = [
  "scheduler",
  "sync",
  "vm",
  "storage",
  "scenarios",
  "free"
] as const;

export type OsPracticeType = (typeof OS_PRACTICE_TYPES)[number];

export const osPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(OS_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type OsPayload = z.infer<typeof osPayloadSchema>;

export const osResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type OsResult = z.infer<typeof osResultSchema>;

export function toOsPayload(request: PracticeRequest): OsPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: OS_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as OsPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromOsPayload(payload: OsPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: OS_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring os-lab's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validateOsBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!OS_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Os conceptId must be a os-* id, got ${request.conceptId}.`);
  }
  if (!OS_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Os lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!OS_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Os practiceType must be one of ${OS_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < OS_GOAL_MIN || goal.length > OS_GOAL_MAX) {
    return err(
      "invalid",
      `Os goal must be ${OS_GOAL_MIN}-${OS_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodeOsPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== OS_LAB_ID) {
    return err("invalid", `Os adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateOsBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toOsPayload(request.data)));
}

export function decodeOsPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = osPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Os schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromOsPayload(parsed.data));
}

export function buildOsLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeOsPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromOsResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = osResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: OS_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptOsResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "os-lab";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Os practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== OS_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not os-lab:practice-result.");
  }
  const adapted = fromOsResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: OS_LAB_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "os-lab",
  });
}
