<!-- Global launcher; view lifetime does not own streams or drafts. -->
<template>
  <button v-if="!store.visible" class="of-launcher" aria-label="打开 Agent 助手" title="打开 Agent · Ctrl / ⌘ + J" @click="store.show()"><IconMovie :size="22" /><span>Agent</span><i v-if="store.runningIds.length" /></button>
  <AgentFloatingWindow />
</template>
<script setup lang="ts">
import { onMounted,onUnmounted } from 'vue'
import { IconMovie } from '@tabler/icons-vue'
import { useAgentStore } from '@/stores/agent'
import AgentFloatingWindow from './AgentFloatingWindow.vue'
const store=useAgentStore()
function shortcut(e:KeyboardEvent){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='j'){e.preventDefault();store.toggle()}}
onMounted(()=>{void store.initialize();window.addEventListener('keydown',shortcut)})
onUnmounted(()=>window.removeEventListener('keydown',shortcut))
</script>
<style scoped>
.of-launcher{position:fixed;right:24px;bottom:24px;z-index:9999;display:flex;align-items:center;gap:9px;height:48px;padding:0 17px;border:1px solid #ffffff1a;border-radius:18px;background:#292c33;color:#d8deef;box-shadow:0 8px 32px #0005;cursor:pointer;font:12px 'Segoe UI',sans-serif;transition:transform .2s,background .2s}.of-launcher:hover{background:#343844;transform:translateY(-2px)}.of-launcher:focus-visible{outline:2px solid #bac7ff;outline-offset:3px}.of-launcher i{position:absolute;top:8px;right:9px;width:6px;height:6px;border-radius:50%;background:#b9c7ff}
</style>
