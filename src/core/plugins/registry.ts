import type { Component } from 'vue'
export interface PluginCardType { id:string; title:string; singleton?:boolean; width:number; height:number; component:Component; initialData:()=>Record<string,unknown>; read:(data:Record<string,unknown>)=>string }
export interface PluginSettingsPage { id:string; title:string; component:Component }
export interface PluginCommand { id:string; title:string; effect:'read'|'write'; validate:(args:Record<string,unknown>)=>boolean; execute:(data:Record<string,unknown>,args:Record<string,unknown>,context:{title:string})=>Record<string,unknown>; model?:{cardType:string; parameters:Record<string,unknown>}; changesTitle?:boolean }
export interface LocalPlugin { id:string; name:string; version:string; sdkVersion:1; cards:PluginCardType[]; settings?:PluginSettingsPage[]; commands?:PluginCommand[] }
const plugins=new Map<string,LocalPlugin>()
const idPattern=/^[a-z][a-z0-9.-]{0,79}$/
/** Trusted application-source plugins only. This is not an arbitrary package loader. */
export function registerPlugin(plugin:LocalPlugin){
  if(!idPattern.test(plugin.id)||!plugin.name||!plugin.version||plugin.sdkVersion!==1||plugins.has(plugin.id))throw new Error('插件声明无效、版本不支持或重复')
  for(const collection of [plugin.cards,plugin.settings || [],plugin.commands || []]){const ids=new Set<string>();for(const item of collection){if(!idPattern.test(item.id)||ids.has(item.id))throw new Error('插件扩展 ID 无效或重复');ids.add(item.id)}}
  for(const card of plugin.cards)if(![card.width,card.height].every(n=>Number.isFinite(n)&&n>=100&&n<=4000))throw new Error('插件卡片尺寸无效')
  plugins.set(plugin.id,plugin)
}
export function listPlugins(){return [...plugins.values()]}
export function getPlugin(id:string){return plugins.get(id)}
export function getPluginCard(pluginId:string,typeId:string){return plugins.get(pluginId)?.cards.find(c=>c.id===typeId)}
