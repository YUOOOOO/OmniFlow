# 本地插件开发（首版）

当前支持随应用源码构建的可信本地开发插件，不是第三方任意 ZIP/JS 加载器。没有插件商店、热安装或不可信代码沙箱。插件不能因为声明了命令就自动获得模型工具执行权限。

## 开发入口

在 `src/plugins/<你的插件>/plugin.ts` 导出满足 `LocalPlugin` 的对象。`src/plugins/index.ts` 自动发现这些源码入口，重启开发服务或重新构建后注册。可以从 `src/plugins/notes/` 复制示例。类型定义见 `src/core/plugins/registry.ts`。

```ts
import { defineAsyncComponent } from 'vue'
import type { LocalPlugin } from '@/core/plugins/registry'
export default {
  id: 'local.example', name: '我的插件', version: '0.1.0', sdkVersion: 1,
  cards: [{
    id: 'example', title: '示例卡片', width: 420, height: 320,
    component: defineAsyncComponent(() => import('./Card.vue')),
    initialData: () => ({ text: '' }),
    read: state => String(state.text || ''),
  }],
  settings: [{ id: 'preferences', title: '示例偏好', component: defineAsyncComponent(() => import('./Settings.vue')) }],
} satisfies LocalPlugin
```

卡片组件接收 `instanceId` 和 `state`，通过 `emit('update', nextState)` 更新。不要直接修改 props。`read` 是 Agent @ 的只读快照适配器，必须返回安全文本，不应读取凭据或其他项目。

## 类型与实例

每个类型默认多实例，`initialData()` 每次独立执行并复制。卡片 ID 使用 nanoid，实例内容和布局独立保存在当前项目。只有确有需要时才声明 `singleton: true`，该限制作用于当前项目。

右键画布 → 鼠标移入“新建卡片” → 选择插件卡片，在最初右键位置创建。禁用插件会移除创建入口和设置扩展项；既有卡片显示不可用占位，保留数据，重新启用可恢复。插件的内容由 `PluginCardContent` 承载在普通画布卡片中；目前没有把插件实例泛化接入内置 Agent/设置专用的浮窗切换系统。

设置 → 插件可以按项目启用／禁用插件。示例“笔记偏好”可以修改当前项目所有笔记的提示文字。偏好通过 `usePluginStore().preference(pluginId)` 与 `setPreference(pluginId, value)` 读取和保存。偏好目前为本机项目作用域，不包含在项目 JSON 导出中。

## 命令接口

命令声明 `id / title / effect / validate / execute`。调用 `usePluginStore().execute(request, approved)`，request 必须包含当前项目 ID、实例 ID、命令 ID、expectedRevision 与 args。宿主检查插件启用、项目归属、参数、revision；写操作没有明确的 `approved` 时拒绝。命令返回可序列化结果，写命令由宿主更新对应实例。

示例笔记提供 `append`：`args: { text: '追加文字' }`。当前调用入口是本地宿主 SDK，尚未自动暴露到模型 function calling，也没有提供命令审批 UI。`approved` 参数只能由未来可信审批宿主传入，不能把模型或第三方消息直接视为批准。

## 生命周期和限制

- 注册阶段校验插件 ID、SDK 版本、重复扩展 ID 与卡片尺寸。
- 启停按项目控制，停用不删除实例内容。
- 项目保存、导入、导出包含插件 ID、卡片类型、stateVersion、revision 与业务状态。
- 目前只支持状态版本 1，不具备跨版本自动迁移。修改数据结构前应提供兼容读取；完整迁移事务属于后续工作。
- 插件是应用内的可信源码，具有与内置组件相同的运行权限；不要把未知代码当作隔离插件加载。
- 下一步：版本迁移、独立沙箱与桥接、目录安装、真正的命令审批界面及模型工具执行桥接。

## 验收

`node node_modules/vue-tsc/bin/vue-tsc.js --noEmit`，`node node_modules/vite/bin/vite.js build`。

启动使用专用用户目录且开启 9333 调试端口的测试 Chrome 后，运行 `node tests/plugins.cdp.mjs`。该测试创建隔离项目数据，覆盖二级菜单、多实例内容隔离、设置扩展、禁用占位恢复、Agent 内容读取、命令权限与重开恢复。
