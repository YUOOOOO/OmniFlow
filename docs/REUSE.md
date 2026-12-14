# omni-test 复用清单

参考目录 F:/workspace/omni-test，核对时 HEAD 为 752998c9。下表是候选范围，尚未移植。旧仓库保持只读。

| 原位置 | 处理方式 | 核验重点 |
|---|---|---|
| src/workspace/canvas/contract/geometry.ts、placement.ts、arrange.ts | 优先提取纯算法及相邻测试到 core | 负坐标、坐标往返、空集合、排列可撤销 |
| src/shells/desktop/ui/client/layout/canvas/parts/ 下的 wheelIntent.ts、zoomAnimation.ts | 评估输入识别和动画参数 | 触控板、滚轮、光标锚点，防止两次缩放 |
| 同一 canvas 目录的 useCanvasInteraction.ts、Canvas.tsx、store.ts | 参考手势、预览和一次提交的行为 | React Flow 接管视口，剥离旧文档、面板与工作区依赖 |
| visibleNodes.ts、Minimap.tsx、SnapGuides.tsx、useNodeResize.ts | 逐项比较内置能力后再适配 | 焦点保留、地图定位、吸附误差及最小尺寸 |
| src/shells/desktop/ui/app/sidebar/WorkspaceList.tsx | 参考列表行为，重做底部悬浮入口 | 核对原列表特性，补充多画布、跨菜单移动和键盘测试 |

迁移前读取目标文件、传递依赖和现有测试。记录实际源版本、来源路径、修改点、目标包和对应回归用例。复制或改编 MIT 代码时保留原版权声明与许可全文，核对附带素材和依赖各自许可。不得把旧项目的本地配置、工作区数据、构建产物或依赖目录一起复制。窗口、持久化、文档协调和插件宿主按新边界实现。
