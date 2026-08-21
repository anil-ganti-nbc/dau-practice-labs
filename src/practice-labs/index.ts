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

export {
  MOVEMENT_BENCH_LAB_ID,
  MOVEMENT_BENCH_PRACTICE_RESULT_TYPE,
  MOVEMENT_BENCH_PRACTICE_TYPES,
  adaptMovementBenchResultMessage,
  buildMovementBenchLaunchUrl,
  decodeMovementBenchPracticeQuery,
  encodeMovementBenchPracticeQuery,
  fromMovementBenchPayload,
  fromMovementBenchResult,
  movementBenchPayloadSchema,
  movementBenchResultSchema,
  toMovementBenchPayload,
  validateMovementBenchBounds,
  type MovementBenchPayload,
  type MovementBenchPracticeType,
  type MovementBenchResult,
} from "./adapters/movement-bench";

export {
  FAB_LAB_ID,
  FAB_PRACTICE_RESULT_TYPE,
  FAB_PRACTICE_TYPES,
  adaptFabResultMessage,
  buildFabLaunchUrl,
  decodeFabPracticeQuery,
  encodeFabPracticeQuery,
  fabPayloadSchema,
  fabResultSchema,
  fromFabPayload,
  fromFabResult,
  toFabPayload,
  validateFabBounds,
  type FabPayload,
  type FabPracticeType,
  type FabResult,
} from "./adapters/fab-lab";

export {
  PIPELINE_LAB_ID,
  PIPELINE_PRACTICE_RESULT_TYPE,
  PIPELINE_PRACTICE_TYPES,
  adaptPipelineResultMessage,
  buildPipelineLaunchUrl,
  decodePipelinePracticeQuery,
  encodePipelinePracticeQuery,
  fromPipelinePayload,
  fromPipelineResult,
  pipelinePayloadSchema,
  pipelineResultSchema,
  toPipelinePayload,
  validatePipelineBounds,
  type PipelinePayload,
  type PipelinePracticeType,
  type PipelineResult,
} from "./adapters/pipeline-playground";

export {
  COMPILER_WORKBENCH_ID,
  CW_PRACTICE_RESULT_TYPE,
  CW_PRACTICE_TYPES,
  adaptCompilerWorkbenchResultMessage,
  buildCwLaunchUrl,
  decodeCwPracticeQuery,
  encodeCwPracticeQuery,
  cwPayloadSchema,
  cwResultSchema,
  fromCompilerWorkbenchPayload,
  fromCompilerWorkbenchResult,
  toCompilerWorkbenchPayload,
  validateCwBounds,
  type CompilerWorkbenchPayload,
  type CompilerWorkbenchPracticeType,
  type CompilerWorkbenchResult,
} from "./adapters/compiler-workbench";

export {
  PACKET_LAB_ID,
  PL_PRACTICE_RESULT_TYPE,
  PL_PRACTICE_TYPES,
  adaptPacketLabResultMessage,
  buildPlLaunchUrl,
  decodePlPracticeQuery,
  encodePlPracticeQuery,
  fromPacketLabPayload,
  fromPacketLabResult,
  plPayloadSchema,
  plResultSchema,
  toPacketLabPayload,
  validatePlBounds,
  type PacketLabPayload,
  type PacketLabPracticeType,
  type PacketLabResult,
} from "./adapters/packet-lab";

export {
  OS_LAB_ID,
  OS_PRACTICE_RESULT_TYPE,
  OS_PRACTICE_TYPES,
  adaptOsResultMessage,
  buildOsLaunchUrl,
  decodeOsPracticeQuery,
  encodeOsPracticeQuery,
  fromOsPayload,
  fromOsResult,
  osPayloadSchema,
  osResultSchema,
  toOsPayload,
  validateOsBounds,
  type OsPayload,
  type OsPracticeType,
  type OsResult,
} from "./adapters/os-lab";

export {
  ML_LAB_ID,
  ML_PRACTICE_RESULT_TYPE,
  ML_PRACTICE_TYPES,
  adaptMlResultMessage,
  buildMlLaunchUrl,
  decodeMlPracticeQuery,
  encodeMlPracticeQuery,
  fromMlPayload,
  fromMlResult,
  mlPayloadSchema,
  mlResultSchema,
  toMlPayload,
  validateMlBounds,
  type MlPayload,
  type MlPracticeType,
  type MlResult,
} from "./adapters/ml-lab";

export { EXAMPLE_CHUDBOX_REQUEST, EXAMPLE_CHUDBOX_RESULT, EXAMPLE_FAB_REQUEST } from "./fixtures";
