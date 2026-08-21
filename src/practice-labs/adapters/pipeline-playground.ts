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

export const PIPELINE_LAB_ID = "pipeline-playground";
export const PIPELINE_PRACTICE_RESULT_TYPE = "pipeline-playground:practice-result";

/**
 * Pipeline Playground validates `sourceApp` against the literal `"dau"` and
 * enforces DAU id conventions for CPU/GPU/architecture concepts
 * (`cpu-*`, `gpu-*`, `arch-*`; lessons `{conceptId}-{5|10|20|30}`).
 */
export const PIPELINE_SOURCE_APP = "dau";

/** Bounds enforced by pipeline-playground's payload schema; pre-checked here. */
export const PIPELINE_GOAL_MIN = 8;
export const PIPELINE_GOAL_MAX = 240;

const PP_CONCEPT_ID_RE = /^(cpu|gpu|arch)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PP_LESSON_ID_RE = /^(cpu|gpu|arch)-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const PIPELINE_PRACTICE_TYPES = [
  "pipeline",
  "cache",
  "schedule",
  "predictor",
  "scenarios",
  "free",
] as const;

export type PipelinePracticeType = (typeof PIPELINE_PRACTICE_TYPES)[number];

export const pipelinePayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(PIPELINE_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type PipelinePayload = z.infer<typeof pipelinePayloadSchema>;

export const pipelineResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type PipelineResult = z.infer<typeof pipelineResultSchema>;

export function toPipelinePayload(request: PracticeRequest): PipelinePayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: PIPELINE_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as PipelinePayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromPipelinePayload(payload: PipelinePayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: PIPELINE_LAB_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

export function validatePipelineBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!PP_CONCEPT_ID_RE.test(request.conceptId)) {
    return err(
      "invalid",
      `Pipeline Playground conceptId must be a cpu-*/gpu-*/arch-* id, got ${request.conceptId}.`,
    );
  }
  if (!PP_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Pipeline Playground lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!PIPELINE_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Pipeline Playground practiceType must be one of ${PIPELINE_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < PIPELINE_GOAL_MIN || goal.length > PIPELINE_GOAL_MAX) {
    return err(
      "invalid",
      `Pipeline Playground goal must be ${PIPELINE_GOAL_MIN}-${PIPELINE_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodePipelinePracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== PIPELINE_LAB_ID) {
    return err("invalid", `Pipeline Playground adapter received labId ${request.data.labId}.`);
  }
  const validationError = validatePipelineBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toPipelinePayload(request.data)));
}

export function decodePipelinePracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = pipelinePayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Pipeline Playground schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromPipelinePayload(parsed.data));
}

export function buildPipelineLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodePipelinePracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromPipelineResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = pipelineResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: PIPELINE_LAB_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptPipelineResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "pipeline-playground";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Pipeline Playground practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== PIPELINE_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not pipeline-playground:practice-result.");
  }
  const adapted = fromPipelineResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, {
    labId: PIPELINE_LAB_ID,
    ...expected,
  });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "pipeline-playground",
  });
}
