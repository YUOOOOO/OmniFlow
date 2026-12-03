import { getPluginCard } from '@/core/plugins/registry'
import { usePluginStore } from '@/stores/plugins'
import { usePanelStore } from '@/stores/panels'
import { useSurfaceStore,type PanelSurfaceId } from '@/stores/surfaces'
import { useWorkspaceStore } from '@/stores/workspace'
export interface CanvasReference { id:string; title:string; type:string }
const surfaceId=(id:PanelSurfaceId)=>`surface:${id}`
export function canvasReferences():CanvasReference[]{
  const panels=usePanelStore(),surfaces=useSurfaceStore()
  return [
    ...panels.panels.map(p=>({id:p.id,title:p.title,type:p.type})),
    ...(['agent','settings'] as PanelSurfaceId[]).filter(id=>surfaces.current[id].mode==='canvas'&&surfaces.current[id].visible).map(id=>({id:surfaceId(id),title:id==='settings'?'设置':'Agent',type:'内置卡片'})),
  ]
}
/** Explicit snapshots only: model settings, credentials and complete stores are never included. */
export function canvasReferenceSnapshot(id:string):Record<string,unknown>|undefined{
  const panels=usePanelStore(),surfaces=useSurfaceStore(),workspace=useWorkspaceStore()
  if(id==='surface:settings'||id==='surface:agent'){
    const kind=id.slice(8) as PanelSurfaceId,state=surfaces.current[kind]
    if(state.mode!=='canvas'||!state.visible)return
    return {id,title:kind==='settings'?'设置':'Agent',type:kind,workspaceId:workspace.activeWorkspaceId,section:state.section,position:{x:state.canvas.x,y:state.canvas.y},size:{width:state.canvas.width,height:state.canvas.height},summary:kind==='settings'?'设置卡片；仅提供当前菜单页和布局，不读取密钥或未提交表单。':'Agent 会话卡片；仅提供页面和布局，不递归附加会话历史。'}
  }
  const panel=panels.getPanelById(id)
  if(!panel)return
  const data=panel.data
  if(data?.pluginId){const type=getPluginCard(data.pluginId,data.cardType);const enabled=usePluginStore().enabled(data.pluginId);return {id:panel.id,title:panel.title,type:data.pluginId+':'+data.cardType,revision:data.revision || 0,content:enabled&&type?type.read(data.state || {}).slice(0,24000):'插件未启用，内容不可读取'}}
  const content=typeof data==='string'?data:typeof data?.content==='string'?data.content:typeof data?.text==='string'?data.text:undefined
  return {id:panel.id,title:panel.title,type:panel.type,position:panel.position,...(content?{content:content.slice(0,24000)}:{})}
}
