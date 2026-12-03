import { defineStore } from 'pinia'
import { computed, ref, shallowReactive, watch } from 'vue'
import { useWorkspaceStore } from './workspace'
import { usePanelStore } from './panels'
import type { Panel } from '@/types/panel'
import { placeCard,type CardRect } from '@/core/surfaces/placement'

export type PanelSurfaceId = 'agent' | 'settings' | `panel:${string}`
export const usesPanelSurface=(panel:Panel)=>panel.type==='terminal'||typeof panel.data?.pluginId==='string'
export const panelSurfaceId=(id:string):`panel:${string}`=>`panel:${id}`
export type PanelSurfaceMode = 'floating' | 'canvas' | 'docked'
export interface SurfaceGeometry { x:number; y:number; width:number; height:number }
export interface PanelSurfaceState {
  mode:PanelSurfaceMode; visible:boolean; floating:SurfaceGeometry; canvas:SurfaceGeometry
  canvasPlaced:boolean; dockedWidth:number; section:string; scroll:Record<string,number>; revision:number
}
export type PanelSurfaceSnapshot = Record<PanelSurfaceId,PanelSurfaceState>
const ids:('agent'|'settings')[]=['agent','settings']
export function defaultSurfaces():PanelSurfaceSnapshot {
  return Object.fromEntries(ids.map((id,i)=>[id,{
    mode:'floating',visible:false,
    floating:{x:Math.max(8,innerWidth-(i?760:484)),y:Math.max(48,(innerHeight-(i?590:720))/2),width:i?720:460,height:i?590:720},
    canvas:{x:i*520,y:80,width:i?720:460,height:i?590:720},canvasPlaced:false,dockedWidth:i?720:460,
    section:id==='settings'?'project':'chat',scroll:{},revision:0,
  }])) as PanelSurfaceSnapshot
}
export function normalizeSurfaces(input:unknown):PanelSurfaceSnapshot {
  const result=defaultSurfaces()
  if(!input || typeof input!=='object')return result
  for(const id of [...ids,...Object.keys(input).filter((key):key is `panel:${string}`=>key.startsWith('panel:'))]){
    const value=(input as Partial<PanelSurfaceSnapshot>)[id]
    if(!value || typeof value!=='object')continue
    const state=result[id] ?? (result[id]=structuredClone(result.agent))
    state.mode=['canvas','docked'].includes(value.mode)?value.mode:'floating'
    state.visible=value.visible===true
    state.canvasPlaced=value.canvasPlaced===true || state.mode==='canvas'
    for(const key of ['floating','canvas'] as const){const g=value[key];if(g && [g.x,g.y,g.width,g.height].every(Number.isFinite))state[key]={x:g.x,y:g.y,width:Math.max(320,Math.min(4000,g.width)),height:Math.max(280,Math.min(4000,g.height))}}
    if(Number.isFinite(value.dockedWidth))state.dockedWidth=Math.max(320,Math.min(1600,value.dockedWidth))
    const sections=id==='settings'?['project','models','mcp','appearance','shortcuts','plugins']:['chat','history','settings']
    if(sections.includes(value.section)||(id==='settings'&&typeof value.section==='string'&&/^plugin:[a-z0-9.-]+:[a-z0-9.-]+$/.test(value.section)))state.section=value.section
    // View state allowlist. No business state, credentials, messages, runtime or plugin code.
    if(value.scroll && typeof value.scroll==='object')for(const [key,n] of Object.entries(value.scroll))if(/^[\w.-]{1,80}$/.test(key) && Number.isFinite(n) && n>=0)Object.defineProperty(state.scroll,key,{value:Math.min(1e8,n),writable:true,enumerable:true,configurable:true})
  }
  return result
}
export const useSurfaceStore=defineStore('surfaces',()=>{
  const workspace=useWorkspaceStore(),projects=ref<Record<string,PanelSurfaceSnapshot>>({})
  const targets=shallowReactive<Record<string,HTMLElement|undefined>>({})
  const persistenceError=ref(''),viewport=ref({x:0,y:0,zoom:1}),selectedIds=ref<PanelSurfaceId[]>([]),panning=ref(false)
  function select(id:PanelSurfaceId,additive=false){selectedIds.value=additive?[...new Set([...selectedIds.value,id])]:[id]}
  watch(()=>workspace.activeWorkspaceId,()=>{selectedIds.value=[]})
  let centerProvider:(()=>{x:number;y:number})|undefined
  const key=(id:PanelSurfaceId,workspaceId=workspace.activeWorkspaceId)=>`${workspaceId}:${id}`
  function load(id:string){
    if(projects.value[id])return
    let saved:string|null=null
    try{
      saved=localStorage.getItem(`omniflow_surfaces_v1_${id}`)
      projects.value[id]=normalizeSurfaces(saved?JSON.parse(saved):undefined)
      if(!saved){const legacy=JSON.parse(localStorage.getItem('omniflow_agent_layout_v2') || 'null');if(legacy && ['x','y','width','height'].every(k=>Number.isFinite(legacy[k]))){projects.value[id].agent.floating={x:legacy.x,y:legacy.y,width:legacy.width,height:legacy.height};if(legacy.docked)projects.value[id].agent.mode='docked'}}
    }catch{projects.value[id]=defaultSurfaces();persistenceError.value='布局读取失败，已使用默认布局'}
    if(projects.value[id].settings.mode!=='canvas')projects.value[id].settings.visible=false
  }
  watch(()=>workspace.activeWorkspaceId,load,{immediate:true,flush:'sync'})
  const current=computed(()=>projects.value[workspace.activeWorkspaceId])
  function ensurePanel(panel:Panel){
    const id=panelSurfaceId(panel.id)
    if(!current.value[id]){
      const state=defaultSurfaces().agent
      const canvas={x:panel.position.x,y:panel.position.y,width:panel.size.w,height:panel.size.h}
      current.value[id]={...state,mode:'canvas',visible:true,canvas,canvasPlaced:true,floating:{...state.floating,width:canvas.width,height:canvas.height},section:''}
    }
  }
  function removePanelSurface(id:string){
    const key=panelSurfaceId(id)
    delete current.value[key]
    selectedIds.value=selectedIds.value.filter(id=>id!==key)
  }
  function snapshot(projectId=workspace.activeWorkspaceId){return normalizeSurfaces(projects.value[projectId])}
  function persist(){try{for(const [id,state] of Object.entries(projects.value))localStorage.setItem(`omniflow_surfaces_v1_${id}`,JSON.stringify(normalizeSurfaces(state)));persistenceError.value=''}catch{persistenceError.value='面板布局保存失败，请导出项目'}}
  let timer:ReturnType<typeof setTimeout>|undefined
  watch(projects,()=>{if(timer)clearTimeout(timer);timer=setTimeout(persist,120)},{deep:true,flush:'sync'})
  function flush(){if(timer)clearTimeout(timer);persist()}
  window.addEventListener('beforeunload',flush)
  function read(id:PanelSurfaceId){return JSON.parse(JSON.stringify(current.value[id])) as PanelSurfaceState}
  function patch(id:PanelSurfaceId,changes:Partial<PanelSurfaceState>){Object.assign(current.value[id],changes);current.value[id].revision++}
  function action(id:PanelSurfaceId,action:'show'|'hide'|'float'|'embed'|'dock'|'reset'){
    const state=current.value[id]
    if(!state)return
    if(action==='hide'&&id.startsWith('panel:')){
      usePanelStore().removePanel(id.slice(6))
      removePanelSurface(id.slice(6))
      return
    }
    if(action==='show'||action==='hide')state.visible=action==='show'
    else if(action==='reset'){const defaults=defaultSurfaces()[id] ?? defaultSurfaces().agent;state.floating={...defaults.floating};if(!id.startsWith('panel:')){state.canvas=defaults.canvas;state.canvasPlaced=false}state.dockedWidth=defaults.dockedWidth}
    else {
      if(action==='embed'){
        const occupied:CardRect[]=[
          ...(Object.keys(current.value) as PanelSurfaceId[]).filter(other=>other!==id&&current.value[other].mode==='canvas'&&current.value[other].visible).map(other=>current.value[other].canvas),
          ...usePanelStore().panels.filter(p=>!usesPanelSurface(p)).map(p=>({x:p.position.x,y:p.position.y,width:p.size.w,height:p.minimized?40:p.size.h})),
        ]
        const center=centerProvider?.() || {x:400,y:400}
        const preferred=state.canvasPlaced?state.canvas:{...state.canvas,x:center.x-state.canvas.width/2,y:center.y-state.canvas.height/2}
        state.canvas=placeCard(preferred,occupied)
        state.canvasPlaced=true
      }
      state.mode=action==='embed'?'canvas':action==='dock'?'docked':'floating'
      if(action==='dock')for(const other of Object.keys(current.value) as PanelSurfaceId[])if(other!==id&&current.value[other].mode==='docked')current.value[other].mode='floating'
    }
    state.revision++
  }
  function restore(value:unknown){projects.value[workspace.activeWorkspaceId]=normalizeSurfaces(value);flush()}
  function setCanvasBridge(center:()=>{x:number;y:number}){centerProvider=center;return()=>{if(centerProvider===center)centerProvider=undefined}}
  return {current,projects,targets,viewport,selectedIds,panning,select,persistenceError,key,read,snapshot,ensurePanel,removePanelSurface,patch,action,restore,flush,setCanvasBridge}
})
