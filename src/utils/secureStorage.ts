/** Credentials are encrypted by Electron; browser previews keep them in memory only. */
const PREFIX = 'omniflow_secure_'
class SecureStorage {
  private memory = new Map<string, string>()
  private get api() { return typeof window === 'undefined' ? undefined : (window as any).electronAPI }
  async set(key: string, value: string): Promise<void> {
    localStorage.removeItem(PREFIX + key)
    if (this.api?.isElectron) {
      if (!await this.api.secureStorage.isAvailable()) throw new Error('系统安全存储不可用，未保存密钥')
      await this.api.secureStorage.set(PREFIX + key, value)
    } else {
      this.memory.set(key, value)
    }
  }
  async get(key: string): Promise<string | null> {
    // Remove the previous implementation's insecure copy without reading it.
    localStorage.removeItem(PREFIX + key)
    if (this.api?.isElectron) return this.api.secureStorage.get(PREFIX + key)
    return this.memory.get(key) ?? null
  }
  async delete(key: string): Promise<void> {
    this.memory.delete(key)
    localStorage.removeItem(PREFIX + key)
    if (this.api?.isElectron) await this.api.secureStorage.delete(PREFIX + key)
  }
  async isAvailable(): Promise<boolean> {
    return this.api?.isElectron ? this.api.secureStorage.isAvailable() : false
  }
  isSecure(): boolean { return this.api?.isElectron === true }
}
export const secureStorage = new SecureStorage()
export interface SecureStorageAdapter {
  set(key: string, value: string): Promise<void>
  get(key: string): Promise<string | null>
  delete(key: string): Promise<void>
  isAvailable(): Promise<boolean>
  isSecure(): boolean
}
