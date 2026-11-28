<div align="center">

# 🌏 dsh-gui-hanhua

### DeepSeek Harness 界面信息汉化插件

> **语言永远不会成为 Agent 的门槛。**
>
> **Language should never be a barrier for Agents.**

![版本](https://img.shields.io/badge/version-2.0.0-blue)
![许可](https://img.shields.io/badge/license-MIT-green)
![话题](https://img.shields.io/badge/topic-dsh--plugin-brightgreen)
![平台](https://img.shields.io/badge/platform-DeepSeek%20Harness-8A2BE2)

**📌 当前版本：v2.0.0** · 适配内核 **0.1.7 ~ 0.2.3**（含 **EAC 6.0.1** 封装包的 0.2.0-rc.2）

一款**常驻型**汉化插件，让 DeepSeek Harness 的界面开口说中文——AI 工具卡片、插件列表、命令面板、Agent 预设、权限选项，全部显示中文（同时保留英文原名）。

[English Docs](./README.en.md)

</div>

---

> ⚠️ **内核版本提醒**：v1.x 只支持 ≤ 0.1.1。从 0.1.2-rc.1 起 `settingsNamespace` 导出被移除，老版本会让整个 web profile 加载失败；0.1.7 起设置模型换代（`SettingsForms` + volatile Config），必须用 v2.0.0。详见 [CHANGELOG](./CHANGELOG.md)。

## ✨ 功能特性

| | 功能 | 说明 |
|---|---|---|
| 🃏 | **工具卡片汉化** | 对话中 AI 工具调用卡片显示中文名 + 一句话说明（如 `pwsh` → 执行 PowerShell） |
| 📦 | **插件列表汉化** | 设置 → 内置插件 / 插件管理页：190+ 插件的中文名称，保留英文原名 |
| ⌨️ | **命令面板双语** | `/` 菜单显示**英文命令名 + 中文说明**——`/plan` → 进入或退出计划模式（先规划后执行） |
| 🔐 | **权限选择器双语** | `Read Only（只读）` / `Workspace Write（工作区写入）` / `Full access（完全访问）` |
| 🧩 | **Agent 预设汉化** | 新会话页与设置中的预设显示中文名与说明（9 条内置，可扩展） |
| 🎛️ | **总开关 + 分项开关** | 一键开启/关闭全部汉化，或按功能独立控制 |
| 💾 | **配置持久化** | 字典写入当前 profile 的补丁文件，重启自动恢复（0.1.7+ 为 `cordis.patch.yml`，旧内核为 `settings.yaml`） |
| 🤖 | **AI 自动识别** | 一键打开新对话，让 Agent 自动分析并汉化未汉化的插件 |
| 🩺 | **AI 自检** | 一键让 Agent 检查插件文件、配置与注册状态，自动修复问题 |
| 🔄 | **版本检查** | 启动时比对 GitHub 仓库版本，发现新版可一键更新 |

---

## 📸 界面展示

<div align="center">

**插件主页面** —— 总开关、六项功能开关与智能功能（v2.0.0）

<img src="./assets/screenshot-v2-settings.png" alt="插件主页面" width="500"/>

<br/><br/>

**命令面板全面双语** —— 英文命令名 + 中文说明

<img src="./assets/command-menu.png" alt="命令面板双语" width="480"/>

<br/><br/>

**工作区写入权限汉化** —— `Read Only（只读）` / `Workspace Write（工作区写入）` / `Full access（完全访问）`

<img src="./assets/permission.png" alt="权限选择器双语" width="400"/>

</div>

---

## 🚀 安装方法

### 方式一：EAC 桌面端插件市场 / 官方 CLI（推荐）

```powershell
# 本地目录
dsh plugin --profile web-desktop add D:\path\to\dsh-gui-hanhua

# 或 GitHub 直装
dsh plugin --profile web-desktop add github:XIZRSAMS/dsh-gui-hanhua
```

安装器会读包里的 `dsh.bundle.patch`，把本包并入 `dsh.profile.bundles`，加载时自动合并包内的 `cordis.patch.yml`（一条 `insert` 行）。

### 方式二：手工复制

1. 复制整个目录到 profile 的 node_modules：
   ```powershell
   Copy-Item .\dsh-gui-hanhua -Recurse "$env:DSH_HOME\profiles\web-desktop\node_modules"
   ```
2. 在 `cordis.patch.yml` 注册插件：
   ```yaml
   - insert:
       - id: gui-hanhua
         name: 'dsh-gui-hanhua'
   ```
3. **重启 DeepSeek Harness** —— 插件自动加载（常驻插件，无需手动运行）。
4. 打开 **设置 → GUI汉化设置** 即可管理全部功能。

> ⚠️ **只注册一处**：`dsh.profile.bundles` 与用户补丁的 `insert` 行同时写，会触发 `duplicate loader entry id: gui-hanhua`，dsh 直接起不来。
>
> 💡 无需构建：客户端为手写 bundle——client 端改动刷新页面即可，host 端改动需重启。

详细步骤与排障见 **[docs/INSTALLATION.md](./docs/INSTALLATION.md)**。

---

## ⚙️ 配置说明

**DSH 0.1.7+（含 0.2.x / EAC 6.0.1）**：配置位于当前 profile 补丁文件 `<DSH_HOME>/profiles/<profile>/cordis.patch.yml` 中 `id: gui-hanhua` 条目的 `config:` 段：

| 字段 | 说明 |
|---|---|
| `flags.master` | 汉化功能总开关 |
| `flags.toolCards` | 工具卡片汉化 |
| `flags.pluginList` | 插件列表汉化 |
| `flags.commandMenu` | 命令面板双语说明 |
| `flags.agentPreset` | Agent 预设汉化 |
| `flags.persist` | 修改持久化到磁盘 |
| `tools` / `plugins` / `commands` / `presets` | 翻译字典（每条含 `zh` / `desc` / `enabled`） |

**≤ 0.1.6**：位于 `settings.yaml` 的 `gui-hanhua` 段（该文件在 0.1.7+ 会被内核改名为 `settings.yaml.imported`）。

全部可在设置页可视化编辑：搜索、新增、删除、启用/禁用、导入导出、恢复默认。

完整字段说明见 **[docs/CONFIGURATION.md](./docs/CONFIGURATION.md)**。

---

## 🧠 智能功能（AI 驱动）

设置页提供两个 AI 按钮——点击后**打开新对话**并自动向 Agent 发送任务提示词：

| 按钮 | Agent 会做什么 |
|---|---|
| **自动识别** | 扫描当前已安装但未汉化的插件/工具，设计中文名与说明，写入当前 profile 补丁——插件即时生效 |
| **AI 自检** | 检查注册状态、文件完整性、配置完整性与冲突；能修复的直接修复，其余给出建议 |

> ⚠️ 两种功能都会**消耗 token**；写文件时需您在场确认授权。

---

## 🔧 工作原理

- **客户端**（`client.js`）：手写 ModuleLoader bundle——注册设置页、工具卡片/插件列表/命令执行行槽位、权限双语字典。配置通道自适应：`configForms`（0.1.7+）→ `settingsScope`（更早）→ 内存兜底。
- **宿主端**（`index.js`）：导出带 `.volatile()` 的 `Config`（命名空间 = profile 条目 id `gui-hanhua`），用 `ctx.inject(["settings"], …)` 等服务就绪后读写字典；命令说明通过给 `commands.list()` 包一层**内存级只读钩子**实现，不修改任何内核文件。
- **安全优先**：所有补丁幂等、失败仅告警、插件未加载时行为与原版完全一致；插件自身出错也绝不影响 GUI 其他部分。

---

## 🧭 兼容性

| 内核 | 设置通道 | 状态 |
| --- | --- | --- |
| 0.2.0-rc.2（EAC 6.0.1 内置） | `configForms` + volatile Config | ✅ 实测通过 |
| 0.2.2-rc.5 | 同上；插件面板仍是 `settings.plugins.tab` | ✅ 结构一致 |
| 0.2.3-alpha.2 | 同上；插件面板改名 `plugins.tab`（已双槽位适配） | ✅ 结构一致 |
| 0.1.7 ~ 0.2.0 | `configForms` | ✅ 兼容 |
| 0.1.2 ~ 0.1.6 | `ctx.settings.register` + `settings.yaml` | ⚠️ 用 v1.1.0 + PR #1 的字符串命名空间补丁 |
| ≤ 0.1.1 | 同 v1.1.0 原样 | ⚠️ 用 v1.1.0 |

---

## ❓ 常见问题

- **卡片没汉化？** 确认总开关与对应分开关已开启，且字典中存在该条目并已启用。
- **设置入口不见了？** 检查 `cordis.patch.yml`（或 bundle 列表）中 gui-hanhua 行是否有 `disabled: true`。
- **命令说明不显示？** 确认「命令面板汉化」开关开启，且字典中存在该命令。
- **界面乱码？** 多为文件编码问题——运行「AI 自检」，让 Agent 检查并修复相关文件。
- **启动报 duplicate loader entry id？** bundle 列表和用户补丁各写了一份注册，删掉其中一份。

---

## 🤝 参与贡献

本项目为二次开发友好设计：

- 默认字典（`DEFAULT_TOOLS` / `DEFAULT_COMMANDS` / `DEFAULT_PLUGINS` / `DEFAULT_PRESETS`）集中定义，一处修改全局生效；
- AI 任务提示词（`buildAutoPrompt` / `buildSelfCheckPrompt`）可自由定制；
- 界面文案全部内联，无外部资源依赖；
- 部署即复制 + 声明 `dsh.bundle.patch`，无需构建。

欢迎提交 Issue 与 Pull Request！

---

## 📄 开源许可

[MIT](./LICENSE) © 2026

---

## 📝 更新日志 / Changelog

完整历史见 [CHANGELOG.md](./CHANGELOG.md)。

### v2.0.0（2026-11-28）——当前版本

- **适配 DSH 0.2.x 内核与 EAC 6.0.1 封装包**：设置通道迁移到 volatile Config + `configForms`，修复新内核上「整个 profile 起不来」
- **schemastery 懒加载**：零运行时依赖，任何安装布局都能解析
- **命令面板双语改为内存级包装**：不再修改内核文件（避免 pnpm 硬链接污染 store）
- **插件面板双槽位**：`settings.plugins.tab`（≤0.2.2）与 `plugins.tab`（0.2.3+）
- **打包**：新增 `dsh.bundle.patch`，EAC 市场与 `dsh plugin add` 可直接识别安装
- **版本检查**：改走 GitHub Contents API，修复 `raw.githubusercontent.com` 被重置时的失败

### v1.1.0（2026-08-19）

- Agent 预设汉化、AI 自动识别 / 自检覆盖预设
- 版本检查与自动更新；schema 兜底与隐私修复

### v1.0.0（2026-08-18）

- 工具卡片 / 插件列表 / 命令面板 / 权限选择器汉化；翻译字典可视化编辑；AI 智能功能

<div align="center">

**语言永远不会成为 Agent 的门槛**

**🚀 还会持续更新的！**

</div>
