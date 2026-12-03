<template><div class="notes-plugin"><textarea :value="String(state.text || '')" :placeholder="placeholder" aria-label="笔记正文" maxlength="100000" @input="$emit('update',{...state,text:($event.target as HTMLTextAreaElement).value})" /><footer>{{ String(state.text || '').length }} 字 · 独立保存到当前项目</footer></div></template>
<script setup lang="ts">
import { computed } from 'vue'
import { usePluginStore } from '@/stores/plugins'
defineProps<{state:Record<string,unknown>;instanceId:string}>()
defineEmits<{update:[state:Record<string,unknown>]}>()
const plugins=usePluginStore()
const placeholder=computed(()=>String(plugins.preference('local.notes').placeholder || '写下你的想法…'))
</script>
<style scoped>.notes-plugin{display:flex;flex-direction:column;height:100%;min-height:0}.notes-plugin textarea{width:100%;flex:1;resize:none;min-height:80px;border:0;outline:0;padding:16px;font:14px/1.8 var(--font-sans);background:var(--surface-1);color:var(--text-primary)}footer{padding:6px 12px;font-size:10px;color:var(--text-muted);border-top:1px solid var(--border-subtle)}</style>
