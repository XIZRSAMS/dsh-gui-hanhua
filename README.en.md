<div align="center">

# 🌏 dsh-gui-hanhua

### GUI Localization Plugin for DeepSeek Harness

> **Language should never be a barrier for Agents.**
>
> **语言永远不会成为 Agent 的门槛。**

![Version](https://img.shields.io/badge/version-2.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Topic](https://img.shields.io/badge/topic-dsh--plugin-brightgreen)
![Platform](https://img.shields.io/badge/platform-DeepSeek%20Harness-8A2BE2)

**📌 Current version: v2.0.0** · kernels **0.1.7 ~ 0.2.3** (including **EAC 6.0.1**, kernel 0.2.0-rc.2)

A **resident** localization plugin that makes the DeepSeek Harness interface speak Chinese — tool cards, plugin lists, command menus, Agent presets and permission selectors, with English originals preserved.

[🇨🇳 中文文档](./README.md)

</div>

---

> ⚠️ **Kernel note**: v1.x only supports ≤ 0.1.1. Since 0.1.2-rc.1 the `settingsNamespace` export was removed (old builds break the whole web profile), and since 0.1.7 the settings model changed to `SettingsForms` + volatile Config — use v2.0.0. See [CHANGELOG](./CHANGELOG.md).

## ✨ Features

| | Feature | Description |
|---|---|---|
| 🃏 | **Tool Card Localization** | AI tool-call cards show Chinese names + one-line descriptions (`pwsh` → 执行 PowerShell) |
| 📦 | **Plugin List Localization** | 190+ plugin names in Chinese, English originals kept |
| ⌨️ | **Command Menu Bilingual** | `/` menu shows **English command names + Chinese descriptions** |
| 🔐 | **Permission Selector Bilingual** | `Read Only（只读）` / `Workspace Write（工作区写入）` / `Full access（完全访问）` |
| 🧩 | **Agent Preset Localization** | Preset names and descriptions in Chinese (9 built in, extensible) |
| 🎛️ | **Master & Per-feature Switches** | Enable/disable everything or each feature independently |
| 💾 | **Persistence** | Dictionaries are written into the current profile patch; restored after restart |
| 🤖 | **AI Auto-Localization** | Opens a new conversation and lets the Agent fill in untranslated plugins |
| 🩺 | **AI Self-Check** | The Agent inspects files, config and registration, then fixes what it can |
| 🔄 | **Version Check** | Compares against the GitHub repository on start and can update in place |

---

## 📸 Screenshots

<div align="center">

**Main settings page** — master switch, six feature switches and smart functions (v2.0.0)

<img src="./assets/screenshot-v2-settings.png" alt="Main settings page" width="500"/>

<br/><br/>

**Bilingual command menu** — English command names + Chinese descriptions

<img src="./assets/command-menu.png" alt="Bilingual command menu" width="480"/>

<br/><br/>

**Permission selector** — `Read Only（只读）` / `Workspace Write（工作区写入）` / `Full access（完全访问）`

<img src="./assets/permission.png" alt="Permission selector" width="400"/>

</div>

---

## 🚀 Installation

### Option 1: market / official CLI (recommended)

```powershell
dsh plugin --profile web-desktop add D:\path\to\dsh-gui-hanhua
dsh plugin --profile web-desktop add github:XIZRSAMS/dsh-gui-hanhua
```

The installer reads `dsh.bundle.patch`, adds the package to `dsh.profile.bundles`, and the loader merges the packaged `cordis.patch.yml` (one `insert` row) automatically.

### Option 2: manual copy

1. Copy the directory into the profile `node_modules`:
   ```powershell
   Copy-Item .\dsh-gui-hanhua -Recurse "$env:DSH_HOME\profiles\web-desktop\node_modules"
   ```
2. Register the row in `cordis.patch.yml`:
   ```yaml
   - insert:
       - id: gui-hanhua
         name: 'dsh-gui-hanhua'
   ```
3. **Restart DeepSeek Harness**.
4. Open **Settings → GUI汉化设置**.

Step-by-step install and troubleshooting: **[docs/INSTALLATION.md](./docs/INSTALLATION.md)**.

> ⚠️ Register **once only**: writing both `dsh.profile.bundles` and a user-patch `insert` row triggers `duplicate loader entry id: gui-hanhua` and dsh refuses to start.

---

## ⚙️ Configuration

**DSH 0.1.7+ (including 0.2.x / EAC 6.0.1)**: stored in `<DSH_HOME>/profiles/<profile>/cordis.patch.yml`, under the `id: gui-hanhua` entry config section.

| Field | Meaning |
|---|---|
| `flags.master` | Master switch |
| `flags.toolCards` / `pluginList` / `commandMenu` / `agentPreset` | Per-feature switches |
| `flags.persist` | Persist edits to disk |
| `tools` / `plugins` / `commands` / `presets` | Dictionaries (`zh` / `desc` / `enabled`) |

**≤ 0.1.6**: the `gui-hanhua` section of `settings.yaml` (renamed `settings.yaml.imported` by newer kernels).

---

## 🔧 How it works

- **Client** (`client.js`): a hand-written ModuleLoader bundle registering the settings page and the tool / plugin / command views. The settings transport is chosen at runtime: `configForms` → `settingsScope` → in-memory fallback.
- **Host** (`index.js`): exports a volatile `Config` (namespace = profile entry id `gui-hanhua`), waits for the `settings` service via `ctx.inject`, and localizes commands by wrapping `commands.list()` **in memory** — no kernel file is modified.
- **Safety first**: every patch is idempotent, failures only warn, and a broken plugin never takes down the rest of the GUI.

---

## 🧭 Compatibility

| Kernel | Settings transport | Status |
| --- | --- | --- |
| 0.2.0-rc.2 (EAC 6.0.1) | `configForms` + volatile Config | ✅ verified |
| 0.2.2-rc.5 | same; plugin panel still `settings.plugins.tab` | ✅ verified structurally |
| 0.2.3-alpha.2 | same; plugin panel renamed `plugins.tab` (both wired) | ✅ verified structurally |
| 0.1.7 ~ 0.2.0 | `configForms` | ✅ compatible |
| 0.1.2 ~ 0.1.6 | `ctx.settings.register` + `settings.yaml` | ⚠️ use v1.1.0 + PR #1 patch |
| ≤ 0.1.1 | same as v1.1.0 | ⚠️ use v1.1.0 |

---

## 📄 License

[MIT](./LICENSE) © 2026

---

## 📝 Changelog

Full history in [CHANGELOG.md](./CHANGELOG.md).

### v2.0.0 (2026-11-28) — current

- Adapted to DSH 0.2.x and the EAC 6.0.1 package (volatile Config + `configForms`)
- Lazy schemastery loading (zero runtime dependency)
- Command localization via an in-memory `commands.list()` wrapper
- Plugin panel wired to both `settings.plugins.tab` and `plugins.tab`
- `dsh.bundle.patch` added so market / CLI installs work
- Version check moved to the GitHub Contents API

<div align="center">

**Language should never be a barrier for Agents**

**🚀 Still being updated!**

</div>
