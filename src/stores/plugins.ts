import { defineStore } from 'pinia'
import { computed,ref,watch } from 'vue'
import { nanoid } from 'nanoid'
import { getPlugin,getPluginCard,listPlugins } from '@/core/plugins/registry'
import { usePanelStore } from './panels'
import { useWorkspaceStore } from './workspace'
import { placeCard } from '@/core/surfaces/placement'
export const usePluginStore=defineStore('plugins',()=>{
  const panels=usePanelStore(),workspace=useWorkspaceStore()
  const disabled=ref<Record<string,string[]>>({}),preferences=ref<Record<string,Record<string,unknown>>>({}),error=ref('')
  try{disabled.value=JSON.parse(localStorage.getItem('omniflow_plugin_disabled') || '{}');preferences.value=JSON.parse(localStorage.getItem('omniflow_plugin_preferences') || '{}')}catch{error.value='插件偏好读取失败'}
  watch([disabled,preferences],()=>{try{localStorage.setItem('omniflow_plugin_disabled',JSON.stringify(disabled.value));localStorage.setItem('omniflow_plugin_preferences',JSON.stringify(preferences.value))}catch{error.value='插件偏好保存失败'}},{deep:true})
  function enabled(id:string){return !!getPlugin(id)&&!(disabled.value[workspace.activeWorkspaceId] || []).includes(id)}
  function setEnabled(id:string,value:boolean){if(!getPlugin(id))throw new Error('插件不存在');const ids=disabled.value[workspace.activeWorkspaceId] || [];disabled.value[workspace.activeWorkspaceId]=value?ids.filter(x=>x!==id):[...new Set([...ids,id])]}
  const cards=computed(()=>listPlugins().filter(p=>enabled(p.id)).flatMap(p=>p.cards.map(c=>({pluginId:p.id,pluginName:p.name,...c}))))
  const settingsPages=computed(()=>listPlugins().filter(p=>enabled(p.id)).flatMap(p=>(p.settings || []).map(s=>({pluginId:p.id,key:`plugin:${p.id}:${s.id}`,...s}))))
  function create(pluginId:string,typeId:string,position:{x:number;y:number}){
    if(!enabled(pluginId))throw new Error('插件未启用')
    const type=getPluginCard(pluginId,typeId);if(!type)throw new Error('卡片类型不存在')
    const previous=panels.panels.find(p=>p.data?.pluginId===pluginId&&p.data?.cardType===typeId)
    if(type.singleton&&previous){panels.setActivePanel(previous.id);return previous.id}
    const count=panels.panels.filter(p=>p.data?.pluginId===pluginId&&p.data?.cardType===typeId).length
    const rect=placeCard({...position,width:type.width,height:type.height},panels.panels.map(p=>({...p.position,width:p.size.w,height:p.minimized?40:p.size.h})))
    return panels.addPanel({type:'custom',title:`${type.title} ${count+1}`,position:{x:rect.x,y:rect.y},size:{w:type.width,h:type.height},minimized:false,data:{pluginId,cardType:typeId,stateVersion:1,revision:0,state:JSON.parse(JSON.stringify(type.initialData()))}})
  }
  function update(instanceId:string,state:Record<string,unknown>){const panel=panels.getPanelById(instanceId);if(!panel?.data?.pluginId||!enabled(panel.data.pluginId))throw new Error('卡片插件不可用');const plain=JSON.parse(JSON.stringify(state));if(JSON.stringify(plain).length>262144)throw new Error('插件状态超过上限');panels.updatePanel(instanceId,{data:{...panel.data,state:plain,revision:(panel.data.revision || 0)+1}})}
  function execute(request:{workspaceId:string;instanceId:string;commandId:string;expectedRevision:number;args:Record<string,unknown>},approved=false){
    if(request.workspaceId!==workspace.activeWorkspaceId)throw new Error('不能操作其他项目的卡片')
    const panel=panels.getPanelById(request.instanceId),data=panel?.data
    if(!data?.pluginId||!enabled(data.pluginId))throw new Error('插件或卡片不可用')
    const command=getPlugin(data.pluginId)?.commands?.find(c=>c.id===request.commandId)
    if(!command||!command.validate(request.args))throw new Error('命令或参数无效')
    if((data.revision || 0)!==request.expectedRevision)throw new Error('卡片已更新，请重新读取')
    if(command.effect==='write'&&!approved)throw new Error('写入操作需要确认')
    if(!panel)throw new Error('卡片不存在')
    const result=command.execute(JSON.parse(JSON.stringify(data.state)),request.args,{title:panel.title})
    if(command.effect==='write'){
      if(command.changesTitle){
        if(typeof result.title!=='string'||!result.title.trim()||result.title.length>80)throw new Error('标题无效')
        panels.updatePanel(panel.id,{title:result.title,data:{...data,revision:(data.revision || 0)+1}})
      }else update(request.instanceId,result)
    }
    return result
  }
  function setPreference(pluginId:string,value:Record<string,unknown>){if(!enabled(pluginId))return;preferences.value[`${workspace.activeWorkspaceId}:${pluginId}`]=JSON.parse(JSON.stringify(value))}
  function preference(pluginId:string){return preferences.value[`${workspace.activeWorkspaceId}:${pluginId}`] || {}}
  return {cards,settingsPages,error,preferences,enabled,setEnabled,create,update,execute,setPreference,preference}
})
