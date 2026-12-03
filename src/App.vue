<template>
  <div class="omniflow-app">
    <div v-if="isDesktop" class="window-drag-region" aria-hidden="true" />
    <!-- 主画布（全屏） -->
    <InfiniteCanvas />

    <!-- AI Agent 全局入口 -->
    <AgentLauncher />
    <SettingsDialog />
    <WorkspacePanelSurfaces />
    <CanvasInteractionUI />
  </div>
</template>

<script setup lang="ts">
import InfiniteCanvas from '@/components/Canvas/InfiniteCanvas.vue';
import AgentLauncher from '@/components/Agent/AgentLauncher.vue';
import WorkspacePanelSurfaces from '@/components/Panels/WorkspacePanelSurfaces.vue';
import SettingsDialog from '@/components/Settings/SettingsDialog.vue';
import CanvasInteractionUI from '@/components/Panels/CanvasInteractionUI.vue';
import { onMounted, onUnmounted } from 'vue';
import { useSettingsStore } from '@/stores/settings';
const settings = useSettingsStore();
function settingsShortcut(event: KeyboardEvent) {
  if (event.isComposing || !(event.ctrlKey || event.metaKey) || event.altKey) return;
  if (event.code === 'Comma' || event.key === ',') { event.preventDefault(); settings.open(); }
  else if (event.key.toLowerCase() === 's') { event.preventDefault(); settings.saveProject(); }
}
onMounted(() => window.addEventListener('keydown', settingsShortcut));
onUnmounted(() => window.removeEventListener('keydown', settingsShortcut));

const isDesktop = !!window.electronAPI?.isElectron;
</script>

<style scoped>
.window-drag-region {
  position: fixed;
  top: 0;
  left: env(titlebar-area-x, 0px);
  width: env(titlebar-area-width, calc(100% - 150px));
  height: 36px;
  -webkit-app-region: drag;
  user-select: none;
  z-index: 50;
}

.omniflow-app {
  width: 100vw;
  height: 100vh;
  background: var(--surface-0);
  position: relative;
  overflow: hidden;
}

/* 浮动操作按钮 */
.fab {
  position: fixed;
  left: 24px;
  bottom: 24px;
  width: 56px;
  height: 56px;
  border-radius: 28px;
  border: none;
  background: var(--activity-green);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(77, 217, 100, 0.4);
  transition: all 150ms ease-out;
  z-index: 999;
}

.fab:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 20px rgba(77, 217, 100, 0.5);
}

.fab:active {
  transform: scale(0.95);
}
</style>
