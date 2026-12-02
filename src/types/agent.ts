/**
 * Agent 类型定义
 *
 * 源码来源：
 * https://github.com/ddcat-ai/open-ai-canvas (MIT License)
 * 文件：web/src/components/canvas/canvas-cloud-agent-chat-ui.tsx
 *
 * 适配说明：
 * - 保持与上游相同的类型结构
 * - React → Vue 3 适配（保留核心字段）
 * - 移除业务特定字段（短剧、素材库等）
 */

// ============= 消息相关类型 =============

export type CloudAgentInterjectionState =
  | 'sending'      // 插话发送中
  | 'sent'         // 已送达当前轮
  | 'delivered'    // 已被 Agent 读取
  | 'withdrawn'    // 已撤回
  | 'undelivered'  // 本轮结束前未送达
  | 'requeued'     // 已转为下一轮

export interface CloudAgentPlanItem {
  id: string
  title: string
  status: 'pending' | 'doing' | 'done'
}

export interface CloudAgentFormOption {
  id?: string
  label: string
  detail?: string
  recommended?: boolean
}

export interface CloudAgentFormField {
  id: string
  title: string
  type: 'single_select' | 'multi_select' | 'segmented' | 'text' | 'textarea' | 'model_picker'
  options?: CloudAgentFormOption[]
  defaultValue?: string | string[]
  required?: boolean
  allowCustom?: boolean
  placeholder?: string
  section?: string  // 问卷分组
}

export interface CloudAgentUserQuestion {
  question: string
  options: Array<{ label: string; detail?: string }>
  fields?: CloudAgentFormField[]
  kind?: 'choice' | 'form'
  questionId?: string
  allowFreeform?: boolean
  round?: number
  maxRounds?: number
  recordDecision?: boolean  // 是否生成决策确认单节点
}

export interface CloudAgentFormAnswer {
  type: 'form_answer'
  questionId?: string
  answers: Record<string, string | string[]>
  displayAnswers?: Record<string, string | string[]>
  fieldTitles?: Record<string, string>
  skippedFields?: string[]
  useRecommendedDefaults?: boolean
  additionalNotes?: string
  decisionNodeId?: string
}

export interface CloudAgentMemoryUpdate {
  revisionId: string
  status: 'applied' | 'pending'
  summary: string
  changes: Array<{
    kind: 'add' | 'replace' | 'remove'
    section: string
    before?: string
    after?: string
  }>
}

export interface CloudAgentSkillSuggestion {
  reason: string
  skills: Array<{
    skillId: string
    name: string
    summary?: string
    tag?: string
  }>
}

export interface CloudAgentMediaBatchProgress {
  batchId: string
  totalTasks: number
  completedTasks: number
  failedTasks: number
  status: 'running' | 'completed' | 'failed'
}

export interface CloudAgentChatAttachment {
  id: string
  nodeId?: string
  name: string
  url: string
  kind: 'image' | 'text' | 'video' | 'audio'
  status?: 'pending' | 'uploading' | 'ready' | 'error' | 'local_only' | 'missing'
  progress?: number
  error?: string
  retryable?: boolean
}

/**
 * 核心消息类型 - 保持与上游完全一致
 * 来源：CloudAgentChatMessage (canvas-cloud-agent-chat-ui.tsx:93-125)
 */
export interface CloudAgentChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool' | 'error'
  title?: string
  text: string
  errorSeverity?: 'warning' | 'error'
  streaming?: boolean
  reasoning?: boolean
  reasoningText?: string
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
  final?: boolean  // 是否为最终答复
  planItems?: CloudAgentPlanItem[]
  planTerminal?: boolean
  mediaBatch?: CloudAgentMediaBatchProgress
  question?: CloudAgentUserQuestion
  formAnswer?: CloudAgentFormAnswer
  compaction?: {
    status: 'pending' | 'completed' | 'failed' | 'aborted'
    compactionId?: string
    tokensBefore?: number
    estimatedTokensAfter?: number
    reason?: string
    errorMessage?: string
  }
  meta?: string
  detail?: unknown  // 工具调用详情
  attachments?: CloudAgentChatAttachment[]
  canvasReferenceNodeId?: string
  interjection?: CloudAgentInterjectionState
  memoryUpdate?: CloudAgentMemoryUpdate
  skillSuggestion?: CloudAgentSkillSuggestion
}

// ============= 会话相关类型 =============

export interface Conversation {
  id: string
  title: string
  workspaceId: string
  createdAt: string
  updatedAt: string
  messageCount: number
  model?: string
  permissionMode?: AgentPermissionMode
  skillIds?: string[]
  run?: AgentRun | null
  lastEventSeq?: number
  draft?: string
  draftPrefill?: CloudAgentDraftPrefill
  cloudMissing?: boolean  // 云端会话不存在
}

export interface CloudAgentDraftPrefill {
  text: string
  displayText?: string
  autoSubmit?: boolean
  target?: AgentRequestTarget
}

// ============= 运行相关类型 =============

export interface AgentRun {
  id: string
  conversationId: string
  canvasId?: string
  status: 'idle' | 'queued' | 'running' | 'waiting_approval' | 'waiting_user' | 'completed' | 'failed' | 'cancelled' | 'rejected'
  revision?: number
  cleanupPending?: boolean
  approval?: AgentApproval
  error?: string
}

export interface AgentApproval {
  approvalId: string
  toolName?: string
  reason?: string
  decision?: 'approve' | 'reject'
  detail?: unknown
}

export type AgentPermissionMode =
  | 'request_approval'  // 危险操作需审批
  | 'auto_approve'      // 自动批准
  | 'read_only'         // 只读

export interface AgentRequestTarget {
  canvasId?: string
  pageContext?: {
    path: string
    params?: Record<string, string>
  }
}

// ============= 配置相关类型 =============

export interface AgentConfig {
  provider: 'openai' | 'azure' | 'anthropic' | 'custom'
  apiKey: string
  baseURL: string
  model: string
  temperature: number
  maxTokens: number
  reasoningEffort?: 'low' | 'medium' | 'high'  // 推理强度（区别于 temperature）
  systemPrompt?: string
  contextScope?: AgentContextKey[]
  maxCredits?: number
  maxGenerationTasks?: number
}

export type AgentContextKey =
  | 'canvas'       // 画布上下文
  | 'workspace'    // 工作区信息
  | 'page'         // 当前页面
  | 'selection'    // 选中内容

// ============= 队列相关类型 =============

export interface AgentOutbox {
  items: AgentOutboxItem[]
  paused: boolean
  pauseReason?: AgentOutboxPauseReason
}

export interface AgentOutboxItem {
  id: string
  messageId: string
  text: string
  mode: 'send' | 'interject'  // 发送新轮 或 插话
  createdAt: string
  attachments?: CloudAgentChatAttachment[]
  extras?: {
    attachmentNodeIds?: string[]
    excludeSelection?: boolean
  }
}

export type AgentOutboxPauseReason =
  | 'manual'          // 手动暂停
  | 'run_end'         // 等待本轮结束
  | 'approval'        // 等待审批
  | 'error'           // 错误暂停

export type AgentComposerSubmitMode =
  | 'send'    // 发送新一轮
  | 'queue'   // 加入队列
  | 'save'    // 保存编辑

// ============= 画布同步相关 =============

export interface AgentCanvasUndoState {
  status: 'pending' | 'done' | 'error'
  error?: string
}

export interface AgentCanvasUndoTarget {
  toolCallId: string
  toolName: string
}

// ============= 技能相关类型 =============

export interface Skill {
  skillId: string
  skillName: string
  description?: string
  tag?: string
  isAdded: boolean
  isOwner?: boolean
  isLike?: boolean
  addedCount?: number
}

export interface SkillPreset {
  presetId: string
  name: string
  scene: string
  skillIds: string[]
  rationale: string
}

// ============= 工作区上下文 =============

export interface WorkspaceContext {
  workspaceId: string
  canvasId?: string
  selectedNodeIds?: string[]
  nodeCount?: number
}

// ============= 辅助函数类型 =============

/**
 * 助手消息终结性判断
 * 来源：agentAssistantFinality (canvas-cloud-agent-chat-ui.tsx:143-145)
 */
export function agentAssistantFinality(payload: Record<string, unknown>): boolean {
  return payload.final !== false
}

/**
 * 创建控制消息
 * 来源：agentControlMessage (canvas-cloud-agent-chat-ui.tsx:151-153)
 */
export function agentControlMessage(id: string, text: string, meta?: string): CloudAgentChatMessage {
  return { id, role: 'system', text, meta }
}
