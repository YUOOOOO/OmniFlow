<template>
  <div ref="container" class="infinite-canvas" :class="{ 'is-panning': isPanning }" @pointerdown.capture="beginBoxSelection" @contextmenu.prevent="canvasContextMenu">
    <VueFlow
      v-model:nodes="nodes"
      :min-zoom="0.2" :max-zoom="8"
      :snap-to-grid="true" :snap-grid="[20, 20]"
      :pan-on-drag="isPanning ? true : [1]"
      :selection-key-code="false"
      :pan-activation-key-code="null"
      :delete-key-code="null"
      :nodes-draggable="!isPanning"
      :elements-selectable="!isPanning"
      :nodes-connectable="false"
      :auto-pan-on-node-focus="false" :auto-pan-on-node-drag="false"
      @selection-change="selectionChanged" @pane-click="clearPaneSelection"
      :selection-mode="SelectionMode.Partial"
      :pan-on-scroll="true" :zoom-on-pinch="true"
      :zoom-on-scroll="false" :zoom-on-double-click="false"
      @node-drag-stop="syncPositions"
      @pane-ready="canvasReady = true; restoreViewport()"
    >
      <Background v-if="showGrid" :gap="20" :size="1.3" pattern-color="var(--text-muted)" :variant="BackgroundVariant.Dots" />
      <template #node-panel="nodeProps"><PanelNode v-bind="nodeProps" /></template>
      <template #node-surface="nodeProps"><SurfaceNode v-bind="nodeProps" /></template>
    </VueFlow>

    <div v-if="selectionBox" class="canvas-selection-outline" :style="{left:`${selectionBox.x}px`,top:`${selectionBox.y}px`,width:`${selectionBox.width}px`,height:`${selectionBox.height}px`}" />
    <div v-if="!nodes.length" class="empty-state">
      <PhSquaresFour :size="56" weight="duotone" />
      <h3>从这里开始你的工作空间</h3>
      <p>点击底部 + 添加面板 · V 选择 · H 拖拽 · 按住空格平移</p>
    </div>

    <div class="canvas-dock" role="toolbar" aria-label="画布工具">
      <button type="button" title="选择 (V)" aria-label="选择 (V)" :aria-pressed="!isPanning" :class="{ active: !isPanning }" @click="mode = 'select'"><PhCursor :size="20" /></button>
      <button type="button" title="拖拽画布 (H)，按住空格临时平移" aria-label="拖拽画布 (H)" :aria-pressed="isPanning" :class="{ active: isPanning }" @click="mode = 'pan'"><PhHand :size="20" /></button>
      <span class="separator" />
      <button type="button" title="添加面板" aria-label="添加面板" @click="addPanel"><PhPlus :size="20" /></button>
      <button type="button" title="背景网格" aria-label="背景网格" :aria-pressed="showGrid" :class="{ active: showGrid }" @click="showGrid = !showGrid"><PhDotsNine :size="20" /></button>
      <span class="separator" />
      <button type="button" title="缩小" aria-label="缩小" :disabled="viewport.zoom <= 0.2" @click="zoomOut()"><PhMinus :size="18" /></button>
      <button type="button" class="zoom-label" title="恢复 100%" aria-label="恢复百分之百缩放" @click="zoomTo(1)">{{ Math.round(viewport.zoom * 100) }}%</button>
      <button type="button" title="放大" aria-label="放大" :disabled="viewport.zoom >= 8" @click="zoomIn()"><PhPlus :size="18" /></button>
      <button type="button" title="适应全部面板" aria-label="适应全部面板" :disabled="!nodes.length" @click="fitView({ padding: 0.2, duration: 200 })"><PhCornersOut :size="20" /></button>
      <span class="separator" /><CanvasMoreMenu />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { VueFlow, useVueFlow, SelectionMode, type Node } from '@vue-flow/core';
import { Background, BackgroundVariant } from '@vue-flow/background';
import { PhSquaresFour, PhCursor, PhHand, PhPlus, PhMinus, PhDotsNine, PhCornersOut } from '@phosphor-icons/vue';
import { usePanelStore } from '@/stores/panels';
import PanelNode from './PanelNode.vue';
import SurfaceNode from './SurfaceNode.vue';
import { useSurfaceStore,usesPanelSurface,panelSurfaceId,type PanelSurfaceId } from '@/stores/surfaces';
import CanvasMoreMenu from '@/components/Settings/CanvasMoreMenu.vue';
import { useSettingsStore } from '@/stores/settings';
import { useWorkspaceStore } from '@/stores/workspace';
import { useCanvasGestures } from '@/composables/useCanvasGestures';
import { useInteractionStore } from '@/stores/interaction';
import { usePluginStore } from '@/stores/plugins';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';

const panelStore = usePanelStore();
const container = ref<HTMLElement | null>(null);
const mode = ref<'select' | 'pan'>('select');
const spacePressed = ref(false);
const settings = useSettingsStore();
const workspace = useWorkspaceStore();
const surfaces = useSurfaceStore();
const releaseCanvasBridge = surfaces.setCanvasBridge(() => { const bounds=container.value?.getBoundingClientRect(); return screenToFlowCoordinate({x:bounds ? bounds.left+bounds.width/2 : innerWidth/2,y:bounds ? bounds.top+bounds.height/2 : innerHeight/2}); });
onBeforeUnmount(releaseCanvasBridge);
watch(() => Object.values(surfaces.current).map(s => `${s.mode}:${s.visible}:${s.dockedWidth}`).join(), () => { const dock=Object.values(surfaces.current).find(s => s.mode==='docked' && s.visible); document.documentElement.style.setProperty('--agent-dock-width',dock ? `${dock.dockedWidth}px` : '0px'); },{immediate:true});
const showGrid = computed({get: () => settings.grid, set: value => settings.setGrid(value)});
const isPanning = computed(() => mode.value === 'pan' || spacePressed.value);
watch(isPanning,value=>{surfaces.panning=value;document.documentElement.classList.toggle('canvas-space-pan',value)},{immediate:true,flush:'sync'});
const { viewport, getNodes, fitView, zoomIn, zoomOut, zoomTo, screenToFlowCoordinate, setViewport } = useVueFlow();
const interaction=useInteractionStore();
useCanvasGestures(container,viewport,setViewport);
function canvasContextMenu(event:MouseEvent){if((event.target as Element).closest('.unified-surface,.panel,.canvas-dock'))return;interaction.openMenu({kind:'canvas',x:event.clientX,y:event.clientY})}
function canvasCommand(event:Event){const detail=(event as CustomEvent).detail;if(detail?.action==='fit')void fitView({padding:.2,duration:200});else if(detail?.action==='zoom-reset')void zoomTo(1);else if(detail?.action==='plugin-create'){usePluginStore().create(detail.pluginId,detail.typeId,screenToFlowCoordinate({x:detail.x,y:detail.y}))}else if(detail?.action==='add'){const position=screenToFlowCoordinate({x:detail.x,y:detail.y});panelStore.addPanel({type:'terminal',title:'Terminal',position,size:{w:600,h:400},minimized:false})}}
onMounted(()=>window.addEventListener('canvas:command',canvasCommand));
onBeforeUnmount(()=>window.removeEventListener('canvas:command',canvasCommand));
let restoringViewport = false;
const canvasReady = ref(false);
async function restoreViewport() {
  if (!canvasReady.value) return;
  const saved = settings.viewports[workspace.activeWorkspaceId];
  if (!saved) return;
  restoringViewport = true;
  await nextTick();
  await setViewport(saved);
  restoringViewport = false;
}
watch(() => settings.restoreRevision, restoreViewport);
watch(viewport, value => { surfaces.viewport={...value}; if (canvasReady.value && !restoringViewport) settings.recordViewport(value); }, {deep:true,immediate:true});

const surfaceIds=computed<PanelSurfaceId[]>(()=>['agent','settings',...panelStore.panels.filter(usesPanelSurface).map(p=>panelSurfaceId(p.id))]);
const nodes = computed<Node[]>({
  get: () => [...panelStore.panels.filter(p=>!usesPanelSurface(p)).map(panel => ({
    id: panel.id, type: 'panel', position: panel.position, data: panel,
    dragHandle: '.panel-header',
    style: { width: `${panel.size.w}px`, height: `${panel.minimized ? 40 : panel.size.h}px`, zIndex: panel.zIndex },
  })), ...surfaceIds.value.filter(id => surfaces.current[id]?.mode === 'canvas' && surfaces.current[id].visible).map(id => { const s=surfaces.current[id]; return { id:`surface:${workspace.activeWorkspaceId}:${id}`,type:'surface',position:{x:s.canvas.x,y:s.canvas.y},data:{surfaceId:id,workspaceId:workspace.activeWorkspaceId},draggable:false,connectable:false,selectable:true,selected:surfaces.selectedIds.includes(id),width:s.canvas.width,height:s.canvas.height,style:{width:`${s.canvas.width}px`,height:`${s.canvas.height}px`,zIndex:100} }; })],
  set: updated => {
    updated.forEach(node => {
      const panel = panelStore.getPanelById(node.id);
      if (panel) panel.position = { ...node.position };
    });
  },
});


const selectionBox=ref<{x:number;y:number;width:number;height:number}>()
let boxStart:{x:number;y:number;pointerId:number}|undefined, suppressPaneSelection=false
function clearPaneSelection(){if(suppressPaneSelection){suppressPaneSelection=false;return}surfaces.selectedIds=[]}
function beginBoxSelection(event:PointerEvent){
  if(event.button!==0||isPanning.value||!(event.target instanceof Element)||!event.target.classList.contains('vue-flow__pane'))return
  boxStart={x:event.clientX,y:event.clientY,pointerId:event.pointerId};surfaces.selectedIds=[]
  window.addEventListener('pointermove',updateBoxSelection);window.addEventListener('pointerup',endBoxSelection);window.addEventListener('pointercancel',endBoxSelection)
}
function updateBoxSelection(event:PointerEvent){
  if(!boxStart||boxStart.pointerId!==event.pointerId||!container.value)return
  const left=Math.min(boxStart.x,event.clientX),top=Math.min(boxStart.y,event.clientY),width=Math.abs(event.clientX-boxStart.x),height=Math.abs(event.clientY-boxStart.y)
  if(width+height<5)return
  event.preventDefault();suppressPaneSelection=true
  const bounds=container.value.getBoundingClientRect();selectionBox.value={x:left-bounds.x,y:top-bounds.y,width,height}
  surfaces.selectedIds=surfaceIds.value.filter(id=>{
    const el=surfaces.targets[surfaces.key(id)];if(!el||surfaces.current[id]?.mode!=='canvas'||!surfaces.current[id].visible)return false
    const r=el.getBoundingClientRect();return left<r.right&&left+width>r.left&&top<r.bottom&&top+height>r.top
  })
}
function endBoxSelection(){boxStart=undefined;selectionBox.value=undefined;window.removeEventListener('pointermove',updateBoxSelection);window.removeEventListener('pointerup',endBoxSelection);window.removeEventListener('pointercancel',endBoxSelection)}
onBeforeUnmount(endBoxSelection)

function selectionChanged(event:{nodes:Node[]}) {
  surfaces.selectedIds=event.nodes.filter(n=>n.type==='surface').map(n=>n.data.surfaceId as PanelSurfaceId);
}
function syncPositions() {
  nodes.value = getNodes.value;
}

function addPanel() {
  const bounds = container.value?.getBoundingClientRect();
  if (!bounds) return;
  const center = screenToFlowCoordinate({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
  const offset = (panelStore.panels.length % 8) * 20;
  panelStore.addPanel({ type: 'terminal', title: 'Terminal',
    position: { x: Math.round((center.x - 300 + offset) / 20) * 20, y: Math.round((center.y - 200 + offset) / 20) * 20 },
    size: { w: 600, h: 400 }, minimized: false });
}

function isEditing(event: KeyboardEvent) {
  return event.composedPath().some(target => target instanceof HTMLElement && (
    target.matches('input, textarea, select, [role="textbox"], .xterm') || target.isContentEditable
  ));
}

function onKeyDown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || isEditing(event)) return;
  if (event.code === 'Space') {
    // Preserve native keyboard activation for focused buttons and links.
    if (event.target instanceof Element && event.target.closest('button, a, [role="button"]') && !event.target.closest('.unified-surface,.canvas-dock')) return;
    if(document.activeElement instanceof HTMLElement && document.activeElement.closest('.canvas-dock'))document.activeElement.blur();
    event.preventDefault();
    spacePressed.value = true;
    document.documentElement.classList.add('canvas-space-pan');
  } else if (event.key.toLowerCase() === 'v') {
    mode.value = 'select';
  } else if (event.key.toLowerCase() === 'h') {
    mode.value = 'pan';
  }
}
function onKeyUp(event: KeyboardEvent) {
  if (event.code === 'Space') {spacePressed.value = false;document.documentElement.classList.remove('canvas-space-pan');}
}
function releaseSpace() { spacePressed.value = false;document.documentElement.classList.remove('canvas-space-pan'); }
onMounted(() => {
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', releaseSpace);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown, true);
  window.removeEventListener('keyup', onKeyUp, true);
  window.removeEventListener('blur', releaseSpace);
});
</script>

<style>
.canvas-selection-outline{position:absolute;border:1px dashed var(--border-focus);background:transparent;pointer-events:none;z-index:500}
.vue-flow { background: var(--surface-0); }
.vue-flow__node { padding: 0; border: none; background: transparent; box-shadow: none; }
.vue-flow__node.selected .panel { border-color: var(--border-focus); box-shadow: 0 0 0 2px var(--border-focus); }
/* Only the individual card borders stay highlighted after selection. */
.vue-flow__nodesselection-rect { background:transparent!important; border:0!important; pointer-events:none!important; }
.vue-flow__selection { background:transparent!important; border:1px dashed var(--border-focus)!important; }
html.canvas-space-pan, html.canvas-space-pan * { cursor:grab !important; }
html.canvas-space-pan .surface-card-target { pointer-events:none; }
.infinite-canvas.is-panning .vue-flow__pane { cursor: grab; }
.infinite-canvas.is-panning .vue-flow__pane.dragging { cursor: grabbing; }
.infinite-canvas:not(.is-panning) .vue-flow__pane { cursor: default; }
</style>

<style scoped>
.infinite-canvas { width: 100%; height: 100%; position: relative; }
.empty-state { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; color: var(--text-muted); gap: 12px; padding: 24px; text-align: center; }
.empty-state h3 { margin: 0; color: var(--text-secondary); font-size: 18px; font-weight: 500; }
.empty-state p { margin: 0; font-size: 13px; }
.canvas-dock { position: absolute; bottom: max(24px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 6px; max-width: calc(100% - 24px); overflow-x: auto; border: 1px solid var(--border-strong); border-radius: 999px; background: var(--surface-1); box-shadow: 0 6px 24px rgba(0,0,0,.2); z-index: 10; }
.canvas-dock button { display: flex; align-items: center; justify-content: center; flex-shrink: 0; width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; color: var(--text-secondary); background: transparent; cursor: pointer; transition: background 120ms, color 120ms; }
.canvas-dock button:hover, .canvas-dock button.active { background: var(--surface-hover); color: var(--text-primary); }
.canvas-dock button.active { box-shadow: inset 0 0 0 1px var(--border-strong); }
.canvas-dock button:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 1px; }
.canvas-dock button:disabled { opacity: .35; cursor: default; }
.canvas-dock .zoom-label { width: 52px; border-radius: 12px; font-size: 12px; font-variant-numeric: tabular-nums; }
.separator { height: 20px; width: 1px; background: var(--border-subtle); margin: 0 3px; flex-shrink: 0; }
@media (max-width: 480px) { .canvas-dock { gap: 1px; padding: 4px; } .canvas-dock button { width: 32px; height: 34px; } .separator { margin: 0 1px; } }
</style>
