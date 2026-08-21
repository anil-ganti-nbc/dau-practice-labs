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

export const FAB_LAB_ID = "fab-lab";
export const FAB_PRACTICE_RESULT_TYPE = "fab-lab:practice-result";

/**
 * Fab Lab validates `sourceApp` against the literal `"dau"` and enforces the
 * DAU id conventions for semiconductor concepts (`semi-*`, lessons
 * `{conceptId}-{5|10|20|30}`). All graded content is conceptual; the fact base
 * lives in fab-lab's own content bank, sourced from the DAU semi curriculum.
 */
export const FAB_SOURCE_APP = "dau";

/** Bounds enforced by fab-lab's payload schema; pre-checked here for clear errors. */
export const FAB_GOAL_MIN = 8;
export const FAB_GOAL_MAX = 240;

const SEMI_CONCEPT_ID_RE = /^semi-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMI_LESSON_ID_RE = /^semi-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const FAB_PRACTICE_TYPES = [
  "rayleigh",
  "yield",
  "sequence",
  "identify",
  "free",
] as const;

export type FabPracticeType = (typeof FAB_PRACTICE_TYPES)[number];

export const fabPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(FAB_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type FabPayload = z.infer<typeof fabPayloadSchema>;

export const fabResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type FabResult = z.infer<typeof fabResultSchema>;

export function toFabPayload(request: PracticeRequest): FabPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: FAB_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as FabPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromFabPayload(payload: FabPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: FAB_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring fab-lab's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validateFabBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!SEMI_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Fab Lab conceptId must be a semi-* id, got ${request.conceptId}.`);
  }
  if (!SEMI_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Fab Lab lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!FAB_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Fab Lab practiceType must be one of ${FAB_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < FAB_GOAL_MIN || goal.length > FAB_GOAL_MAX) {
    return err(
      "invalid",
      `Fab Lab goal must be ${FAB_GOAL_MIN}-${FAB_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodeFabPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== FAB_LAB_ID) {
    return err("invalid", `Fab Lab adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateFabBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toFabPayload(request.data)));
}

export function decodeFabPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = fabPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Fab Lab schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromFabPayload(parsed.data));
}

export function buildFabLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeFabPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromFabResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = fabResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: FAB_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptFabResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "fab-lab";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Fab Lab practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== FAB_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not fab-lab:practice-result.");
  }
  const adapted = fromFabResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: FAB_LAB_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "fab-lab",
  });
}
