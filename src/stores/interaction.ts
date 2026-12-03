import { defineStore } from 'pinia'
import { ref,shallowRef } from 'vue'
import type { PanelSurfaceId } from './surfaces'
export type MenuTarget = {kind:'canvas';x:number;y:number} | {kind:'surface';id:PanelSurfaceId;x:number;y:number} | {kind:'panel';id:string;x:number;y:number}
export const useInteractionStore=defineStore('interaction',()=>{
  const menu=ref<MenuTarget>(),confirmation=shallowRef<{title:string;message:string;accept:()=>void}>()
  function openMenu(target:MenuTarget){menu.value=target}
  function closeMenu(){menu.value=undefined}
  function requestClose(title:string,accept:()=>void,message='关闭后该卡片将从当前画布移除。是否继续？'){closeMenu();confirmation.value={title,message,accept}}
  function cancel(){confirmation.value=undefined}
  function confirm(){const action=confirmation.value?.accept;confirmation.value=undefined;action?.()}
  return {menu,confirmation,openMenu,closeMenu,requestClose,cancel,confirm}
})
