/**
 * Handbook v0.1 adapter. Frozen consumer: DAU does not absorb Handbook
 * internals. The adapter pins one published incident and translates the
 * thin v0.1 postMessage into DAU's sessioned handshake.
 *
 * Known v0.1 gaps this adapter works around (no Handbook code change):
 * - launch payload is parsed but result identity is incident-derived
 * - result does not echo sessionId / nonce
 * - postMessage targetOrigin is "*"
 * DAU still origin-checks event.origin and correlates the open session.
 */
import { parsePracticeRequest, type PracticeRequest } from "../contract/request";
import { appendPracticeQuery, encodePracticeRequest } from "../contract/transport";
import { SOURCE_APP_DAU, err, ok, type PracticeParseResult } from "../contract/versions";
import { createPracticeSession, setSessionLaunchUrl, type PracticeHost, type PracticeSession } from "../session";

export const HANDBOOK_LAB_ID = "clank-systems-handbook";
export const HANDBOOK_EXERCISE_VERSION = "0.1.0";
export const HANDBOOK_FIXTURE_PATH = "/practice-labs/handbook-v0.1.html";

export interface HandbookExercise {
  exerciseId: string;
  exerciseVersion: string;
  path: string;
  conceptId: string;
  lessonId: string;
  title: string;
  practiceType: string;
  goal: string;
}

/** Pins of frozen Handbook v0.1 labs DAU is willing to launch. Not a curriculum copy. */
export const HANDBOOK_EXERCISES: readonly HandbookExercise[] = [
  {
    exerciseId: "inc-materialization",
    exerciseVersion: HANDBOOK_EXERCISE_VERSION,
    path: "/labs/inc-materialization",
    conceptId: "scheduler",
    lessonId: "inc-materialization",
    title: "Scheduler fired, work never materialized",
    practiceType: "investigate",
    goal: "Open probes, freeze a hypothesis, then reveal what the archive says.",
  },
];

export function getHandbookExercise(exerciseId: string): HandbookExercise | undefined {
  return HANDBOOK_EXERCISES.find((e) => e.exerciseId === exerciseId);
}

export function handbookOriginFromBase(baseUrl: string): PracticeParseResult<string> {
  try {
    return ok(new URL(baseUrl).origin);
  } catch {
    return err("invalid", "Handbook base URL is not absolute.");
  }
}

/** Site root → incident path. Any other path (fixture HTML) is used as-is. */
export function handbookPageUrl(baseUrl: string, exercise: HandbookExercise): PracticeParseResult<string> {
  try {
    const url = new URL(baseUrl);
    if (url.pathname === "/" || url.pathname === "") {
      return ok(`${url.origin}${exercise.path}`);
    }
    return ok(`${url.origin}${url.pathname}`);
  } catch {
    return err("invalid", "Handbook base URL is not absolute.");
  }
}

export function buildHandbookLaunchUrl(baseUrl: string, request: PracticeRequest): PracticeParseResult<string> {
  const parsed = parsePracticeRequest(request);
  if (!parsed.ok) return parsed;
  if (parsed.data.labId !== HANDBOOK_LAB_ID) {
    return err("invalid", `Handbook adapter received labId ${parsed.data.labId}.`);
  }
  const encoded = encodePracticeRequest(parsed.data);
  if (!encoded.ok) return encoded;
  const exercise = getHandbookExercise(parsed.data.exerciseId ?? "inc-materialization") ?? {
    exerciseId: parsed.data.exerciseId ?? "inc-materialization",
    exerciseVersion: HANDBOOK_EXERCISE_VERSION,
    path: `/labs/${parsed.data.exerciseId ?? "inc-materialization"}`,
    conceptId: parsed.data.conceptId,
    lessonId: parsed.data.lessonId,
    title: parsed.data.exerciseId ?? "inc-materialization",
    practiceType: parsed.data.practiceType,
    goal: parsed.data.goal,
  };
  const page = handbookPageUrl(baseUrl, exercise);
  if (!page.ok) return page;
  return ok(appendPracticeQuery(page.data, encoded.data));
}

export function createHandbookSession(
  input: {
    exerciseId?: string;
    baseUrl: string;
    returnOrigin: string;
    ttlMs?: number;
  },
  host: PracticeHost,
): PracticeParseResult<{ session: PracticeSession; request: PracticeRequest; launchUrl: string }> {
  const exercise = getHandbookExercise(input.exerciseId ?? "inc-materialization");
  if (!exercise) return err("invalid", `Unknown Handbook exercise ${input.exerciseId}.`);
  const origin = handbookOriginFromBase(input.baseUrl);
  if (!origin.ok) return origin;
  const page = handbookPageUrl(input.baseUrl, exercise);
  if (!page.ok) return page;
  const session = createPracticeSession(
    {
      labId: HANDBOOK_LAB_ID,
      exerciseId: exercise.exerciseId,
      exerciseVersion: exercise.exerciseVersion,
      conceptId: exercise.conceptId,
      lessonId: exercise.lessonId,
      practiceType: exercise.practiceType,
      goal: exercise.goal,
      launchUrl: page.data,
      allowedOrigins: [origin.data],
      returnOrigin: input.returnOrigin,
      ttlMs: input.ttlMs,
    },
    host,
  );
  if (!session.ok) return session;
  const launch = buildHandbookLaunchUrl(input.baseUrl, session.data.request);
  if (!launch.ok) return launch;
  session.data.session.launchUrl = launch.data;
  setSessionLaunchUrl(session.data.session.sessionId, launch.data, host);
  return ok({ ...session.data, launchUrl: launch.data });
}

export function isHandbookLab(labId: string): boolean {
  return labId === HANDBOOK_LAB_ID;
}

export function handbookLaunchSourceApp(): string {
  return SOURCE_APP_DAU;
}
