<!-- Vue port of the upstream AgentChatComposer / ComposerControls / outbox structure. -->
<template>
  <div class="of-composer-wrap" @dragover.prevent="dragging = true" @dragleave.self="dragging = false" @drop.prevent="drop">
    <div v-if="store.queue.length" class="of-queue">
      <div class="of-queue-heading"><IconListNumbers :size="14" /><span class="of-grow">待发送 · {{ store.queue.length }} / 10{{ store.queuePaused ? ' · 已暂停' : '' }}</span><button class="of-icon" :aria-label="store.queuePaused ? '继续队列' : '暂停队列'" @click="store.toggleQueue()"><component :is="store.queuePaused ? IconPlayerPlay : IconPlayerPause" :size="14" /></button></div>
      <div v-for="(item,index) in store.queue" :key="item.id" class="of-queue-item"><small>{{ index+1 }}</small><span>{{ item.text || `${item.attachments.length} 个附件` }}</span><button class="of-icon" title="移回输入框编辑" :disabled="!!store.draft.text || !!store.draft.attachments.length" @click="editQueued(item)"><IconPencil :size="13" /></button><button class="of-icon" aria-label="移除排队消息" @click="store.removeQueued(item.id)"><IconX :size="13" /></button></div>
    </div>
    <div class="of-composer" :style="dragging ? {borderColor:'#bac7ff'} : undefined">
      <div v-if="picker" class="of-reference-picker of-popover">
        <template v-if="picker === 'nodes'"><p>引用画布面板 · 内容将在发送时附加</p><button v-for="(panel,index) in candidatePanels" :key="panel.id" :aria-selected="activeCandidate === index" :style="activeCandidate === index ? {background:'var(--agent-surface-hover)'} : undefined" @mousedown.prevent @click="addNode(panel.id)"><IconLayout :size="15" /><span class="of-grow">{{ panel.title }}</span><small>{{ panel.type }}</small></button><p v-if="!candidatePanels.length">当前画布没有可引用的面板</p></template>
        <template v-else-if="picker === 'context'"><p>上下文用量</p><p v-if="usage">输入 {{ usage.prompt_tokens ?? '未知' }} tokens · 输出 {{ usage.completion_tokens ?? '未知' }} tokens</p><p v-else>本会话尚未收到模型的用量数据。</p><p>模型上下文窗口未配置，暂不显示占用百分比。</p><button @click="picker = ''">收起</button></template>
        <template v-else><p>技能与工具</p><p>当前使用直接模型对话，尚未连接技能运行服务。</p><p>你可以引用画布面板，或附加图片和文本。</p><button @click="picker = ''">知道了</button></template>
      </div>
      <div v-if="store.draft.attachments.length || store.draft.nodeIds.length" class="of-attach-row">
        <div v-for="attachment in store.draft.attachments" :key="attachment.id" class="of-attachment"><img v-if="attachment.kind === 'image'" :src="attachment.url" :alt="attachment.name" /><IconFileText v-else :size="20" /><span :title="attachment.name">{{ attachment.name }}</span><button :aria-label="`移除 ${attachment.name}`" @click="removeAttachment(attachment.id)"><IconX :size="11" /></button></div>
        <div v-for="id in store.draft.nodeIds" :key="id" class="of-reference-chip"><IconLayout :size="12" /><span>{{ panelName(id) }}</span><button aria-label="移除面板引用" @click="store.setDraft(store.draft.text,store.draft.attachments,store.draft.nodeIds.filter(n => n !== id))"><IconX :size="11" /></button></div>
      </div>
      <textarea ref="input" :value="store.draft.text" :placeholder="dragging ? '松开以添加图片或文本' : '描述你的想法，@ 引用画布，/ 查看技能'" aria-label="发送给 Agent 的消息" rows="3" maxlength="32000" @input="change" @click="detectMention" @keyup.left="detectMention" @keyup.right="detectMention" @keydown="key" @paste="paste" />
      <div class="of-composer-tools">
        <input ref="files" type="file" accept="image/png,image/jpeg,image/webp,image/gif,text/plain,text/markdown,application/json,.md,.txt,.json,.csv" multiple hidden @change="pickFiles" />
        <button class="of-icon" aria-label="添加附件" title="添加图片或文本 · 最多 5 个文件" :disabled="reading" @click="files?.click()"><IconPlus :size="18" /></button>
        <button class="of-icon" aria-label="引用画布面板" title="引用画布面板" :aria-expanded="picker === 'nodes'" @click="toggleReferences"><IconAt :size="17" /></button>
        <span class="of-grow" /><span v-if="store.draft.text.length > 25000" class="of-caption">{{ store.draft.text.length.toLocaleString() }} / 32,000</span>
        <button v-if="store.loading" class="of-send of-stop" aria-label="停止本轮" title="停止本轮 · Esc Esc" @click="store.stopGeneration()"><IconPlayerStopFilled :size="12" /></button>
        <button class="of-send" :disabled="!canSubmit" :aria-label="store.loading ? '加入队列' : '发送消息'" :title="store.loading ? '排队：本轮结束后依次发送' : '发送 · Enter（Shift+Enter 换行）'" @click="submit"><component :is="store.loading ? IconListNumbers : IconArrowUp" :size="17" /></button>
      </div>
    </div>
    <div class="of-composer-controls"><button class="of-text-button of-mini-select" title="模型设置" @click="$emit('settings')"><IconSparkles :size="12" /><span>{{ store.config.model || '选择模型' }}</span><IconChevronDown :size="11" /></button><span class="of-grow" /><button class="of-text-button of-mini-select" title="目前仅支持读取上下文与对话，不执行画布操作" @click="$emit('settings')"><IconShieldCheck :size="12" />只读</button><button class="of-text-button of-mini-select" title="技能" @click="picker = picker === 'skills' ? '' : 'skills'"><IconBolt :size="12" />Skills</button><button class="agent-context-ring is-unknown" title="查看上下文用量" :aria-expanded="picker === 'context'" @click="picker = picker === 'context' ? '' : 'context'"><IconCircleDashed :size="15" /><span>{{ usage?.total_tokens ? `${usage.total_tokens.toLocaleString()} tokens` : '上下文' }}</span></button></div>
    <div v-if="error || store.persistenceError" class="of-error-inline" role="alert">{{ error || `保存失败：${store.persistenceError}` }}</div>
  </div>
</template>
<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { IconListNumbers, IconPlayerPause, IconPlayerPlay, IconPencil, IconX, IconLayout, IconFileText, IconPlus, IconAt, IconPlayerStopFilled, IconArrowUp, IconSparkles, IconChevronDown, IconShieldCheck, IconBolt, IconCircleDashed } from '@tabler/icons-vue'
import { useAgentStore, type QueuedPrompt } from '@/stores/agent'
import { canvasReferences } from '@/services/canvas-references'
import type { CloudAgentChatAttachment } from '@/types/agent'
import { nanoid } from 'nanoid'
defineEmits<{settings:[]}>()
const store=useAgentStore()
const input=ref<HTMLTextAreaElement>(),files=ref<HTMLInputElement>(),picker=ref(''),dragging=ref(false),reading=ref(false),error=ref('')
const mention=ref<{start:number;end:number;query:string}>(),activeCandidate=ref(0)
const allReferences=computed(canvasReferences)
const candidatePanels=computed(()=>allReferences.value.filter(p=>!store.draft.nodeIds.includes(p.id)&&p.title.toLowerCase().includes((mention.value?.query || '').toLowerCase())))
const usage=computed(()=>[...store.messages].reverse().find(m=>m.usage)?.usage)
const canSubmit=computed(()=>store.isConfigured && !reading.value && !!(store.draft.text.trim() || store.draft.attachments.length) && (!store.loading || store.queue.length<10))
function panelName(id:string){return allReferences.value.find(p=>p.id===id)?.title || '卡片已移除'}
function addNode(id:string){
  if(store.draft.nodeIds.length>=20){error.value='最多引用 20 个卡片';return}
  if(store.draft.nodeIds.includes(id))return
  const range=mention.value,text=store.draft.text
  const next=range?text.slice(0,range.start)+text.slice(range.end):text
  store.setDraft(next,store.draft.attachments,[...store.draft.nodeIds,id]);picker.value='';mention.value=undefined
  nextTick(()=>{input.value?.focus();if(range)input.value?.setSelectionRange(range.start,range.start)})
}
function detectMention(){const el=input.value;if(!el)return;const before=el.value.slice(0,el.selectionStart),match=/(^|\s)@([^@\s]*)$/.exec(before);if(match){mention.value={start:before.length-match[2].length-1,end:el.selectionStart,query:match[2]};activeCandidate.value=0;picker.value='nodes'}else{mention.value=undefined;if(picker.value==='nodes')picker.value=''}}
function change(e:Event){const text=(e.target as HTMLTextAreaElement).value;store.setDraft(text);detectMention();if(!mention.value&&/(^|\s)[/、][^\s]*$/.test(text))picker.value='skills';fit()}
function toggleReferences(){mention.value=undefined;activeCandidate.value=0;picker.value=picker.value==='nodes'?'':'nodes'}
function fit(){nextTick(()=>{if(input.value){input.value.style.height='auto';input.value.style.height=`${Math.min(210,Math.max(88,input.value.scrollHeight))}px`}})}
watch(()=>store.activeConversationId,()=>{error.value='';picker.value='';fit()})
watch(()=>store.draft.text,fit)
function key(e:KeyboardEvent){if(e.isComposing||e.keyCode===229)return
  if(e.key==='Escape'){e.stopPropagation();picker.value='';mention.value=undefined;return}
  if(picker.value==='nodes'&&candidatePanels.value.length){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();activeCandidate.value=(activeCandidate.value+(e.key==='ArrowDown'?1:-1)+candidatePanels.value.length)%candidatePanels.value.length;return}if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();addNode(candidatePanels.value[activeCandidate.value % candidatePanels.value.length].id);return}}
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(picker.value==='nodes')return;submit()}
}
function submit(){if(!canSubmit.value)return;error.value='';picker.value='';const {text,attachments,nodeIds}=store.draft;try{if(store.loading)store.enqueue(text,attachments,nodeIds);else void store.sendMessage(text,attachments,nodeIds).catch(e=>{error.value=e.message;store.setDraft(text,attachments,nodeIds)});store.setDraft('',[],[]);fit()}catch(e){error.value=e instanceof Error?e.message:'无法发送'}}
function removeAttachment(id:string){store.setDraft(store.draft.text,store.draft.attachments.filter(a=>a.id!==id))}
function editQueued(item:QueuedPrompt){store.setDraft(item.text,item.attachments,item.nodeIds);store.removeQueued(item.id);input.value?.focus()}
function dataURL(file:File){return new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('文件读取失败'));reader.readAsDataURL(file)})}
async function addFiles(list:File[]){if(reading.value)return;reading.value=true;error.value='';const conversationId=store.activeConversationId;let attachments=[...store.draft.attachments];try{for(const file of list){if(attachments.length>=5)throw new Error('最多附加 5 个文件');if(file.size>5*1024*1024)throw new Error(`${file.name} 超过 5 MB`);if(file.type.startsWith('image/') && ['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)){attachments.push({id:nanoid(),name:file.name,kind:'image',url:await dataURL(file),status:'ready'})}else if(file.type.startsWith('text/') || /\.(md|txt|json|csv)$/i.test(file.name)){if(file.size>256*1024)throw new Error('文本附件不能超过 256 KB');attachments.push({id:nanoid(),name:file.name,kind:'text',url:await dataURL(file),status:'ready'})}else throw new Error(`不支持 ${file.name}，请选择图片或文本`)}if(store.activeConversationId===conversationId)store.setDraft(store.draft.text,attachments)}catch(e){error.value=e instanceof Error?e.message:'附件读取失败';if(store.activeConversationId===conversationId)store.setDraft(store.draft.text,attachments)}finally{reading.value=false}}
function pickFiles(e:Event){const target=e.target as HTMLInputElement;void addFiles(Array.from(target.files || []));target.value=''}
function drop(e:DragEvent){dragging.value=false;void addFiles(Array.from(e.dataTransfer?.files || []))}
function paste(e:ClipboardEvent){const images=Array.from(e.clipboardData?.files || []);if(images.length){e.preventDefault();void addFiles(images)}}
</script>
