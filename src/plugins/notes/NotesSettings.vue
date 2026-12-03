<template><form @submit.prevent="save"><label>新笔记提示文字<input v-model="placeholder" maxlength="120" /></label><button>保存笔记偏好</button><p role="status">{{ status }}</p></form></template>
<script setup lang="ts">
import { ref } from 'vue'
import { usePluginStore } from '@/stores/plugins'
const plugins=usePluginStore(),placeholder=ref(String(plugins.preference('local.notes').placeholder || '写下你的想法…')),status=ref('')
function save(){plugins.setPreference('local.notes',{placeholder:placeholder.value});status.value='已保存，适用于当前项目的所有笔记'}
</script>
<style scoped>form{display:grid;gap:14px}label{display:grid;gap:8px}input,button{font:inherit;padding:9px;border:1px solid var(--border-strong);border-radius:7px;background:var(--surface-2);color:var(--text-primary)}button{cursor:pointer}p{font-size:12px;color:var(--text-secondary)}</style>
