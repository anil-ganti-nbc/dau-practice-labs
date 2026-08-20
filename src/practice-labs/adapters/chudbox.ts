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
  type PracticeParseResult,
} from "../contract/versions";

export const CHUDBOX_LAB_ID = "chudbox";

/**
 * Live Chudbox source was not available in this environment.
 * This adapter follows the published `?practice=` contract described by DAU.
 */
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
    sourceApp: request.sourceApp,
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
    sourceApp: payload.sourceApp ?? SOURCE_APP_DAU,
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
  return ok(encodeJsonUrlSafe(toChudboxPayload(request.data)));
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
