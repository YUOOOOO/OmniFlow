import type { PanelSurfaceState } from '@/stores/surfaces'
export type { PanelSurfaceId as SurfaceKind, PanelSurfaceMode as SurfaceLayout, SurfaceGeometry } from '@/stores/surfaces'
export type { PanelTypeDefinition as SurfaceDefinition, PanelLifecycle as SurfaceLifecycle, PanelTarget, PanelReadRequest, PanelReadResult, PanelActionRequest, PanelActionResult } from '@/core/surfaces/registry'
export type SurfaceAction = 'show' | 'hide' | 'float' | 'embed' | 'dock' | 'reset'
export interface SurfaceInstance { id:string; workspaceId:string; canvasId:string; view:PanelSurfaceState }
/** View state only; business content, credentials and runtime promises are excluded. */
export interface SurfaceSnapshot { version:1; instances:SurfaceInstance[] }
export interface SurfaceActionDescription { id:SurfaceAction; label:string; source:'local-ui' }
export const surfaceActions:readonly SurfaceActionDescription[]=[
  {id:'show',label:'打开',source:'local-ui'},
  {id:'hide',label:'收起（保留状态）',source:'local-ui'},
  {id:'float',label:'弹出为窗口',source:'local-ui'},
  {id:'embed',label:'移入画布',source:'local-ui'},
  {id:'dock',label:'停靠右侧',source:'local-ui'},
  {id:'reset',label:'恢复布局',source:'local-ui'},
]
