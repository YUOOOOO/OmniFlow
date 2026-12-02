import { contextBridge, ipcRenderer } from 'electron'

/**
 * Electron Preload Script
 *
 * 提供安全的 IPC 通信接口，用于：
 * - 安全存储 API Key（使用 safeStorage）
 * - 其他需要 Node.js 权限的操作
 */

// 暴露安全的 API 到渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 安全存储 API
  secureStorage: {
    // 保存加密数据
    async set(key: string, value: string): Promise<void> {
      return ipcRenderer.invoke('secure-storage:set', key, value)
    },

    // 读取加密数据
    async get(key: string): Promise<string | null> {
      return ipcRenderer.invoke('secure-storage:get', key)
    },

    // 删除数据
    async delete(key: string): Promise<void> {
      return ipcRenderer.invoke('secure-storage:delete', key)
    },

    // 检查是否可用
    async isAvailable(): Promise<boolean> {
      return ipcRenderer.invoke('secure-storage:available')
    }
  },

  // 系统信息
  platform: process.platform,

  // 检查是否在 Electron 环境
  isElectron: true
})

// 类型声明
export interface ElectronAPI {
  secureStorage: {
    set(key: string, value: string): Promise<void>
    get(key: string): Promise<string | null>
    delete(key: string): Promise<void>
    isAvailable(): Promise<boolean>
  }
  platform: string
  isElectron: boolean
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
