<template>
  <SurfaceHost v-for="panel in cards" :key="surfaces.key(panelSurfaceId(panel.id))"
    :surface-id="panelSurfaceId(panel.id)" :title="panel.title">
    <div class="workspace-card-content" data-surface-scroll="content">
      <PluginCardContent v-if="panel.data?.pluginId" :instance-id="panel.id" />
      <div v-else class="terminal-placeholder"><PhTerminal :size="32" weight="duotone" /><span>terminal 面板内容</span></div>
    </div>
  </SurfaceHost>
</template>
<script setup lang="ts">
import { computed, watch } from 'vue'
import { PhTerminal } from '@phosphor-icons/vue'
import SurfaceHost from './SurfaceHost.vue'
import PluginCardContent from '@/components/Plugins/PluginCardContent.vue'
import { usePanelStore } from '@/stores/panels'
import { panelSurfaceId, useSurfaceStore, usesPanelSurface } from '@/stores/surfaces'
import { useWorkspaceStore } from '@/stores/workspace'

const panels = usePanelStore(), surfaces = useSurfaceStore(), workspace = useWorkspaceStore()
const cards = computed(() => panels.panels.filter(usesPanelSurface))
watch([cards, () => workspace.activeWorkspaceId], ([cards]) => {
  for (const card of cards) surfaces.ensurePanel(card)
}, { immediate: true })
</script>
<style scoped>
.workspace-card-content{flex:1;min-height:0;overflow:auto}
.terminal-placeholder{display:flex;height:100%;align-items:center;justify-content:center;gap:10px;flex-direction:column;color:var(--text-muted);font-size:13px}
</style>
