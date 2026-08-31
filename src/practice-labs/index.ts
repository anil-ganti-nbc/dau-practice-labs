export {
  CHUDBOX_PRACTICE_RESULT_TYPE,
  DAU_PRACTICE_RESULT_TYPE,
  PRACTICE_QUERY_PARAM,
  PRACTICE_SCHEMA_VERSION,
  SOURCE_APP_DAU,
  SUPPORTED_PRACTICE_SCHEMA_VERSIONS,
  err,
  formatZodError,
  isSupportedSchemaVersion,
  ok,
  type PracticeParseCode,
  type PracticeParseErr,
  type PracticeParseOk,
  type PracticeParseResult,
} from "./contract/versions";

export {
  jsonRecordSchema,
  parsePracticeRequest,
  practiceRequestSchema,
  type PracticeRequest,
  type PracticeRequestInput,
} from "./contract/request";

export {
  matchPracticeResult,
  parseAndMatchPracticeResult,
  parsePracticeResult,
  practiceResultSchema,
  type PracticeResult,
  type PracticeResultExpectation,
  type PracticeResultInput,
} from "./contract/result";

export {
  appendPracticeQuery,
  checkOrigin,
  createPracticeResultMessage,
  decodeJsonUrlSafe,
  decodePracticeRequest,
  decodePracticeResult,
  decodePracticeSearch,
  encodeJsonUrlSafe,
  encodePracticeRequest,
  encodePracticeResult,
  parseIncomingPracticeMessage,
  readPracticeParam,
  type IncomingMessageOptions,
  type IncomingPracticeMessage,
} from "./contract/transport";

export { LAB_MAP, LABS, type LabStatus, type LaunchType, type PracticeLab } from "./registry/labs";
export { canLaunchLab, getCompatibleLabs, getLab, matchesConceptPattern } from "./registry/resolver";

export {
  CHUDBOX_LAB_ID,
  adaptChudboxResultMessage,
  buildChudboxLaunchUrl,
  chudboxPracticePayloadSchema,
  chudboxPracticeResultSchema,
  decodeChudboxPracticeQuery,
  encodeChudboxPracticeQuery,
  fromChudboxPayload,
  fromChudboxResult,
  parseLabResultMessage,
  toChudboxPayload,
  type ChudboxPracticePayload,
  type ChudboxPracticeResult,
} from "./adapters/chudbox";

export {
  HANDBOOK_EXERCISES,
  HANDBOOK_EXERCISE_VERSION,
  HANDBOOK_FIXTURE_PATH,
  HANDBOOK_LAB_ID,
  buildHandbookLaunchUrl,
  createHandbookSession,
  getHandbookExercise,
  handbookLaunchSourceApp,
  handbookOriginFromBase,
  handbookPageUrl,
  isHandbookLab,
  type HandbookExercise,
} from "./adapters/handbook";

export {
  DEFAULT_SESSION_TTL_MS,
  PRACTICE_LEARNER_KEY,
  PRACTICE_SESSION_KEY,
  cancelPracticeSession,
  createPracticeHost,
  createPracticeSession,
  expireOpenSessions,
  getPracticeSession,
  ingestPracticeMessage,
  learnerKey,
  loadPracticeSessions,
  openSessionsForLab,
  practiceSessionDoesNotTouchSrs,
  setSessionLaunchUrl,
  validateAllowedOrigins,
  type CreatePracticeSessionInput,
  type IngestedPracticeResult,
  type PracticeHost,
  type PracticeSession,
  type PracticeSessionState,
  type PracticeSessionStatus,
} from "./session";

export {
  PRACTICE_EVIDENCE_KEY,
  loadPracticeEvidence,
  practiceEvidenceDoesNotTouchSrs,
  recordPracticeEvidence,
  type PracticeEvidenceRecord,
  type PracticeEvidenceState,
} from "./evidence";

export { browserLocalKv, browserSessionKv, memoryKv, newId, type KvStore } from "./storage";

export {
  EXAMPLE_CHUDBOX_REQUEST,
  EXAMPLE_CHUDBOX_RESULT,
  EXAMPLE_FAB_REQUEST,
  EXAMPLE_HANDBOOK_REQUEST,
  EXAMPLE_HANDBOOK_RESULT,
} from "./fixtures";
