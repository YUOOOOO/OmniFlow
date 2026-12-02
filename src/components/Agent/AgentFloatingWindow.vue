<!-- Vue port of Open AI Canvas AgentHeader / panel view structure. MIT; see THIRD_PARTY_LICENSES. -->
<template>
  <SurfaceHost surface-id="agent" title="Agent 工作台" content-class="canvas-agent-panel of-agent" @hide="store.hide()" @keydown.esc="escape">
        <template #header><header class="agent-panel-header of-header">
          <button class="agent-panel-title-button of-title" title="切换历史对话" @click="view = view === 'history' ? 'chat' : 'history'">
            <span class="agent-panel-mark"><IconMovie :size="17" /></span><span class="agent-panel-title">{{ store.messages.length ? store.activeConversation?.title : '新对话' }}</span><IconChevronDown :size="14" />
          </button>
          <span class="agent-panel-status"><i :class="{ live: store.loading }" />{{ store.loading ? '运行中' : '就绪' }}</span>
          <div class="of-actions">
            <button class="of-icon" aria-label="新建对话" title="新建对话" @click="newChat"><IconMessagePlus :size="18" /></button>
            <button class="of-icon" aria-label="更多" title="更多" :aria-expanded="more" @click="more = !more"><IconDots :size="19" /></button>
          </div>
        </header></template>
        <div v-if="more" class="of-menu-backdrop" @click="more = false" />
        <div v-if="more" class="of-more of-popover" role="menu">
          <button role="menuitem" @click="toggleDock"><IconLayoutSidebarRight :size="16" />{{ docked ? '改为浮动窗口' : '停靠到画布右侧' }}</button>
          <button role="menuitem" @click="view = 'settings'; more = false"><IconAdjustmentsHorizontal :size="16" />Agent 设置</button>
          <button role="menuitem" @click="resetLayout(); more = false"><IconArrowsMaximize :size="16" />恢复默认大小和位置</button>
          <button role="menuitem" @click="exportChat"><IconDownload :size="16" />导出对话记录</button>
          <hr /><small>快捷键</small><div class="of-shortcut"><span>打开或收起 Agent</span><kbd>Ctrl / ⌘ J</kbd></div><div class="of-shortcut"><span>发送 / 排队</span><kbd>Enter</kbd></div><div class="of-shortcut"><span>换行</span><kbd>Shift Enter</kbd></div><div class="of-shortcut"><span>停止本轮</span><kbd>Esc Esc</kbd></div>
        </div>
        <template v-if="view === 'chat'">
          <div v-if="!store.isConfigured" class="of-config-notice"><IconInfoCircle :size="16" /><span>连接模型后，开始与 Agent 协作</span><button @click="view = 'settings'">去设置 <IconArrowRight :size="14" /></button></div>
          <div v-if="!store.messages.length" class="of-welcome">
            <span class="of-welcome-symbol"><IconMovie :size="31" stroke-width="1.4" /></span>
            <h2>把想法，落到画布上</h2><p>从一个问题、一份素材，或一个新想法开始。</p>
            <div class="of-scenes"><button v-for="scene in scenes" :key="scene.label" @click="prefill(scene.prompt)"><component :is="scene.icon" :size="17" /><span>{{ scene.label }}</span><IconArrowUpRight :size="13" /></button></div>
          </div>
          <AgentMessageList v-else :messages="store.messages" :loading="store.loading" @retry="store.retryMessage" @answer="answer" />
          <AgentComposer @settings="view = 'settings'" />
        </template>
        <section v-else-if="view === 'history'" class="of-history">
          <div class="of-section-heading"><button class="of-icon" aria-label="返回对话" @click="view = 'chat'"><IconArrowLeft :size="18" /></button><h3>历史对话</h3><button class="of-text-button" @click="newChat"><IconPlus :size="15" />新建</button></div>
          <div class="of-search"><IconSearch :size="16" /><input v-model="search" placeholder="搜索对话" aria-label="搜索历史对话" /></div>
          <div class="of-history-list"><p v-if="!history.length" class="of-muted of-empty">{{ search ? '没有匹配的对话' : '还没有历史对话' }}</p><article v-for="conv in history" :key="conv.id" :class="{ selected: conv.id === store.activeConversationId }">
            <button class="of-history-open" @click="store.switchConversation(conv.id); view = 'chat'"><IconMessage :size="17" /><span><strong>{{ conv.title }}</strong><small>{{ date(conv.updatedAt) }} · {{ conv.messageCount }} 条消息<span v-if="store.runningIds.includes(conv.id)"> · 运行中</span></small></span></button>
            <button class="of-icon" :aria-label="`重命名 ${conv.title}`" title="重命名" @click="renameId = conv.id; renameText = conv.title"><IconPencil :size="15" /></button><button class="of-icon danger" :aria-label="`删除 ${conv.title}`" title="删除对话" @click="deleteId = conv.id"><IconTrash :size="15" /></button>
          </article></div><footer class="of-history-footer"><IconDeviceDesktop :size="14" />对话保存在当前设备，按工作区隔离</footer>
        </section>
        <AgentSettingsPane v-else @back="view = 'chat'" />
        <div v-if="deleteId || renameId" class="of-dialog-backdrop" @click.self="deleteId = ''; renameId = ''"><section class="of-confirm" role="dialog" aria-modal="true" :aria-label="deleteId ? '删除对话' : '重命名对话'"><h3>{{ deleteId ? '删除这条对话？' : '重命名对话' }}</h3><p v-if="deleteId" class="of-muted">消息及附件将从当前设备移除，此操作无法撤销。</p><input v-else v-model="renameText" maxlength="80" aria-label="对话名称" @keydown.enter="confirmRename" /><div class="of-actions"><button class="of-secondary" @click="deleteId = ''; renameId = ''">取消</button><button class="of-primary" @click="confirmDialog">{{ deleteId ? '删除' : '保存' }}</button></div></section></div>
  </SurfaceHost>
</template>
<script setup lang="ts">
import { computed, markRaw, ref, watch } from 'vue'
import { IconMovie, IconChevronDown, IconMessagePlus, IconDots, IconLayoutSidebarRight, IconAdjustmentsHorizontal, IconArrowsMaximize, IconDownload, IconInfoCircle, IconArrowRight, IconArrowUpRight, IconArrowLeft, IconPlus, IconSearch, IconMessage, IconTrash, IconPencil, IconDeviceDesktop, IconSparkles, IconLayout, IconFileText } from '@tabler/icons-vue'
import { useAgentStore } from '@/stores/agent'
import { useSurfaceStore } from '@/stores/surfaces'
import { useWorkspaceStore } from '@/stores/workspace'
import SurfaceHost from '@/components/Panels/SurfaceHost.vue'
import AgentMessageList from './AgentMessageList.vue'
import AgentComposer from './AgentComposer.vue'
import AgentSettingsPane from './AgentSettingsPane.vue'
import './upstream-agent.css'
import './workbench.css'
const store=useAgentStore(), surfaces=useSurfaceStore(), workspace=useWorkspaceStore()
const view=computed({get:()=>surfaces.current.agent.section as 'chat'|'history'|'settings',set:value=>surfaces.patch('agent',{section:value})})
const more=ref(false),search=ref(''),deleteId=ref(''),renameId=ref(''),renameText=ref('')
const docked=computed(()=>surfaces.current.agent.mode==='docked')
const history=computed(()=>store.getConversationsByWorkspace().filter(c=>c.title.toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)))
const scenes=[{label:'整理画布',prompt:'请帮我梳理当前画布内容，给出结构和改进建议。',icon:markRaw(IconLayout)},{label:'构思创意',prompt:'我想构思一个新项目，请先帮我明确目标与方向。',icon:markRaw(IconSparkles)},{label:'分析内容',prompt:'请分析我引用的内容，提取重点和可执行的建议。',icon:markRaw(IconFileText)}]
let lastEscape=0
watch(()=>surfaces.current.agent.visible,value=>{store.visible=value},{immediate:true,flush:'sync'})
watch(()=>store.visible,value=>{if(surfaces.current.agent.visible!==value)surfaces.action('agent',value?'show':'hide')},{flush:'sync'})
watch(()=>workspace.activeWorkspaceId,()=>{more.value=false;deleteId.value='';renameId.value='';search.value=''})
function toggleDock(){surfaces.action('agent',docked.value?'float':'dock');more.value=false}
function resetLayout(){surfaces.action('agent','reset')}
function escape(){more.value=false;if(deleteId.value || renameId.value){deleteId.value='';renameId.value='';return}if(store.loading && Date.now()-lastEscape<650) store.stopGeneration();lastEscape=Date.now()}
function newChat(){store.createConversation();view.value='chat'}
function prefill(text:string){store.setDraft(text)}
function answer(text:string){void store.sendMessage(text)}
function date(value:string){return new Date(value).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}
function confirmRename(){if(renameId.value && renameText.value.trim())store.renameConversation(renameId.value,renameText.value.trim());renameId.value=''}
function confirmDialog(){if(deleteId.value){void store.deleteConversation(deleteId.value);deleteId.value=''}else confirmRename()}
function exportChat(){ const data={title:store.activeConversation?.title,exportedAt:new Date().toISOString(),messages:store.messages};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`omniflow-conversation-${Date.now()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);more.value=false }

</script>
<style>
.omniflow-app > .infinite-canvas { width: calc(100% - var(--agent-dock-width, 0px)); }
.of-agent { -webkit-app-region: no-drag; }
.of-agent .agent-panel-header { padding-inline-start: 16px; cursor: grab; touch-action: none; }
.of-agent.is-docked .agent-panel-header { cursor: grab; }
.of-edge { position: absolute; z-index: 10; background: transparent; touch-action: none; outline: none; }
.of-edge:focus-visible { outline: 1px solid var(--agent-accent); outline-offset: -2px; }
.of-edge-n, .of-edge-s { left: 12px; right: 12px; height: 6px; cursor: ns-resize; }
.of-edge-n { top: 0; } .of-edge-s { bottom: 0; }
.of-edge-e, .of-edge-w { top: 12px; bottom: 12px; width: 6px; cursor: ew-resize; }
.of-edge-e { right: 0; } .of-edge-w { left: 0; }
.of-agent.is-docked .of-edge-w { top: 0; bottom: 0; }
.of-edge-nw, .of-edge-ne, .of-edge-sw, .of-edge-se { width: 12px; height: 12px; }
.of-edge-nw { top: 0; left: 0; cursor: nwse-resize; }
.of-edge-ne { top: 0; right: 0; cursor: nesw-resize; }
.of-edge-sw { bottom: 0; left: 0; cursor: nesw-resize; }
.of-edge-se { bottom: 0; right: 0; cursor: nwse-resize; }
</style>
