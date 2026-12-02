<!-- Vue adaptation of AgentConversation / AgentChatMessage. Markdown is sanitized before insertion. -->
<template>
  <div ref="scroll" class="of-message-list" role="log" aria-label="会话消息" aria-live="polite" @scroll="onScroll" @click="nodeLink">
    <article v-for="message in messages" :key="message.id" class="of-message" :class="message.role">
      <div v-if="message.role === 'assistant'" class="of-message-label"><IconMovie :size="14" />Agent<span v-if="message.streaming">· {{ message.reasoningText && !message.text ? '思考中' : '正在回复' }}</span></div>
      <div v-if="message.role === 'error'" class="of-message-label"><IconAlertCircle :size="14" />{{ message.errorSeverity === 'warning' ? '提示' : '本轮未完成' }}</div>
      <details v-if="message.reasoningText || message.reasoning" class="of-reasoning" :open="message.streaming && !message.text"><summary>思考过程{{ message.streaming && !message.text ? ' · 进行中' : '' }}</summary><pre>{{ message.reasoningText || message.text }}</pre></details>
      <details v-if="message.role === 'tool'" class="of-tool-card"><summary><IconTool :size="14" />{{ message.title || '工具调用' }}<span class="of-grow" /><small>{{ message.meta || '详情' }}</small></summary><p>{{ message.text }}</p><pre v-if="message.detail">{{ detail(message.detail) }}</pre></details>
      <div v-else-if="!message.reasoning" class="of-message-body" :class="{'of-streaming':message.streaming}" v-html="render(message.text)" />
      <div v-if="message.attachments?.length" class="of-attach-row" style="padding-left:0">
        <button v-for="attachment in message.attachments" :key="attachment.id" class="of-attachment" style="background:transparent;color:inherit;cursor:pointer" :title="attachment.name" @click="previewAttachment(attachment)"><img v-if="attachment.kind === 'image'" :src="safeImage(attachment.url)" :alt="attachment.name" /><IconFileText v-else :size="18" /><span>{{ attachment.name }}</span></button>
      </div>
      <section v-if="message.planItems?.length" class="of-plan"><div><IconListCheck :size="15" /><strong>执行计划</strong><span class="of-grow" /><small>{{ message.planItems.filter(p => p.status === 'done').length }} / {{ message.planItems.length }}</small></div><div v-for="item in message.planItems" :key="item.id"><IconCircleCheck v-if="item.status === 'done'" :size="14" /><IconLoader2 v-else-if="item.status === 'doing'" :size="14" /><IconCircle v-else :size="14" />{{ item.title }}</div></section>
      <section v-if="message.mediaBatch" class="of-plan"><div><IconPhoto :size="15" /><strong>媒体生成</strong><span class="of-grow" /><small>{{ message.mediaBatch.completedTasks }} / {{ message.mediaBatch.totalTasks }}</small></div><progress :max="message.mediaBatch.totalTasks" :value="message.mediaBatch.completedTasks" style="width:100%" /><small>{{ message.mediaBatch.failedTasks }} 个失败 · {{ message.mediaBatch.status }}</small></section>
      <section v-if="message.question" class="of-question">
        <strong>{{ message.question.question }}</strong>
        <template v-if="message.question.fields?.length"><label v-for="field in message.question.fields" :key="field.id" class="of-field" style="margin-top:10px"><span>{{ field.title }}{{ field.required ? ' *' : '' }}</span><textarea v-if="field.type === 'textarea'" v-model="answers[`${message.id}:${field.id}`]" :placeholder="field.placeholder" rows="3" /><select v-else-if="['single_select','segmented','model_picker'].includes(field.type)" v-model="answers[`${message.id}:${field.id}`]"><option value="">请选择</option><option v-for="option in field.options" :key="option.id || option.label" :value="option.id || option.label">{{ option.label }}</option></select><select v-else-if="field.type === 'multi_select'" v-model="answers[`${message.id}:${field.id}`]" multiple><option v-for="option in field.options" :key="option.id || option.label" :value="option.id || option.label">{{ option.label }}</option></select><input v-else v-model="answers[`${message.id}:${field.id}`]" :placeholder="field.placeholder" /></label><p v-if="formError[message.id]" class="of-error-inline">{{ formError[message.id] }}</p><button :disabled="loading || answered.has(message.id)" @click="submitForm(message)">{{ answered.has(message.id) ? '已回答' : '提交回答' }}</button></template>
        <template v-else><button v-for="option in message.question.options" :key="option.label" :disabled="loading || answered.has(message.id)" @click="answer(message.id, option.label)">{{ option.label }}<small v-if="option.detail" class="of-muted"> · {{ option.detail }}</small></button></template>
      </section>
      <section v-if="message.memoryUpdate" class="of-tool-card"><strong>记忆更新 · {{ message.memoryUpdate.status === 'applied' ? '已应用' : '待确认' }}</strong><p>{{ message.memoryUpdate.summary }}</p><details><summary>查看变更</summary><pre>{{ detail(message.memoryUpdate.changes) }}</pre></details></section>
      <section v-if="message.skillSuggestion" class="of-tool-card"><strong>推荐技能</strong><p>{{ message.skillSuggestion.reason }}</p><p v-for="skill in message.skillSuggestion.skills" :key="skill.skillId">{{ skill.name }} · {{ skill.summary }}</p><small class="of-muted">技能运行服务未连接，暂不能安装。</small></section>
      <section v-if="message.compaction" class="of-tool-card"><strong>上下文压缩 · {{ message.compaction.status }}</strong><p>{{ message.compaction.reason || message.compaction.errorMessage }}</p></section>
      <div v-if="message.meta && message.role !== 'tool'" class="of-message-actions">{{ message.meta }}</div>
      <div v-if="!message.streaming && ['assistant','user','error'].includes(message.role)" class="of-message-actions">
        <button class="of-icon" :aria-label="copied === message.id ? '已复制' : '复制消息'" :title="copied === message.id ? '已复制' : '复制'" @click="copy(message)"><IconCheck v-if="copied === message.id" :size="13" /><IconCopy v-else :size="13" /></button>
        <button v-if="message.role !== 'user'" class="of-icon" aria-label="重新生成" title="重新生成本轮" :disabled="loading" @click="$emit('retry',message.id)"><IconRefresh :size="13" /></button><small v-if="message.usage?.total_tokens">{{ message.usage.total_tokens.toLocaleString() }} tokens</small>
      </div>
    </article>
    <p v-if="copyError" class="of-error-inline" role="alert">{{ copyError }}</p>
    <button v-if="!atBottom" class="of-latest" @click="latest"><IconArrowDown :size="13" />回到最新消息</button>
    <div v-if="preview" class="of-dialog-backdrop" @click.self="preview = undefined"><section class="of-confirm" role="dialog" aria-modal="true" aria-label="附件预览" style="max-width:100%;max-height:90%;overflow:auto"><div class="of-section-heading" style="padding:0 0 12px"><h3 style="overflow-wrap:anywhere">{{ preview.name }}</h3><button class="of-icon" aria-label="关闭附件预览" @click="preview = undefined"><IconX :size="16" /></button></div><img v-if="preview.kind === 'image'" :src="safeImage(preview.url)" :alt="preview.name" style="max-width:100%;max-height:65vh;object-fit:contain" /><pre v-else style="white-space:pre-wrap;font-size:11px">{{ previewText }}</pre></section></div>
  </div>
</template>
<script setup lang="ts">
import { nextTick, ref, reactive, watch } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { IconMovie,IconAlertCircle,IconTool,IconFileText,IconListCheck,IconCircleCheck,IconLoader2,IconCircle,IconPhoto,IconCheck,IconCopy,IconRefresh,IconArrowDown,IconX } from '@tabler/icons-vue'
import type { CloudAgentChatMessage,CloudAgentChatAttachment } from '@/types/agent'
import { usePanelStore } from '@/stores/panels'
const props=defineProps<{messages:CloudAgentChatMessage[];loading?:boolean}>()
const emit=defineEmits<{retry:[messageId:string];answer:[text:string]}>()
const scroll=ref<HTMLElement>(),atBottom=ref(true),copied=ref(''),copyError=ref(''),preview=ref<CloudAgentChatAttachment>(),previewText=ref('')
const answers=reactive<Record<string,string|string[]>>({}),formError=reactive<Record<string,string>>({}),answered=reactive(new Set<string>())
const panels=usePanelStore()
function render(text:string){return DOMPurify.sanitize(marked.parse(text || '') as string,{FORBID_TAGS:['iframe','style','form','input','button'],ADD_ATTR:['target']})}
function detail(value:unknown){try{return JSON.stringify(value,null,2)}catch{return String(value)}}
function safeImage(url:string){return /^(data:image\/(png|jpeg|webp|gif);base64,|https?:\/\/|blob:)/i.test(url)?url:''}
function onScroll(){if(scroll.value)atBottom.value=scroll.value.scrollHeight-scroll.value.scrollTop-scroll.value.clientHeight<75}
function latest(){if(scroll.value){scroll.value.scrollTop=scroll.value.scrollHeight;atBottom.value=true}}
watch(()=>props.messages.map(m=>`${m.id}:${m.text.length}:${m.reasoningText?.length ?? 0}:${m.streaming}`).join('|'),()=>{if(atBottom.value)nextTick(latest)},{immediate:true})
watch(()=>props.messages[0]?.id,()=>{atBottom.value=true;nextTick(latest)})
async function copy(message:CloudAgentChatMessage){try{await navigator.clipboard.writeText(message.text);copied.value=message.id;copyError.value='';setTimeout(()=>{if(copied.value===message.id)copied.value=''},1800)}catch{copyError.value='无法访问剪贴板，请手动选择并复制消息'}}
function answer(id:string,text:string){answered.add(id);emit('answer',text)}
function submitForm(message:CloudAgentChatMessage){const fields=message.question?.fields || [];for(const field of fields){const value=answers[`${message.id}:${field.id}`] ?? field.defaultValue;if(field.required && (!value || !value.length)){formError[message.id]=`请填写${field.title}`;return}}const text=fields.map(field=>`${field.title}：${(answers[`${message.id}:${field.id}`] ?? field.defaultValue ?? '')}`).join('\n');formError[message.id]='';answer(message.id,text)}
async function previewAttachment(attachment:CloudAgentChatAttachment){preview.value=attachment;previewText.value='读取中…';if(attachment.kind==='text'){try{if(!attachment.url.startsWith('data:'))throw new Error();previewText.value=await(await fetch(attachment.url)).text()}catch{previewText.value='无法读取此附件'}}}
function nodeLink(event:MouseEvent){const link=(event.target as Element).closest('a');if(!link)return;const href=link.getAttribute('href') || '';const node=/^#(?:node[-:]?)(.+)$/.exec(href);if(node){event.preventDefault();if(panels.getPanelById(node[1]))panels.setActivePanel(node[1])}else if(/^https?:\/\//.test(href)){event.preventDefault();window.open(href,'_blank','noopener,noreferrer')}}
</script>
