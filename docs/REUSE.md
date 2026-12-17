# 复用清单

## P12/P13 工作台视图

[Cate bf56e4c](https://github.com/0-AI-UG/cate/tree/bf56e4c/src/shells/desktop/ui) MIT，附 Cate-LICENSE.txt。移植 workspace/repository/DiffRows.tsx 的分块渲染和 workspace/files/treeKeyboardNav.ts 的导航决策。Git 分区参考 SourceControlView，网页地址处理参考 browserUrl，网页只开放 HTTP(S)。沿用 OmniFlow 的主进程和 DSH 协议，回答复用 MarkdownNote 的预览。新增 lucide-react 0.564.0 提供图标，ISC，部分图标沿用 Feather MIT 许可。替换需要重新映射图标与尺寸。

## P12 终端

参考 Cate bf56e4c 的 src/services/terminal/runtime/terminalService.ts 和 src/shells/desktop/ui/panels/terminal/TerminalView.tsx 的会话与视图分工。OmniFlow 独立实现本机 IPC 和按节点管理的进程。node-pty 1.1.0 提供 Windows ConPTY，@xterm/xterm 6.0.0 负责终端显示，@xterm/addon-fit 0.11.0 根据内容区域计算行列，均为 MIT。更换需要重新验证原生模块分发、键盘及窗口缩放。

## P11 Cate 窗口宿主

[0-AI-UG/cate bf56e4c](https://github.com/0-AI-UG/cate/tree/bf56e4c/src/shells/desktop/ui/client/host) MIT。桌面 appViews.ts 适配 views.ts 的按类型懒加载，AppWindow.tsx 采用 PanelHost.tsx 的单实例异常隔离设计。PanelTitle 与 PersistentPanelHost 依赖 Cate 的工作树装饰、文档、会话及原生视图定位服务，OmniFlow 使用本地标题、React Flow 几何和原命令历史。参考 PanelHost.test.tsx 的实例隔离场景。许可随 Cate-LICENSE.txt 分发。

## P12 Cate Markdown

[0-AI-UG/cate 2.2.0-beta.6 · bf56e4c](https://github.com/0-AI-UG/cate/tree/bf56e4c/src/shells/desktop/ui/panels/editor) 的 MarkdownPreview.tsx、MarkdownCodeBlock.tsx 适配到桌面 MarkdownNote.tsx。MIT 版权与许可随 Cate-LICENSE.txt 分发。沿用 react-markdown 10.1.0 解析及 remark-gfm 4.0.1 表格、任务列表等扩展，均为 MIT。替换解析器需重验表格、代码、链接及原始 HTML 处理。正文使用现有文本命令，预览链接显示目标，图片显示替代文本。文件服务待接入。

## omni-test 复用清单

参考目录 F:/workspace/omni-test，核对时 HEAD 为 752998c9。下表是候选范围，尚未移植。旧仓库保持只读。

| 原位置 | 处理方式 | 核验重点 |
|---|---|---|
| src/workspace/canvas/contract/geometry.ts、placement.ts、arrange.ts | 优先提取纯算法及相邻测试到 core | 负坐标、坐标往返、空集合、排列可撤销 |
| src/shells/desktop/ui/client/layout/canvas/parts/ 下的 wheelIntent.ts、zoomAnimation.ts | 评估输入识别和动画参数 | 触控板、滚轮、光标锚点，防止两次缩放 |
| 同一 canvas 目录的 useCanvasInteraction.ts、Canvas.tsx、store.ts | 参考手势、预览和一次提交的行为 | React Flow 接管视口，剥离旧文档、面板与工作区依赖 |
| visibleNodes.ts、Minimap.tsx、SnapGuides.tsx、useNodeResize.ts | 逐项比较内置能力后再适配 | 焦点保留、地图定位、吸附误差及最小尺寸 |
| src/shells/desktop/ui/app/sidebar/WorkspaceList.tsx | 参考列表行为，重做底部悬浮入口 | 核对原列表特性，补充多画布、跨菜单移动和键盘测试 |

迁移前读取目标文件、传递依赖和现有测试。记录实际源版本、来源路径、修改点、目标包和对应回归用例。复制或改编 MIT 代码时保留原版权声明与许可全文，核对附带素材和依赖各自许可。不得把旧项目的本地配置、工作区数据、构建产物或依赖目录一起复制。窗口、持久化、文档协调和插件宿主按新边界实现。
