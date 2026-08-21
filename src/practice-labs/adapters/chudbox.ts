import { z } from "zod";
import { parsePracticeRequest, type PracticeRequest } from "../contract/request";
import { matchPracticeResult, type PracticeResult, type PracticeResultExpectation } from "../contract/result";
import {
  appendPracticeQuery,
  decodeJsonUrlSafe,
  encodeJsonUrlSafe,
  parseIncomingPracticeMessage,
  type IncomingMessageOptions,
} from "../contract/transport";
import {
  CHUDBOX_PRACTICE_RESULT_TYPE,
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

export const CHUDBOX_LAB_ID = "chudbox";

/**
 * Chudbox validates `sourceApp` against the literal `"dau"` (see chudbox
 * `src/lib/practice/schema.ts`). The DAU host may use its own long-form id,
 * so the adapter translates at this boundary. Verified against live chudbox
 * source plus the cross-repo conformance suite.
 */
export const CHUDBOX_SOURCE_APP = "dau";

/** Bounds enforced by chudbox's payload schema; pre-checked here for clear errors. */
export const CHUDBOX_GOAL_MIN = 8;
export const CHUDBOX_GOAL_MAX = 240;
export const CHUDBOX_PATTERN_LENGTH_MIN = 4;
export const CHUDBOX_PATTERN_LENGTH_MAX = 32;
export const CHUDBOX_TEMPO_MIN = 80;
export const CHUDBOX_TEMPO_MAX = 240;

/**
 * DAU id conventions chudbox enforces (see its DAU_INTEGRATION.md): concepts are
 * `mus-*`/`dm-*`, lessons are `{conceptId}-{5|10|20|30}`.
 */
const DAU_CONCEPT_ID_RE = /^(mus|dm)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAU_LESSON_ID_RE = /^(mus|dm)-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;
export const chudboxPracticePayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.string().min(1),
  goal: z.string().min(1),
  tempo: z.number().optional(),
  patternLength: z.number().int().positive().optional(),
  allowedTools: z.array(z.string()).optional(),
  constraints: z.record(z.string(), z.unknown()).optional(),
  completionCriteria: z.record(z.string(), z.unknown()).optional(),
});

export type ChudboxPracticePayload = z.infer<typeof chudboxPracticePayloadSchema>;

export const chudboxPracticeResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(5).optional(),
});

export type ChudboxPracticeResult = z.infer<typeof chudboxPracticeResultSchema>;

function numberParam(parameters: PracticeRequest["parameters"], key: string): number | undefined {
  const value = parameters?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export function toChudboxPayload(request: PracticeRequest): ChudboxPracticePayload {
  const tempo = numberParam(request.parameters, "tempo");
  const patternLength = numberParam(request.parameters, "patternLength");
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: CHUDBOX_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType,
    goal: request.goal,
    ...(tempo != null ? { tempo } : {}),
    ...(patternLength != null ? { patternLength } : {}),
    ...(request.allowedTools ? { allowedTools: request.allowedTools } : {}),
    ...(request.constraints ? { constraints: request.constraints } : {}),
    ...(request.completionCriteria ? { completionCriteria: request.completionCriteria } : {}),
  };
}

export function fromChudboxPayload(payload: ChudboxPracticePayload): PracticeRequest {
  const parameters: Record<string, unknown> = {};
  if (payload.tempo != null) parameters.tempo = payload.tempo;
  if (payload.patternLength != null) parameters.patternLength = payload.patternLength;
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: CHUDBOX_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(Object.keys(parameters).length > 0 ? { parameters } : {}),
    ...(payload.allowedTools ? { allowedTools: payload.allowedTools } : {}),
    ...(payload.constraints ? { constraints: payload.constraints } : {}),
    ...(payload.completionCriteria ? { completionCriteria: payload.completionCriteria } : {}),
  };
}

export function encodeChudboxPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== CHUDBOX_LAB_ID) {
    return err("invalid", `Chudbox adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateChudboxBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toChudboxPayload(request.data)));
}

/**
 * Pre-flight checks mirroring chudbox's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validateChudboxBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!DAU_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Chudbox conceptId must be a mus-* or dm-* id, got ${request.conceptId}.`);
  }
  if (!DAU_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Chudbox lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!request.allowedTools || request.allowedTools.length === 0) {
    return err("invalid", "Chudbox requires at least one allowedTools entry.");
  }
  const goal = request.goal.trim();
  if (goal.length < CHUDBOX_GOAL_MIN || goal.length > CHUDBOX_GOAL_MAX) {
    return err(
      "invalid",
      `Chudbox goal must be ${CHUDBOX_GOAL_MIN}-${CHUDBOX_GOAL_MAX} characters after trimming.`,
    );
  }
  const patternLength = numberParam(request.parameters, "patternLength");
  if (
    patternLength != null &&
    (!Number.isInteger(patternLength) ||
      patternLength < CHUDBOX_PATTERN_LENGTH_MIN ||
      patternLength > CHUDBOX_PATTERN_LENGTH_MAX)
  ) {
    return err(
      "invalid",
      `Chudbox patternLength must be an integer between ${CHUDBOX_PATTERN_LENGTH_MIN} and ${CHUDBOX_PATTERN_LENGTH_MAX}.`,
    );
  }
  const tempo = numberParam(request.parameters, "tempo");
  if (
    tempo != null &&
    (!Number.isInteger(tempo) || tempo < CHUDBOX_TEMPO_MIN || tempo > CHUDBOX_TEMPO_MAX)
  ) {
    return err(
      "invalid",
      `Chudbox tempo must be an integer between ${CHUDBOX_TEMPO_MIN} and ${CHUDBOX_TEMPO_MAX}.`,
    );
  }
  return null;
}

export function decodeChudboxPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = chudboxPracticePayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Chudbox schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromChudboxPayload(parsed.data));
}

export function buildChudboxLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeChudboxPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromChudboxResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = chudboxPracticeResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: CHUDBOX_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptChudboxResultMessage(
  data: unknown,
  expected: PracticeResultExpectation = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "chudbox";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Chudbox practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== CHUDBOX_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not chudbox:practice-result.");
  }
  const adapted = fromChudboxResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: CHUDBOX_LAB_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "chudbox",
  });
}

export function parseLabResultMessage(data: unknown, options: IncomingMessageOptions = {}) {
  if (options.allowedOrigins && options.allowedOrigins !== "*") {
    if (!options.origin) return err("origin", "Message origin is missing.");
    if (!options.allowedOrigins.includes(options.origin)) {
      return err("origin", `Message origin ${options.origin} is not allowed.`);
    }
  }
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a practice-result envelope.");
  }
  const type = (data as { type: unknown }).type;
  if (type === CHUDBOX_PRACTICE_RESULT_TYPE) {
    return adaptChudboxResultMessage(data, options);
  }
  return parseIncomingPracticeMessage(data, options);
}
