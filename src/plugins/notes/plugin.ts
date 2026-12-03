import { defineAsyncComponent } from 'vue'
import type { LocalPlugin } from '@/core/plugins/registry'
function schema(key?:string,maxLength?:number){
  return {cardType:'note',parameters:{type:'object',properties:key?{[key]:{type:'string',maxLength}}:{},required:key?[key]:[],additionalProperties:false}}
}
function validString(args:Record<string,unknown>,key:string,max:number,nonblank=false){
  const value=args[key]
  return Object.keys(args).length===1 && typeof value==='string' && value.length<=max && (!nonblank || !!value.trim())
}
export default {
  id:'local.notes',name:'笔记',version:'0.1.0',sdkVersion:1,
  cards:[{id:'note',title:'笔记',width:420,height:320,component:defineAsyncComponent(()=>import('./NotesCard.vue')),initialData:()=>({text:''}),read:data=>String(data.text || '').slice(0,24000)}],
  settings:[{id:'preferences',title:'笔记偏好',component:defineAsyncComponent(()=>import('./NotesSettings.vue'))}],
  commands:[
    {id:'read',title:'读取笔记标题和正文',effect:'read',model:schema(),validate:args=>Object.keys(args).length===0,execute:(data,_args,{title})=>({title,text:String(data.text ?? '')})},
    {id:'append',title:'追加笔记正文',effect:'write',model:schema('text',10000),validate:args=>validString(args,'text',10000,true),execute:(data,args)=>{
      const text=String(data.text ?? '')+String(args.text)
      if(text.length>100000)throw new Error('追加后正文超过 100000 字符')
      return {...data,text}
    }},
    {id:'replace',title:'替换整篇笔记正文',effect:'write',model:schema('text',100000),validate:args=>validString(args,'text',100000),execute:(data,args)=>({...data,text:args.text})},
    {id:'rename',title:'修改笔记标题',effect:'write',model:schema('title',80),changesTitle:true,validate:args=>validString(args,'title',80,true),execute:(_data,args)=>({title:String(args.title).trim()})},
  ],
} satisfies LocalPlugin
