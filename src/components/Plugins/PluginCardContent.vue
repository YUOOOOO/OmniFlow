<template><div class="plugin-card-content"><component v-if="available && definition" :is="definition.component" :instance-id="instanceId" :state="panel?.data?.state || {}" @update="update" /><div v-else class="plugin-unavailable"><strong>插件未启用或不可用</strong><p>{{ panel?.data?.pluginId }} · 卡片数据仍保留</p><button @click="settings.open('plugins')">管理插件</button></div><p v-if="error" role="alert">{{ error }}</p></div></template>
<script setup lang="ts">
import { computed,onErrorCaptured,ref } from 'vue'
import { getPluginCard } from '@/core/plugins/registry'
import { usePanelStore } from '@/stores/panels'
import { usePluginStore } from '@/stores/plugins'
import { useSettingsStore } from '@/stores/settings'
const props=defineProps<{instanceId:string}>(),panels=usePanelStore(),plugins=usePluginStore(),settings=useSettingsStore(),error=ref('')
const panel=computed(()=>panels.getPanelById(props.instanceId)),definition=computed(()=>getPluginCard(panel.value?.data?.pluginId,panel.value?.data?.cardType)),available=computed(()=>plugins.enabled(panel.value?.data?.pluginId))
function update(state:Record<string,unknown>){try{plugins.update(props.instanceId,state);error.value=''}catch(e){error.value=e instanceof Error?e.message:'插件状态更新失败'}}
onErrorCaptured(()=>{error.value='插件页面发生错误，已保存内容仍保留';return false})
</script>
<style scoped>.plugin-card-content{height:100%;min-height:0;overflow:auto}.plugin-unavailable{padding:20px;text-align:center;color:var(--text-secondary);font-size:12px}.plugin-unavailable p{margin:12px 0}.plugin-unavailable button{padding:7px 12px;border-radius:7px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text-primary);cursor:pointer}</style>
