/**
 * 工作区 Store
 *
 * 管理多个工作区，每个工作区包含独立的画布和 Agent 会话
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { nanoid } from 'nanoid'

export interface Workspace {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  canvasId?: string
}

export const useWorkspaceStore = defineStore('workspace', () => {
  // ========== 状态 ==========

  const workspaces = ref<Workspace[]>([])
  const activeWorkspaceId = ref<string>('')

  // ========== 计算属性 ==========

  const activeWorkspace = computed(() => {
    return workspaces.value.find(w => w.id === activeWorkspaceId.value)
  })

  // ========== 初始化 ==========

  function initialize() {
    try {
      // 从本地存储加载工作区
      const savedWorkspaces = localStorage.getItem('omniflow_workspaces')
      if (savedWorkspaces) {
        workspaces.value = JSON.parse(savedWorkspaces)
      }

      // 加载活动工作区
      const savedActiveId = localStorage.getItem('omniflow_active_workspace')
      if (savedActiveId && workspaces.value.some(w => w.id === savedActiveId)) {
        activeWorkspaceId.value = savedActiveId
      } else if (workspaces.value.length > 0) {
        activeWorkspaceId.value = workspaces.value[0].id
      } else {
        // 创建默认工作区
        createWorkspace('默认工作区')
      }

      saveActiveWorkspace()
    } catch (error) {
      console.error('Failed to initialize workspace store:', error)
      // 失败时创建默认工作区
      createWorkspace('默认工作区')
    }
  }

  // ========== 工作区管理 ==========

  function createWorkspace(name: string): string {
    const now = new Date().toISOString()
    const newWorkspace: Workspace = {
      id: nanoid(),
      name,
      createdAt: now,
      updatedAt: now
    }

    workspaces.value.push(newWorkspace)
    activeWorkspaceId.value = newWorkspace.id

    saveWorkspaces()
    saveActiveWorkspace()

    return newWorkspace.id
  }

  function switchWorkspace(id: string) {
    if (!workspaces.value.some(w => w.id === id)) {
      console.error('Workspace not found:', id)
      return
    }

    activeWorkspaceId.value = id
    saveActiveWorkspace()
  }

  function deleteWorkspace(id: string) {
    workspaces.value = workspaces.value.filter(w => w.id !== id)

    if (id === activeWorkspaceId.value) {
      if (workspaces.value.length > 0) {
        switchWorkspace(workspaces.value[0].id)
      } else {
        createWorkspace('默认工作区')
      }
    }

    saveWorkspaces()
  }

  function updateWorkspace(id: string, updates: Partial<Workspace>) {
    const workspace = workspaces.value.find(w => w.id === id)
    if (workspace) {
      Object.assign(workspace, updates)
      workspace.updatedAt = new Date().toISOString()
      saveWorkspaces()
    }
  }

  // ========== 持久化 ==========

  function saveWorkspaces() {
    try {
      localStorage.setItem('omniflow_workspaces', JSON.stringify(workspaces.value))
    } catch (error) {
      console.error('Failed to save workspaces:', error)
    }
  }

  function saveActiveWorkspace() {
    try {
      localStorage.setItem('omniflow_active_workspace', activeWorkspaceId.value)
    } catch (error) {
      console.error('Failed to save active workspace:', error)
    }
  }

  return {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    initialize,
    createWorkspace,
    switchWorkspace,
    deleteWorkspace,
    updateWorkspace
  }
})
