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

export const PACKET_LAB_ID = "packet-lab";
export const PL_PRACTICE_RESULT_TYPE = "packet-lab:practice-result";

/**
 * Packet Lab validates `sourceApp` against the literal `"dau"` and enforces the
 * DAU id conventions for semiconductor concepts (`semi-*`, lessons
 * `{conceptId}-{5|10|20|30}`). All graded content is conceptual; the fact base
 * lives in packet-lab's own content bank, sourced from the DAU semi curriculum.
 */
export const PL_SOURCE_APP = "dau";

/** Bounds enforced by packet-lab's payload schema; pre-checked here for clear errors. */
export const PL_GOAL_MIN = 8;
export const PL_GOAL_MAX = 240;

const NET_CONCEPT_ID_RE = /^net-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NET_LESSON_ID_RE = /^net-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const PL_PRACTICE_TYPES = [
  "encapsulate",
  "handshake",
  "congestion",
  "routing",
  "scenarios",
  "free",
] as const;

export type PacketLabPracticeType = (typeof PL_PRACTICE_TYPES)[number];

export const plPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(PL_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type PacketLabPayload = z.infer<typeof plPayloadSchema>;

export const plResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type PacketLabResult = z.infer<typeof plResultSchema>;

export function toPacketLabPayload(request: PracticeRequest): PacketLabPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: PL_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as PacketLabPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromPacketLabPayload(payload: PacketLabPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: PACKET_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring packet-lab's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validatePlBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!NET_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Packet Lab conceptId must be a net-* id, got ${request.conceptId}.`);
  }
  if (!NET_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Packet Lab lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!PL_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Packet Lab practiceType must be one of ${PL_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < PL_GOAL_MIN || goal.length > PL_GOAL_MAX) {
    return err(
      "invalid",
      `Packet Lab goal must be ${PL_GOAL_MIN}-${PL_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodePlPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== PACKET_LAB_ID) {
    return err("invalid", `Packet Lab adapter received labId ${request.data.labId}.`);
  }
  const validationError = validatePlBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toPacketLabPayload(request.data)));
}

export function decodePlPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = plPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Packet Lab schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromPacketLabPayload(parsed.data));
}

export function buildPlLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodePlPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromPacketLabResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = plResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: PACKET_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptPacketLabResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "packet-lab";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Packet Lab practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== PL_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not packet-lab:practice-result.");
  }
  const adapted = fromPacketLabResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: PACKET_LAB_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "packet-lab",
  });
}
