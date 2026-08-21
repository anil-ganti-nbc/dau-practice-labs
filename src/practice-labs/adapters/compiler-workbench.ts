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

export const COMPILER_WORKBENCH_ID = "compiler-workbench";
export const CW_PRACTICE_RESULT_TYPE = "compiler-workbench:practice-result";

/**
 * Compiler Workbench validates `sourceApp` against the literal `"dau"` and enforces the
 * DAU id conventions for semiconductor concepts (`semi-*`, lessons
 * `{conceptId}-{5|10|20|30}`). All graded content is conceptual; the fact base
 * lives in compiler-workbench's own content bank, sourced from the DAU semi curriculum.
 */
export const CW_SOURCE_APP = "dau";

/** Bounds enforced by compiler-workbench's payload schema; pre-checked here for clear errors. */
export const CW_GOAL_MIN = 8;
export const CW_GOAL_MAX = 240;

const CMP_CONCEPT_ID_RE = /^cmp-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CMP_LESSON_ID_RE = /^cmp-[a-z0-9]+(?:-[a-z0-9]+)*-(5|10|20|30)$/;

export const CW_PRACTICE_TYPES = [
  "tokenize",
  "parse",
  "optimize",
  "dataflow",
  "backend",
  "free",
] as const;

export type CompilerWorkbenchPracticeType = (typeof CW_PRACTICE_TYPES)[number];

export const cwPayloadSchema = z.object({
  schemaVersion: z.number(),
  sourceApp: z.string().min(1).optional(),
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  practiceType: z.enum(CW_PRACTICE_TYPES),
  goal: z.string().min(1),
  parameters: z.record(z.string(), z.unknown()).optional(),
});

export type CompilerWorkbenchPayload = z.infer<typeof cwPayloadSchema>;

export const cwResultSchema = z.object({
  conceptId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
  attempts: z.number().int().nonnegative(),
  timeSpentMs: z.number().int().nonnegative(),
  selfRating: z.number().int().min(1).max(3).optional(),
});

export type CompilerWorkbenchResult = z.infer<typeof cwResultSchema>;

export function toCompilerWorkbenchPayload(request: PracticeRequest): CompilerWorkbenchPayload {
  return {
    schemaVersion: request.schemaVersion,
    sourceApp: CW_SOURCE_APP,
    conceptId: request.conceptId,
    lessonId: request.lessonId,
    practiceType: request.practiceType as CompilerWorkbenchPayload["practiceType"],
    goal: request.goal,
    ...(request.parameters ? { parameters: request.parameters } : {}),
  };
}

export function fromCompilerWorkbenchPayload(payload: CompilerWorkbenchPayload): PracticeRequest {
  return {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: COMPILER_WORKBENCH_ID,
    conceptId: payload.conceptId,
    lessonId: payload.lessonId,
    practiceType: payload.practiceType,
    goal: payload.goal,
    ...(payload.parameters ? { parameters: payload.parameters } : {}),
  };
}

/**
 * Pre-flight checks mirroring compiler-workbench's published payload bounds so hosts get
 * a precise error at launch time instead of a rejection inside the lab.
 */
export function validateCwBounds(request: PracticeRequest): PracticeParseErr | null {
  if (!CMP_CONCEPT_ID_RE.test(request.conceptId)) {
    return err("invalid", `Compiler Workbench conceptId must be a cmp-* id, got ${request.conceptId}.`);
  }
  if (!CMP_LESSON_ID_RE.test(request.lessonId) || !request.lessonId.startsWith(`${request.conceptId}-`)) {
    return err(
      "invalid",
      `Compiler Workbench lessonId must be {conceptId}-{5|10|20|30}, got ${request.lessonId}.`,
    );
  }
  if (!CW_PRACTICE_TYPES.includes(request.practiceType as never)) {
    return err(
      "invalid",
      `Compiler Workbench practiceType must be one of ${CW_PRACTICE_TYPES.join(", ")}, got ${request.practiceType}.`,
    );
  }
  const goal = request.goal.trim();
  if (goal.length < CW_GOAL_MIN || goal.length > CW_GOAL_MAX) {
    return err(
      "invalid",
      `Compiler Workbench goal must be ${CW_GOAL_MIN}-${CW_GOAL_MAX} characters after trimming.`,
    );
  }
  return null;
}

export function encodeCwPracticeQuery(input: unknown): PracticeParseResult<string> {
  const request = parsePracticeRequest(input);
  if (!request.ok) return request;
  if (request.data.labId !== COMPILER_WORKBENCH_ID) {
    return err("invalid", `Compiler Workbench adapter received labId ${request.data.labId}.`);
  }
  const validationError = validateCwBounds(request.data);
  if (validationError) return validationError;
  return ok(encodeJsonUrlSafe(toCompilerWorkbenchPayload(request.data)));
}

export function decodeCwPracticeQuery(encoded: string): PracticeParseResult<PracticeRequest> {
  const decoded = decodeJsonUrlSafe(encoded);
  if (!decoded.ok) return decoded;
  const gated = versionGate(decoded.data);
  if (gated) return gated;
  const parsed = cwPayloadSchema.safeParse(decoded.data);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  if (parsed.data.schemaVersion !== PRACTICE_SCHEMA_VERSION) {
    return err(
      "unsupported-version",
      `Unsupported Compiler Workbench schemaVersion ${parsed.data.schemaVersion}. Supported: ${PRACTICE_SCHEMA_VERSION}.`,
    );
  }
  return ok(fromCompilerWorkbenchPayload(parsed.data));
}

export function buildCwLaunchUrl(baseUrl: string, input: unknown): PracticeParseResult<string> {
  const encoded = encodeCwPracticeQuery(input);
  if (!encoded.ok) return encoded;
  return ok(appendPracticeQuery(baseUrl, encoded.data));
}

export function fromCompilerWorkbenchResult(raw: unknown): PracticeParseResult<PracticeResult> {
  const parsed = cwResultSchema.safeParse(raw);
  if (!parsed.success) return err("invalid", formatZodError(parsed.error));
  return ok({
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    labId: COMPILER_WORKBENCH_ID,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    completed: parsed.data.completed,
    attempts: parsed.data.attempts,
    timeSpentMs: parsed.data.timeSpentMs,
    ...(parsed.data.selfRating != null ? { selfRating: parsed.data.selfRating } : {}),
  });
}

export function adaptCompilerWorkbenchResultMessage(
  data: unknown,
  expected: { conceptId?: string; lessonId?: string } = {},
): PracticeParseResult<{
  type: typeof DAU_PRACTICE_RESULT_TYPE;
  result: PracticeResult;
  adaptedFrom: "compiler-workbench";
}> {
  if (!data || typeof data !== "object" || !("type" in data)) {
    return err("malformed", "Message is not a Compiler Workbench practice-result envelope.");
  }
  if ((data as { type: unknown }).type !== CW_PRACTICE_RESULT_TYPE) {
    return err("malformed", "Message type is not compiler-workbench:practice-result.");
  }
  const adapted = fromCompilerWorkbenchResult((data as { result?: unknown }).result);
  if (!adapted.ok) return adapted;
  const matched = matchPracticeResult(adapted.data, { labId: COMPILER_WORKBENCH_ID, ...expected });
  if (!matched.ok) return matched;
  return ok({
    type: DAU_PRACTICE_RESULT_TYPE,
    result: matched.data,
    adaptedFrom: "compiler-workbench",
  });
}
