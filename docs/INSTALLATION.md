# 安装指南 / Installation

> 相关文档：[README](../README.md) · [配置说明](./CONFIGURATION.md) · [更新日志](../CHANGELOG.md)

## 环境要求

- 内核 **DSH 0.1.7 及以上**（0.2.x / EAC 6.0.1 封装包均为 0.2.0-rc.2，已实测）。
- 0.1.6 及更早请用 v1.1.0。

## 方式一：EAC 桌面端插件市场（推荐）

EAC 6.0.1 的市场安装器按 `dsh.bundle.patch` 识别插件并维护 `dsh.profile.bundles`。
把本包加入市场源或本地安装后，市场会自动把 `insert` 行挂进加载树。

## 方式二：官方 CLI

```powershell
# 本地目录
dsh plugin --profile web-desktop add D:\path\to\dsh-gui-hanhua

# GitHub
dsh plugin --profile web-desktop add github:XIZRSAMS/dsh-gui-hanhua
```

CLI 会：

1. 读完 `package.json` 的 `dsh.bundle.patch`；
2. 把包加入 `<DSH_HOME>/profiles/<profile>/package.json` 的 `dsh.profile.bundles`；
3. 加载时自动合并包内的 `cordis.patch.yml`（单一 `insert` 行）。

安装完重启应用即可，**不需要**再手写用户补丁。

## 方式三：手工复制

```powershell
$profile = "$env:DSH_HOME\profiles\web-desktop"
Copy-Item .\dsh-gui-hanhua -Recurse "$profile\node_modules\"
```

然后在 `$profile\cordis.patch.yml` 里**二选一**：

**A. 用 bundle 列表（等价于 CLI 安装）** —— 编辑 `$profile\package.json`：

```json
"dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-gui-hanhua"] } }
```

**B. 用用户补丁的 insert 行** —— 编辑 `$profile\cordis.patch.yml`：

```yaml
- insert:
    - id: gui-hanhua
      name: 'dsh-gui-hanhua'
```

> ⚠️ 两种都写会触发 `duplicate loader entry id: gui-hanhua`，dsh 直接起不来。
> 内核 0.1.7+ 的配置写在同一条目的 `config:` 段里（见 CONFIGURATION.md）。

## 安装后

打开 **设置 → GUI汉化设置**：总开关、分项开关、字典编辑、AI 自动识别、版本检查都在这里。

## 排障

| 现象 | 检查 |
| --- | --- |
| 设置里没有「GUI汉化设置」 | 插件是否加载：dsh 启动日志有 `[gui-hanhua] 配置已写入` 才说明 host 半区活了；`dsh --profile <p> --dump-config` 看条目是否在 |
| 设置了但没有落盘 | 内核 ≥0.1.7 时配置在 `cordis.patch.yml` 的 `config:` 段；看该条目是否被写成 `disabled: true` |
| 启动报 duplicate loader entry id | bundle 列表和用户补丁里各写了一份，删掉其中一份 |
| 插件列表没有中文 | 0.2.3+ 的插件管理页槽位叫 `plugins.tab`，本插件两个槽位都注册；确认开关打开 |
