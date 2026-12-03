<template>
  <Teleport to="body">
    <template v-if="ui.menu">
      <div class="context-shade" @pointerdown="ui.closeMenu()" @contextmenu.prevent="ui.closeMenu()" />
      <div ref="menuElement" role="menu" aria-label="右键菜单" class="context-menu" :style="menuStyle" @contextmenu.prevent @keydown="menuKey">
        <small>{{ menuTitle }}</small>
        <template v-for="item in items" :key="item.label">
          <div v-if="ui.menu.kind === 'canvas' && item.label === '新建卡片'" class="submenu-anchor" @mouseenter="keepSubmenuOpen" @mouseleave="scheduleSubmenuClose">
            <button ref="createTrigger" role="menuitem" aria-haspopup="menu" :aria-expanded="submenu" @click="submenu=!submenu" @keydown.right.prevent="openSubmenu">新建卡片 <span style="float:right">›</span></button>
            <div v-if="submenu" ref="submenuElement" @mouseenter="keepSubmenuOpen" @mouseleave="scheduleSubmenuClose" class="context-menu plugin-submenu" role="menu" aria-label="新建卡片类型" :style="submenuStyle" @keydown.left.prevent.stop="closeSubmenu" @keydown.esc.prevent.stop="closeSubmenu">
              <button role="menuitem" @click="run(item.run)">终端</button>
              <button v-for="card in plugins.cards" :key="card.pluginId+':'+card.id" role="menuitem" @click="createPluginCard(card.pluginId,card.id)">{{ card.title }}<small>{{ card.pluginName }}</small></button>
            </div>
          </div>
          <button v-else role="menuitem" :class="{danger:item.danger}" @click="run(item.run)">{{ item.label }}</button>
        </template>
      </div>
    </template>
    <dialog ref="dialog" class="close-confirmation" aria-labelledby="confirm-close-title" @cancel.prevent="ui.cancel()" @keydown.stop>
      <h3 id="confirm-close-title">{{ ui.confirmation?.title }}</h3><p>{{ ui.confirmation?.message }}</p>
      <div><button autofocus @click="ui.cancel()">取消</button><button class="danger" @click="ui.confirm()">确认关闭</button></div>
    </dialog>
  </Teleport>
</template>
<script setup lang="ts">
import { computed,nextTick,onBeforeUnmount,onMounted,ref,watch } from 'vue'
import { useInteractionStore } from '@/stores/interaction'
import { useSurfaceStore } from '@/stores/surfaces'
import { useSettingsStore } from '@/stores/settings'
import { usePanelStore } from '@/stores/panels'
import { usePluginStore } from '@/stores/plugins'
const ui=useInteractionStore(),surfaces=useSurfaceStore(),settings=useSettingsStore(),panels=usePanelStore()
const plugins=usePluginStore(),submenu=ref(false),submenuElement=ref<HTMLElement>(),createTrigger=ref<HTMLButtonElement[]>()
const submenuStyle=computed(()=>{const x=Number.parseFloat(menuStyle.value.left),y=Number.parseFloat(menuStyle.value.top);return {left:`${Math.max(8,x+480>screen.value.w?x-236:x+236)}px`,top:`${Math.max(8,Math.min(y+30,screen.value.h-(plugins.cards.length+1)*46-24))}px`}})
let submenuCloseTimer:ReturnType<typeof setTimeout>|undefined
function clearSubmenuClose(){if(submenuCloseTimer){clearTimeout(submenuCloseTimer);submenuCloseTimer=undefined}}
function keepSubmenuOpen(){clearSubmenuClose();submenu.value=true}
function scheduleSubmenuClose(){clearSubmenuClose();submenuCloseTimer=setTimeout(()=>{submenu.value=false},350)}
function createPluginCard(pluginId:string,typeId:string){const target=ui.menu;if(target?.kind!=='canvas')return;window.dispatchEvent(new CustomEvent('canvas:command',{detail:{action:'plugin-create',pluginId,typeId,x:target.x,y:target.y}}));ui.closeMenu()}
async function openSubmenu(){keepSubmenuOpen();await nextTick();submenuElement.value?.querySelector<HTMLButtonElement>('button')?.focus()}
function closeSubmenu(){clearSubmenuClose();submenu.value=false;createTrigger.value?.[0]?.focus()}
const menuElement=ref<HTMLElement>(),dialog=ref<HTMLDialogElement>(),size=ref({w:240,h:260}),screen=ref({w:innerWidth,h:innerHeight})
let previousFocus:HTMLElement|null=null
const menuStyle=computed(()=>({left:`${Math.max(8,Math.min(ui.menu?.x || 8,screen.value.w-size.value.w-8))}px`,top:`${Math.max(window.electronAPI?.isElectron?40:8,Math.min(ui.menu?.y || 8,screen.value.h-size.value.h-8))}px`}))
function surfaceTitle(id:string){return id==='agent'?'Agent':id==='settings'?'设置':panels.getPanelById(id.slice(6))?.title || '卡片'}
const menuTitle=computed(()=>ui.menu?.kind==='canvas'?'画布':ui.menu?.kind==='surface'?surfaceTitle(ui.menu.id):panels.getPanelById(ui.menu?.id || '')?.title || '卡片')
const items=computed<Array<{label:string;danger?:boolean;run:()=>void}>>(()=>{
  const target=ui.menu;if(!target)return[]
  if(target.kind==='canvas')return[
    {label:'新建卡片',run:()=>window.dispatchEvent(new CustomEvent('canvas:command',{detail:{action:'add',x:target.x,y:target.y}}))},
    {label:'适应全部卡片',run:()=>window.dispatchEvent(new CustomEvent('canvas:command',{detail:{action:'fit'}}))},
    {label:'恢复 100% 缩放',run:()=>window.dispatchEvent(new CustomEvent('canvas:command',{detail:{action:'zoom-reset'}}))},
    {label:settings.grid?'隐藏网格':'显示网格',run:()=>settings.setGrid(!settings.grid)},
    {label:'打开设置',run:()=>settings.open()},
  ]
  if(target.kind==='surface')return[
    {label:surfaces.current[target.id].mode==='canvas'?'弹出为窗口':'移入画布',run:()=>surfaces.action(target.id,surfaces.current[target.id].mode==='canvas'?'float':'embed')},
    {label:surfaces.current[target.id].mode==='docked'?'取消停靠':'停靠右侧',run:()=>surfaces.action(target.id,surfaces.current[target.id].mode==='docked'?'float':'dock')},
    {label:'恢复默认尺寸和位置',run:()=>surfaces.action(target.id,'reset')},
    {label:'关闭卡片',danger:true,run:()=>{const project=surfaces.key(target.id);ui.requestClose(`关闭${surfaceTitle(target.id)}卡片？`,()=>{if(surfaces.key(target.id)===project){surfaces.action(target.id,'hide');surfaces.flush()}},target.id.startsWith('panel:')?'关闭会从当前项目移除这张卡片。':'关闭只隐藏该面板，已保存内容保留；正在运行的 Agent 任务不会停止。')}},
  ]
  const panel=panels.getPanelById(target.id)
  return[
    {label:panel?.minimized?'展开卡片':'折叠卡片',run:()=>{if(panel)panels.updatePanel(target.id,{minimized:!panel.minimized})}},
    {label:'置于顶层',run:()=>panels.bringToFront(target.id)},
    {label:'关闭卡片',danger:true,run:()=>ui.requestClose('关闭卡片？',()=>panels.removePanel(target.id))},
  ]
})
function run(action:()=>void){ui.closeMenu();action();surfaces.flush()}
function escape(event:KeyboardEvent){if(event.key==='Escape')ui.closeMenu()}
function menuKey(event:KeyboardEvent){if(event.key==='Escape'){ui.closeMenu();previousFocus?.focus();return}if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const list=Array.from(menuElement.value?.querySelectorAll<HTMLButtonElement>('button')||[]),index=list.indexOf(document.activeElement as HTMLButtonElement),next=event.key==='Home'?0:event.key==='End'?list.length-1:(index+(event.key==='ArrowDown'?1:-1)+list.length)%list.length;list[next]?.focus()}}
watch(()=>ui.menu,async value=>{clearSubmenuClose();submenu.value=false;if(!value)return;previousFocus=document.activeElement as HTMLElement;await nextTick();const r=menuElement.value?.getBoundingClientRect();if(r)size.value={w:r.width,h:r.height};menuElement.value?.querySelector<HTMLButtonElement>('button')?.focus()})
watch(()=>ui.confirmation,async value=>{await nextTick();if(value&&!dialog.value?.open){previousFocus=document.activeElement as HTMLElement;dialog.value?.showModal()}else if(!value&&dialog.value?.open){dialog.value.close();previousFocus?.focus({preventScroll:true})}})
function resize(){screen.value={w:innerWidth,h:innerHeight};ui.closeMenu()}
onMounted(()=>{window.addEventListener('keydown',escape);window.addEventListener('resize',resize)});onBeforeUnmount(()=>{clearSubmenuClose();window.removeEventListener('keydown',escape);window.removeEventListener('resize',resize);dialog.value?.close()})
</script>
<style>
.context-shade{position:fixed;inset:0;z-index:40000;background:transparent}.context-menu{position:fixed;z-index:40001;width:min(240px,calc(100vw - 16px));padding:6px;border-radius:12px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text-primary);box-shadow:0 12px 40px #0005}.context-menu small{display:block;font-size:11px;color:var(--text-muted);padding:6px 10px}.context-menu button{display:block;width:100%;padding:9px 10px;border:0;border-radius:7px;background:transparent;color:inherit;text-align:left;cursor:pointer;font:12px var(--font-sans)}.context-menu button:hover,.context-menu button:focus-visible{background:var(--surface-hover)}.context-menu .danger{color:#de827d}.close-confirmation{margin:auto;padding:24px;width:min(400px,calc(100vw - 32px));border:1px solid var(--border-strong);border-radius:14px;background:var(--surface-1);color:var(--text-primary);box-shadow:0 20px 70px #0007}.close-confirmation::backdrop{background:#0007}.close-confirmation h3{font-size:16px;margin:0 0 12px}.close-confirmation p{font-size:13px;line-height:1.7;color:var(--text-secondary)}.close-confirmation>div{display:flex;justify-content:flex-end;gap:8px;margin-top:22px}.close-confirmation button{padding:7px 14px;border-radius:7px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text-primary);cursor:pointer}.close-confirmation button.danger{background:#a3423c;color:#fff;border-color:transparent}
.submenu-anchor{position:relative}.plugin-submenu{z-index:40002;max-height:70vh;overflow:auto}.plugin-submenu button small{padding:0;font-size:10px}.plugin-submenu button{display:block}
</style>
