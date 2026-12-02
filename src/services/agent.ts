import type { AgentConfig } from '@/types/agent'

export type ChatMessageContentPart = { type:'text';text:string } | { type:'image_url';image_url:{url:string;detail?:'auto'|'low'|'high'} }
export interface ChatMessage { role:'system'|'user'|'assistant';content:string|ChatMessageContentPart[] }
export interface ChatUsage { prompt_tokens?:number;completion_tokens?:number;total_tokens?:number }
export interface StreamChatOptions { messages:ChatMessage[];config:AgentConfig;signal?:AbortSignal;onChunk?:(chunk:string)=>void;onReasoning?:(chunk:string)=>void;onUsage?:(usage:ChatUsage)=>void }
interface CompletionChunk { error?:{message?:string};usage?:ChatUsage;choices?:Array<{delta?:{content?:string;reasoning_content?:string;reasoning?:string};finish_reason?:string|null}> }

export class AgentService {
  getAvailableModels(provider: AgentConfig['provider']): string[] {
    return provider === 'openai' ? ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1'] : []
  }
  async streamChat(options:StreamChatOptions):Promise<void>{
    const {config,signal}=options
    if(!config.apiKey.trim())throw new Error('请先配置 API Key')
    if(!config.model.trim())throw new Error('请选择模型')
    if(config.provider==='anthropic')throw new Error('当前连接仅支持 OpenAI 兼容接口，Anthropic 原生接口尚未接入')
    const base=config.baseURL.trim() || (config.provider==='openai'?'https://api.openai.com/v1':'')
    if(!base)throw new Error('请配置 API 地址')
    const endpoint=new URL(base)
    if(!['https:','http:'].includes(endpoint.protocol))throw new Error('API 地址必须是 HTTP 或 HTTPS')
    if(endpoint.username || endpoint.password)throw new Error('请勿在 API 地址中填写凭据')
    if(config.provider==='azure'){
      if(!/\/openai\/deployments\/[^/]+\/chat\/completions\/?$/.test(endpoint.pathname) || !endpoint.searchParams.has('api-version'))throw new Error('Azure 需要完整部署端点及 api-version 参数')
    }else if(!endpoint.pathname.replace(/\/$/,'').endsWith('/chat/completions'))endpoint.pathname=endpoint.pathname.replace(/\/+$/,'')+'/chat/completions'
    const headers:Record<string,string>={'Content-Type':'application/json'}
    if(config.provider==='azure')headers['api-key']=config.apiKey
    else headers.Authorization=`Bearer ${config.apiKey}`
    const request:Record<string,unknown>={model:config.model,messages:options.messages,max_tokens:config.maxTokens ?? 4096,temperature:config.temperature ?? 0.7,stream:true}
    if(config.reasoningEffort)request.reasoning_effort=config.reasoningEffort
    let response:Response
    try{response=await fetch(endpoint.toString(),{method:'POST',headers,body:JSON.stringify(request),signal})}catch(error){if(signal?.aborted)throw error;throw new Error('无法连接模型服务，请检查网络、API 地址和跨域设置')}
    if(!response.ok){let description='';try{const data=await response.json();description=typeof data?.error?.message==='string'?data.error.message:''}catch{}if(description)description=description.split(config.apiKey).join('[已隐藏]');throw new Error(`模型请求失败（${response.status}）${description?`：${description.slice(0,600)}`:''}`)}
    if(!response.body)throw new Error('模型服务没有返回响应内容')
    if(!response.headers.get('content-type')?.includes('text/event-stream')){
      try{const data=await response.json();const choice=data.choices?.[0];const content=choice?.message?.content;if(typeof content!=='string')throw new Error();if(choice.message.reasoning_content)options.onReasoning?.(choice.message.reasoning_content);if(content)options.onChunk?.(content);if(data.usage)options.onUsage?.(data.usage);return}catch{throw new Error('模型服务未返回有效的对话响应')}
    }
    const reader=response.body.getReader(),decoder=new TextDecoder()
    let buffer='',dataLines:string[]=[],terminal=false,received=false
    const event=()=>{
      if(!dataLines.length)return
      const text=dataLines.join('\n');dataLines=[]
      if(text.trim()==='[DONE]'){terminal=true;return}
      let parsed:CompletionChunk
      try{parsed=JSON.parse(text)}catch{throw new Error('模型服务返回了无法解析的流式数据')}
      if(parsed.error)throw new Error((parsed.error.message || '模型运行失败').split(config.apiKey).join('[已隐藏]'))
      if(parsed.usage)options.onUsage?.(parsed.usage)
      const choice=parsed.choices?.[0],delta=choice?.delta
      if(delta?.reasoning_content || delta?.reasoning){received=true;options.onReasoning?.(delta.reasoning_content || delta.reasoning || '')}
      if(typeof delta?.content==='string' && delta.content){received=true;options.onChunk?.(delta.content)}
      if(choice?.finish_reason){terminal=true;if(choice.finish_reason==='length')throw new Error('输出达到 tokens 上限，已保留部分内容；可提高上限后重新生成');if(choice.finish_reason==='content_filter')throw new Error('模型服务中止了本轮输出');if(choice.finish_reason==='tool_calls')throw new Error('模型请求了尚未连接的工具，未执行任何操作')}
    }
    const line=(value:string)=>{if(value===''){event();return}if(value.startsWith('data:'))dataLines.push(value.slice(5).replace(/^ /,''))}
    try{
      while(true){const result=await reader.read();if(result.done){buffer+=decoder.decode();break}buffer+=decoder.decode(result.value,{stream:true});let end:number;while((end=buffer.indexOf('\n'))>=0){line(buffer.slice(0,end).replace(/\r$/,''));buffer=buffer.slice(end+1)}}
      if(buffer)line(buffer.replace(/\r$/,''));event()
      if(signal?.aborted)throw new DOMException('已停止生成','AbortError')
      if(!terminal)throw new Error('连接在完成标记到达前断开，已保留收到的内容')
      if(!received)throw new Error('模型没有返回文本内容，请检查模型能力和配置')
    }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
  }
  async testConfig(config:AgentConfig):Promise<{success:boolean;message:string}>{const controller=new AbortController();let received=false;const timer=setTimeout(()=>controller.abort(),12000);try{await this.streamChat({messages:[{role:'user',content:'Hi'}],config:{...config,maxTokens:16},signal:controller.signal,onChunk:()=>{received=true;controller.abort()}});return{success:received,message:received?'已收到模型响应':'未收到模型响应'}}catch(error){return{success:received,message:received?'已收到模型响应':controller.signal.aborted?'连接超时':error instanceof Error?error.message:'连接失败'}}finally{clearTimeout(timer)}}
}
export const agentService=new AgentService()
