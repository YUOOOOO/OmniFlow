<template>
  <div class="canvas-more-anchor">
    <button ref="trigger" type="button" aria-label="更多操作" title="更多操作" :aria-expanded="open" aria-haspopup="menu" @click="open = !open"><PhDotsThree :size="23" weight="bold" /></button>
    <Teleport to="body"><template v-if="open"><div class="canvas-more-shade" @pointerdown="dismiss" /><div ref="menu" class="canvas-more-menu" :style="menuStyle" role="menu" aria-label="更多操作" @keydown="keys">
      <button role="menuitem" @click="settings.open(); dismiss()"><PhSlidersHorizontal :size="17" /><span>设置</span><kbd>Ctrl / ⌘ ,</kbd></button>
      <button role="menuitem" @click="settings.saveProject(); notice = settings.status; dismiss()"><PhFloppyDisk :size="17" /><span>保存当前项目</span><kbd>Ctrl / ⌘ S</kbd></button>
      <hr /><button role="menuitem" @click="settings.exportProject(); notice = settings.status; dismiss()"><PhExport :size="17" /><span>导出项目</span></button>
      <button role="menuitem" @click="file?.click(); dismiss()"><PhUploadSimple :size="17" /><span>导入为新项目</span></button>
      <hr /><button role="menuitem" @click="settings.open('shortcuts'); dismiss()"><PhKeyboard :size="17" /><span>快捷键说明</span></button>
    </div></template><div v-if="notice" class="canvas-more-notice" role="status" @click="notice = ''">{{ notice }}<button aria-label="关闭提示" @click="notice = ''">×</button></div></Teleport>
    <input ref="file" hidden type="file" accept=".json,application/json" @change="importFile" />
  </div>
</template>
<script setup lang="ts">
import { computed,nextTick,onBeforeUnmount,onMounted,ref,watch } from 'vue'
import { PhDotsThree,PhSlidersHorizontal,PhFloppyDisk,PhExport,PhUploadSimple,PhKeyboard } from '@phosphor-icons/vue'
import { useSettingsStore } from '@/stores/settings'
const settings=useSettingsStore(),open=ref(false),trigger=ref<HTMLButtonElement>(),menu=ref<HTMLElement>(),file=ref<HTMLInputElement>(),notice=ref(''),anchor=ref({left:0,bottom:0})
let timer:ReturnType<typeof setTimeout>|undefined
const menuStyle=computed(()=>({left:`${anchor.value.left}px`,bottom:`${anchor.value.bottom}px`}))
function position(){const rect=trigger.value?.getBoundingClientRect();if(rect)anchor.value={left:Math.max(8,Math.min(rect.right-285,innerWidth-293)),bottom:innerHeight-rect.top+12}}
watch(open,async value=>{if(value){position();await nextTick();menu.value?.querySelector<HTMLButtonElement>('button')?.focus()}})
watch(notice,value=>{if(timer)clearTimeout(timer);if(value)timer=setTimeout(()=>notice.value='',5000)})
function dismiss(){open.value=false;trigger.value?.focus()}
function keys(event:KeyboardEvent){if(event.key==='Escape'){event.stopPropagation();dismiss()}else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const items=Array.from(menu.value?.querySelectorAll<HTMLButtonElement>('button[role=menuitem]') || []);let i=items.indexOf(document.activeElement as HTMLButtonElement);i=event.key==='Home'?0:event.key==='End'?items.length-1:(i+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[i]?.focus()}}
async function importFile(event:Event){const input=event.target as HTMLInputElement;const selected=input.files?.[0];input.value='';if(!selected)return;try{await settings.importProject(selected);notice.value=settings.status}catch(error){notice.value=error instanceof Error?error.message:'导入失败'}}
function resize(){if(open.value)position()}
onMounted(()=>window.addEventListener('resize',resize));onBeforeUnmount(()=>{window.removeEventListener('resize',resize);if(timer)clearTimeout(timer)})
</script>
<style scoped>
.canvas-more-anchor{display:flex;align-items:center}.canvas-more-anchor>button{display:flex;align-items:center;justify-content:center;width:38px;height:38px;border:0;border-radius:50%;background:transparent;color:var(--text-secondary);cursor:pointer}.canvas-more-anchor>button:hover,.canvas-more-anchor>button[aria-expanded=true]{background:var(--surface-hover);color:var(--text-primary)}.canvas-more-shade{position:fixed;inset:0;z-index:20000}.canvas-more-menu{position:fixed;z-index:20001;width:min(285px,calc(100vw - 16px));background:var(--surface-2);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:14px;padding:6px;box-shadow:0 12px 40px #0005}.canvas-more-menu button{display:flex;align-items:center;gap:10px;width:100%;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;padding:10px;font:12px var(--font-sans);cursor:pointer}.canvas-more-menu button:hover,.canvas-more-menu button:focus-visible{background:var(--surface-hover)}.canvas-more-menu span{flex:1}.canvas-more-menu kbd{font:10px var(--font-sans);color:var(--text-muted)}.canvas-more-menu hr{border:0;border-top:1px solid var(--border-subtle);margin:5px}.canvas-more-notice{position:fixed;left:50%;bottom:94px;transform:translateX(-50%);z-index:30000;max-width:90vw;background:var(--surface-3);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:10px;padding:11px 15px;font:12px var(--font-sans);box-shadow:0 8px 30px #0004;display:flex;gap:18px;align-items:center}.canvas-more-notice button{border:0;background:transparent;color:var(--text-secondary);cursor:pointer;font-size:18px}
</style>
