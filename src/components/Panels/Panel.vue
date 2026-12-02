<template>
  <div
    class="panel"
    :style="panelStyle"
    :class="{ focused: isFocused }"
    @mousedown="onPanelClick"
    @contextmenu.prevent.stop="interaction.openMenu({kind:'panel',id:props.id,x:$event.clientX,y:$event.clientY})"
  >
    <!-- 面板头部 -->
    <div class="panel-header">
      <div class="panel-title-wrapper">
        <div class="panel-type-indicator" :style="{ background: panelColor }" />
        <span class="panel-title">{{ title }}</span>
      </div>
      <div class="panel-actions nodrag nopan">
        <button class="panel-btn" @click.stop="onMinimize" :title="minimized ? '展开' : '最小化'">
          <PhMinus v-if="!minimized" :size="14" weight="bold" />
          <PhSquare v-else :size="14" weight="bold" />
        </button>
        <button class="panel-btn" @click.stop="onClose" title="关闭">
          <PhX :size="14" weight="bold" />
        </button>
      </div>
    </div>

    <!-- 面板内容 -->
    <div v-show="!minimized" class="panel-content nodrag nopan nowheel">
      <slot>
        <div class="panel-placeholder">
          <PhTerminal :size="32" weight="duotone" class="placeholder-icon" />
          <p class="placeholder-text">{{ type }} 面板内容</p>
        </div>
      </slot>
    </div>

    <!-- 调整大小手柄 -->
    <div
      v-show="!minimized"
      class="resize-handle"
      @mousedown.stop="onResizeStart"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { useVueFlow } from '@vue-flow/core';
import { 
  PhMinus, 
  PhSquare, 
  PhX,
  PhTerminal
} from '@phosphor-icons/vue';
import { usePanelStore } from '@/stores/panels';
import { useInteractionStore } from '@/stores/interaction';
import type { PanelType } from '@/types/panel';

const props = defineProps<{
  id: string;
  type: PanelType;
  title: string;
  position: { x: number; y: number };
  size: { w: number; h: number };
  zIndex: number;
  minimized: boolean;
}>();

const panelStore = usePanelStore();
const interaction = useInteractionStore();
const { viewport, nodesDraggable } = useVueFlow();
let cleanupResize: (() => void) | undefined;
onBeforeUnmount(() => cleanupResize?.());

const panelStyle = computed(() => ({
  width: '100%',
  height: '100%',
  zIndex: props.zIndex
}));

const isFocused = computed(() => panelStore.activePanel === props.id);

const panelColor = computed(() => {
  const colors: Record<PanelType, string> = {
    terminal: 'var(--panel-terminal)',
    editor: 'var(--panel-editor)',
    browser: 'var(--panel-browser)',
    chat: 'rgb(var(--agent-rgb))',
    custom: 'var(--text-muted)'
  };
  return colors[props.type] || colors.custom;
});

function onPanelClick() {
  panelStore.setActivePanel(props.id);
}

function onResizeStart(e: MouseEvent) {
  if (e.button !== 0 || !nodesDraggable.value) return;
  e.preventDefault();
  cleanupResize?.();
  const startX = e.clientX;
  const startY = e.clientY;
  const zoom = viewport.value.zoom;
  const startSize = { ...props.size };

  function onMouseMove(event: MouseEvent) {
    panelStore.updatePanel(props.id, {
      size: {
        w: Math.max(200, startSize.w + (event.clientX - startX) / zoom),
        h: Math.max(150, startSize.h + (event.clientY - startY) / zoom)
      }
    });
  }

  function onMouseUp() {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('blur', onMouseUp);
    cleanupResize = undefined;
  }

  cleanupResize = onMouseUp;
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onMouseUp);
}

function onMinimize() {
  panelStore.updatePanel(props.id, {
    minimized: !props.minimized
  });
}

function onClose() {
  interaction.requestClose('关闭卡片？', () => panelStore.removePanel(props.id));
}
</script>

<style scoped>
.panel {
  position: absolute;
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px var(--shadow-node);
  transition: box-shadow 150ms ease-out, border-color 150ms ease-out;
}

.panel.focused {
  border-color: var(--border-focus);
  box-shadow: 0 2px 12px var(--shadow-node-focused);
}

/* 面板头部 */
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  background: var(--surface-3);
  border-bottom: 1px solid var(--border-subtle);
  cursor: move;
  user-select: none;
}

.panel-title-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.panel-type-indicator {
  width: 3px;
  height: 16px;
  border-radius: 2px;
  flex-shrink: 0;
}

.panel-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-actions {
  display: flex;
  gap: 4px;
}

.panel-btn {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 150ms ease-out;
}

.panel-btn:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}

/* 面板内容 */
.panel-content {
  padding: 16px;
  overflow: auto;
  color: var(--text-primary);
  background: var(--surface-1);
}

.panel-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-muted);
}

.placeholder-icon {
  margin-bottom: 12px;
  opacity: 0.5;
}

.placeholder-text {
  font-size: 13px;
}

/* 调整大小手柄 */
.resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
}

.resize-handle::after {
  content: '';
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 8px;
  height: 8px;
  border-right: 2px solid var(--border-strong);
  border-bottom: 2px solid var(--border-strong);
  border-radius: 0 0 2px 0;
}

.panel.focused .resize-handle::after {
  border-color: var(--border-focus);
}
</style>
