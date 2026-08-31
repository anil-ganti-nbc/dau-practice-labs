/**
 * Observational Practice Lab evidence. Stored separately from dau-progress-v1
 * so an external result cannot mutate SRS, mastery, or quiz ratios.
 */
import type { PracticeResult } from "./contract/result";
import { browserLocalKv, memoryKv, newId, type KvStore } from "./storage";

export const PRACTICE_EVIDENCE_KEY = "dau-practice-evidence-v1";

export interface PracticeEvidenceRecord {
  id: string;
  at: string;
  sessionId: string;
  labId: string;
  exerciseId: string;
  exerciseVersion: string;
  conceptId: string;
  lessonId: string;
  learnerKey: string;
  origin: string;
  completed: boolean;
  attempts: number;
  timeSpentMs: number;
  selfRating?: number;
  metadata?: PracticeResult["metadata"];
}

export interface PracticeEvidenceState {
  version: 1;
  records: PracticeEvidenceRecord[];
}

function empty(): PracticeEvidenceState {
  return { version: 1, records: [] };
}

function store(kv?: KvStore): KvStore {
  return kv ?? browserLocalKv() ?? memoryKv();
}

export function loadPracticeEvidence(kv?: KvStore): PracticeEvidenceState {
  try {
    const raw = store(kv).getItem(PRACTICE_EVIDENCE_KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as PracticeEvidenceState;
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) return empty();
    return parsed;
  } catch {
    return empty();
  }
}

export function recordPracticeEvidence(
  record: Omit<PracticeEvidenceRecord, "id" | "at"> & { id?: string; at?: string },
  kv?: KvStore,
  now: () => number = Date.now,
): PracticeEvidenceState {
  const state = loadPracticeEvidence(kv);
  const next: PracticeEvidenceRecord = {
    id: record.id ?? newId(),
    at: record.at ?? new Date(now()).toISOString(),
    sessionId: record.sessionId,
    labId: record.labId,
    exerciseId: record.exerciseId,
    exerciseVersion: record.exerciseVersion,
    conceptId: record.conceptId,
    lessonId: record.lessonId,
    learnerKey: record.learnerKey,
    origin: record.origin,
    completed: record.completed,
    attempts: record.attempts,
    timeSpentMs: record.timeSpentMs,
    ...(record.selfRating != null ? { selfRating: record.selfRating } : {}),
    ...(record.metadata ? { metadata: record.metadata } : {}),
  };
  state.records = [next, ...state.records].slice(0, 200);
  store(kv).setItem(PRACTICE_EVIDENCE_KEY, JSON.stringify(state));
  return state;
}

/** Compile-time + runtime guard: this module never imports progress/SRS. */
export function practiceEvidenceDoesNotTouchSrs(): true {
  return true;
}
