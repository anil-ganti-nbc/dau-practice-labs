/**
 * DAU-owned Practice Lab session. The lab never becomes the source of
 * truth for identity, expiry, or mastery. Results are untrusted evidence.
 */
import { parsePracticeRequest, type PracticeRequest } from "./contract/request";
import { matchPracticeResult, type PracticeResult } from "./contract/result";
import { parseLabResultMessage } from "./adapters/chudbox";
import {
  PRACTICE_SCHEMA_VERSION,
  SOURCE_APP_DAU,
  err,
  ok,
  type PracticeParseResult,
} from "./contract/versions";
import { recordPracticeEvidence, type PracticeEvidenceRecord } from "./evidence";
import { browserLocalKv, browserSessionKv, memoryKv, newId, type KvStore } from "./storage";

export const PRACTICE_SESSION_KEY = "dau-practice-sessions-v1";
export const PRACTICE_LEARNER_KEY = "dau-practice-learner-v1";
export const DEFAULT_SESSION_TTL_MS = 2 * 60 * 60 * 1000;

export type PracticeSessionStatus = "open" | "completed" | "cancelled" | "expired" | "failed";

export interface PracticeSession {
  sessionId: string;
  nonce: string;
  labId: string;
  exerciseId: string;
  exerciseVersion: string;
  conceptId: string;
  lessonId: string;
  practiceType: string;
  goal: string;
  learnerKey: string;
  issuedAt: string;
  expiresAt: string;
  returnOrigin: string;
  allowedOrigins: string[];
  launchUrl: string;
  status: PracticeSessionStatus;
}

export interface PracticeSessionState {
  version: 1;
  sessions: PracticeSession[];
}

export interface PracticeHost {
  sessions: KvStore;
  evidence: KvStore;
  learner: KvStore;
  now: () => number;
  randomId: () => string;
}

export function createPracticeHost(partial: Partial<PracticeHost> = {}): PracticeHost {
  const mem = memoryKv();
  return {
    sessions: partial.sessions ?? browserSessionKv() ?? mem,
    evidence: partial.evidence ?? browserLocalKv() ?? mem,
    learner: partial.learner ?? browserLocalKv() ?? mem,
    now: partial.now ?? Date.now,
    randomId: partial.randomId ?? newId,
  };
}

function emptySessions(): PracticeSessionState {
  return { version: 1, sessions: [] };
}

export function loadPracticeSessions(host: PracticeHost): PracticeSessionState {
  try {
    const raw = host.sessions.getItem(PRACTICE_SESSION_KEY);
    if (!raw) return emptySessions();
    const parsed = JSON.parse(raw) as PracticeSessionState;
    if (parsed?.version !== 1 || !Array.isArray(parsed.sessions)) return emptySessions();
    return parsed;
  } catch {
    return emptySessions();
  }
}

function saveSessions(host: PracticeHost, state: PracticeSessionState): void {
  host.sessions.setItem(PRACTICE_SESSION_KEY, JSON.stringify(state));
}

export function setSessionLaunchUrl(sessionId: string, launchUrl: string, host: PracticeHost): void {
  const state = loadPracticeSessions(host);
  const found = state.sessions.find((s) => s.sessionId === sessionId);
  if (!found) return;
  found.launchUrl = launchUrl;
  saveSessions(host, state);
}

export function learnerKey(host: PracticeHost): string {
  const existing = host.learner.getItem(PRACTICE_LEARNER_KEY);
  if (existing && existing.length > 0) return existing;
  const id = `learner-${host.randomId()}`;
  host.learner.setItem(PRACTICE_LEARNER_KEY, id);
  return id;
}

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function validateAllowedOrigins(origins: string[]): PracticeParseResult<string[]> {
  if (origins.length === 0) return err("origin", "At least one allowed origin is required.");
  if (origins.includes("*")) return err("origin", "Wildcard origins are not allowed.");
  for (const origin of origins) {
    if (!origin.startsWith("http://") && !origin.startsWith("https://")) {
      return err("origin", `Allowed origin ${origin} is not an absolute http(s) origin.`);
    }
    if (origin !== originOf(origin)) {
      return err("origin", `Allowed origin ${origin} must be an origin, not a path.`);
    }
  }
  return ok(origins);
}

export interface CreatePracticeSessionInput {
  labId: string;
  exerciseId: string;
  exerciseVersion: string;
  conceptId: string;
  lessonId: string;
  practiceType: string;
  goal: string;
  launchUrl: string;
  allowedOrigins: string[];
  returnOrigin: string;
  ttlMs?: number;
}

export function createPracticeSession(
  input: CreatePracticeSessionInput,
  host: PracticeHost,
): PracticeParseResult<{ session: PracticeSession; request: PracticeRequest; launchUrl: string }> {
  const origins = validateAllowedOrigins(input.allowedOrigins);
  if (!origins.ok) return origins;
  const launchOrigin = originOf(input.launchUrl);
  if (!launchOrigin) return err("invalid", "Launch URL is not absolute.");
  if (!origins.data.includes(launchOrigin)) {
    return err("origin", `Launch URL origin ${launchOrigin} is not in the allow-list.`);
  }
  const returnOrigin = originOf(input.returnOrigin);
  if (!returnOrigin) return err("invalid", "returnOrigin must be an absolute origin.");

  const ttl = input.ttlMs ?? DEFAULT_SESSION_TTL_MS;
  if (!(ttl > 0)) return err("invalid", "Session ttl must be positive.");

  const now = host.now();
  const session: PracticeSession = {
    sessionId: host.randomId(),
    nonce: host.randomId(),
    labId: input.labId,
    exerciseId: input.exerciseId,
    exerciseVersion: input.exerciseVersion,
    conceptId: input.conceptId,
    lessonId: input.lessonId,
    practiceType: input.practiceType,
    goal: input.goal,
    learnerKey: learnerKey(host),
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttl).toISOString(),
    returnOrigin,
    allowedOrigins: origins.data,
    launchUrl: input.launchUrl,
    status: "open",
  };

  const requestInput: PracticeRequest = {
    schemaVersion: PRACTICE_SCHEMA_VERSION,
    sourceApp: SOURCE_APP_DAU,
    labId: session.labId,
    conceptId: session.conceptId,
    lessonId: session.lessonId,
    practiceType: session.practiceType,
    goal: session.goal,
    sessionId: session.sessionId,
    nonce: session.nonce,
    exerciseId: session.exerciseId,
    exerciseVersion: session.exerciseVersion,
    issuedAt: session.issuedAt,
    expiresAt: session.expiresAt,
    returnOrigin: session.returnOrigin,
    parameters: {
      sessionId: session.sessionId,
      nonce: session.nonce,
      exerciseId: session.exerciseId,
      exerciseVersion: session.exerciseVersion,
    },
  };
  const parsed = parsePracticeRequest(requestInput);
  if (!parsed.ok) return parsed;

  const state = loadPracticeSessions(host);
  for (const existing of state.sessions) {
    if (existing.labId === session.labId && existing.status === "open") existing.status = "cancelled";
  }
  state.sessions = [session, ...state.sessions].slice(0, 50);
  saveSessions(host, state);
  return ok({ session, request: parsed.data, launchUrl: input.launchUrl });
}

export function getPracticeSession(sessionId: string, host: PracticeHost): PracticeSession | undefined {
  return loadPracticeSessions(host).sessions.find((s) => s.sessionId === sessionId);
}

export function openSessionsForLab(labId: string, host: PracticeHost): PracticeSession[] {
  return loadPracticeSessions(host).sessions.filter((s) => s.labId === labId && s.status === "open");
}

function writeStatus(sessionId: string, status: PracticeSessionStatus, host: PracticeHost): PracticeSession | undefined {
  const state = loadPracticeSessions(host);
  const found = state.sessions.find((s) => s.sessionId === sessionId);
  if (!found) return undefined;
  found.status = status;
  saveSessions(host, state);
  return found;
}

export function cancelPracticeSession(sessionId: string, host: PracticeHost): PracticeParseResult<PracticeSession> {
  const session = getPracticeSession(sessionId, host);
  if (!session) return err("no-session", "No practice session to cancel.");
  if (session.status !== "open") return err("stale", `Session is already ${session.status}.`);
  const updated = writeStatus(sessionId, "cancelled", host);
  return updated ? ok(updated) : err("no-session", "No practice session to cancel.");
}

export function expireOpenSessions(host: PracticeHost): void {
  const now = host.now();
  const state = loadPracticeSessions(host);
  let dirty = false;
  for (const session of state.sessions) {
    if (session.status === "open" && Date.parse(session.expiresAt) <= now) {
      session.status = "expired";
      dirty = true;
    }
  }
  if (dirty) saveSessions(host, state);
}

function sessionForResult(result: PracticeResult, host: PracticeHost): PracticeParseResult<PracticeSession> {
  expireOpenSessions(host);
  if (result.sessionId) {
    const session = getPracticeSession(result.sessionId, host);
    if (!session) return err("no-session", "Result sessionId does not match a DAU session.");
    return ok(session);
  }
  const open = openSessionsForLab(result.labId, host);
  if (open.length === 1) return ok(open[0]!);
  if (open.length === 0) {
    const anySameLab = loadPracticeSessions(host).sessions.find((s) => s.labId === result.labId);
    if (anySameLab) return ok(anySameLab);
    const anyOpen = loadPracticeSessions(host).sessions.filter((s) => s.status === "open");
    if (anyOpen.length === 1 && anyOpen[0]!.labId !== result.labId) {
      return err("mismatch", `Result labId ${result.labId} does not match open session ${anyOpen[0]!.labId}.`);
    }
    return err("no-session", "No open practice session for this lab.");
  }
  return err("mismatch", "Multiple open sessions for this lab; result did not name a sessionId.");
}

function closedCode(status: PracticeSessionStatus): PracticeParseResult<never> {
  if (status === "completed") return err("duplicate", "This practice session already recorded a result.");
  if (status === "cancelled") return err("cancelled", "This practice session was cancelled.");
  if (status === "expired") return err("expired", "This practice session has expired.");
  return err("stale", `This practice session is ${status}.`);
}

export interface IngestedPracticeResult {
  session: PracticeSession;
  result: PracticeResult;
  evidence: PracticeEvidenceRecord;
}

export function ingestPracticeMessage(
  data: unknown,
  origin: string | undefined,
  host: PracticeHost,
): PracticeParseResult<IngestedPracticeResult> {
  if (!origin) return err("origin", "Message origin is missing.");

  const parsed = parseLabResultMessage(data);
  if (!parsed.ok) return parsed;

  const sessionFound = sessionForResult(parsed.data.result, host);
  if (!sessionFound.ok) return sessionFound;
  const session = sessionFound.data;

  const originCheck = session.allowedOrigins.includes(origin)
    ? ok(true)
    : err("origin", `Message origin ${origin} is not allowed.`);
  if (!originCheck.ok) return originCheck;

  if (session.status !== "open") return closedCode(session.status);
  if (Date.parse(session.expiresAt) <= host.now()) {
    writeStatus(session.sessionId, "expired", host);
    return err("expired", "This practice session has expired.");
  }
  if (parsed.data.result.nonce && parsed.data.result.nonce !== session.nonce) {
    return err("stale", "Result nonce does not match the open session.");
  }
  if (parsed.data.result.sessionId && parsed.data.result.sessionId !== session.sessionId) {
    return err("mismatch", "Result sessionId does not match the open session.");
  }

  const matched = matchPracticeResult(parsed.data.result, {
    labId: session.labId,
    conceptId: session.conceptId,
    lessonId: session.lessonId,
    sessionId: session.sessionId,
    nonce: session.nonce,
    exerciseId: session.exerciseId,
    exerciseVersion: session.exerciseVersion,
  });
  if (!matched.ok) return matched;

  const nextStatus: PracticeSessionStatus = matched.data.completed ? "completed" : "failed";
  writeStatus(session.sessionId, nextStatus, host);
  const state = recordPracticeEvidence(
    {
      sessionId: session.sessionId,
      labId: session.labId,
      exerciseId: session.exerciseId,
      exerciseVersion: session.exerciseVersion,
      conceptId: matched.data.conceptId,
      lessonId: matched.data.lessonId,
      learnerKey: session.learnerKey,
      origin,
      completed: matched.data.completed,
      attempts: matched.data.attempts,
      timeSpentMs: matched.data.timeSpentMs,
      selfRating: matched.data.selfRating,
      metadata: matched.data.metadata,
    },
    host.evidence,
    host.now,
  );
  const evidence = state.records[0]!;
  const closed = getPracticeSession(session.sessionId, host)!;
  return ok({ session: closed, result: matched.data, evidence });
}

export function practiceSessionDoesNotTouchSrs(): true {
  return true;
}
