<template><div ref="anchor" class="surface-card-target nodrag nopan nowheel" :data-surface-anchor="data.surfaceId" /></template>
<script setup lang="ts">
import { onMounted,onBeforeUnmount,ref } from 'vue'
import { useSurfaceStore,type PanelSurfaceId } from '@/stores/surfaces'
const props=defineProps<{data:{surfaceId:PanelSurfaceId;workspaceId:string}}>()
const surfaces=useSurfaceStore(),anchor=ref<HTMLElement>()
const key=surfaces.key(props.data.surfaceId,props.data.workspaceId)
onMounted(()=>{surfaces.targets[key]=anchor.value})
onBeforeUnmount(()=>{if(surfaces.targets[key]===anchor.value)delete surfaces.targets[key]})
</script>
<style scoped>.surface-card-target{width:100%;height:100%;position:relative;isolation:isolate;pointer-events:auto}</style>
<style>
/* VueFlow disables pointers on nodes that are neither selectable nor draggable.
   SurfaceHost owns drag handling, so these nodes must opt back into hit testing. */
.vue-flow__node.vue-flow__node-surface { pointer-events:all !important; visibility:visible !important; }
</style>
