<template>
  <Teleport :to="target || 'body'">
    <section v-bind="$attrs" ref="element" v-show="state.visible && (state.mode !== 'canvas' || !!target)" :class="['unified-surface', contentClass, { 'surface-canvas': state.mode === 'canvas', 'surface-selected': state.mode === 'canvas' && surfaces.selectedIds.includes(surfaceId), 'is-docked': state.mode === 'docked' }]" :style="style" :aria-label="title" :data-surface-id="surfaceId" :data-surface-mode="state.mode" tabindex="-1" @wheel.stop @pointerdown.capture="startSelectedBodyDrag" @pointerdown="focus" @click.capture="suppressClick" @scroll.capture="recordScroll" @contextmenu.prevent.stop="ui.openMenu({kind:'surface',id:surfaceId,x:$event.clientX,y:$event.clientY})">
      <div v-for="edge in edges" :key="edge" class="surface-edge" :class="`surface-edge-${edge}`" role="separator" tabindex="0" :aria-label="`调整边框 ${edge}`" :aria-orientation="edge === 'n' || edge === 's' ? 'horizontal' : 'vertical'" @pointerdown.stop="start($event,edge)" @keydown="resizeKey($event,edge)" />
      <div class="surface-titlebar" @pointerdown="start($event,'move')" @click.capture="suppressClick">
        <div class="surface-heading"><slot name="header"><strong>{{ title }}</strong></slot></div>
        <div class="surface-actions">
          <button type="button" class="surface-button" :aria-label="state.mode === 'canvas' ? '弹出为窗口' : '移入画布'" :title="state.mode === 'canvas' ? '弹出为窗口' : '移入画布'" @click="changeMode(state.mode === 'canvas' ? 'float' : 'embed')"><IconPictureInPicture v-if="state.mode === 'canvas'" :size="17" /><IconWindowMinimize v-else :size="17" /></button>
          <button type="button" class="surface-button" :aria-label="`收起${title}`" title="收起，保留内容和任务" @click="hide"><IconX :size="17" /></button>
        </div>
      </div>
      <slot />
      <p v-if="surfaces.persistenceError" class="surface-error" role="alert">{{ surfaces.persistenceError }}</p>
    </section>
  </Teleport>
</template>
<script setup lang="ts">
import { computed,getCurrentInstance,nextTick,onBeforeUnmount,onMounted,ref,watch } from 'vue'
import { panelRegistry,type PanelActionDefinition } from '@/core/surfaces/registry'
defineOptions({inheritAttrs:false})
import { IconPictureInPicture,IconWindowMinimize,IconX } from '@tabler/icons-vue'
import { useSurfaceStore,normalizeSurfaces,type PanelSurfaceId,type SurfaceGeometry } from '@/stores/surfaces'
import { useWorkspaceStore } from '@/stores/workspace'
import { useInteractionStore } from '@/stores/interaction'
const props=defineProps<{surfaceId:PanelSurfaceId;title:string;contentClass?:string}>()
const emit=defineEmits<{hide:[]}>()
const surfaces=useSurfaceStore(),workspace=useWorkspaceStore(),element=ref<HTMLElement>()
const ui=useInteractionStore()
const state=computed(()=>surfaces.current[props.surfaceId])
const typeId=`builtin.${props.surfaceId}`
const viewActions=['show','hide','float','embed','dock','reset'] as const
const isWorkspaceCard=props.surfaceId.startsWith('panel:')
if(!isWorkspaceCard&&!panelRegistry.get(typeId))panelRegistry.register({
  id:typeId,title:props.title,version:1,component:getCurrentInstance()!.type,modes:['floating','canvas','docked'],minSize:{width:340,height:320},
  serializeView:input=>normalizeSurfaces({[props.surfaceId]:input})[props.surfaceId] as unknown as Record<string,unknown>,
  restoreView:input=>normalizeSurfaces({[props.surfaceId]:input})[props.surfaceId] as unknown as Record<string,unknown>,
  actions:viewActions.map(id=>({id,title:id,effect:'view',requiresApproval:false,reversible:false,validate:params=>Object.keys(params).length===0})) as PanelActionDefinition[],
})
let detachRuntime:(()=>void)|undefined
function attachRuntime(){
  if(isWorkspaceCard)return
  detachRuntime?.()
  const target={workspaceId:workspace.activeWorkspaceId,canvasId:workspace.activeWorkspace?.canvasId || workspace.activeWorkspaceId,instanceId:props.surfaceId}
  detachRuntime=panelRegistry.attach(typeId,{
    target,revision:()=>state.value.revision,
    read:()=>({title:props.title,revision:state.value.revision,summary:JSON.stringify({mode:state.value.mode,visible:state.value.visible,section:state.value.section,geometry:state.value.mode==='canvas'?state.value.canvas:state.value.floating})}),
    execute:request=>{if(!viewActions.includes(request.action as typeof viewActions[number]))throw new Error('不支持的面板操作');surfaces.action(props.surfaceId,request.action as typeof viewActions[number]);surfaces.flush();return {revision:state.value.revision,summary:`面板操作 ${request.action} 已完成`}},
  })
}
watch(()=>workspace.activeWorkspaceId,attachRuntime,{immediate:true,flush:'sync'})
onBeforeUnmount(()=>detachRuntime?.())
const target=computed(()=>state.value.mode==='canvas'?surfaces.targets[surfaces.key(props.surfaceId)]:undefined)
const screen=ref({width:innerWidth,height:innerHeight}),topInset=ref(window.electronAPI?.isElectron?36:0),z=ref(props.surfaceId==='settings'?20000:10000)
let nextZ=20001
const style=computed(()=>{
  if(state.value.mode==='canvas')return {position:'relative' as const,left:'0',top:'0',width:'100%',height:'100%',zIndex:1}
  if(state.value.mode==='docked')return {position:'fixed' as const,left:`${screen.value.width-Math.min(state.value.dockedWidth,screen.value.width)}px`,top:`${topInset.value}px`,width:`${Math.min(state.value.dockedWidth,screen.value.width)}px`,height:`${screen.value.height-topInset.value}px`,zIndex:z.value}
  const r=state.value.floating
  return {position:'fixed' as const,left:`${r.x}px`,top:`${r.y}px`,width:`${r.width}px`,height:`${r.height}px`,zIndex:z.value}
})
const edges=computed(()=>state.value.mode==='docked'?['w']:['n','e','s','w','nw','ne','sw','se'])
const bound=(n:number,min:number,max:number)=>Math.min(Math.max(n,min),Math.max(min,max))
function constrain(){const r=state.value.floating;state.value.dockedWidth=bound(state.value.dockedWidth,Math.min(340,screen.value.width),screen.value.width);r.width=bound(r.width,Math.min(340,screen.value.width-16),screen.value.width-16);r.height=bound(r.height,Math.min(320,screen.value.height-topInset.value-16),screen.value.height-topInset.value-16);r.x=bound(r.x,8,screen.value.width-r.width-8);r.y=bound(r.y,topInset.value+8,screen.value.height-r.height-8)}
function focus(event?:PointerEvent,preserveSelection=false){z.value=++nextZ;if(state.value.mode==='canvas'&&!surfaces.panning&&(!preserveSelection||!surfaces.selectedIds.includes(props.surfaceId))){surfaces.select(props.surfaceId,!!(event?.shiftKey||event?.ctrlKey||event?.metaKey))}}
function hide(){const key=surfaces.key(props.surfaceId);const close=()=>{if(surfaces.key(props.surfaceId)!==key)return;saveScroll();surfaces.action(props.surfaceId,'hide');emit('hide');surfaces.flush()};if(isWorkspaceCard||state.value.mode==='canvas')ui.requestClose(`关闭${props.title}卡片？`,close,isWorkspaceCard?'关闭会从当前项目移除这张卡片。':'关闭只隐藏面板，已保存内容保留，运行中的 Agent 任务不会停止。');else close()}
async function changeMode(action:'float'|'embed'){saveScroll();finish();surfaces.action(props.surfaceId,action);await nextTick();restoreScroll();element.value?.focus({preventScroll:true});surfaces.flush()}
type SurfaceMoveTarget={id:PanelSurfaceId;rect:SurfaceGeometry}
let gesture:{edge:string;px:number;py:number;rect:SurfaceGeometry;scale:number;id:number;moved:boolean;group?:SurfaceMoveTarget[]}|undefined,ignoreClick=0
function startSelectedBodyDrag(event:PointerEvent){
  if(state.value.mode!=='canvas'||!surfaces.selectedIds.includes(props.surfaceId)||surfaces.panning||event.ctrlKey||event.metaKey)return
  // Resize handles keep their own gesture; a selected card's content can move the group.
  if((event.target as Element).closest('.surface-edge,.surface-titlebar'))return
  start(event,'move',true)
}
function start(event:PointerEvent,edge:string,fromSelectedBody=false){if(event.button!==0||gesture||surfaces.panning)return
  const control=(event.target as Element).closest('button,input,select,textarea,a,[contenteditable=true]')
  if(edge==='move'&&!fromSelectedBody&&control&&!control.classList.contains('agent-panel-title-button'))return
  event.stopPropagation()
  const mode=state.value.mode,r=mode==='canvas'?state.value.canvas:mode==='docked'?{...state.value.floating,x:screen.value.width-state.value.dockedWidth,y:topInset.value,width:state.value.dockedWidth}:state.value.floating
  const preserveSelection=edge==='move'&&mode==='canvas'&&surfaces.selectedIds.includes(props.surfaceId)
  const group=mode==='canvas'&&edge==='move'
    ? (preserveSelection?surfaces.selectedIds:[props.surfaceId]).filter(id=>surfaces.current[id].mode==='canvas'&&surfaces.current[id].visible).map(id=>({id,rect:{...surfaces.current[id].canvas}}))
    : undefined
  gesture={edge,px:event.clientX,py:event.clientY,rect:{...r},scale:mode==='canvas'?surfaces.viewport.zoom:1,id:event.pointerId,moved:false,group}
  if(edge!=='move'){event.preventDefault();element.value?.setPointerCapture(event.pointerId)}focus(event,preserveSelection);window.addEventListener('pointermove',move);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('blur',finish)
}
function apply(edge:string,base:SurfaceGeometry,dx:number,dy:number){
  const embedded=state.value.mode==='canvas';let r={...base};const minW=embedded?340:Math.min(340,screen.value.width-16),minH=embedded?320:Math.min(320,screen.value.height-topInset.value-16)
  if(edge==='move'){if(state.value.mode==='docked')surfaces.action(props.surfaceId,'float');r.x+=dx;r.y+=dy}
  else if(state.value.mode==='docked'){state.value.dockedWidth=bound(base.width-dx,minW,screen.value.width);return}
  else {if(edge.includes('w')){r.width=Math.max(minW,base.width-dx);r.x=base.x+base.width-r.width}if(edge.includes('e'))r.width=Math.max(minW,base.width+dx);if(edge.includes('n')){r.height=Math.max(minH,base.height-dy);r.y=base.y+base.height-r.height}if(edge.includes('s'))r.height=Math.max(minH,base.height+dy)}
  if(!embedded&&edge!=='move'&&state.value.mode!=='docked'){
    if(edge.includes('w')){r.x=bound(base.x+dx,8,base.x+base.width-minW);r.width=base.x+base.width-r.x}
    if(edge.includes('e'))r.width=bound(base.width+dx,minW,screen.value.width-8-base.x)
    if(edge.includes('n')){r.y=bound(base.y+dy,topInset.value+8,base.y+base.height-minH);r.height=base.y+base.height-r.y}
    if(edge.includes('s'))r.height=bound(base.height+dy,minH,screen.value.height-8-base.y)
  }
  if(embedded){r.width=Math.min(4000,r.width);r.height=Math.min(4000,r.height);state.value.canvas=r}else{state.value.floating=r;constrain()}
  state.value.revision++
}
function move(event:PointerEvent){const g=gesture;if(!g||event.pointerId!==g.id)return;const dx=(event.clientX-g.px)/g.scale,dy=(event.clientY-g.py)/g.scale;if(!g.moved&&Math.hypot(dx,dy)<3)return;g.moved=true;if(!element.value?.hasPointerCapture(event.pointerId))element.value?.setPointerCapture(event.pointerId);if(g.group?.length){for(const target of g.group){const surface=surfaces.current[target.id];if(surface?.mode!=='canvas'||!surface.visible)continue;surface.canvas={...target.rect,x:target.rect.x+dx,y:target.rect.y+dy};surface.revision++}}else apply(g.edge,g.rect,dx,dy)}
function finish(){const g=gesture;gesture=undefined;if(g?.moved&&g.edge==='move')ignoreClick=Date.now()+300;if(g&&element.value?.hasPointerCapture(g.id))element.value.releasePointerCapture(g.id);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);window.removeEventListener('blur',finish);if(g)surfaces.flush()}
function suppressClick(event:MouseEvent){if(Date.now()<ignoreClick){event.preventDefault();event.stopPropagation()}}
function resizeKey(event:KeyboardEvent,edge:string){if(!event.key.startsWith('Arrow'))return;event.preventDefault();const rect=state.value.mode==='canvas'?state.value.canvas:state.value.mode==='docked'?{...state.value.floating,width:state.value.dockedWidth}:state.value.floating,step=event.shiftKey?40:10;apply(edge,rect,event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0,event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0);surfaces.flush()}
function scrollElements(){return Array.from(element.value?.querySelectorAll<HTMLElement>('[data-surface-scroll],.of-message-list,.of-history-list,.of-settings-scroll') || [])}
function scrollKey(el:HTMLElement){return el.dataset.surfaceScroll || (el.classList.contains('of-message-list')?'messages':el.classList.contains('of-history-list')?'history':'agent-settings')}
function saveScroll(){for(const el of scrollElements())state.value.scroll[scrollKey(el)]=el.scrollTop}
function recordScroll(event:Event){const el=event.target;if(el instanceof HTMLElement&&scrollElements().includes(el))state.value.scroll[scrollKey(el)]=el.scrollTop}
function restoreScroll(){for(const el of scrollElements()){const saved=state.value.scroll[scrollKey(el)];if(saved!==undefined)el.scrollTop=saved}}
function resize(){screen.value={width:innerWidth,height:innerHeight};constrain()}
watch([()=>state.value.mode,target,()=>state.value.visible],async()=>{finish();await nextTick();restoreScroll()},{flush:'post'})
watch(()=>workspace.activeWorkspaceId,async()=>{finish();constrain();await nextTick();restoreScroll()})
watch(()=>state.value.section,async()=>{await nextTick();restoreScroll()})
watch(()=>state.value.mode,()=>{constrain()})
onMounted(()=>{constrain();window.addEventListener('resize',resize);nextTick(restoreScroll)})
onBeforeUnmount(()=>{finish();window.removeEventListener('resize',resize)})
defineExpose({changeMode,saveScroll,restoreScroll})
</script>
<style>
.unified-surface{display:flex;flex-direction:column;min-width:0;overflow:hidden;background:var(--surface-1);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:15px;box-shadow:0 20px 70px #0005;-webkit-app-region:no-drag;isolation:isolate;outline:none;overscroll-behavior:contain}
.unified-surface.surface-canvas{border-radius:10px;border:1px solid var(--border-strong);box-shadow:0 6px 20px #0003;cursor:default}
.unified-surface.surface-canvas.surface-selected{outline:2px solid var(--border-focus);outline-offset:3px;box-shadow:0 8px 28px #0003}
.unified-surface.surface-canvas *{cursor:default}
.unified-surface .surface-titlebar,.unified-surface .surface-titlebar .surface-heading,.unified-surface .surface-titlebar .surface-heading header,.unified-surface .surface-titlebar .agent-panel-title-button{cursor:pointer!important}
.unified-surface.is-docked{border-radius:0;box-shadow:none}
.surface-titlebar{display:flex;align-items:center;flex-shrink:0;height:52px;min-height:52px;border-bottom:1px solid var(--border-subtle);cursor:pointer;touch-action:none;user-select:none;padding:0 10px 0 16px}
.surface-heading{flex:1;min-width:0;display:flex;align-items:center}.surface-heading>header{flex:1;min-width:0;border-bottom:0;padding-left:0!important;padding-right:0!important}.surface-heading>strong{font-size:14px;font-weight:550}
.surface-actions{display:flex;align-items:center;gap:2px;flex-shrink:0}.surface-button{display:flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--text-secondary);cursor:pointer}.surface-button:hover{background:var(--surface-hover);color:var(--text-primary)}
.surface-edge{position:absolute;z-index:30;touch-action:none;background:transparent;outline:none}.surface-edge:focus-visible{outline:1px solid var(--border-focus);outline-offset:-2px}.surface-edge-n,.surface-edge-s{left:12px;right:12px;height:6px;cursor:ns-resize}.surface-edge-n{top:0}.surface-edge-s{bottom:0}.surface-edge-w,.surface-edge-e{top:12px;bottom:12px;width:6px;cursor:ew-resize}.surface-edge-w{left:0}.surface-edge-e{right:0}.is-docked>.surface-edge-w{top:0;bottom:0}.surface-edge-nw,.surface-edge-ne,.surface-edge-sw,.surface-edge-se{width:12px;height:12px}.surface-edge-nw{left:0;top:0;cursor:nwse-resize}.surface-edge-ne{right:0;top:0;cursor:nesw-resize}.surface-edge-sw{left:0;bottom:0;cursor:nesw-resize}.surface-edge-se{right:0;bottom:0;cursor:nwse-resize}.unified-surface.canvas-agent-panel,.unified-surface.settings-dialog{background:var(--surface-1);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:15px;box-shadow:0 20px 70px #0005}
.unified-surface.surface-canvas.canvas-agent-panel,.unified-surface.surface-canvas.settings-dialog{border:1px solid var(--border-strong);border-radius:10px;box-shadow:0 6px 20px #0003}
.unified-surface.surface-selected.canvas-agent-panel,.unified-surface.surface-selected.settings-dialog{outline:2px solid var(--border-focus);outline-offset:3px;box-shadow:0 6px 20px #0003}
.unified-surface .surface-titlebar .agent-panel-header{height:50px;min-height:50px;padding-top:0;padding-bottom:0;cursor:pointer!important}
.surface-heading>strong{cursor:pointer}
.surface-error{font-size:11px;color:#edaaa5;padding:6px 12px;flex-shrink:0}
</style>
