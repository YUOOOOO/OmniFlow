import { onMounted,onBeforeUnmount,type Ref } from 'vue'
import { useSurfaceStore } from '@/stores/surfaces'
export function useCanvasGestures(container:Ref<HTMLElement|null>,viewport:Ref<{x:number;y:number;zoom:number}>,apply:(value:{x:number;y:number;zoom:number})=>unknown){
  const surfaces=useSurfaceStore()
  let drag:{id:number;x:number;y:number;view:{x:number;y:number;zoom:number}}|undefined
  function canvasTarget(event:Event){const target=event.target;return target instanceof Element && !!container.value && (container.value.contains(target)||!!target.closest('.surface-canvas')) && !document.querySelector('dialog[open]') && !target.closest('.canvas-dock,.context-menu,.context-shade')}
  function wheel(event:WheelEvent){
    if(!event.ctrlKey || !canvasTarget(event))return
    event.preventDefault();event.stopImmediatePropagation()
    const bounds=container.value!.getBoundingClientRect(),old=viewport.value
    const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?bounds.height:1)
    const zoom=Math.max(.2,Math.min(8,old.zoom*Math.exp(-delta*.002)))
    const x=event.clientX-bounds.left,y=event.clientY-bounds.top,scale=zoom/old.zoom
    void apply({x:x-(x-old.x)*scale,y:y-(y-old.y)*scale,zoom})
  }
  function down(event:PointerEvent){
    if(event.button!==0 || !(surfaces.panning||event.ctrlKey) || !canvasTarget(event))return
    event.preventDefault();event.stopImmediatePropagation()
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,view:{...viewport.value}}
    document.documentElement.classList.add('canvas-gesture-dragging')
  }
  function move(event:PointerEvent){if(!drag||event.pointerId!==drag.id)return;event.preventDefault();event.stopImmediatePropagation();void apply({...drag.view,x:drag.view.x+event.clientX-drag.x,y:drag.view.y+event.clientY-drag.y})}
  function up(event?:PointerEvent){if(event&&drag&&event.pointerId!==drag.id)return;drag=undefined;document.documentElement.classList.remove('canvas-gesture-dragging')}
  function blur(){up()}
  onMounted(()=>{window.addEventListener('wheel',wheel,{capture:true,passive:false});window.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',move,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);window.addEventListener('blur',blur)})
  onBeforeUnmount(()=>{window.removeEventListener('wheel',wheel,true);window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',up,true);window.removeEventListener('blur',blur);up()})
}
