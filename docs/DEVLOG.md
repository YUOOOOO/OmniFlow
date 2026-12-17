# OmniFlow 开发日志

## 2026-12-17 · Codex · P18 画布基础需求立项

PRD、DESIGN、ROADMAP、TESTING 和 PROGRESS 登记 P18，按用户选定的 C 方案区分生成来源、当前关联与授权。对照 P15 范围及 P14 排期，移动和多级关联仍待讨论。纯规划文档，交互与 P17 运行回归留待实现批次。回退可撤销本记录所在提交。

## 2026-12-17 · Codex · P15/P17 跨应用联动

上一批已合入 develop 56c16a1。日期分支修改 desktop 的 Canvas、Transfers、应用视图、工作区桥、终端服务和 Harness。临时传递限定同画布，主进程重验选段、文件与目录，确认后追加笔记。成对创建复用 paste 命令。同步进度、测试与变更记录。

格式、类型、lint、源码构建和 78 项含 P17 通过。隐藏 workbench 测试批量撤销重做、Git 取消、PowerShell 接收目录。隐藏 dsh 用官方 CLI 和本地模型验证选段边界、追加、拖文件、取消、内容变更拒发、恢复后发送与重启。选区测试改为聚焦后显式选择。外部云模型与本提交云端安装待验。下一步用户复验 P15，P14 延后。回退可撤销本提交。

## 2026-12-17 · Codex · 验收集成与 P15 排期

用户确认笔记设置通过，与终端、四应用一并集成至 develop。更新 PROGRESS、ROADMAP，P14 排在 P15 后。沿用 4d8da06 的 78 项和云端记录，本次仅调整文档。下一批在日期分支验证跨应用传递和 P17，回退集成可撤销合并提交。

## 2026-12-17 · Codex · P12/P13/P15/P17 四应用复验通过

用户验收通过 4d8da06 的四应用及 DSH 节点内确认。核对 GitHub Actions 49967458083 成功。仅同步 PROGRESS 和 DEVLOG，沿用该版本 78 项及无头结果，真实云模型待验。日期分支包含待验收的笔记设置 941e69d，待确认后整体集成至 develop。回退可撤销本记录。

## 2026-12-17 · Codex · P12/P13/P15/P17 Cate 适配与发送确认

466d4f7 四应用缺少分区、目录树、历史和多轮回答。DSH 每次发送调用原生确认，即使隐藏窗口也会弹到桌面。改桌面四视图、Markdown 预览、Git 与 Harness、文件 IPC 和测试。移植 Cate 的长差异分块与文件树导航，新增 Lucide。确认改在节点内，同一挂载会话继续提问免重复确认，附加笔记重新确认。每个节点本地保留最近对话，最多 20 轮历史并限制总字符数。

隐藏 workbench、官方 DSH 配本地模型、原生弹窗零次、续发、附件、停止、重启和对话恢复通过。隐藏截图查出小地图遮挡，调整验收样本位置。类型、lint、源码构建通过。Git 集成并跑曾超时，P17 临时目录重命名曾报 EPERM，独立全套复测 78 项通过。真实模型、系统文件关联与云端安装待验。下一步用户复验，回退可撤销本提交。

## 2026-12-17 · Codex · P12/P15/P13/P17 工作台四应用

依序接入 Git、文件管理器、浏览器和 DeepSeek Harness。修改 core 清单、desktop 的主进程、preload、workspace 桥、Canvas、应用中心、终端和新视图，新增 workbench、dsh 回归及仓库测试。Cate 仓库面板依赖其 RPC，沿用 OmniFlow 窗口并按现有工作区授权边界实现。目录通过创建节点传递。网页使用独立分区，DSH 用官方 headless JSON 事件，主进程管理子进程，用户数据目录按实例保存最近会话状态与回答。

78 项测试含 P17、类型、lint、源码构建和隐藏 Electron terminal、workbench、dsh 通过。临时 Git 裸远端通过。官方 DSH 0.3.0-rc.3 与本地模拟模型验证角色、单笔记、续接、停止、写回、撤销重做与重启。初次模型夹具协议不匹配，改用 Messages SSE 后通过。实际云模型、外部文件关联、断网及本提交云端升级待验。下一步集中验收。回退可撤销本次提交，保留工作区副本与本地会话。

## 2026-12-17 · Codex · P10/P12/P17 终端验收与设置待办

用户验收通过终端 652dff9。PROGRESS 登记后续在设置弹窗的应用中心调整终端字号等显示选项，实施时复测文字对比度和底部余量。仅更新进度和日志，pnpm test 77 项通过，未重跑 Electron。笔记设置仍待验收，日期分支暂缓整体合入。回退可撤销本次文档提交。

## 2026-12-17 · Codex · P12/P17 终端底色

b8c684e 调整高度时终端余量露出黑色背景和额外滚动条。terminal.mjs 旧版断言失败，terminal.css 修正 xterm 底层后，隐藏 Electron 留出 8px 余量复测通过。格式、lint、77 项测试和构建通过。未复测截图中的第三方 CLI。回退可撤销此提交。

## 2026-12-17 · Codex · P12/P17 终端可读性

d0e3b7b 浅色专注终端输入 cd 时黄色和提示字难辨。TerminalView、terminal.css 采用 16px 等宽字体、1.25 行高、分主题 ANSI 色和 xterm 动态对比度。terminal.mjs 在隐藏 Electron 用 PowerShell 亮黄色样本测得两种主题均达到 4.5∶1。首测取错背景元素，修正后通过。格式、lint、类型及源码构建通过，临时库重命名 EPERM 后沙箱外重跑 77 项通过。实际设备显示效果待用户确认。回退可撤销此次终端样式和测试修改。

## 2026-12-17 · Codex · P12/P17 云端验证

d0e3b7b 的 [Windows 运行 49949898320](https://github.com/YUOOOOO/OmniFlow/actions/runs/49949898320) 已通过隐藏 Electron 双终端测试、x64 两版打包、ConPTY 文件检查、旧版清单解析和静默升级，已上传 Windows-x64。已安装客户端内的交互、输入法与长输出仍待手验。

## 2026-12-17 · Codex · P12/P17 终端

941e69d 的云端构建 49947585484 升级与上传通过。core 增加 terminal 清单，桌面应用中心、偏好、Canvas、appViews、TerminalView 和样式接入。main/terminals 由窗口持有，workspace-store 校验已保存节点，workspace-ipc 和 preload 传输输入输出，删除落库、停用和窗口关闭清理。更新 package、锁文件和 Windows 工作流，使用 node-pty 预编译文件。格式、lint、类型、77 项、源码构建通过。terminal.mjs 首次 Ctrl+C 后过早输入超时，等待新提示符后隐藏 Electron 两轮通过，含两目录、切画布、跨画布拒绝、刷新续用及停止，末轮覆盖停用。待验云端安装、长输出和中文输入法。回退 941e69d 保留终端占位及笔记设置。

## 2026-12-17 · Codex · P10/P12/P17 笔记横线继承

从 develop 2441899 创建 2026-12-17。core 新增 noteLines 历史命令。桌面 workspace、validation 和 workspace-store 校验工作区归属与旧值，首写备份后原子替换元数据。Canvas、preferences、Applications、MarkdownNote 及样式接入全局、工作区与单篇选择。compat 增加旧库备份、过期写入、重开、跨画布和撤销测试。格式、lint、类型、77 项测试及 build 通过。无头 Edge 以模拟工作区桥验证双笔记覆盖、刷新、逐级继承。原生多窗口交互未测，待人工验收。回退 2441899 可读笔记正文，旧版忽略新增设置。

## 2026-12-16 · Codex · P11/P17 专注模式验收

用户确认 88b2594 专注模式通过。同步进度表和本日志，日期分支合入 develop。沿用该提交的 75 项测试、双节点手势和原位内容验证。仅补记验收，触屏待测。

## 2026-12-16 · Codex · P11/P17 专注窗口隔离

2c2dbd4 专注标题拖动使节点偏移 110×70，遮罩滚轮缩放至 80%，原位无正文。AppWindow 和 canvas.css 在专注期间拦截原生手势并保留只读视图快照。首轮中键仍平移，补充原生事件隔离后 Edge 无头双节点验证位置、缩放、原位内容、编辑退出和继续拖动均通过。75 项、格式、lint、类型与构建通过。触屏及未来原生嵌入应用未验证。回退可撤销此次窗口变更。

## 2026-12-16 · Codex · P11/P17 标题栏

cef16d3 仍沿用字符按钮。AppWindow、appViews 和 canvas.css 调整为图标、应用名、首行标题和紧凑窗口控件。格式、lint、类型、75 项测试、构建通过。Edge 无头模拟工作区核对长标题截图、180px 宽度、右键调整及撤销、专注、最小化、重开与复制。待实机高分屏验收。可回退 cef16d3。

## 2026-12-16 · Codex · P11/T35/P17

基于 ad2fd75，核查 Cate bf56e4c 及 MIT。core 清单和桌面 appViews、AppWindow 接管窗口展示与按需加载，Canvas、Applications、commands、MarkdownNote 及样式同步。笔记以首行作为标题。格式、lint、类型、75 项测试和源码构建通过。Edge 无头模拟工作区验证双击创建、右键调整、撤销、专注与正文 Esc、最小化、同一编辑器保留、刷新、多实例与复制粘贴。未测原生输入法、真实第二种窗口应用与原生嵌入视图。下一步用第二种应用验收，回退 ad2fd75 可直接读原数据。

## 2026-12-16 · Codex · P12/P11/P17 Markdown 笔记

基于 e70bd83 核对 Cate bf56e4c，更新桌面依赖、锁文件、MIT 声明、MarkdownNote、Canvas 与样式。复用范围见 REUSE。编辑、分栏、预览共用节点 text。格式、静态检查、类型、75 项测试和 build 通过。Edge 无头模拟工作区验证加粗、标题、表格、任务列表、代码块、专注、刷新读回和右键调整尺寸。原生输入法及剪贴板待验，文件服务待接入。回退 e70bd83 可直接编辑 Markdown 源文。

## 2026-12-16 · Codex · T21/T35 P04/P11/P17

8947204 单击笔记标题显示手柄，违反 DESIGN 第 66 行。Canvas.tsx 复用右键调整模式，编辑、最小化及专注时清除模式。Edge 无头配模拟工作区验证单击 0、右键调整 1、Esc 或编辑后 0，启停刷新通过。75 项测试、格式、lint、类型、构建通过。未测原生高分屏，笔记仍为纯文本原型，需核对 Cate 仓库和许可。回退可撤销本次界面修改。

## 2026-12-16 · Codex · T35 P10/P11 P17

基于 a3423b3，core 注册输入与笔记，主进程 validation 校验 app，保留未知载荷。Applications、Settings、preferences、Canvas、BackgroundMenu 和样式支持启停、搜索、快捷创建和窗口，更新 T22–T24 菜单路径和 compat 测试。双击起初无法触发菜单，改用画布捕获事件。格式、lint、类型、75 项测试、源码构建通过。Edge 无头配模拟工作区桥验证右键、双击、快捷创建、专注、最小化、停用刷新再启用。原生输入法、缩放拖动及完整 Electron 回归待验，下一步补三级配置和 Markdown。回退先另存含 app 的数据，再恢复升级前独立副本。

## 2026-12-16 · Codex · P16/P17 复测结果

9dd5792 的 [运行 49733762030](https://github.com/YUOOOOO/OmniFlow/actions/runs/49733762030) 通过静态检查、测试、构建、旧版更新器模拟正式源清单解析、Windows 0.1.0 至 0.2.0 静默覆盖安装及 EXE 和 app.asar 哈希核对，Windows-x64 上传成功。正式渠道下载、差分和界面交互待验。回退使用首次写入前的独立备份副本。

## 2026-12-16 · Codex · P16 T56/T57、P17 云端复测

1c049e8 的运行 49732202035 第 17 步失败，公开页仅列退出码 1。现有旧版 EXE 的 ProductVersion 为 0.1.0.0，原断言会拒绝。windows.yml 拆开清单与安装检查，比较前三段并核对 EXE 与 app.asar 哈希。本地版本正反例、工作流格式及 compat 和 updates 三项通过。待云端覆盖安装复测，真实源差分仍待正式发布验证。回退可撤销本次工作流修改。

## 2026-12-16 · Codex · P16 T56/T57、P17 T35 升级路径

基于 d620b28，在 workspace-store 首写事务内生成独立 v1 备份，校验失败阻止写入，部分副本隔离。core 与 Canvas 按 group 区分旧文本。compat、fixtures/v1 和 updates 覆盖 cac9f8c 同源脱敏样本、重开、历史、快照、跨画布、备份故障与保存失败。桌面版本设为 0.2.0 供候选验证，windows.yml 与 check-update.mjs 在云端构建并验证，标签只建草稿。README、TESTING、CHANGELOG 和 PROGRESS 同步。格式检查适配换行、排除本机缓存和原始元数据，navigation.css 和 resize.test.ts 仅格式化。

本地 format:check、lint、typecheck、74 项测试、build 和模拟更新清单解析通过。未本地打包。云端覆盖安装待推送验证，真实源差分与交互待正式环境，插件异常待接入。当前沿用 v1，无结构迁移。回退按 README 另存后恢复独立副本。

## 2026-12-16 · Codex · 0.2 P17 兼容要求

基于 540476d 同步 PRD、ARCHITECTURE、PLUGIN-SDK、ROADMAP、TESTING 和 PROGRESS。首批先做旧文本适配与失败恢复，每批必验。已检查五份文档的 P17 引用、本地链接及 0.1.0 标签指向。仅修改文档，应用测试和实际升级演练待开发时执行。回退可撤销本次文档提交。

## 2026-12-16 · Codex · 0.2 P10–P16 规划

基于 cac9f8c 更新 README、PRD、DESIGN、ARCHITECTURE、PLUGIN-SDK、ROADMAP、TESTING 和 PROGRESS。应用中心位于系统设置，应用实例在画布创建，协作以独立插件组织。检查本地链接与需求验收编号。纯文档变更，未运行应用测试或打包。DSH 接口、分发许可与 Cate 参考版本待核实，下一步按路线图首批评审。回退可撤销本次文档提交。

## 2026-12-16 · Codex · 0.1.0 定版

按用户要求将 33c08bb 合入 main。桌面 package.json、CHANGELOG、PROGRESS 同步 0.1.0，标签使用 0.1.0。类型及 Vitest 通过。下一步从标签生成 NSIS x64，核验版本、SHA512 和差分文件。未实测安装及跨版本升级，无签名证书。回退使用前版备份。

## 2026-12-16 · Codex · P02/P03/P06 标题、更新及图标

6ed9158 节点与标题重叠，Canvas、toolbar.css 隔离顶部 34px。main、preload、Settings、updates 接入安装版更新，workspace-ipc 保存完成再重启。package.json 与锁文件引入 MIT electron-updater 和 electron-builder，替代需维护安装器与差分协议。build/icon.ico 复用左上标志，应用及快捷方式共用图标。同步 PROGRESS、CHANGELOG、README。71 项、类型、构建、无头节点遮挡检查、NSIS 清单 SHA512、blockmap 存在性与打包图标副本校验通过。未签名、未发布、未实测安装和跨版本更新。回退 revert 本提交。

## 2026-12-16 · Codex · P02/P03 图标焦点

window.css 去除图标按钮浏览器轮廓，键盘焦点用主题底色。同步 PROGRESS、CHANGELOG。构建及无头模拟桥验证 Canvas 标识消失、入口聚焦无轮廓及悬停展开。待桌面复验，回退 revert 本提交。

## 2026-12-16 · Codex · P03 画布标识

c52eee5 左下角显示 React Flow 链接。Canvas.tsx 启用 hideAttribution。同步 PROGRESS、CHANGELOG。类型和构建通过，无头模拟工作区验证标识消失且悬停可打开列表。待桌面验收，回退 revert 本提交。

## 2026-12-16 · Codex · P01/P02 列表改名

ec6b8d7 上 CanvasToolbar、toolbar.css 增加每行铅笔入口。workspace、validation、workspace-store 增加 renameCanvas，复用保存事务和历史，原调用兼容。workspace.test.ts 覆盖跨画布改名、冲突、重开和撤销。类型、工作区专项、构建通过。同步 PROGRESS、CHANGELOG。未自动实测输入法，待人工确认。回退 revert 本提交。

## 2026-12-16 · Codex · P02 画布入口

e5cee11 图标和名称为独立按钮。CanvasToolbar 和 toolbar.css 合并悬停区并移除名称编辑。同步 PROGRESS、CHANGELOG。类型、构建和无头模拟桥图标及名称悬停、双击无编辑、切换通过。待桌面复验，回退 revert 本提交。

## 2026-12-16 · Codex · P02/P03 格式复核

21c04a4 首次格式命令路径合并，改用独立参数复跑四个底栏文件 Prettier 通过。同步 PROGRESS，沿用前次无头检查，待桌面验收。

## 2026-12-16 · Codex · P02/P03 底栏

cab71a8 小地图右距 0、缩放右距 22。CanvasToolbar 拆出画布面板，Canvas、toolbar.css、canvas.css 对齐右侧控件。类型、构建、无头模拟桥四宽度与悬停切换通过。同步 PROGRESS、CHANGELOG。未实测物理高分屏，待人工验收，回退 revert 本提交。

## 2026-12-16 · Codex · T32/T34 P06/P09 第一版框架验收完成

用户确认 b4d06f3 的画布快照恢复、外观预设和分组菜单调整通过。合入 develop（e032f2d），补记 PROGRESS、DEVLOG，核对应用代码与验收版本一致。验收阶段已通过类型、Vitest、ESLint 和构建，含误删重启后恢复副本。未测安装包。快照与原画布共用数据库。回退按第一父提交撤销合并并保留快照表。后续优化另排。

## 2026-12-16 · Codex · T32/T34 P06/P09

T28 已合入 e032f2d。workspace、validation、IPC、preload 与 store 添加 snapshots、recover，Canvas 空白菜单打开历史，移除普通组菜单。旧库首次保存同事务建表，保留每张画布 30 份内容和背景，恢复为新画布。preferences、Settings、canvas.css 增加本机外观预设。同步 PROGRESS、DESIGN、CHANGELOG。workspace.test.ts 临时库误删重启恢复、全量 Vitest、类型、ESLint、构建通过。快照同库，数据库损坏时可能一并丢失。待桌面验收外观和菜单；回退 revert 此提交，保留快照表。

## 2026-12-16 · Codex · T28 P03 验收

按用户验收移除 Navigation.tsx 与 navigation.css 左上搜索入口，保留双 Shift 与 Ctrl+F。同步 PROGRESS 和 CHANGELOG。提交前检查入口引用和类型，未重跑窗口验证。回退 revert 按钮修改。

## 2026-12-16 · Codex · T28 P03 搜索框重叠

7cb929e 打开搜索后输入框与标题栏重叠。window.css 从固定标题栏规则排除弹窗 header。同步 PROGRESS、CHANGELOG。构建通过，Chromium 无头加载构建 CSS 与简化弹窗结构，800×600、420×400 修复前均越界，修复后输入框与 Esc 位于弹窗和分类栏之间，可输入。未自动实测原生拖动，待桌面复验。回退 revert 本提交。

## 2026-12-16 · Codex · T28 P01/P03 工作区搜索

bb8b031 上按用户调整隐藏大纲与书签。Navigation、Canvas、Workspace 负责检索和跳转，workspace、preload、IPC、store 增加只读 search，校验当前工作区，旧存档兼容。同步 PRD、DESIGN、PROGRESS、CHANGELOG。workspace.test.ts 覆盖历史排除和工作区隔离，类型、Vitest、构建通过。未桌面自动实测，大工作区打开搜索时读取其他画布可能延迟。待人工复验，回退 revert 本提交。

## 2026-12-16 · Codex · T28–T30 P03/P05/P07

d31a8df 上新增 Navigation.tsx、navigation.css，Canvas.tsx 接入搜索、折叠成员临时展示、大纲与本地书签，复用快捷键和历史命令。同步 PRD、DESIGN、PROGRESS、CHANGELOG。递归类型、现有 Vitest 和构建通过。新面板未做端到端和重启验证，待人工检查搜索、双向选择及书签持久化。回退 revert 本次提交。

## 2026-12-16 · Codex · T25–T27 P03/P05 验收合并

用户确认图层管理、框选右键建组与排列、贴边小地图通过。将 2026-12-16 分支 70c9274 合入 develop（a851567），合并补记 PROGRESS、DEVLOG。验收阶段全量 68 项，最后返修分组与图层专项 21 项、类型、Canvas ESLint 与构建通过。合并核对代码与验收版一致，未重跑桌面及安装包测试。旧版无法读取新增锁定隐藏字段，回退按第一父提交撤销合并并恢复兼容备份。下一批候选为搜索定位和画布大纲。

## 2026-12-16 · Codex · T26 P03 多选菜单

71d3824 多选框右键未绑定，无法进入容器创建。Canvas.tsx 接入选区菜单，使用完整选区建组，对齐排列移至右键，canvas.css 清除浮栏样式。同步 DESIGN、PROGRESS、CHANGELOG。分组和图层专项、类型、Canvas ESLint、构建通过。未实测桌面右键，待复验框选及间隙点击，回退 revert 本提交。

## 2026-12-16 · Codex · T26 P03 选区定位

9d2f1c2 框选不同区域均固定 top 40。Canvas.tsx 使用选区边界与视口定位，留 12px 间隔，上方不足优先下移。canvas.css 按内容定宽，窄窗可横向滚动。同步 DESIGN、PROGRESS、CHANGELOG。类型、Canvas ESLint、构建通过。未做桌面自动框选，待人工确认缩放和边缘位置。回退可 revert 本提交。

## 2026-12-16 · Codex · T27 P03 小地图贴边

基于 bec9033，Canvas.tsx 移除开关及状态，小地图固定在右侧缩放栏上方，canvas.css 清理按钮样式。同步 DESIGN、PROGRESS、CHANGELOG。类型和构建通过，已核对开关引用移除。未做桌面自动实拖，待人工确认间距；回退 revert 本提交。

## 2026-12-16 · Codex · T27 P03 小地图按钮

eb9728f 构建样式复现收起小地图文字超出 46px 按钮。canvas.css 为 map-toggle 按钮按内容定宽。构建通过，Chromium 1219 无头加载构建样式和对应按钮结构，400px 宽 DPR 1 和 1.25 下中英文两态文字范围均在按钮内。同步 PROGRESS 和 CHANGELOG。未自动操作桌面，待人工复验，回退 revert 本提交。

## 2026-12-16 · Codex · T25–T27 P03/P05

基于 a851567。core layers、index、groups 与主进程 validation 支持同级顺序、锁定隐藏、批量排列；Canvas、BackgroundMenu、canvas.css 接入双语菜单、工具栏和 React Flow MiniMap。新增 layer/arrange 命令由 Canvas 调用，旧数据缺省可见可编辑，历史复用节点数组顺序。同步 PRD、DESIGN、PROGRESS、CHANGELOG。layers.test.ts 与全套 Vitest 68 项、递归类型、改动 TS ESLint、构建通过。未自动实拖、数据库重开和安装包测试，待验收窄窗、地图跳转与主题。独立验收目录，回退按提交 revert 并用原工作区，旧客户端拒绝新增布尔字段。

## 2026-12-16 · Codex · T23/T24 P03/P05 验收合并

用户确认验收通过。将日期分支 fb5cb2b 合入 develop（9e893d2），包含 core、桌面画布、校验、测试及文档。合并仅补 PROGRESS 和 DEVLOG，用户变化已记入 CHANGELOG。验收版本已通过 66 项 Vitest、类型、改动文件 ESLint 及构建，合并核对代码树一致，未重复开窗或测试安装包。旧客户端无法读取新增布局字段，回退需按第一父提交撤销合并并恢复兼容备份。下一步按计划继续后续任务。

## 2026-12-16 · Codex · T24-layout P05

基于 7acbf09，groups.ts、index.ts 支持可选 layout、插入预览、换序、移出与删除补位，Canvas.tsx 提供双语菜单和插入线。网格按数量平方根向上取整定列，位置记录顺序。同步 PRD、DESIGN、ARCHITECTURE、PROGRESS、CHANGELOG。groups.test.ts 覆盖三模式，Vitest 66 项、类型、改动 TS 的 ESLint、桌面构建通过。未自动实拖及重开数据库，待人工验证插入线与混合尺寸。旧版严格校验，回退需 revert 并恢复布局启用前备份。

## 2026-12-16 · Codex · T24-selection P05

92873f0 框选容器与卡片时两者均被 .selected 命中，成员描边应隐藏。Canvas.tsx 标记选中容器的成员，canvas.css 排除重复描边，保留实际选区供拖动和复制。同步 DESIGN、PROGRESS、CHANGELOG。分组 Vitest、类型、ESLint、Prettier、构建通过。未自动实拖，待人工对照整框、单选和框外卡片，注意悬停仍有反馈。回退可 revert 此提交。

## 2026-12-16 · Codex · T24-feedback P05

基于 27232da，groups.test.ts 先复现移空 180×110、单卡收框宽 248 和外部卡片进入目标集为空。groups.ts 与 Canvas.tsx 共用默认卡片加留白的 378×196 下限。groupMove 新增可选目标集合，Canvas 预览与释放共用中心命中规则，吸附与命令调用兼容。canvas.css 临时使用主题色 26%。修复旧空框接收小卡后保存旧尺寸。同步 DESIGN、PROGRESS、CHANGELOG。Vitest 63 项、类型、改动 TS 的 ESLint、构建通过。未做桌面实拖与数据库重开，待人工确认背景对比度，回退用 git revert 本次提交。

## 2026-12-15 · Codex · T24-drop P05 审查修复

核对 e1eb1f6 后，groups.test.ts 复现两项：混合拖动间距 10 而非 24，小卡落入空框保存宽 180、显示宽 220。groups.ts 仅对原同组双方保留紧凑落点，落定后按显示规则校正目标框，再检查上限。两项修复均经独立复审通过。同步 DESIGN、PROGRESS、CHANGELOG。

系统临时盘满时一次 Vitest 未执行，改用 D 盘临时目录。最终类型、ESLint、Prettier、构建、Vitest 排除 **/out/**（10 文件 62 项）通过。无头双 DPR 复测前述五场景，另测跨框靠边释放目标右 +80、下 +144，整组平移 (20,140) 成员等距，均可一次撤销。未做弹窗自动化和真实数据库重开，待桌面人工验收。回退按逆序 revert 本次修复及 e1eb1f6。

## 2026-12-15 · Codex · T24-drop P05 容器松手结算

基于 477318d。groups.test.ts 先复现 4 项失败：预览框 548×196 变为 570×284、跨框提前改归属、同组松手仍重叠。groups.ts 分离位移与落点处理，按起拖显示框批量判定，再避让、扩缩。Canvas.tsx 固定测量快照，和 canvas.css 一起移除提前高亮。首次专项发现旧布局吸附横移 4，改为同组无重叠保留落点。同步 DESIGN、ARCHITECTURE、TESTING、PROGRESS、CHANGELOG。

类型、构建、Vitest 排除 **/out/**（10 文件 60 项）通过。Chromium Headless Shell 1219 映射构建资源、模拟工作区，DPR 1 和 1.25 一致。左上拖时四边差（左上右下，CSS px）由 (−32,−74,0,0) 变为全零；五种手势各采三帧，两框始终全零。松手后才扩 (−32,−74,0,0)，上留白 52，距标题 18。同组间距 24，跨框源左 +300、目标下 +144，真拖出源左 +300。释放保存一次，Ctrl+Z 恢复；Esc 零写入。未运行弹窗自动化或真实数据库重启，待人工桌面验收。回退可 revert 本次提交，不涉及数据迁移。

## 2026-12-15 · Developer · T24 P05 标题留白

基于 ee33e6f。groups.test.ts 复现组内上移和拖入预览顶部 −36，调整大小 −38；旧框显示补齐后吸附到 y=−132 仍误脱组。groups.ts、index.ts、Canvas.tsx 复用成员外缘，按手势前边界判归属，扩框与操作一起撤销，重开仅投影。同步 DESIGN、PROGRESS、CHANGELOG。

类型、构建、变更代码 ESLint、Vitest 排除 **/out/** 59 项通过。Chromium Headless Shell 首次 file 加载超时，改为本地映射构建资源、模拟工作区桥。DPR 1/1.25 下 330×115 卡片重开、上拖 70、释放，顶部均 52.25 CSS px，标题交叠均 0。组缩放为几何断言；未跑弹窗脚本或真实数据库重启，待人工桌面复验。

## 2026-12-15 · Developer · T24 P05 容器拖出收框

基于 7d4b082，groups.test.ts 对角拖出红测实得 848×396，应为 248×196。groups.ts 原先只扩框，现复用建组边界，吸附、归属、避让完成后一次收框。单测覆盖负坐标、批量移空、跨框、实测多成员和撤销重做。同步 PROGRESS、DESIGN、CHANGELOG。

t24.mjs 隔离实拖同一张 T24 卡，中英文 100%/125% 各三轮，每轮均 543×330 → 378×191，重启框一致。视口 CSS 中心（取一位小数）：100% 常驻 (400,300)，拖入 (565,439) → 拖出 (689,544)；125% 常驻 (400.8,300.9)，拖入 (565.8,439.9) → 拖出 (690.8,545.9)。测试落点避开窗口边缘平移。pnpm -r typecheck、pnpm build、Vitest 排除 **/out/** 55 项、T23、T24、联动通过。smoke Electron 启动 20 秒超时；用户要求停止开窗，未重试、未启动验收版。待人工复验，未压测大批量。

## 2026-12-15 · Codex · T24 P05 容器避让返修

2e72d79 上 groups.test.ts 先复现 c 落到 a 中心后纵距 0（应为 144）。core groups.ts、index.ts 和 Canvas.tsx 在吸附后单次 move 传可选 measured，原调用兼容，预览不布局，未改历史格式。批量先判归属再逐个占位。t24.mjs 隔离实拖两次，100% 框 548×330 到 548×469，125% 宽 549，高度同前，交叠均 0；重启后等待布局稳定，一步撤销恢复框和节点，折叠验证归属。pnpm -r typecheck、pnpm build、Vitest 排除 **/out/**（52 项）、T23/T24 中英文双比例通过。同步 PROGRESS、DESIGN、CHANGELOG。向上扩框可超出视口，未压测密集大批量，待人工复验。

## 2026-12-15 · Developer · T23/T24 P03/P05 联调

22e9d23 合并 9ac2766。Canvas 展开刚性移动集合后交给 smartGuides 统一修正，预览和单次提交用相同位置。隐藏目标单测先失败后修复。smoke 按名称定位网格开关，按 T23 中心网格断言。t24.mjs 新增独立联动模式；原容器拖出 245 实际 249，改测吸附边界与拖回中心。类型、50 项单测、构建、smoke、T23 与联动专项通过，T24 中英文 100%/125% 及改动脚本 ESLint 复测通过。同步 TESTING、PROGRESS 和 CHANGELOG。未测安装包及物理高分屏，下一步独立窗口人工验收。回退前备份工作区，按第一父提交回退合并并恢复兼容备份。

## 2026-12-15 · Developer · T24 P05 节点分组

基线 9e893d2。先登记并复现 groups.test.ts 三项失败。core 的 groups.ts、index.ts 处理单层组和整体命令，desktop 的 validation、nodeClipboard、Canvas、BackgroundMenu 和 canvas.css 接入历史校验、独立 ID、拖动预览和双语菜单。同步进度、设计、架构、测试计划与 CHANGELOG。

真实 Electron t24.mjs 发现组宽增加 50 时子项从 330 放大到约 536。固定手势开始时的测量值后通过精确倍率断言。拖回用例避开窗口底部并断言实际位移。非法历史样本改为 unknown 后类型检查通过。Vitest 排除 out/**，9 文件 43 项通过。改动脚本 ESLint、离线 pnpm 递归类型和 electron-vite build 通过。T24 和 T22 均在临时配置下通过中英文 100% 与 125%。

仅单层，背景和边框各两档。未合入 T23 或测试另一工作树，下一步联调 groupMove。未测安装包和真实高分屏。回退前备份工作区，旧应用无法读取带组字段的历史，需配套恢复升级前备份。

## 2026-12-15 · Developer · T21/T22 P04 选中交互返修

基线 da5e776，T21 先测单击，操作栏和手柄各 1 个，预期均为 0。Canvas.tsx 原先按选中状态挂载两者。移除操作栏和 canvas.css 对应样式，BackgroundMenu.tsx 提供双语尺寸命令。多选时仅进入调整才单选目标。模式随画布卸载销毁，尺寸仍走原历史命令。同步 DESIGN、PROGRESS 和 CHANGELOG。

更新 t21、t22、integration。隔离 Electron 100% 和 125% 均通过，默认两项均为 0。T22 中英文菜单用 DOM Range 测量文字到按钮四边最小距离，分别为 8 和约 7.6 CSS px。125% 联动曾在松手后读到未增大的尺寸，改为等待预览增大再松手，两档复跑通过。变更代码格式、ESLint、三项类型检查、40 项单测、构建、100% T20 和 smoke 通过。未做物理屏人工验收。按要求未提交，待用户复审启动。回退可按文件撤销本次差异。

## 2026-12-15 · Developer · T20/T21/T22 P04 集成验收

合并 dc7dfb0、4fec811 后，smoke 显式关闭节点菜单，框选终点避开临界边缘。t21、t22 显式引用全局对象。新增 apps/desktop/integration.mjs，用原节点卸载判断换画布，避免 sample 重名。实测调尺寸后右键复制、跨画布右键粘贴，宽高和中心落点正确，撤销一次恢复目标节点列表。

本地 bin lint、三项类型检查、40 项单测、构建、比例 1 smoke、T20、T21、双语 T22 和隔离联动通过。未测其他设备比例，待用户验收。

## 2026-12-15 · Developer · T21 P04 合并

合并 Canvas 尺寸预览和命令，补齐菜单 JSX 闭合。resize.test 复现批量粘贴第二项零高度未拒绝，在 core 逐项校验后 40 项单测通过，覆盖空画布和历史。类型、构建和三个专项通过。smoke 重启框选超时，专项脚本 lint 全局变量报错，留给联调修复。

## 2026-12-15 · Developer · T20/T22 P04

Canvas 合并导入并复用命令，菜单打开读取剪贴板，粘贴转换坐标。核对菜单签名并更新 t22 的旧隐藏断言。运行验证待 T21 合入后统一进行，重点检查尺寸和撤销。

按时间追加，保留历史。当前任务见[进度表](PROGRESS.md)。每条记录沿用下列字段，未执行的检查说明原因。

## 2026-12-14 · DOC-001 · 建立跨 Agent 交接流程

- 执行成员与关联需求：Alma，项目协作规范。
- 完成内容与文件：更新 AGENTS.md，新增 docs/DEVLOG.md 和 docs/PROGRESS.md。
- 关键决策：开发日志保留变更历史，进度表只反映当前状态。用户可见变化另记入 CHANGELOG.md。
- 检查结果：已核对现有规范与项目目录。应用尚未初始化，未运行功能测试。
- 提交状态：当前目录尚未初始化 Git，改动仅保存在本地。
- 遗留问题与注意事项：工具链待确定，后续版本备忘不纳入首版验收。
- 下一步：进入开发阶段后，按路线图验证 React Flow 在低缩放下的中文编辑和拖动撤销。

## 2026-12-14 · DOC-002 · 首次本地提交

Alma 初始化 main 分支，将 12 份项目文档与 .gitignore 纳入版本控制。已核对文件清单，排除本地快照。应用尚未初始化，未运行功能测试。下一步按 P03、P04 验证画布交互。

## 2026-12-14 · INIT-001 · 工程初始化

Alma 与开发成员在 feat/project-init 建立 pnpm 工作区、apps/desktop、packages/core 和独立测试。Windows Node 24.23.0 下冻结安装、格式、静态检查、类型检查、6 项单测和生产构建通过。Playwright 三次确认真实窗口标题可见并正常退出。当前无原生桥接，构建提示缺少 preload。未测安装包与跨平台。下项 P02 接入窗口控制并交用户验收。

## 2026-12-15 · P02 · 无边框窗口

Alma 与开发成员在 feat/frameless-window 修改 apps/desktop 主进程、preload、渲染界面与测试配置。顶部由系统接管拖动，按钮通过专用接口控制所属窗口。格式、Lint、类型、6 项单测与构建通过，Playwright 两次验证最小化、最大化、还原及关闭。原生拖动、双击与边缘缩放待用户体验验收，未合入 develop。

## 2026-12-15 · P02 窗口验收

用户确认 2084338 通过。Alma 已将该版本快进合入 develop，核对代码与验收版本一致，仅更新开发日志与进度表。下一项为 P03、P04 画布技术验证。

## 2026-12-15 · P03/P04 基础验证

Alma 与开发成员在 feat/canvas-basics 接入 React Flow，apps/desktop 提供视图，packages/core 管理内存历史。格式、Lint、类型、9 项单测、构建和三轮窗口测试通过。待用户体验平移、缩放、实体输入法和撤销。仅一个示例节点，不持久化。

## 2026-12-15 · P03 复位修复

Alma 修改 Canvas.tsx 和 smoke.mjs。10% 下拖远节点后直接复位，旧版未能居中，改为按内容边界居中并固定 100%。回归、9 项单测、构建与静态检查通过。待用户复验，当前只验证单节点。

## 2026-12-15 · P03/P04 复验通过

用户确认 41959c9 通过。Alma 将该版本快进合入 develop，核对内容一致，仅更新交接记录。下一项为 P02 底部悬浮工具栏。

## 2026-12-15 · P02 底部悬浮工具栏

Alma 与开发成员在 feat/canvas-toolbar 更新桌面画布和核心历史。11 项单测、构建和窗口测试通过，覆盖多节点复位及窄屏避让。仅内存工作区，待用户验收。

## 2026-12-15 · P03 部分框选

Alma 在 Canvas.tsx 启用部分相交选中，smoke.mjs 新增覆盖节点一角与未相交测试。旧版复现失败，新版窗口测试、11 项单测、构建与静态检查通过，待用户复验。

## 2026-12-15 · P02/P09 全局设置

Alma 与开发成员在 apps/desktop 增加五类全局偏好与当前画布背景菜单。使用本地偏好存储，节点仍在内存中。网格吸附按左上角验证。11 项单测、静态检查、构建、三次窗口启动及重置恢复测试通过。下一步由用户体验验收。

## 2026-12-15 · T16 P02/P09 · 设置弹窗拖动

- Codex 在 feat/canvas-toolbar 基于 8c41bc1 开工。范围为桌面设置视图、样式、Electron smoke 和相关文档。保留已有未跟踪的 docs/DEVELOPMENT-GUIDE.md，不改原生窗口、画布历史或偏好格式。
- 最小复现为在独立临时 Electron 窗口打开系统设置，记录弹窗左上角，在有足够余量时按住标题左键向右 80、向下 40 CSS px 后松开。断言弹窗位移为 (80, 40)，容差 1 px。
- 红测（修复前）由 Codex 在 Windows、Node 22.23.4 下执行。发现工作区已有并行的 Settings.tsx 改动，用与 8c41bc1 树一致的临时源码副本，仅替换为新增的 smoke.mjs。`npx --yes pnpm@10.28.2 build` 通过，`npx --yes pnpm@10.28.2 smoke` 退出 1。1000×700 内容区的 `checkSettingsDrag` 失败，`settings drag expected (+80,+40), from (170,153) to (170,153)`，预期终点 (250,193)，实际位移 (0,0)。临时副本已清理。
- 验收覆盖标题拖动、控件正常交互、四边限位、缩窗可操作及关闭重开居中。仅本地验证，用户负责复审、推送和常驻启动。
- 首轮修复后拖动通过，Esc 隐藏后立即 Ctrl+, 重开的 `panel.boundingBox()` 等待 5000 ms 超时。等待卸载可通过，但英文临时窗口连续 8 次快速重开有 6 次未显示。预期每次立即重开均可见且居中，需同步处理关闭。独立脚本在关闭后读取进程句柄报 TypeError，配置目录此前已删除，复测改为提前保存句柄。
- Developer 在 smoke.mjs 增加标题文字拖动用例，旧版 800×600 实测 (70,103) 未移到 (110,153)。Settings.tsx 捕获主指针，settings.css 按面板实际尺寸限制位移。同步 DESIGN、TESTING、CHANGELOG、PROGRESS。
- Developer 复验并行改动时遇到 Esc 后立即重开超时，测试改为等待卸载。Node 24.23.0 下格式、lint、类型、11 项单测、构建和三轮 Electron 启动通过。未手测触屏。按要求未提交，待用户复验。回退时只撤销 T16 对应差异。
- Alma 复审后核对 Esc 与关闭按钮同步关闭，复跑格式、lint、类型、11 项单测、构建及三轮 Electron 窗口测试均通过，含 Esc 后通过 Ctrl+, 重开居中。由 Alma 推送功能分支并启动体验版，用户验收后再合并。
- Codex 在并行实现上限制起拖目标为标题栏本身或标题文字。Esc 与关闭按钮直接通知父组件卸载，避免等待异步 close 事件。`apps/desktop/smoke.mjs` 验证标题栏空白位移、松手、控件避让、原生窗口不动和立即重开，补测缩窗后的开关和重置。
- 绿测实测 (170,153) → (250,193)，左上限位 (0,0)，800×600 右下限位 (140,206)，缩到 320×200 后面板位于 (8,8)，尺寸 312×192。另用 Playwright 临时英文窗口检查小窗截图、开关和关闭，拖动后 Esc 与按钮关闭各 8 次，立即 Ctrl+, 重开均居中，退出码 0。
- 本会话执行 `npx --yes pnpm@10.28.2 install --frozen-lockfile --offline`，同前缀依次执行 `format:check`、`lint`、`typecheck`、`test`（11/11）、`build`、`smoke`（三次正常退出），最终均通过。`git diff --check 8c41bc1` 通过。仅运行临时实例，已清理测试配置、旧版副本及截图。未测实体触屏、跨平台和安装包。
- 复核时 HEAD 与本地远端跟踪引用均指向并行提交 88ad886。本会话未提交、推送或启动常驻版。DESIGN、TESTING、CHANGELOG、PROGRESS、DEVLOG 有本地补记，原有 DEVELOPMENT-GUIDE.md 指纹不变。下一步由用户复审。若需回退，仅反向应用 88ad886 的 T16 变更并核对上述补记，保留其他工作。

## 2026-12-15 · P02/P03/P09 验收通过

用户确认 88ad886 的工具栏、部分框选、设置与弹窗拖动通过。Alma 核对仅有文档补记，沿用上述测试结果，快进合入 develop。下一项在独立分支开发自定义快捷键。

## 2026-12-15 · T22 P02 画布及节点右键菜单

- Developer：修改 desktop 渲染层 Canvas.tsx、BackgroundMenu.tsx、settings.css，新增 t22.mjs，同步进度和变更记录。空白菜单保留背景定位，节点菜单沿用多选，复用文本命令和原生弹层。
- Windows 基线缺少 Add text；改后 typecheck、build、node apps/desktop/t22.mjs 通过。中英文独立 profile 验证添加、选择、编辑框、右拖、关闭、限位、复位入口和背景。未跑完整 smoke，本轮按要求独立验证。
- Workspace 调用 Canvas 无需变更。联调时传可选 onEditAction 和 canPaste，使用原始 client 坐标；未接入时隐藏，实际剪贴板和删除行为待联调。回退本提交即可，无存储迁移。

## 2026-12-15 · T17 P02/P08/P09 自定义快捷键

- Developer 在 `feat/keyboard-shortcuts` 基于 4bc60db 先登记再开发。改动 core 的命令注册与公开导出、commands 单测，桌面 Canvas、CanvasToolbar、Settings、commands、Shortcuts、样式、smoke，以及 PRD、DESIGN、PLUGIN-SDK、TESTING、PROGRESS、DEVLOG 和 CHANGELOG。原有未跟踪的 DEVELOPMENT-GUIDE.md 保留。
- 画布与工具栏复用同一注册表，问号直达快捷键页。以稳定 ID 在 `omniflow.shortcuts.v1` 本机保存覆盖，空数组表示清除，无记录使用默认。重做保留两个默认键。录制替换整项，抢占其他命令的键需明确确认。输入框、组合输入、设置和拖动隔离。
- 首次专项 smoke 中前序多选框挡住双击，测试先点击空白取消多选后通过。三命令共用 V 的单测曾收到 b.plugin，预期 c.plugin，替换时排除被遮蔽的默认键后通过。首次格式检查报 11 个 CRLF 文件，核对 `--end-of-line auto` 通过后统一 LF，未产生无关代码差异。
- Windows、Node 24.23.0 下依次运行 `npx --yes pnpm@10.28.2` 的 `format:check`、`lint`、`typecheck`、`test`（18/18）、`build`、`smoke`，最终全部通过。三次独立 Electron 启动正常退出，覆盖设置拖动与窄窗旧用例、改绑和重启，临时配置已清理。`git diff --check` 通过。
- 按要求未提交、未另开会话，未关闭用户应用。插件启停用单测验证，IME 使用合成事件。未测实体输入法候选窗、跨平台键盘布局与安装包。下一步在目标设备复验输入法及系统保留键。回退只撤销 T17 差异和新增源码、单测，旧版忽略独立快捷键配置。
- Alma 复审并复跑全套检查通过，已推送 feat/keyboard-shortcuts 的 60f65c5，并在用户电脑启动新体验窗口。待用户确认后再合入 develop。

## 2026-12-15 · T17 自定义快捷键验收通过

用户确认 60f65c5 通过。Alma 核对后续仅有进度和日志变化，沿用 18 项单测与三轮 Electron 验证结果，本次未重跑。快进合入 develop。

## 2026-12-15 · T18 P01/P02/P04/P06/P09 本地工作区与画布

- Codex 在 `feat/workspace-persistence` 基于 `f676bcf` 先登记再开发。按要求只交付本地未提交补丁，未推送或启动常驻应用。原未跟踪 `docs/DEVELOPMENT-GUIDE.md` 前后 Git 对象指纹一致。
- 改动 `apps/desktop/src` 的 main 入口、workspace-store、workspace-ipc、validation、preload、workspace 契约、renderer 的入口、Workspace、Canvas、CanvasToolbar、commands、preferences 和 toolbar.css；新增 `apps/desktop/test/workspace.test.ts`，更新 smoke.mjs、tsconfig.node.json、根 package.json、README、CHANGELOG、ARCHITECTURE、DESIGN、TESTING 与交接记录。未新增依赖，沿用 core 命令与历史。
- 主进程用 `node:sqlite`、目录与库身份核对、事务及修订条件更新，独占初始化元数据。渲染端合并同轮文本编辑，防抖串行保存，导航和原生关闭等待确认。失败时阻止离开并保留重试，冲突不强写。
- Windows、Node 22.23.4，使用 `npx --yes pnpm@10.28.2`：`install --frozen-lockfile --offline` 通过；`format:check` 退出 1，未改动的 Settings.tsx、Shortcuts.tsx、shortcuts.css、core/src/{commands,index}.ts、core/test/commands.test.ts 均为 i/lf w/crlf。未重写这些文件，`format:check --end-of-line auto` 通过。`lint`、`typecheck`、`test`（23/23，含 5 个临时库用例）、`build` 通过，Node 提示 SQLite 为实验特性。`git diff --check` 通过，仅有行尾转换提示。
- `smoke` 首次三轮通过，补充外部工作区重启断言后四轮均正常退出（码 0）。临时 profile 内验证新建、打开、搜索改名、历史、背景、原生关闭前输入、目录离线时阻止关闭和切换、恢复后重试；测试目录已清理。原生选择器仅模拟返回路径，未操作真实用户工作区。
- 下一步手测系统目录对话框、实体输入法、低磁盘空间及安装包；未测其他平台、断电和大历史性能。同步写整份历史可能阻塞大文档；真实修订冲突需人工保全草稿，不自动合并。资源、备份迁移和多窗口协同不在本次范围。回退仅反向移除 T18 差异和新增源码、测试，保留 `.omniflow`、默认工作区和本机登记文件；旧版不会展示持久化数据。
- Alma 在 Node 24.23.0 复审，lint、类型、23 项单测、构建和四轮窗口回归通过。默认格式检查报六个未改文件的本地 CRLF 差异，逐个检查 Git 原文及全仓自动识别行尾均通过。待用户验收，不合入 develop。

## 2026-12-15 · T18 P03 缩放验收反馈

- Developer（Codex）在 feat/workspace-persistence（基线 39c5f00）先登记。旧构建平移后点击百分比会复位，新增 smoke 断言找不到独立比例按钮（0/1）。
- 修改 desktop 渲染层 Canvas.tsx、canvas.css、toolbar.css，新增 zoom.ts 和 test/zoom.test.ts，调整 smoke.mjs，同步 PRD、DESIGN、TESTING、PROGRESS、DEVLOG 和 CHANGELOG。React Flow zoomTo 保持视口中心，复位 SVG 沿用 reset 命令与快捷键提示。无新依赖或存储变更。
- Windows、Node 24.22.3，本地 bin。默认 Prettier 检查报 38 个未改文件，含 .local 下 3 个。排除 .local 并自动识别行尾通过。ESLint、core 和 desktop 两端类型检查、26/26 单测、生产构建通过。独立临时配置完整 smoke 四轮均退出 0，覆盖平移后实际比例与中心、取消、模拟 IME、快捷键、双语、窄窗及工作区回归。
- 未提交或推送。下一步用户验收实体输入法候选和高 DPI 外观，自动事件无法覆盖原生候选窗。回退仅撤销本次渲染层、测试和文档差异，保留工作区数据。

## 2026-12-15 · T18 工作区持久化与缩放验收通过

用户确认 337419c 通过。Alma 将 develop 从 f676bcf 快进到 337419c（含 39c5f00），仅补记 PROGRESS 和 DEVLOG。构建、26 项单测通过。默认 125% 显示缩放下右拖位移断言间歇失败，原因待查。另一次 T16 等待 1000×700 超时，实测原生内容区 1000×701，页面 1000×702。仅测试进程指定 --force-device-scale-factor=1 后，合并前后完整四轮 smoke 均通过。保留原断言，后续复核分数缩放。

## 2026-12-15 · T21 P04 文本节点尺寸

- Developer：core/src/index.ts 新增 resize 命令，Canvas.tsx 与 canvas.css 增加双语操作栏、手柄和本地预览，松手一次提交中心和尺寸。validation.ts 校验所有历史快照，可选宽高兼容旧节点，无需迁移。
- resize.test.ts 在实现前两项失败，完成后全部 36 项单测、类型与构建通过。初次下载与首窗等待超时，electron.vite.config.ts 改为打包 core 后独立 t21.mjs 隔离配置验证 50% 拖动、撤销重做、重启恢复、重置和编辑通过。
- 未扩展剪贴板或删除，专项替代全量 smoke，设备倍率 1，下一步人工复核高 DPI。旧版本严格校验字段，回退前备份工作区并使用旧快照。

## 2026-12-15 · T19 P03/P07 本机视口记忆

- Developer 在 feat/viewport-memory（942b5a2）先登记并添加 Electron 用例。旧版完整运行曾在框选处失败，隔离运行新场景确认切回期望 (−27, −109, 137%)，实际 (0, 0, 100%)。
- 修改 desktop 的 Canvas.tsx 和 smoke.mjs，新增 viewport.ts 及 viewport.test.ts。按 ID 对保存世界中心和比例，切换与正常关闭刷新。同步 PRD、DESIGN、ARCHITECTURE、TESTING、PROGRESS、DEVLOG、CHANGELOG 和 README。没有新增依赖或工作区迁移。
- Windows、Node 24.22.3、本地 bin 和离线 pnpm 10.28.2。ESLint、Prettier（自动行尾，均排除 .local）、类型检查、34/34 单测与生产构建通过。仅 smoke 指定设备比例 1，四个进程均退出 0。860×640 改到 163% 随即关闭，800×600 重启恢复 (−50, −60, 163%)，文档仍可撤销重做。
- 未提交或推送。待复核原生 125% 显示。强制终止可能丢失未刷新的视口。回退本次代码、测试与文档即可，旧版本忽略本机视口键。

## 2026-12-15 · T19 视口记忆验收通过

用户确认 7608fd2 通过。Alma 将 develop 从 942b5a2 快进至验收版本，核对代码一致，仅更新 PROGRESS 和 DEVLOG。沿用 34 项单测及四轮 Electron 回归结果，未重复运行。

## 2026-12-15 · T20 P04 节点剪贴板

- Developer：core 的 index.ts 和 commands.ts 新增批量历史与删除键识别；desktop 的 Canvas.tsx 和 nodeClipboard.ts 注册 copy、cut、paste、delete，沿用编辑器保存。整组深拷贝，仅替换 ID 和坐标。同步 PROGRESS、CHANGELOG。
- 菜单可查询 hasClipboard()，用 setPastePoint(point) 指定下一次粘贴的世界坐标左上角，undefined 取消。默认每次偏移 24。仅当前渲染进程共享，不改系统剪贴板和存储格式。T21 增加字段时仍需同步主进程校验。
- 离线冻结安装，含 nodeClipboard.test.ts 的 37 项单测、类型、生产构建、变更代码 ESLint 与独立 t20.mjs 真实 Electron 通过；隔离 profile 验证多选剪切、跨画布独立 ID、删空、撤销重做与输入优先。未跑全量 smoke，按专项范围保持原脚本不变。
- 本地提交，待菜单和 T21 联调；回退本次提交即可，无数据迁移。

## 2026-12-15 · T20–T22 用户验收通过

用户确认 6110592 通过。Alma 将 develop 从 3edb7e3 快进至验收版本。仅补记 PROGRESS 和 DEVLOG，沿用 40 项单测、窗口回归及中英文 100% 和 125% 菜单专项结果，未重复运行。

## 2026-12-15 · Developer · T23 P03 智能吸附

- desktop 的 Canvas、smartGuides、preferences 和 Settings 接入中心坐标吸附与双语开关。组拖动可传全体节点、完整移动集合的原始世界坐标及缩放给 alignDrag。由同一处处理网格，避免二次取整。同步 DESIGN、PROGRESS 和 CHANGELOG。
- 离线冻结安装、46 项单测（含 smartGuides.test.ts 的缩放边界、多选和网格）、类型、生产构建和变更代码 ESLint 通过。隔离 t23.mjs 中英文各测 100% 和 125%，中心吸附、Esc、松手清线、一次撤销、关闭吸附和设置窄窗通过。实际内容区分别为 320×200 和 322×202。
- 未跑全量 smoke，多选由单测覆盖。逐帧扫描节点，大画布性能待测。集成时复验组拖动，回退本提交即可，无文档数据迁移。
