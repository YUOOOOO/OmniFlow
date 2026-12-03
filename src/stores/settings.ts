import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { usePanelStore } from './panels'
import { useWorkspaceStore } from './workspace'
import type { Panel } from '@/types/panel'
import { useSurfaceStore,type PanelSurfaceSnapshot,normalizeSurfaces } from './surfaces'

export type SettingsSection = 'project' | 'models' | 'mcp' | 'appearance' | 'shortcuts' | 'plugins' | `plugin:${string}`
export type ThemePreference = 'dark' | 'light' | 'system'
export interface ProjectSnapshot { version:1; name:string; panels:Panel[]; viewport:{x:number;y:number;zoom:number}; surfaces?:PanelSurfaceSnapshot }
const SETTINGS_KEY='omniflow_preferences_v1'
const snapshotKey=(id:string)=>`omniflow_project_v1_${id}`
export const useSettingsStore=defineStore('settings',()=>{
  const panels=usePanelStore(),workspace=useWorkspaceStore()
  const surfaces=useSurfaceStore()
  const visible=computed({get:()=>surfaces.current.settings.visible,set:value=>surfaces.action('settings',value?'show':'hide')})
  const section=computed({get:()=>surfaces.current.settings.section as SettingsSection,set:value=>surfaces.patch('settings',{section:value})})
  const autosave=ref(true),theme=ref<ThemePreference>('dark'),grid=ref(true),status=ref('')
  const viewports=ref<Record<string,{x:number;y:number;zoom:number}>>({})
  const restoreRevision=ref(0),dirty=ref(false)
  let initialized=false,timer:ReturnType<typeof setTimeout>|undefined,suppress=false
  const media=window.matchMedia('(prefers-color-scheme: light)')
  const resolvedTheme=computed(()=>theme.value==='system'?(media.matches?'light':'dark'):theme.value)
  function applyTheme(){document.documentElement.dataset.theme=theme.value==='system'?(media.matches?'light':'dark'):theme.value}
  function preferences(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify({autosave:autosave.value,theme:theme.value,grid:grid.value}));status.value='已保存'}catch{status.value='保存失败：本机存储空间不足'}}
  function open(target?:SettingsSection){if(target)section.value=target;surfaces.action('settings','float');visible.value=true;status.value=''}
  function close(){visible.value=false}
  function setTheme(value:ThemePreference){theme.value=value;applyTheme();preferences()}
  function setGrid(value:boolean){grid.value=value;preferences()}
  function setAutosave(value:boolean){autosave.value=value;preferences();if(value)saveProject()}
  function snapshot():ProjectSnapshot{return {version:1,name:workspace.activeWorkspace?.name || '未命名项目',panels:JSON.parse(JSON.stringify(panels.panels)),viewport:viewports.value[workspace.activeWorkspaceId] || {x:0,y:0,zoom:1},surfaces:surfaces.snapshot()}}
  function saveProject(id=workspace.activeWorkspaceId){if(!id)return;try{const data=snapshot();if(id!==workspace.activeWorkspaceId)return;localStorage.setItem(snapshotKey(id),JSON.stringify(data));surfaces.flush();dirty.value=false;status.value='已保存到本机'}catch{status.value='保存失败：本机存储空间不足，建议导出项目'}}
  function schedule(){if(suppress||!initialized)return;dirty.value=true;if(timer)clearTimeout(timer);if(autosave.value){const id=workspace.activeWorkspaceId;timer=setTimeout(()=>{if(id===workspace.activeWorkspaceId)saveProject(id)},400)}}
  function restore(id:string,clearWhenMissing=false){const saved=localStorage.getItem(snapshotKey(id));if(!saved){if(clearWhenMissing){suppress=true;panels.panels=[];panels.activePanel=null;viewports.value[id]={x:0,y:0,zoom:1};restoreRevision.value++;suppress=false}return}try{const data=validateProject(JSON.parse(saved));suppress=true;panels.panels=data.panels;panels.nextZIndex=Math.max(1,...data.panels.map(p=>p.zIndex+1));panels.activePanel=null;viewports.value[id]=data.viewport;restoreRevision.value++;dirty.value=false}catch{status.value='项目恢复失败，已保留当前画布'}finally{suppress=false}}
  function recordViewport(value:{x:number;y:number;zoom:number}){viewports.value[workspace.activeWorkspaceId]={...value};schedule()}
  function initialize(){if(initialized)return;try{const saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');autosave.value=saved.autosave!==false;grid.value=saved.grid!==false;if(['dark','light','system'].includes(saved.theme))theme.value=saved.theme;restore(workspace.activeWorkspaceId)}catch{status.value='偏好设置读取失败，使用默认值'}initialized=true;applyTheme();media.addEventListener('change',applyTheme)}
  watch(()=>panels.panels,schedule,{deep:true,flush:'sync'})
  watch(()=>workspace.activeWorkspaceId,(id,previous)=>{if(!initialized)return;if(timer)clearTimeout(timer);if(previous && autosave.value){try{localStorage.setItem(snapshotKey(previous),JSON.stringify({...snapshot(),name:workspace.workspaces.find(w=>w.id===previous)?.name || '项目',viewport:viewports.value[previous] || {x:0,y:0,zoom:1},surfaces:surfaces.snapshot(previous)}))}catch{status.value='上个项目保存失败'}}restore(id,true)},{flush:'sync'})
  watch(()=>workspace.activeWorkspace?.name,()=>{if(initialized && autosave.value)saveProject()})
  function flush(){if(timer)clearTimeout(timer);if(autosave.value && dirty.value)saveProject()}
  window.addEventListener('beforeunload',flush)
  function exportProject(){try{const data=snapshot(),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`${data.name.replace(/[<>:"/\\|?*]/g,'_')}.omniflow.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.value='项目已导出（不包含模型密钥与 Agent 会话）'}catch{status.value='导出失败，请检查项目内容'}}
  async function importProject(file:File){if(file.size>10*1024*1024)throw new Error('项目文件不能超过 10 MB');const data=validateProject(JSON.parse(await file.text()));const id=workspace.createWorkspace(data.name);suppress=true;try{panels.panels=data.panels;panels.activePanel=null;panels.nextZIndex=Math.max(1,...data.panels.map(p=>p.zIndex+1));viewports.value[id]=data.viewport;if(data.surfaces)surfaces.restore(data.surfaces);restoreRevision.value++;saveProject(id);status.value='已导入为新项目，原项目保持不变'}finally{suppress=false}}
  return {visible,section,autosave,theme,grid,status,dirty,resolvedTheme,viewports,restoreRevision,open,close,setTheme,setGrid,setAutosave,saveProject,initialize,recordViewport,exportProject,importProject}
})
function validateProject(value:unknown):ProjectSnapshot{
  if(!value||typeof value!=='object')throw new Error('无效的项目文件')
  const data=value as Record<string,unknown>
  if(data.version!==1||!Array.isArray(data.panels)||data.panels.length>1000||typeof data.name!=='string'||!data.name.trim())throw new Error('项目格式不受支持')
  const ids=new Set<string>()
  const panels:Panel[]=data.panels.map((input:unknown)=>{
    if(!input||typeof input!=='object')throw new Error('面板数据无效')
    const p=input as Panel
    if(typeof p.id!=='string'||ids.has(p.id)||!['terminal','editor','browser','chat','custom'].includes(p.type)||typeof p.title!=='string'||!p.position||!p.size||![p.position.x,p.position.y,p.size.w,p.size.h,p.zIndex].every(Number.isFinite)||p.size.w<80||p.size.h<40||p.size.w>20000||p.size.h>20000)throw new Error('面板数据无效或重复')
    ids.add(p.id)
    return {id:p.id,type:p.type,title:p.title.slice(0,200),position:{x:p.position.x,y:p.position.y},size:{w:p.size.w,h:p.size.h},zIndex:p.zIndex,minimized:!!p.minimized,data:p.data}
  })
  const v=data.viewport as {x:number;y:number;zoom:number}|undefined
  return {version:1,name:data.name.trim().slice(0,80),panels,viewport:v&&[v.x,v.y,v.zoom].every(Number.isFinite)&&v.zoom>=.2&&v.zoom<=8?{x:v.x,y:v.y,zoom:v.zoom}:{x:0,y:0,zoom:1},...(data.surfaces?{surfaces:normalizeSurfaces(data.surfaces)}:{})}
}
