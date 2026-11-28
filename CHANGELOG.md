# 更新日志 / Changelog

## 版本历史一览

| 版本 | 日期 | 支持的内核 | 一句话 |
| --- | --- | --- | --- |
| **v2.0.0** | 2026-11-28 | 0.1.7 ~ 0.2.3（含 EAC 6.0.1 的 0.2.0-rc.2） | 设置模型重写：volatile Config + configForms，修掉「整个 profile 起不来」 |
| v1.1.0 | 2026-08-19 | ≤ 0.1.1 | Agent 预设汉化、可配置字典、AI 自动识别/自检、版本更新 |
| v1.0.0 | 2026-08-18 | ≤ 0.1.1 | 首发：工具卡片 / 插件列表 / 命令面板 / 权限选项汉化 |

> ⚠️ v1.x 在 **0.1.2-rc.1 及以后**会导致整个 web profile 加载失败（`settingsNamespace` 导出被移除，
> 静态 import 直接抛）。0.1.2 ~ 0.1.6 可临时用 PR #1 的字符串命名空间补丁救活；
> 0.1.7 起设置模型换代（`SettingsForms`），必须用 v2.0.0。


## v2.0.0 (2026-11-28)

### 内核适配 / Kernel compatibility
- **适配 DSH 0.2.x（含 EAC 6.0.1 封装包的 0.2.0-rc.2 内核）**，此前版本在新内核上 host 半区导入即失败
  （`@deepseek-ai/dsh-settings` 不再导出 `settingsNamespace`，`ctx.settings.register()` 被移除）。
- **设置通道迁移到 0.1.7+ 的 volatile Config**：host 半区导出带 `.volatile()` 的 schemastery `Config`，
  命名空间 = profile 条目 id `gui-hanhua`；配置写入 profile 的 `cordis.patch.yml`，
  不再依赖已被内核弃用的 `settings.yaml`。
- **client 半区改用 `ctx.configForms`（`getSnapshot/subscribe/set`）**，并对 0.1.7 之前的
  `ctx.settingsScope` 保留回退，两者都没有时退回内存配置（不影响其它界面）。
- **schemastery 懒加载**：不再裸 `import` 运行时依赖，按插件目录 / profile / DSH_HOME / 主模块逐级探测，
  只接受带 `.volatile()` 的构建器 —— 找不到时插件照常工作，只是没有原生设置表单。
- **settings 服务晚到**：改用 `ctx.inject(["settings"], ...)` 等待服务就绪后再读写默认字典
  （实测 0.2.0-rc.2 首次 effect 时 `ctx.get("settings")` 为 null）。

### 打包 / Packaging
- `package.json` 增加 `dsh.bundle.patch`：EAC 6.0.1 的插件市场与 `dsh plugin add` 靠它识别并挂载插件
  （此前只声明 `dsh.client.platform`，市场装不上）。
- `cordis.patch.yml` 补上说明，注明 id 与 host 的 `SETTINGS_ENTRY` 必须一致。

### 汉化生效 / Coverage
- 插件面板槽位双适配：`settings.plugins.tab`（0.1.x~0.2.2）与 `plugins.tab`（0.2.3+）。
- **命令面板双语改为内存级包装** `commands.list()`：不再往内核 `dsh-commands/lib/index.js` 里写代码，
  避免 pnpm 硬链接把 store 里的同一 inode 改掉、内核升级覆盖等问题。
- 版本检查源从 `raw.githubusercontent.com`（多处网络环境被重置）改为 GitHub Contents API。
- 设置页文案、帮助、AI 提示词全部改为新的配置位置（`cordis.patch.yml` 的 `config:` 段）。

### 修复 / Fixes
- 修掉"每次启动都重写一遍字典"的问题：读取配置时优先 `describe()` 的合并结果，
  cordis 传入的默认值只作兜底。
- 配置写入失败不再静默：`update()` 的拒绝会被捕获并写入日志。

### 关联 / Related
- 覆盖并取代 PR [#1](https://github.com/XIZRSAMS/dsh-gui-hanhua/pull/1)
  （tianshan233，2026-09-05，`fix: compatible with DSH 0.1.2-rc.1 (settingsNamespace export removed)`）。
  该 PR 的做法是把 `settingsNamespace("gui-hanhua")` 换成字符串常量，**只对 0.1.2 ~ 0.1.6 够用**：
  那时 `SettingsProvider.register(ns, schema)` 仍在，字符串命名空间可以正常注册。
  从 **0.1.7-rc.1** 起 `register()` 一起被移除（换成 `SettingsForms` + volatile Config），
  只去掉 import 的补丁只能让 dsh 不再启动失败，插件本身不会工作。v2.0.0 直接按 0.1.7+ 的模型重写。
- 版本断点（实测各版本 `dsh-settings` 导出）：
  | 版本 | 导出 | settings 模型 |
  | --- | --- | --- |
  | 0.1.1-rc.2 | 含 `settingsNamespace` / `installSettingsSection` | `SettingsProvider.register(ns, schema)` |
  | 0.1.2-rc.1 | **移除 `settingsNamespace`** | `register(ns, schema)` 仍在（运行时） |
  | 0.1.7-rc.2 | 换成 `SettingsForms` | 无 `register`，改 volatile Config + `describe/update/mutate` |


## v1.1.0 (2026-08-19)

### 新功能 / New Features
- **Agent 预设汉化**：新会话页与设置中的 Agent 预设显示中文名称与说明（含「Agent预设汉化」开关）
- 预设字典升级为可配置：`settings.yaml` 的 `gui-hanhua.presets` 段（默认 9 条内置，支持覆盖/禁用）
- **AI 自动识别覆盖 Agent 预设**：AI 扫描 `~/.dsh/.agent-presets/` 目录，自动汉化未汉化的预设并写入配置
- **AI 自检覆盖 Agent 预设**：检查 presets 段完整性、与预设目录的匹配性、preset.yml 编码
- **版本检查与自动更新**：启动/手动检查 GitHub 仓库版本（旧/当前/领先三态识别）；发现新版本自动弹窗确认；确认后自动下载并覆盖插件文件（覆盖前自动备份 `.bak`），完成后提示重启
- 设置页「版本更新」区块：状态实时显示 + 检查更新 / 立即更新按钮
- 设置页主标题版本号动态读取（不再硬编码）

### 修复 / Bug Fixes
- **修复 v1.1.0 开发期崩溃**：移除不兼容的 `z.object().partial()`（schemastery 版本不支持，曾导致插件模块加载失败、dsh 启动崩溃）
- schema 构建增加兜底：任何 schema 构建失败自动退回宽松结构，插件始终可加载、GUI 永不因本插件崩溃
- AI 任务提示词中的硬编码用户路径通用化（改为 `<DSH配置目录>` 占位 + 运行时确认），修复隐私泄漏隐患

### 技术 / Internals
- 版本更新通道：host 负责下载/校验/备份/覆盖（Node 可写盘），client 通过 settings 通道传递检查与确认意图
- 更新前备份 `.bak`、校验下载内容（JSON 可解析、文件完整），失败不影响现有版本

## v1.0.0 (2026-08-18)

### 功能 / Features
- 工具卡片汉化（对话中 AI 工具调用卡片中文名称与说明）
- 插件列表汉化（设置 → 插件，230+ 插件中文名）
- 命令面板双语（英文命令名 + 中文说明，支持自定义字典）
- 权限选择器双语（Read Only / Workspace Write / Full access）
- 总开关 + 分项开关 + 配置持久化
- 翻译字典可视化编辑（搜索 / 新增 / 删除 / 启用禁用 / 导入导出 / 恢复默认）
- 智能功能：AI 自动识别（自动汉化未汉化插件）、AI 自检（检查并修复插件问题）
- 常驻加载（web-desktop / web 双 profile 支持）

### 技术 / Internals
- 手写 ModuleLoader bundle（无构建步骤）
- 幂等 patch（dsh-commands 双语钩子、settings 白名单），失败仅告警
- 开源友好：默认字典集中定义、AI 提示词可定制
