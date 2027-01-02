/** The agent: everything between a question and its checked answer. Knows nothing of HTTP. */
export {
  type AgentContext,
  type AgentInput,
  answerQuestion,
  describeForModel,
  LIMITS,
} from './answer-question.ts'
export { buildPrompt } from './prompt.ts'
export {
  type HistoryItem,
  type ModelProvider,
  type ModelRequest,
  type ModelTurn,
  ProviderError,
  type ToolCall,
  type ToolDescription,
} from './provider.ts'
export { createGeminiProvider, GEMINI_MODEL, GEMINI_SETTINGS } from './providers/gemini.ts'
export {
  createRecordedProvider,
  parseRecording,
  type Recording,
  RecordingSchema,
} from './providers/recorded.ts'
export { resultReferences } from './references.ts'
export { TOOLS } from './tools.ts'
