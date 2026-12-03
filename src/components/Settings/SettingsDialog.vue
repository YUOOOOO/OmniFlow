<template>
  <SurfaceHost surface-id="settings" title="设置" content-class="settings-dialog" @hide="settings.close()" @keydown.esc="requestClose">
      <div class="settings-layout">
        <nav aria-label="设置分类">
          <button v-for="item in sections" :key="item.id" type="button"
            :aria-current="settings.section === item.id ? 'page' : undefined" @click="settings.section = item.id">
            <component :is="item.icon" :size="17" />{{ item.label }}
          </button>
        </nav>
        <section :key="settings.section" class="settings-content" :data-surface-scroll="`settings-${settings.section}`" aria-labelledby="settings-section-title">
          <h3 id="settings-section-title">{{ sections.find(item => item.id === settings.section)?.label }}</h3>
          <template v-if="settings.section === 'project'">
            <form class="settings-form" @submit.prevent="renameProject">
              <label>项目名称<input v-model="projectName" maxlength="80" required :disabled="!workspace.activeWorkspace" /></label>
              <div class="actions"><button type="submit" :disabled="!workspace.activeWorkspace || !projectName.trim() || projectName.trim() === workspace.activeWorkspace.name">保存名称</button></div>
            </form>
            <label class="setting-row"><span>自动保存画布</span><input type="checkbox" :checked="settings.autosave" @change="settings.setAutosave(($event.target as HTMLInputElement).checked)" /></label>
            <div class="setting-row"><span>保存位置<small>本机应用存储，不能在此选择文件夹。</small></span><button type="button" @click="settings.saveProject()">立即保存画布</button></div>
            <p v-if="settings.status" class="note" role="status">{{ settings.status }}</p>
          </template>
          <form v-else-if="settings.section === 'models'" class="settings-form" @submit.prevent="saveModel">
            <fieldset :disabled="loadingModel || savingModel">
              <label>服务商<select v-model="model.provider"><option value="openai">OpenAI</option><option value="custom">OpenAI 兼容服务</option><option value="azure">Azure OpenAI</option></select></label>
              <label>{{ model.provider === 'azure' ? '完整部署端点（含 api-version）' : 'API 地址' }}
                <input v-model.trim="model.baseURL" type="url" autocomplete="off" spellcheck="false"
                  :required="model.provider !== 'openai'" :placeholder="model.provider === 'openai' ? 'https://api.openai.com/v1' : undefined" />
              </label>
              <label>模型 ID<input v-model.trim="model.model" spellcheck="false" required /></label>
              <label>API Key
                <input v-model.trim="newKey" type="password" autocomplete="new-password" spellcheck="false"
                  :placeholder="agent.config.apiKey ? '已保存，留空保留' : '输入密钥'" />
                <small>{{ desktop ? '密钥使用系统安全存储。' : '浏览器预览仅在当前页面的内存中保留密钥。' }}</small>
              </label>
              <div class="number-fields">
                <label>最大输出 tokens<input v-model.number="model.maxTokens" type="number" min="1" max="128000" step="1" required /></label>
                <label>Temperature<input v-model.number="model.temperature" type="number" min="0" max="2" step="any" required /></label>
              </div>
              <div class="actions">
                <button type="button" v-if="agent.config.apiKey" @click="clearKey">清除密钥</button>
                <button class="primary" type="submit">{{ savingModel ? '保存中…' : '保存连接配置' }}</button>
              </div>
            </fieldset>
            <p v-if="modelMessage" class="note" role="status">{{ modelMessage }}</p>
          </form>
          <template v-else-if="settings.section === 'mcp'">
            <p class="note">未连接：当前版本未接入真实 MCP 运行服务，以下仅显示已登记的配置。</p>
            <ul v-if="mcp.servers.length" class="settings-list">
              <li v-for="server in mcp.servers" :key="server.config.id" class="setting-row">
                <span>{{ server.config.name }}<small>{{ server.config.description || 'MCP 服务' }}</small></span><span>未连接</span>
              </li>
            </ul>
            <p v-else class="note">当前没有已登记的 MCP 服务。</p>
          </template>
          <template v-else-if="settings.section === 'appearance'">
            <label class="setting-row"><span>主题</span>
              <select :value="settings.theme" @change="changeTheme">
                <option value="system">跟随系统</option><option value="dark">深色</option><option value="light">浅色</option>
              </select>
            </label>
            <label class="setting-row"><span>画布背景网格</span><input type="checkbox" :checked="settings.grid" @change="settings.setGrid(($event.target as HTMLInputElement).checked)" /></label>
          </template>
          <template v-else-if="settings.section === 'plugins'">
            <p class="note">本地开发插件随应用源码注册。禁用只隐藏入口并暂停内容访问，已保存的卡片数据保留。</p>
            <div v-for="plugin in registeredPlugins" :key="plugin.id" class="setting-row"><span>{{ plugin.name }}<small>{{ plugin.id }} · {{ plugin.version }}</small></span><label><input type="checkbox" :checked="plugins.enabled(plugin.id)" @change="plugins.setEnabled(plugin.id,($event.target as HTMLInputElement).checked)" /> 启用</label></div>
            <p v-if="plugins.error" role="alert">{{ plugins.error }}</p>
          </template>
          <component v-else-if="pluginPage" :is="pluginPage.component" :key="pluginPage.key" />
          <p v-else-if="settings.section.startsWith('plugin:')" class="note">该插件页面未启用或已移除，卡片数据仍保留。</p>
          <dl v-else class="settings-list">
            <div v-for="shortcut in shortcuts" :key="shortcut.label" class="setting-row"><dt>{{ shortcut.label }}</dt><dd><kbd>{{ shortcut.key }}</kbd></dd></div>
          </dl>
        </section>
      </div>
  </SurfaceHost>
</template>

<script setup lang="ts">
import { computed,reactive, ref, watch,type Component } from 'vue'
import { usePluginStore } from '@/stores/plugins'
import { listPlugins } from '@/core/plugins/registry'
import type { SettingsSection } from '@/stores/settings'
import SurfaceHost from '@/components/Panels/SurfaceHost.vue'
import { useSurfaceStore } from '@/stores/surfaces'
import { useInteractionStore } from '@/stores/interaction'
import { IconCpu, IconFolder, IconKeyboard, IconPalette, IconPlug, IconX } from '@tabler/icons-vue'
import { useAgentStore } from '@/stores/agent'
import { useMCPStore } from '@/stores/mcp'
import { useSettingsStore } from '@/stores/settings'
import { useWorkspaceStore } from '@/stores/workspace'

const settings = useSettingsStore(), workspace = useWorkspaceStore(), agent = useAgentStore(), mcp = useMCPStore()
const surfaces=useSurfaceStore(),interaction=useInteractionStore()
function requestClose(){if(surfaces.current.settings.mode==='canvas')interaction.requestClose('关闭设置卡片？',()=>settings.close(),'关闭后保留已保存配置，未保存的表单不会自动应用。');else settings.close()}
const desktop = !!window.electronAPI?.isElectron
const plugins=usePluginStore()
const registeredPlugins=listPlugins()
const pluginPage=computed(()=>plugins.settingsPages.find(p=>p.key===settings.section))
const coreSections = [
  { id: 'project', label: '当前项目', icon: IconFolder }, { id: 'models', label: '模型服务', icon: IconCpu },
  { id: 'mcp', label: 'MCP', icon: IconPlug }, { id: 'appearance', label: '外观', icon: IconPalette },
  { id: 'shortcuts', label: '快捷键', icon: IconKeyboard },
  { id:'plugins',label:'插件',icon:IconPlug },
] as const
const sections=computed<Array<{id:SettingsSection;label:string;icon:Component}>>(()=>[...coreSections,...plugins.settingsPages.map(p=>({id:p.key as SettingsSection,label:p.title,icon:IconPlug}))])
const shortcuts = [
  { label: '打开设置', key: 'Ctrl / ⌘ + ,' }, { label: '关闭设置', key: 'Esc' },
  { label: '打开或收起 Agent', key: 'Ctrl / ⌘ + J' }, { label: '选择工具', key: 'V' },
  { label: '平移工具', key: 'H' }, { label: '临时平移', key: '按住空格' },
]
const projectName = ref('')
watch([() => workspace.activeWorkspace?.id, () => workspace.activeWorkspace?.name], () => {
  projectName.value = workspace.activeWorkspace?.name ?? ''
}, { immediate: true })
function renameProject() {
  const project = workspace.activeWorkspace, name = projectName.value.trim()
  if (project && name && name !== project.name) workspace.updateWorkspace(project.id, { name })
}
function changeTheme(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value === 'system' || value === 'dark' || value === 'light') settings.setTheme(value)
}

const model = reactive({ provider: agent.config.provider, baseURL: '', model: '', maxTokens: 4096, temperature: 0.7 })
const newKey = ref(''), loadingModel = ref(false), savingModel = ref(false), modelMessage = ref('')
watch([() => workspace.activeWorkspaceId, () => agent.config.provider, () => agent.config.baseURL, () => agent.config.model], async (_, __, onCleanup) => {
  newKey.value = ''
  modelMessage.value = ''
  mcp.refreshServers()
  let current = true
  onCleanup(() => { current = false })
  loadingModel.value = true
  try {
    await agent.initialize()
    if (!current) return
    const { provider, baseURL, model: modelId, maxTokens, temperature } = agent.config
    Object.assign(model, { provider: provider === 'anthropic' ? 'custom' : provider, baseURL, model: modelId, maxTokens, temperature })
  } catch {
    if (current) modelMessage.value = '读取模型配置失败。'
  } finally {
    if (current) loadingModel.value = false
  }
}, { immediate: true })

function validateEndpoint() {
  if (!model.baseURL) return model.provider === 'openai'
  try {
    const url = new URL(model.baseURL)
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.hash) return false
    if (model.provider !== 'azure') return !url.search
    return /\/openai\/deployments\/[^/]+\/chat\/completions\/?$/.test(url.pathname)
      && !!url.searchParams.get('api-version') && [...url.searchParams.keys()].every(key => key === 'api-version')
  } catch { return false }
}
async function saveModel() {
  if (savingModel.value || loadingModel.value) return
  if (!validateEndpoint()) {
    modelMessage.value = '请填写有效的 API 地址。不要在 URL 中填写凭据；Azure 地址仅接受 api-version 参数。'
    return
  }
  if (!model.model || !Number.isInteger(model.maxTokens) || model.maxTokens < 1 || model.maxTokens > 128000
    || !Number.isFinite(model.temperature) || model.temperature < 0 || model.temperature > 2) {
    modelMessage.value = '请检查模型 ID、输出上限和 Temperature。'
    return
  }
  if (!newKey.value && agent.config.apiKey && (agent.config.provider !== model.provider || agent.config.baseURL.trim() !== model.baseURL)) {
    modelMessage.value = '更改服务商或地址时，请重新输入密钥，或先清除旧密钥。'
    return
  }
  await writeModel({ ...model, ...(newKey.value ? { apiKey: newKey.value } : {}) }, '模型配置已保存。')
}
async function clearKey() {
  if (window.confirm('清除已保存的 API Key？清除后，Agent 将不能向模型发送消息，直到重新配置。')) {
    await writeModel({ apiKey: '' }, 'API Key 已清除。')
  }
}
async function writeModel(updates: Parameters<typeof agent.updateConfig>[0], success: string) {
  if (savingModel.value || loadingModel.value) return
  savingModel.value = true
  modelMessage.value = ''
  try {
    await agent.updateConfig(updates)
    newKey.value = ''
    modelMessage.value = success
  } catch {
    modelMessage.value = '保存失败，请检查本机存储权限与系统安全存储。'
  } finally { savingModel.value = false }
}
</script>

<style scoped>
.settings-dialog { padding: 0; max-width: none; max-height: none; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 14px; background: var(--surface-1); color: var(--text-primary); box-shadow: 0 24px 72px #0006; font-size: 14px; }
.settings-dialog[open] { display: flex; flex-direction: column; }
.settings-dialog::backdrop { background: #0008; }
.settings-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 18px; border-bottom: 1px solid var(--border-strong); }
.settings-header h2 { font-size: 17px; }
.settings-layout { display: grid; grid-template-columns: clamp(94px, 27%, 176px) minmax(0, 1fr); flex: 1; min-height: 0; }
.settings-layout nav { display: flex; flex-direction: column; gap: 4px; padding: 12px 8px; overflow: auto; border-right: 1px solid var(--border-strong); background: var(--surface-0); }
.settings-dialog button, .settings-dialog input, .settings-dialog select { font: inherit; color: inherit; }
.settings-dialog button, .settings-dialog select, .settings-form input { border: 1px solid var(--border-strong); border-radius: 7px; background: var(--surface-2); padding: 6px 10px; }
.settings-dialog button { cursor: pointer; }
.settings-dialog button:hover, .settings-layout nav [aria-current] { background: var(--surface-hover); }
.settings-dialog button:disabled { opacity: .55; cursor: default; }
.settings-header .close-button { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border-color: transparent; background: transparent; }
.settings-layout nav button { display: flex; align-items: center; gap: 8px; text-align: left; padding: 8px; background: transparent; border-color: transparent; }
.settings-layout nav [aria-current] { border-color: var(--border-strong); font-weight: 600; }
.settings-content { min-width: 0; overflow: auto; overscroll-behavior: contain; padding: 20px clamp(12px, 4vw, 30px); }
.settings-content h3 { margin-bottom: 14px; font-size: 16px; }
.settings-form, .settings-form fieldset { display: grid; gap: 10px; min-width: 0; border: 0; }
.settings-form label { display: grid; gap: 5px; min-width: 0; }
.settings-form input, .settings-form select { width: 100%; min-width: 0; }
.settings-form .number-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: 10px; }
.settings-dialog small { display: block; margin-top: 3px; color: var(--text-secondary); font-size: 12px; }
.setting-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 12px 0; border-bottom: 1px solid var(--border-strong); overflow-wrap: anywhere; }
.settings-list { list-style: none; }
.actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.settings-dialog .primary { border-color: var(--border-focus); }
.note { margin-top: 10px; color: var(--text-secondary); line-height: 1.5; }
kbd { padding: 2px 5px; border: 1px solid var(--border-strong); border-radius: 4px; font-size: 12px; }
@media (max-width: 440px) { .settings-layout nav button { font-size: 12px; padding-inline: 5px; gap: 4px; } .settings-layout nav svg { width: 14px; flex-shrink: 0; } }
</style>
