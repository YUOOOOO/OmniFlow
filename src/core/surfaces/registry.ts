import type { Component } from 'vue'

/** Extension contract: renderers stay in memory; only validated layout/view state is persisted. */
export type PanelDisplayMode = 'floating' | 'canvas' | 'docked'
export interface PanelTarget { workspaceId: string; canvasId: string; instanceId: string }
export interface PanelReadRequest extends PanelTarget { limit?: number; cursor?: string }
export interface PanelReadResult { title: string; revision: number; summary: string; text?: string; nextCursor?: string }
export interface PanelActionRequest extends PanelTarget {
  action: string
  expectedRevision: number
  parameters: Record<string, unknown>
  signal?: AbortSignal
}
export interface PanelActionResult { revision: number; summary: string; undoToken?: string }
export interface PanelActionDefinition {
  id: string
  title: string
  effect: 'view' | 'content' | 'external'
  requiresApproval: boolean
  reversible: boolean
  validate: (parameters: Record<string, unknown>) => boolean
}
export interface PanelLifecycle {
  /** A mode change never destroys content or aborts tasks. */
  beforeMove?: (mode: PanelDisplayMode) => void | Promise<void>
  afterMove?: (mode: PanelDisplayMode) => void
  beforeDispose?: () => void | Promise<void>
  dispose?: () => void
}
export interface PanelTypeDefinition {
  id: string
  title: string
  version: number
  component: Component
  modes: readonly PanelDisplayMode[]
  minSize: { width: number; height: number }
  /** Must return a small, explicit allowlist. Never return a whole store or model config. */
  serializeView: (state: unknown) => Record<string, unknown>
  restoreView: (state: unknown, version: number) => Record<string, unknown>
  actions: readonly PanelActionDefinition[]
}
export interface PanelRuntimeAdapter {
  readonly target: PanelTarget
  revision: () => number
  read: (request: PanelReadRequest) => PanelReadResult | Promise<PanelReadResult>
  execute: (request: PanelActionRequest) => PanelActionResult | Promise<PanelActionResult>
  lifecycle?: PanelLifecycle
}

/** In-memory registration only. Loading third-party code or connecting model tools is a separate boundary. */
export class PanelRegistry {
  private definitions = new Map<string, PanelTypeDefinition>()
  private runtimes = new Map<string, { type: string; adapter: PanelRuntimeAdapter }>()
  register(definition: PanelTypeDefinition) {
    if (!/^[a-z][a-z0-9_.-]{0,79}$/i.test(definition.id) || this.definitions.has(definition.id)) throw new Error('面板类型无效或已注册')
    if (!Number.isInteger(definition.version) || definition.version < 1 || !definition.modes.length || !definition.modes.every(m => ['floating', 'canvas', 'docked'].includes(m))) throw new Error('面板版本或展示方式无效')
    if (![definition.minSize.width, definition.minSize.height].every(n => Number.isFinite(n) && n > 0)) throw new Error('面板最小尺寸无效')
    const actionIds = new Set<string>()
    for (const action of definition.actions) {
      if (!action.id || actionIds.has(action.id)) throw new Error('面板动作重复或无效')
      actionIds.add(action.id)
    }
    this.definitions.set(definition.id, definition)
    return () => {
      if ([...this.runtimes.values()].some(r => r.type === definition.id)) throw new Error('面板仍有活动实例，无法注销类型')
      this.definitions.delete(definition.id)
    }
  }
  get(type: string) { return this.definitions.get(type) }
  list() { return [...this.definitions.values()].map(d => ({ id: d.id, title: d.title, version: d.version, modes: [...d.modes] })) }
  attach(type: string, adapter: PanelRuntimeAdapter) {
    if (!this.definitions.has(type)) throw new Error('面板类型尚未注册')
    const key = this.key(adapter.target)
    if (this.runtimes.has(key)) throw new Error('同一面板实例不能重复挂载')
    this.runtimes.set(key, { type, adapter })
    return () => { if (this.runtimes.get(key)?.adapter === adapter) this.runtimes.delete(key) }
  }
  async read(request: PanelReadRequest) {
    const runtime = this.runtime(request)
    if (request.limit !== undefined && (!Number.isInteger(request.limit) || request.limit < 1 || request.limit > 32000)) throw new Error('读取范围无效')
    return runtime.adapter.read(request)
  }
  async execute(request: PanelActionRequest, authorization: { approved: boolean; readOnly: boolean }) {
    const runtime = this.runtime(request)
    const action = this.definitions.get(runtime.type)!.actions.find(a => a.id === request.action)
    if (!action) throw new Error('此面板不支持该动作')
    if (request.signal?.aborted) throw new DOMException('操作已取消', 'AbortError')
    if (runtime.adapter.revision() !== request.expectedRevision) throw new Error('面板已变化，请重新读取后再操作')
    if (authorization.readOnly && action.effect !== 'view') throw new Error('当前为只读权限')
    if (action.requiresApproval && !authorization.approved) throw new Error('此操作需要用户确认')
    if (!action.validate(request.parameters)) throw new Error('动作参数无效')
    return runtime.adapter.execute(request)
  }
  private key(target: PanelTarget) { return JSON.stringify([target.workspaceId, target.canvasId, target.instanceId]) }
  private runtime(target: PanelTarget) {
    const runtime = this.runtimes.get(this.key(target))
    if (!runtime) throw new Error('目标面板不属于指定项目和画布，或尚未挂载')
    return runtime
  }
}
export const panelRegistry = new PanelRegistry()
