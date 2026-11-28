# 配置说明 / Configuration

配置位置随内核版本变化：

| 内核 | 位置 | 命名空间 |
| --- | --- | --- |
| 0.1.7+（含 0.2.x / EAC 6.0.1） | `<DSH_HOME>/profiles/<profile>/cordis.patch.yml` 中 `id: gui-hanhua` 条目的 `config:` 段 | profile 条目 id `gui-hanhua` |
| ≤ 0.1.6 | `<DSH_HOME>/settings.yaml` 的 `gui-hanhua` 段（旧路径，0.1.7+ 会被改名） | `gui-hanhua` |

设置页（**设置 → GUI汉化设置**）就是这套数据的可视化编辑器；也可以直接改文件后重启。

## 字段结构

```yaml
- id: gui-hanhua
  config:
    flags:
      master: true          # 汉化总开关
      persist: true         # 修改是否落盘（关闭后仅本次会话生效）
      toolCards: true       # 对话里的工具调用卡片
      pluginList: true      # 插件清单
      commandMenu: true     # 命令面板说明（命令名保持英文）
      agentPreset: true     # Agent 预设名称与说明
    tools:                  # 工具字典：工具名 → { zh, desc, enabled }
      read: { zh: 读取文件, desc: 读取文本文件内容……, enabled: true }
    plugins: {}             # 插件字典：插件短名 → { zh, desc, enabled }
    commands: {}            # 命令字典：命令名 → { zh, desc, hint, enabled }
    presets: {}             # Agent 预设字典：预设 id → { zh, desc, enabled }
    updateCheck:            # 版本检查状态（host 写入，client 展示）
      status: current
      remoteVersion: 2.0.0
      localVersion: 2.0.0
      checkedAt: 0
      message: 已是最新版本
      trigger: 0            # client 写时间戳 → host 触发检查
      confirmAt: 0          # client 写时间戳 → host 执行更新
      confirmVersion: 2.0.0
```

所有字段在 host 的 `Config` schema 里都标了 `.volatile()`，所以 DSH 会为它们生成可编辑表单；
client 半区通过 `ctx.configForms.get("gui-hanhua")` 读写同一份文档，写入即落盘到 profile 补丁。

## 字典条目

```yaml
tools:
  <toolName>:
    zh: 中文显示名        # 为空则回退英文
    desc: 一句话说明
    enabled: true        # false 等于这条不生效
```

- `tools`：工具名就是 `tool.call.toolview` 的 `entryKey`（如 `read` / `pwsh` / `run_code`）。
- `plugins`：插件短名（去掉 `@scope/` 前缀，如 `dsh-plugin-example`）。
- `commands`：命令名（不带 `/`）；`hint` 可覆盖参数提示。
- `presets`：Agent 预设 id（`.agent-presets` 目录名）。

## 数据面板

设置页的「数据」页支持导出/导入整份字典（JSON），以及「恢复默认」。

## AI 智能功能

- **自动识别**：打开一个新对话，把未汉化的插件清单交给 AI，让 AI 生成中文名并写回配置。
- **AI 自检**：让 AI 检查注册、文件完整性、字典与预设匹配性，并修可自动修的部分。

两者都会消耗 token；AI 写文件需要用户在场授权。

## 命令行汉化是怎么生效的

host 半区在 `commands` 服务就绪后包了一层只读的 `list()`：把字典里的 `desc` / `hint` 替换进
命令描述。命令名保持英文，执行路径完全不受影响；字典为空或包装失败时原样返回内核结果。
不修改任何内核文件。
