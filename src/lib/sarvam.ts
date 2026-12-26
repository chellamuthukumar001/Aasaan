// Barrel export — each Sarvam product lives in its own focused module under ./sarvam/
export { SarvamError, type TelemetryCallback } from "./sarvam/http";
export {
  callTokenFactoryChatJson,
  listTokenFactoryModels,
  rankCandidatesWithEmbeddings,
  type TokenFactoryModelInfo,
} from "./sarvam/token-factory";
export {
  evaluateTrainingAnswer,
  extractRepairFromTranscript,
} from "./sarvam/extract";
export {
  DEFAULT_PRISM_THRESHOLD,
  getPrismThreshold,
  PRISM_MODEL,
  scoreRepairsWithPrism,
  type PrismMatchCandidate,
  type PrismResult,
  type PrismScoredMatch,
  type UrgencyLevel,
} from "./sarvam/prism";
export {
  compareSaarasModes,
  transcribeWithSaaras,
  type TranscribeResult,
} from "./sarvam/saaras";
export { dictateRepairNote, type DictateResult } from "./sarvam/dictate";
export { translateText } from "./sarvam/translate";
export { synthesizeWithBulbul } from "./sarvam/bulbul";
