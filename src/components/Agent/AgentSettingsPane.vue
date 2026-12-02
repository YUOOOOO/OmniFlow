<template>
  <section class="of-settings">
    <div class="of-section-heading">
      <button class="of-icon" type="button" aria-label="返回对话" @click="$emit('back')"><IconArrowLeft :size="18" /></button>
      <h3>Agent 设置</h3>
    </div>
    <nav class="of-settings-tabs" aria-label="Agent 设置分类">
      <button v-for="item in tabs" :key="item.id" type="button" :aria-pressed="tab === item.id"
        :class="{ active: tab === item.id }" @click="tab = item.id">{{ item.title }}</button>
    </nav>
    <div class="of-settings-scroll">
      <template v-if="tab === 'model'">
        <h4>当前模型</h4>
        <div class="of-setting-row">
          <span><strong>{{ store.config.model || '未配置模型' }}</strong><small>{{ providerName }}</small></span>
          <button class="of-secondary" type="button" @click="settings.open('models')">管理模型</button>
        </div>
      </template>
      <template v-else-if="tab === 'context'">
        <h4>自动附加的上下文</h4>
        <p>这些设置用于后续发送，并适用于所有 Agent 对话。手动引用的面板不受这些开关限制。</p>
        <label v-for="item in scopes" :key="item.id" class="of-setting-row">
          <span><strong>{{ item.name }}</strong><small>{{ item.description }}</small></span>
          <input type="checkbox" :checked="contextScope.includes(item.id)" :disabled="saving" @change="toggleScope(item.id)" />
        </label>
        <label class="of-field session-prompt"><span>自定义系统指令</span>
          <textarea v-model="systemPrompt" rows="5" maxlength="12000" :disabled="saving" />
        </label>
      </template>
      <template v-else>
        <h4>执行权限</h4>
        <div class="of-setting-row"><span><strong>只读对话</strong><small>可读取已附加的上下文并回答；不会运行命令、修改画布或调用 MCP。</small></span><IconShieldCheck :size="18" /></div>
      </template>
    </div>
    <footer v-if="tab === 'context'" class="of-settings-footer">
      <span role="status">{{ status }}</span>
      <button class="of-primary" type="button" :disabled="saving" @click="saveContext">{{ saving ? '保存中…' : '保存上下文设置' }}</button>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { IconArrowLeft, IconShieldCheck } from '@tabler/icons-vue'
import { useAgentStore } from '@/stores/agent'
import { useSettingsStore } from '@/stores/settings'
import type { AgentContextKey } from '@/types/agent'

defineEmits<{ back: [] }>()
const store = useAgentStore(), settings = useSettingsStore()
const tabs = [{ id: 'model', title: '模型' }, { id: 'context', title: '上下文' }, { id: 'permissions', title: '权限' }] as const
const tab = ref<(typeof tabs)[number]['id']>('model'), saving = ref(false), status = ref('')
const providerName = computed(() => ({ openai: 'OpenAI', custom: 'OpenAI 兼容服务', azure: 'Azure OpenAI', anthropic: 'Anthropic（未接入）' })[store.config.provider])
const scopes: { id: AgentContextKey; name: string; description: string }[] = [
  { id: 'selection', name: '当前激活面板', description: '附加当前激活的面板信息' },
  { id: 'canvas', name: '整个画布', description: '附加所有面板信息' },
  { id: 'workspace', name: '项目标识', description: '附加当前项目的 ID' },
]
const contextScope = ref<AgentContextKey[]>([]), systemPrompt = ref('')
watch([() => store.config.contextScope, () => store.config.systemPrompt], ([scope, prompt]) => {
  contextScope.value = [...(scope ?? ['selection'])]
  systemPrompt.value = prompt ?? ''
}, { immediate: true })
function toggleScope(id: AgentContextKey) {
  contextScope.value = contextScope.value.includes(id) ? contextScope.value.filter(key => key !== id) : [...contextScope.value, id]
  status.value = ''
}
async function saveContext() {
  if (saving.value) return
  saving.value = true
  status.value = ''
  try {
    await store.updateConfig({ contextScope: [...contextScope.value], systemPrompt: systemPrompt.value })
    status.value = '已保存。'
  } catch { status.value = '保存失败，请检查本机存储。' }
  finally { saving.value = false }
}
</script>

<style scoped>
.of-setting-row > span { min-width: 0; overflow-wrap: anywhere; }
.of-setting-row button { flex-shrink: 0; }
.session-prompt { margin-top: 18px; }
</style>
