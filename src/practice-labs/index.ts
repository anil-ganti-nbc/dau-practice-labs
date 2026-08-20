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

export { EXAMPLE_CHUDBOX_REQUEST, EXAMPLE_CHUDBOX_RESULT, EXAMPLE_FAB_REQUEST } from "./fixtures";
