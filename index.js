/**
 * dsh-gui-hanhua — GUI可视信息汉化 V2.0（DSH 0.2.x / EAC 6.0.1 适配版）Host 半区。
 *
 * 机制（按内核版本自动分派，任何一环失败都不会拖垮 dsh 启动）：
 *   1. 设置载体：
 *      - DSH 0.1.7+（含 0.2.0-rc.2 / EAC 6）：本模块导出带 .volatile() 的 schemastery
 *        Config，DSH 把字段投影成设置表单，用户编辑落盘到 profile 的 cordis.patch.yml。
 *        命名空间 = profile 条目 id（cordis.patch.yml 里的 id: gui-hanhua）。
 *      - 0.1.7 之前：注册 ctx.settings.register(namespace, schema)，落盘 settings.yaml。
 *   2. 命令面板双语：直接给 host 进程里的 commands 服务 patch 一个只读 list() 包装
 *      （内存级，不修改 dsh 安装文件，pnpm 硬链接也不会被污染）。
 *   3. 命令字典通道：globalThis + DSH_HOME 下的 JSON 文件（跨上下文兜底）。
 *   4. 版本检查/自动更新：GitHub raw 下载 → 校验 → 备份 → 覆盖部署目录。
 *
 * 修改注意：host 半区改动需重启应用；client 半区刷新页面即可。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { ensureCommandsHanhuaPatched } from "./vendor/dsh-commands-hanhua.js";

/** Cordis 插件名。 */
export const name = "gui-hanhua";
/** 依赖：timer 用于调度版本检查；settings 是可选服务（运行时探测）。 */
export const inject = ["timer"];

/** DSH 0.1.7+ 的设置命名空间：等于本插件在 cordis.patch.yml 里的条目 id。 */
export const SETTINGS_ENTRY = "gui-hanhua";
/** 旧内核（<=0.1.6）的 settings 命名空间。 */
export const LEGACY_NAMESPACE = "gui-hanhua";
const NS = SETTINGS_ENTRY;

const __pluginDir = dirname(fileURLToPath(import.meta.url));

// ================= 默认翻译字典（纯数据，用户可在设置页覆盖） =================
const DEFAULT_FLAGS = { master: true, persist: true, toolCards: true, pluginList: true, commandMenu: true, agentPreset: true };

const DEFAULT_TOOLS = {
  read: { zh: "读取文件", desc: "读取文本文件内容，支持指定起始行与行数。", enabled: true },
  write: { zh: "写入文件", desc: "创建新文件或整体替换一个文件的内容。", enabled: true },
  edit: { zh: "编辑文件", desc: "在现有文本文件中做精确的局部修改。", enabled: true },
  glob: { zh: "查找文件", desc: "按路径模式搜索文件。", enabled: true },
  grep: { zh: "搜索内容", desc: "在文件内容中按正则表达式查找文本。", enabled: true },
  pwsh: { zh: "执行 PowerShell", desc: "运行一条 PowerShell 命令并返回输出。", enabled: true },
  bash: { zh: "执行终端命令", desc: "运行一条终端命令（bash）。", enabled: true },
  run_code: { zh: "运行代码", desc: "在沙箱中执行一段代码。", enabled: true },
  web_search: { zh: "联网搜索", desc: "从互联网搜索最新信息，返回来源链接。", enabled: true },
  web_fetch: { zh: "抓取网页", desc: "获取并读取指定网页的内容。", enabled: true },
  skill: { zh: "加载技能", desc: "载入某项技能的完整操作说明。", enabled: true },
  todo_write: { zh: "任务清单", desc: "记录并更新当前工作的步骤清单。", enabled: true },
  ask_user_question: { zh: "询问用户", desc: "向用户提出一个需要确认或选择的问题。", enabled: true },
  job_list: { zh: "查看后台任务", desc: "列出所有已启动的后台任务。", enabled: true },
  job_output: { zh: "读取任务输出", desc: "读取某个后台任务的运行结果。", enabled: true },
  job_kill: { zh: "终止任务", desc: "请求停止一个正在运行的后台任务。", enabled: true },
  get_goal: { zh: "查看目标", desc: "读取当前长期目标的进度与状态。", enabled: true },
  create_goal: { zh: "创建目标", desc: "为长期工作创建一个自动延续的目标。", enabled: true },
  update_goal: { zh: "更新目标", desc: "暂停、恢复、修改或标记目标完成。", enabled: true },
  send_message: { zh: "发送消息", desc: "向后台子代理传递后续指令。", enabled: true },
  interrupt_agent: { zh: "中断代理", desc: "请求停止某个子代理当前的工作。", enabled: true },
  list_agents: { zh: "查看子代理", desc: "列出可继续对话的后台子代理。", enabled: true },
  subagent: { zh: "委托子代理", desc: "把独立任务交给子代理在后台处理。", enabled: true },
  subagent_fork: { zh: "派生子代理", desc: "基于本对话的上下文派生子代理继续工作。", enabled: true },
  workflow: { zh: "工作流编排", desc: "用脚本大规模并行编排多个子代理。", enabled: true },
  ralph: { zh: "拉尔夫循环", desc: "以全新代理反复迭代，直到目标完成或受阻。", enabled: true },
  read_image: { zh: "读取图片", desc: "直接在对话中查看一张图片。", enabled: true },
  inspect_image: { zh: "分析图片", desc: "用视觉模型描述或提取图片中的信息。", enabled: true },
  tdai_memory_search: { zh: "记忆搜索", desc: "检索长期记忆中记录的事实与偏好。", enabled: true },
  tdai_conversation_search: { zh: "对话检索", desc: "按关键词检索历史对话的原始内容。", enabled: true },
  exit_plan_mode: { zh: "提交计划", desc: "展示完整方案，请求批准后开始执行。", enabled: true },
  cordis_define: { zh: "定义插件包", desc: "创建插件的一个不可变代码版本。", enabled: true },
  cordis_run: { zh: "运行插件包", desc: "激活并启动指定的插件包。", enabled: true },
  cordis_stop: { zh: "停止插件", desc: "暂停插件效果，保留定义以便恢复。", enabled: true },
  cordis_undefine: { zh: "移除插件", desc: "永久删除插件及其全部版本。", enabled: true },
  cordis_inspect_list: { zh: "查看能力目录", desc: "列出当前可用的服务、事件与查询入口。", enabled: true },
  cordis_inspect_query: { zh: "查询能力契约", desc: "查询具体服务、槽位或主题的精确接口。", enabled: true },
  cordis_inspect_self: { zh: "检查自身插件", desc: "查看本会话插件的版本、源码与诊断。", enabled: true },
  cordis_package_inspect: { zh: "检查插件包", desc: "检查某个插件包的源码与状态。", enabled: true },
  cordis_runtime_inspect: { zh: "检查运行时", desc: "检查插件运行时的状态信息。", enabled: true }
};

const DEFAULT_COMMANDS = {
  plan: { zh: "计划", desc: "进入或退出计划模式（先规划后执行）。", enabled: true },
  compact: { zh: "压缩", desc: "手动压缩当前会话的上下文。", enabled: true },
  goal: { zh: "目标", desc: "管理当前会话的长期目标。", enabled: true },
  feedback: { zh: "反馈", desc: "提交消息反馈。", enabled: true },
  export: { zh: "导出", desc: "将会话日志导出为 ZIP 压缩包下载。", enabled: true },
  permission: { zh: "权限预设", desc: "切换权限预设（沙箱模式与审批策略）。", enabled: true }
};

const DEFAULT_PLUGINS = {
  agent: { zh: "Agent 基础", desc: "代理基础组件。", enabled: true },
  "agent-default-model": { zh: "默认模型", desc: "管理默认模型选择。", enabled: true },
  "agent-instructions": { zh: "Agent 指令", desc: "代理指令注入。", enabled: true },
  "agent-loop": { zh: "Agent 循环", desc: "代理的创建与驱动核心。", enabled: true },
  "agent-presets": { zh: "Agent 预设", desc: "代理预设的注册、挂载与管理。", enabled: true },
  "agent-tool-presentation": { zh: "工具呈现", desc: "工具调用方式的呈现模式。", enabled: true },
  "anonymous-user-id": { zh: "匿名用户标识", desc: "生成匿名用户 ID。", enabled: true },
  "api-gateway": { zh: "API 网关", desc: "统一的外部接口入口。", enabled: true },
  "api-remotes": { zh: "远程接口", desc: "前后端远程调用定义。", enabled: true },
  "app-boot": { zh: "应用启动", desc: "应用启动引导。", enabled: true },
  "atomic-write": { zh: "原子写入", desc: "文件原子写入。", enabled: true },
  attachment: { zh: "附件", desc: "图片等二进制附件。", enabled: true },
  "attachment-local": { zh: "本地附件", desc: "本地附件存储实现。", enabled: true },
  base: { zh: "基础核心", desc: "框架底层基础能力。", enabled: true },
  "bash-local": { zh: "本地终端", desc: "在本机执行终端命令。", enabled: true },
  "bash-sandbox": { zh: "终端沙箱", desc: "终端命令沙箱。", enabled: true },
  brand: { zh: "品牌", desc: "品牌标识与文案。", enabled: true },
  connection: { zh: "客户端连接", desc: "浏览器与后端的连接通道。", enabled: true },
  hmr: { zh: "客户端热更新", desc: "浏览器插件热重载。", enabled: true },
  locale: { zh: "界面语言", desc: "界面语言偏好与翻译字典。", enabled: true },
  modules: { zh: "客户端模块", desc: "Web 插件模块的扫描与加载。", enabled: true },
  runtime: { zh: "客户端运行时", desc: "浏览器端运行基础。", enabled: true },
  "schema-form": { zh: "表单渲染", desc: "设置表单的自动渲染。", enabled: true },
  "ui-agent-preset": { zh: "Agent 预设界面", desc: "Agent 预设选择界面。", enabled: true },
  "ui-attachment": { zh: "附件界面", desc: "附件上传与展示界面。", enabled: true },
  "ui-commands": { zh: "命令界面", desc: "斜杠命令菜单界面。", enabled: true },
  "ui-conversation": { zh: "对话界面", desc: "会话列表与聊天主界面。", enabled: true },
  "ui-cordis": { zh: "插件管理界面", desc: "动态插件运行卡片与面板。", enabled: true },
  "ui-deliverables": { zh: "成果物界面", desc: "会话成果展示。", enabled: true },
  "ui-directory-picker-browse": { zh: "目录选择界面", desc: "目录浏览选择器。", enabled: true },
  "ui-directory-picker-native": { zh: "原生目录选择", desc: "系统原生目录选择器。", enabled: true },
  "ui-goal": { zh: "目标界面", desc: "长期目标的展示界面。", enabled: true },
  "ui-input-trigger": { zh: "输入触发界面", desc: "输入框快捷触发与斜杠菜单。", enabled: true },
  "ui-jobs": { zh: "任务界面", desc: "后台任务展示界面。", enabled: true },
  "ui-layout": { zh: "界面布局", desc: "三栏布局与面板开关。", enabled: true },
  "ui-message-feedback": { zh: "消息反馈界面", desc: "消息点赞等反馈界面。", enabled: true },
  "ui-model-selection": { zh: "模型选择界面", desc: "模型选择器界面。", enabled: true },
  "ui-permission-presets": { zh: "权限预设界面", desc: "会话权限模式选择界面。", enabled: true },
  "ui-plan": { zh: "计划界面", desc: "计划模式的展示界面。", enabled: true },
  "ui-primitives": { zh: "界面基础组件", desc: "共享 UI 基础组件库。", enabled: true },
  "ui-settings": { zh: "设置界面", desc: "设置面板主体框架。", enabled: true },
  "ui-settings-general": { zh: "通用设置", desc: "设置面板「通用」页。", enabled: true },
  "ui-settings-models": { zh: "模型设置", desc: "设置面板「模型」页。", enabled: true },
  "ui-settings-plugin-inventory": { zh: "插件列表界面", desc: "设置面板「插件列表」页。", enabled: true },
  "ui-settings-plugins": { zh: "插件配置界面", desc: "设置面板「插件配置」页。", enabled: true },
  "ui-sidebar": { zh: "侧边栏界面", desc: "左侧工作区浏览栏。", enabled: true },
  "ui-skill": { zh: "技能界面", desc: "技能加载与展示界面。", enabled: true },
  "ui-slots": { zh: "插槽系统界面", desc: "UI 插槽注册系统。", enabled: true },
  "ui-subagent": { zh: "子代理界面", desc: "子代理列表与交互界面。", enabled: true },
  "ui-theme": { zh: "主题界面", desc: "主题选择与外观设置。", enabled: true },
  "ui-tool": { zh: "工具卡片界面", desc: "对话中工具调用卡片的渲染。", enabled: true },
  "ui-trajectory": { zh: "轨迹视图", desc: "对话轨迹视图。", enabled: true },
  "ui-user-questions": { zh: "提问界面", desc: "向用户提问的界面。", enabled: true },
  "ui-workflow-run": { zh: "工作流界面", desc: "工作流运行展示界面。", enabled: true },
  "ui-workspace": { zh: "工作区界面", desc: "工作区与目录浏览。", enabled: true },
  web: { zh: "网页客户端", desc: "浏览器端主程序。", enabled: true },
  "web-react": { zh: "React 运行时", desc: "浏览器端 React 基础。", enabled: true },
  cmdline: { zh: "命令行", desc: "命令行入口。", enabled: true },
  "code-runtime": { zh: "代码运行器", desc: "执行用户代码的运行环境。", enabled: true },
  "code-runtime-worker-thread": { zh: "代码运行线程", desc: "代码运行的工作线程实现。", enabled: true },
  "command-compact": { zh: "压缩命令", desc: "手动压缩会话的命令。", enabled: true },
  "command-feedback": { zh: "反馈命令", desc: "消息反馈命令。", enabled: true },
  "command-goal": { zh: "目标命令", desc: "长期目标管理命令。", enabled: true },
  commands: { zh: "命令系统", desc: "斜杠命令的注册与执行。", enabled: true },
  compaction: { zh: "会话压缩", desc: "长对话自动摘要压缩。", enabled: true },
  "compaction-basic": { zh: "基础压缩", desc: "基础摘要压缩实现。", enabled: true },
  "compaction-tool-result-pruner": { zh: "结果裁剪", desc: "工具结果超长裁剪。", enabled: true },
  "cordis-client-runner": { zh: "客户端插件运行器", desc: "浏览器端动态插件运行器。", enabled: true },
  "cordis-host-runner": { zh: "主机插件运行器", desc: "后端动态插件运行器。", enabled: true },
  credentials: { zh: "凭据", desc: "凭据统一接口。", enabled: true },
  "credentials-local": { zh: "本地凭据", desc: "本地凭据存储实现。", enabled: true },
  fs: { zh: "文件系统", desc: "文件读写的统一接口。", enabled: true },
  "fs-local": { zh: "本地文件系统", desc: "本机文件读写实现。", enabled: true },
  "fs-observation-policy": { zh: "文件观察策略", desc: "文件读写观察策略。", enabled: true },
  "fs-sandbox": { zh: "文件沙箱", desc: "文件操作沙箱。", enabled: true },
  goal: { zh: "目标系统", desc: "长期目标的后端管理。", enabled: true },
  "goal-round-driver": { zh: "目标轮次驱动", desc: "目标自动续跑驱动。", enabled: true },
  headless: { zh: "无头模式", desc: "无界面运行模式。", enabled: true },
  "home-paths": { zh: "目录定位", desc: "应用数据目录定位。", enabled: true },
  apiproxy: { zh: "API 代理", desc: "统一 API 响应代理。", enabled: true },
  "directory-picker": { zh: "目录选择", desc: "目录选择统一接口。", enabled: true },
  "directory-picker-auto": { zh: "自动目录选择", desc: "自动目录选择实现。", enabled: true },
  "directory-picker-browse": { zh: "浏览目录选择", desc: "浏览式目录选择实现。", enabled: true },
  "directory-picker-native": { zh: "原生目录选择", desc: "原生对话框目录选择。", enabled: true },
  "frontend-static": { zh: "前端静态资源", desc: "前端页面静态文件服务。", enabled: true },
  "plugin-inventory": { zh: "插件清单", desc: "插件装载状态的只读清单。", enabled: true },
  webserver: { zh: "Web 服务器", desc: "提供浏览器页面的 HTTP 服务。", enabled: true },
  invariants: { zh: "不变量检查", desc: "运行时不变量注册。", enabled: true },
  jobs: { zh: "后台任务", desc: "后台任务统一注册表。", enabled: true },
  "jobs-local": { zh: "本地任务", desc: "后台任务本地实现。", enabled: true },
  "launch-environment": { zh: "启动环境", desc: "启动环境信息。", enabled: true },
  llm: { zh: "大模型接入", desc: "模型提供商适配与调用。", enabled: true },
  "llm-deepseek": { zh: "DeepSeek 模型", desc: "DeepSeek 大模型适配器。", enabled: true },
  "llm-pi-ai": { zh: "PI AI 模型", desc: "PI AI 模型适配器。", enabled: true },
  "llm-retry": { zh: "模型重试", desc: "模型调用重试策略。", enabled: true },
  "mcp-client": { zh: "MCP 客户端", desc: "模型上下文协议客户端。", enabled: true },
  "message-feedback": { zh: "消息反馈", desc: "消息反馈存储。", enabled: true },
  "native-command": { zh: "原生命令", desc: "原生系统命令执行。", enabled: true },
  "output-retention": { zh: "输出保留", desc: "工具输出保留策略。", enabled: true },
  "permission-presets": { zh: "权限预设", desc: "会话权限模式预设。", enabled: true },
  persona: { zh: "人设系统", desc: "代理角色与行为指令。", enabled: true },
  "plan-mode": { zh: "计划模式", desc: "先规划后执行的工作模式。", enabled: true },
  "pwsh-local": { zh: "本地 PowerShell", desc: "本机 PowerShell 执行。", enabled: true },
  "pwsh-sandbox": { zh: "PowerShell 沙箱", desc: "PowerShell 命令沙箱。", enabled: true },
  "repeat-tool-reminder": { zh: "重复工具提醒", desc: "重复工具调用提醒。", enabled: true },
  sandbox: { zh: "沙箱", desc: "命令沙箱策略。", enabled: true },
  "sandbox-local": { zh: "本地沙箱", desc: "本机沙箱实现。", enabled: true },
  "sandbox-policy": { zh: "沙箱策略", desc: "沙箱模式解析。", enabled: true },
  "sandbox-windows-acl": { zh: "Windows 沙箱", desc: "Windows 文件沙箱实现。", enabled: true },
  schedule: { zh: "定时调度", desc: "定时任务调度。", enabled: true },
  scope: { zh: "作用域", desc: "会话作用域管理。", enabled: true },
  session: { zh: "会话", desc: "会话创建与内存管理。", enabled: true },
  "session-checkpoint-policy": { zh: "检查点策略", desc: "会话检查点策略。", enabled: true },
  "session-log-export": { zh: "会话导出", desc: "会话日志导出。", enabled: true },
  "session-persistence": { zh: "会话存储", desc: "会话日志的持久化。", enabled: true },
  "session-persistence-jsonl": { zh: "JSONL 会话存储", desc: "JSONL 格式会话存储实现。", enabled: true },
  "session-projection": { zh: "会话投影", desc: "会话状态投影。", enabled: true },
  "session-projection-cache": { zh: "投影缓存", desc: "会话投影缓存。", enabled: true },
  "session-query": { zh: "会话查询", desc: "历史会话检索。", enabled: true },
  "session-query-sqlite": { zh: "SQLite 会话查询", desc: "SQLite 会话检索实现。", enabled: true },
  "session-reference": { zh: "会话引用", desc: "跨会话引用解析。", enabled: true },
  "session-stats": { zh: "会话统计", desc: "会话用量统计。", enabled: true },
  "session-telemetry": { zh: "会话遥测", desc: "会话遥测数据。", enabled: true },
  "session-telemetry-otel": { zh: "OTel 遥测", desc: "OpenTelemetry 遥测实现。", enabled: true },
  "session-title": { zh: "会话标题", desc: "会话标题生成与维护。", enabled: true },
  "session-title-first-prompt-llm": { zh: "首问标题", desc: "首个提问生成标题。", enabled: true },
  "session-title-llm": { zh: "LLM 标题", desc: "大模型生成会话标题。", enabled: true },
  settings: { zh: "设置系统", desc: "设置文档与命名空间。", enabled: true },
  "settings-file": { zh: "设置文件", desc: "设置文件存储实现。", enabled: true },
  shell: { zh: "终端", desc: "命令执行统一接口。", enabled: true },
  "shell-env": { zh: "终端环境", desc: "终端环境变量注入。", enabled: true },
  skill: { zh: "技能系统", desc: "技能注册与目录。", enabled: true },
  "skill-badge": { zh: "技能徽章", desc: "技能徽章界面。", enabled: true },
  "skill-filesystem": { zh: "技能文件", desc: "技能文件加载。", enabled: true },
  spill: { zh: "溢出存储", desc: "大块文本的临时落盘。", enabled: true },
  "spill-local": { zh: "本地溢出存储", desc: "本地溢出存储实现。", enabled: true },
  "spill-policy": { zh: "溢出策略", desc: "溢出存储策略。", enabled: true },
  storage: { zh: "存储", desc: "存储后端注册中枢。", enabled: true },
  "storage-domain": { zh: "存储域", desc: "存储域管理。", enabled: true },
  "storage-json": { zh: "JSON 存储", desc: "JSON 存储实现。", enabled: true },
  subagent: { zh: "子代理", desc: "子代理启动与派发。", enabled: true },
  "subagent-fork-in-process": { zh: "进程内子代理", desc: "进程内子代理实现。", enabled: true },
  "subagent-in-process-driver": { zh: "进程内驱动", desc: "进程内子代理驱动。", enabled: true },
  "subagent-spawn-in-process": { zh: "进程内生成", desc: "进程内子代理生成。", enabled: true },
  subprocess: { zh: "子进程", desc: "子进程管理。", enabled: true },
  "subprocess-local": { zh: "本地子进程", desc: "本地子进程实现。", enabled: true },
  "system-prompt": { zh: "系统提示词", desc: "组装每步模型提示词。", enabled: true },
  terminal: { zh: "终端", desc: "交互式终端会话。", enabled: true },
  "terminal-bash": { zh: "终端 Bash", desc: "Bash 终端实现。", enabled: true },
  "time-context": { zh: "时间上下文", desc: "时间信息注入。", enabled: true },
  timeout: { zh: "超时策略", desc: "工具调用超时控制。", enabled: true },
  "tmux-context": { zh: "Tmux 上下文", desc: "Tmux 上下文信息。", enabled: true },
  "token-meter": { zh: "令牌计量", desc: "token 用量估算。", enabled: true },
  "tool-ask-user": { zh: "提问工具", desc: "向用户提问的工具。", enabled: true },
  "tool-bash": { zh: "终端工具", desc: "终端命令工具。", enabled: true },
  "tool-bash-persistent": { zh: "持久终端工具", desc: "持久化终端会话工具。", enabled: true },
  "tool-call-timeout-policy": { zh: "调用超时策略", desc: "工具调用超时策略。", enabled: true },
  "tool-cordis": { zh: "插件工具", desc: "动态插件管理工具。", enabled: true },
  "tool-fs": { zh: "文件工具", desc: "文件读写编辑等工具。", enabled: true },
  "tool-fs-search": { zh: "搜索工具", desc: "文件内容搜索工具。", enabled: true },
  "tool-goal": { zh: "目标工具", desc: "长期目标管理工具。", enabled: true },
  "tool-jobs": { zh: "任务工具", desc: "后台任务管理工具。", enabled: true },
  "tool-pwsh": { zh: "PowerShell 工具", desc: "PowerShell 命令工具。", enabled: true },
  "tool-ralph": { zh: "拉尔夫工具", desc: "拉尔夫循环工具。", enabled: true },
  tools: { zh: "工具系统", desc: "工具注册与执行管道。", enabled: true },
  "tool-skill": { zh: "技能工具", desc: "加载技能的工具。", enabled: true },
  "tool-str-replace-editor": { zh: "替换编辑工具", desc: "字符串替换编辑工具。", enabled: true },
  "tool-subagent": { zh: "子代理工具", desc: "委托子代理的工具。", enabled: true },
  "tool-subagent-control": { zh: "子代理控制工具", desc: "中断子代理等控制工具。", enabled: true },
  "tool-subagent-report": { zh: "子代理报告工具", desc: "子代理报告工具。", enabled: true },
  "tool-todo": { zh: "任务清单工具", desc: "任务清单工具。", enabled: true },
  "tool-web": { zh: "网络工具", desc: "联网搜索抓取工具。", enabled: true },
  "tool-workflow": { zh: "工作流工具", desc: "工作流编排工具。", enabled: true },
  "typert-loader": { zh: "类型加载器", desc: "接口类型的动态加载。", enabled: true },
  "typert-protocol": { zh: "类型协议", desc: "远程调用协议定义。", enabled: true },
  "typert-registry": { zh: "类型注册表", desc: "接口类型的注册与解析。", enabled: true },
  "user-approval": { zh: "审批", desc: "操作审批流程。", enabled: true },
  "user-questions": { zh: "用户提问", desc: "向用户提问的服务。", enabled: true },
  "web-app": { zh: "Web 应用", desc: "Web 应用组装。", enabled: true },
  "web-frontend": { zh: "Web 前端", desc: "前端资源构建与提供。", enabled: true },
  "web-search-deepseek": { zh: "DeepSeek 搜索", desc: "DeepSeek 网页搜索提供方。", enabled: true },
  workflow: { zh: "工作流", desc: "多代理工作流引擎。", enabled: true },
  "workflow-worker-thread": { zh: "工作流线程", desc: "工作流运行线程实现。", enabled: true },
  workspace: { zh: "工作区", desc: "工作区注册与目录。", enabled: true },
  cordis: { zh: "Cordis 框架", desc: "插件框架核心。", enabled: true },
  group: { zh: "插件分组", desc: "插件分组管理。", enabled: true },
  include: { zh: "插件包含", desc: "插件配置文件包含。", enabled: true },
  loader: { zh: "插件加载器", desc: "插件加载与生命周期。", enabled: true },
  timer: { zh: "计时器", desc: "定时器服务。", enabled: true },
  dsh: { zh: "DSH 主包", desc: "DeepSeek Harness 主包。", enabled: true }
};

// ================= 默认 Agent 预设汉化字典（settings.yaml 的 gui-hanhua.presets 段） =================
const DEFAULT_PRESETS = {
  "anchored-standard": { zh: "锚定标准模式（实验）", desc: "以极简预设的真实工具对启动（持久 bash + str_replace_editor），首个持久工具调用或回复后解锁完整标准能力。", enabled: true },
  "zero-anchored-standard": { zh: "零锚定标准模式（实验）", desc: "注入一轮零工具锚定轮（固定用户消息），从下一轮起解锁完整标准工具。", enabled: true },
  "router-standard": { zh: "路由标准模式（实验）", desc: "按任务类型路由——修复走计划（spec），构建走执行（doer）；首个工具调用后解锁完整标准工具。", enabled: true },
  "v4-flash-godmode-opencode-go": { zh: "Flash 路由（opencode-go）", desc: "Flash 专属路由：按任务类型（构建/修复）内部路由，neutral 人设 + 分类引导 + 回顾锚 + 反跑题锚。", enabled: true },
  "warmupbetter": { zh: "预热增强", desc: "预热轮要求模型尽可能长时间预热思维链，并在正式提示词到达前列出自提醒。", enabled: true },
  "warmupbetter-replay": { zh: "预热增强·回放", desc: "第一轮的思维链与回复回放已记录的预热输出，下一轮以完整标准能力运行。", enabled: true },
  "whoami-standard": { zh: "Whoami 标准（实验）", desc: "在空工具面上播种一轮固定的「你是谁」自我介绍，用户首条真实消息后解锁常驻完整能力。", enabled: true },
  "minimal-gitbash": { zh: "极简模式（Git Bash）", desc: "极简模式的 Windows 变体：bash 映射到 Git for Windows 的 bash（MSYS）。", enabled: true },
  "minimal-win": { zh: "极简模式（Windows）", desc: "官方极简模式的 Windows 版：bash 替换为 PowerShell，pwsh + str_replace_editor 双工具。", enabled: true }
};

// ================= schemastery 懒加载（零运行时依赖） =================
// 插件不声明 schemastery 依赖：pnpm 的隔离布局下裸 import 可能解析失败，
// 而模块加载期抛错会让整个 dsh 启动失败。这里按候选根目录逐个尝试，
// 只接受带 .volatile() 的构建器（DSH 0.1.7+ 只投影 volatile 字段）。
const SCHEMA_SPECS = ["@deepseek-ai/schemastery", "schemastery"];

function schemaRoots() {
  const roots = [];
  const push = (dir) => { try { if (dir && roots.indexOf(dir) < 0) roots.push(dir); } catch (e) { /* 忽略 */ } };
  push(__pluginDir);
  push(join(__pluginDir, ".."));
  push(join(__pluginDir, "..", ".."));
  push(join(__pluginDir, "..", "..", ".."));
  try { if (process.env.DSH_HOME) push(join(process.env.DSH_HOME, "profiles")); } catch (e) { /* 忽略 */ }
  try { push(join(os.homedir(), ".dsh", "profiles")); } catch (e) { /* 忽略 */ }
  try { push(process.cwd()); } catch (e) { /* 忽略 */ }
  try {
    const req = createRequire(import.meta.url);
    const settingsEntry = req.resolve("@deepseek-ai/dsh-settings");
    push(dirname(dirname(dirname(settingsEntry))));
  } catch (e) { /* 忽略 */ }
  try {
    const req = createRequire(import.meta.url);
    if (req.main && req.main.filename) push(dirname(req.main.filename));
  } catch (e) { /* 忽略 */ }
  return roots;
}

function asBuilder(mod) {
  const candidates = [mod, mod && mod.default, mod && mod.z, mod && mod.default && mod.default.default];
  for (const candidate of candidates) {
    if (candidate && typeof candidate.object === "function" && typeof candidate.string === "function") return candidate;
  }
  return null;
}

function loadSchemastery() {
  const req = createRequire(import.meta.url);
  for (const root of schemaRoots()) {
    for (const spec of SCHEMA_SPECS) {
      try {
        const resolved = req.resolve(spec, { paths: [root] });
        const z = asBuilder(req(resolved));
        if (z && typeof z.object({}).volatile === "function") return z;
      } catch (e) { /* 继续尝试 */ }
    }
  }
  return null;
}

const FLAG_DEFAULTS = {
  master: true,
  persist: true,
  toolCards: true,
  pluginList: true,
  commandMenu: true,
  agentPreset: true
};

function buildConfigSchema() {
  try {
    const z = loadSchemastery();
    if (!z) return undefined;
    const entry = z.object({
      zh: z.string().default(""),
      desc: z.string().default(""),
      enabled: z.boolean().default(true)
    });
    const root = z.object({
      flags: z.object({
        master: z.boolean().default(true),
        persist: z.boolean().default(true),
        toolCards: z.boolean().default(true),
        pluginList: z.boolean().default(true),
        commandMenu: z.boolean().default(true),
        agentPreset: z.boolean().default(true)
      }).default({}),
      tools: z.dict(entry).default({}),
      plugins: z.dict(entry).default({}),
      commands: z.dict(entry).default({}),
      presets: z.dict(entry).default({}),
      updateCheck: z.object({
        status: z.string().default(""),
        remoteVersion: z.string().default(""),
        localVersion: z.string().default(""),
        checkedAt: z.number().default(0),
        message: z.string().default(""),
        trigger: z.number().default(0),
        confirmAt: z.number().default(0),
        confirmVersion: z.string().default("")
      }).default({})
    });
    return root.volatile();
  } catch (error) {
    console.warn("[gui-hanhua] Config schema 构建失败（本插件将没有原生设置表单，其余功能不受影响）: " + String(error && error.message ? error.message : error));
    return undefined;
  }
}

/**
 * DSH 0.1.7+ 读取的插件配置 schema。
 * 只含 volatile 字段，DSH 会据此给本条目渲染设置页。
 */
export const Config = buildConfigSchema();

// ================= 配置读写（跨内核版本） =================

/** 读取当前配置文档。优先 cordis 传入的 config，再查 describe()，最后回退旧内核 get()。 */
function readDoc(ctx, config) {
  // 顺序很重要：describe() 给的是「编制层 + 用户层」合并后的真实值；
  // cordis 传进来的 config 可能只是 schema 默认值（不含用户写入），
  // 先看它会导致每次启动都误判"字典为空"而重写一遍 profile 补丁。
  try {
    const forms = ctx.get("settings");
    if (forms && typeof forms.describe === "function") {
      const rows = forms.describe();
      if (Array.isArray(rows)) {
        const row = rows.find((item) => item && item.ns === SETTINGS_ENTRY);
        if (row && row.value && typeof row.value === "object") return row.value;
      }
    }
    if (forms && typeof forms.get === "function") {
      const legacy = forms.get(SETTINGS_ENTRY);
      if (legacy && typeof legacy === "object") return legacy;
    }
  } catch (e) { /* 忽略 */ }
  if (config && typeof config === "object") return config;
  return {};
}

/** 写入配置文档（0.1.7+ 写 profile 补丁的用户层，旧内核写 settings.yaml）。 */
function writeDoc(ctx, patch) {
  try {
    const forms = ctx.get("settings");
    if (!forms || typeof forms.update !== "function") {
      console.warn("[gui-hanhua] settings 服务不可写（keys=" + String(forms ? Object.keys(forms).slice(0, 12).join(",") : "null") + "）");
      return Promise.resolve();
    }
    const fields = Object.keys(patch || {}).join(",");
    return Promise.resolve(forms.update(SETTINGS_ENTRY, patch)).then(
      (value) => { console.log("[gui-hanhua] 配置已写入: " + fields); return value; },
      (error) => { console.warn("[gui-hanhua] 配置写入被拒绝(" + fields + "): " + String(error && error.message ? error.message : error)); }
    );
  } catch (error) {
    console.warn("[gui-hanhua] 写入配置失败: " + String(error && error.message ? error.message : error));
  }
  return Promise.resolve();
}

/** 归一化文档：任何字段缺失都用内置默认补齐。 */
function normalizeDoc(doc, useDefaults) {
  const source = doc && typeof doc === "object" ? doc : {};
  const pick = (value, fallback) => (value && typeof value === "object" && !Array.isArray(value) ? value : (useDefaults ? fallback : {}));
  const flags = Object.assign({}, useDefaults ? FLAG_DEFAULTS : {}, source.flags && typeof source.flags === "object" ? source.flags : {});
  return {
    flags,
    tools: pick(source.tools, DEFAULT_TOOLS),
    plugins: pick(source.plugins, DEFAULT_PLUGINS),
    commands: pick(source.commands, DEFAULT_COMMANDS),
    presets: pick(source.presets, DEFAULT_PRESETS),
    updateCheck: source.updateCheck && typeof source.updateCheck === "object" ? source.updateCheck : {}
  };
}

// ================= 命令面板字典通道 =================

/** 命令字典文件：放在 DSH_HOME 的 cache 下（跨进程可读，且不写插件安装目录）。 */
function commandDictPath() {
  const bases = [];
  try { if (process.env.DSH_HOME) bases.push(join(process.env.DSH_HOME, "cache")); } catch (e) { /* 忽略 */ }
  try { bases.push(join(os.homedir(), ".dsh", "cache")); } catch (e) { /* 忽略 */ }
  try { bases.push(os.tmpdir()); } catch (e) { /* 忽略 */ }
  for (const base of bases) {
    try {
      mkdirSync(base, { recursive: true });
      return join(base, "gui-hanhua-command-dict.json");
    } catch (e) { /* 换下一个 */ }
  }
  return "";
}

function buildCommandDict(commands) {
  const dict = {};
  if (commands && typeof commands === "object" && !Array.isArray(commands)) {
    for (const key of Object.keys(commands)) {
      const item = commands[key];
      if (item && typeof item === "object" && item.enabled !== false) {
        dict[key] = {
          desc: typeof item.desc === "string" ? item.desc : "",
          hint: typeof item.hint === "string" ? item.hint : "",
          zh: typeof item.zh === "string" ? item.zh : "",
          enabled: true
        };
      }
    }
  }
  return dict;
}

// ================= 版本检查与自动更新 =================
const UPDATE_API = "https://api.github.com/repos/XIZRSAMS/dsh-gui-hanhua/contents/";
const UPDATE_REF = "main";
const UPDATE_FILES = ["client.js", "index.js", "package.json", "vendor/dsh-commands-hanhua.js", "cordis.patch.yml"];
const PROFILES_ROOT = join(__pluginDir, "..", "..", "..");
const PROFILE_TARGETS = ["web-desktop", "web"].map((profile) => join(PROFILES_ROOT, profile, "node_modules", "dsh-gui-hanhua"));

function readLocalVersion() {
  try {
    const pkg = JSON.parse(readFileSync(join(__pluginDir, "package.json"), "utf8"));
    return typeof pkg.version === "string" && pkg.version ? pkg.version : "0.0.0";
  } catch (e) { return "0.0.0"; }
}

function compareVersions(a, b) {
  const parse = (value) => String(value || "0").split(/[.-]/).map((piece) => {
    const num = Number(piece);
    return Number.isFinite(num) ? num : 0;
  });
  const left = parse(a);
  const right = parse(b);
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    const x = left[i] || 0;
    const y = right[i] || 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

// 走 GitHub Contents API：raw.githubusercontent.com 在部分网络环境会被重置，
// api.github.com 通常可达；返回内容是 base64，解码后即原始文本。
async function downloadRaw(path) {
  const url = UPDATE_API + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + UPDATE_REF;
  const response = await fetch(url, {
    headers: {
      "Accept": "application/vnd.github+json",
      "User-Agent": "dsh-gui-hanhua-updater"
    }
  });
  if (!response.ok) throw new Error("下载 " + path + " 失败: HTTP " + response.status);
  const payload = await response.json();
  if (!payload || typeof payload.content !== "string") throw new Error("内容格式异常: " + path);
  const text = Buffer.from(payload.content, "base64").toString("utf8");
  if (!text || text.length < 100) throw new Error("下载内容为空: " + path);
  return text;
}

async function checkForUpdate(ctx) {
  let status = "check-failed";
  let message = "";
  let remote = "";
  const local = readLocalVersion();
  try {
    const text = await downloadRaw("package.json");
    const pkg = JSON.parse(text);
    remote = typeof pkg.version === "string" ? pkg.version : "0.0.0";
    const cmp = compareVersions(local, remote);
    status = cmp < 0 ? "update-available" : cmp > 0 ? "ahead" : "current";
    message = cmp < 0 ? "发现新版本" : cmp > 0 ? "本地版本领先于仓库" : "已是最新版本";
  } catch (error) {
    message = String(error && error.message ? error.message : error);
  }
  await writeDoc(ctx, {
    updateCheck: { status, remoteVersion: remote, localVersion: local, checkedAt: Date.now(), message }
  });
}

async function performUpdate(ctx, targetVersion) {
  try {
    await writeDoc(ctx, {
      updateCheck: { status: "updating", remoteVersion: String(targetVersion || ""), localVersion: readLocalVersion(), checkedAt: Date.now(), message: "正在下载并应用更新…" }
    });
    const downloads = {};
    for (const file of UPDATE_FILES) downloads[file] = await downloadRaw(file);
    const pkg = JSON.parse(downloads["package.json"]);
    if (!pkg.version) throw new Error("远程 package.json 缺少 version 字段");
    if (downloads["client.js"].length < 1000 || downloads["index.js"].length < 1000) throw new Error("核心文件下载不完整");
    let covered = 0;
    for (const base of PROFILE_TARGETS) {
      if (!existsSync(base)) continue;
      for (const file of UPDATE_FILES) {
        const full = join(base, file);
        try { if (existsSync(full)) writeFileSync(full + ".bak", readFileSync(full)); } catch (e) { /* 备份失败不阻断 */ }
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, downloads[file], "utf8");
      }
      covered += 1;
    }
    if (covered === 0) throw new Error("未找到可更新的部署目录（web-desktop / web 均不存在）");
    await writeDoc(ctx, {
      updateCheck: { status: "updated", remoteVersion: pkg.version, localVersion: pkg.version, checkedAt: Date.now(), message: "更新完成（v" + pkg.version + "），请重启应用生效" }
    });
  } catch (error) {
    await writeDoc(ctx, {
      updateCheck: { status: "update-failed", checkedAt: Date.now(), message: "更新失败：" + String(error && error.message ? error.message : error) }
    });
  }
}

// ================= 插件入口 =================

function logWarn(ctx, message) {
  try { if (ctx.logger && typeof ctx.logger.warn === "function") ctx.logger.warn(message); } catch (e) { /* 忽略 */ }
}

export function apply(ctx, config) {
  const dictFile = commandDictPath();
  let lastTrigger = 0;
  let lastConfirmAt = 0;

  const refreshCommandDict = function () {
    try {
      const doc = normalizeDoc(readDoc(ctx, config), false);
      const commandMenuOn = doc.flags.commandMenu !== false && doc.flags.master !== false;
      const dict = commandMenuOn ? buildCommandDict(doc.commands) : {};
      globalThis.__guiHanhuaCommandDict = dict;
      if (dictFile) {
        globalThis.__guiHanhuaDictFile = dictFile;
        if (typeof globalThis.__guiHanhuaReadDict !== "function") {
          globalThis.__guiHanhuaReadDict = function (file) {
            try {
              const stat = readFileSync;
              const raw = stat(file, "utf8");
              return JSON.parse(raw);
            } catch (e) { return undefined; }
          };
        }
        try { writeFileSync(dictFile, JSON.stringify(dict), "utf8"); } catch (e) { /* 忽略 */ }
      }
    } catch (error) {
      logWarn(ctx, "[gui-hanhua] 刷新命令字典失败: " + String(error && error.message ? error.message : error));
    }
  };

  const handleUpdateCheck = function () {
    try {
      const doc = normalizeDoc(readDoc(ctx, config), false);
      const check = doc.updateCheck;
      if (typeof check.trigger === "number" && check.trigger > 0 && check.trigger !== lastTrigger) {
        lastTrigger = check.trigger;
        checkForUpdate(ctx);
      }
      if (typeof check.confirmAt === "number" && check.confirmAt > 0 && check.confirmAt !== lastConfirmAt) {
        lastConfirmAt = check.confirmAt;
        if (typeof check.confirmVersion === "string" && check.confirmVersion) performUpdate(ctx, check.confirmVersion);
      }
    } catch (error) {
      logWarn(ctx, "[gui-hanhua] 更新检查处理失败: " + String(error && error.message ? error.message : error));
    }
  };

  // 1) 命令面板双语：内存级 patch commands 服务（服务晚于插件挂载时必须走 ctx.inject）
  try {
    ctx.inject(["commands"], () => {
      try { ensureCommandsHanhuaPatched(ctx, ctx.logger); } catch (error) {
        logWarn(ctx, "[gui-hanhua] commands 双语化失败: " + String(error && error.message ? error.message : error));
      }
    });
  } catch (error) {
    logWarn(ctx, "[gui-hanhua] commands 注入调度失败: " + String(error && error.message ? error.message : error));
  }

  // 2) settings 服务可能晚于本插件挂载（实测 0.2.0-rc.2 首次 effect 时 ctx.get("settings")
  //    返回 null）→ 用 ctx.inject 等到它就绪后再读文档、写默认字典、订阅变化。
  const bootstrap = function () {
    refreshCommandDict();

    // 配置文档变化 → 刷新命令字典与更新意图
    try {
      const off = ctx.on("settings/document-updated", function (ns) {
        if (ns === SETTINGS_ENTRY || ns === undefined || ns === null) {
          refreshCommandDict();
          handleUpdateCheck();
        }
      });
      if (typeof off === "function") ctx.effect(function () { return off; }, "gui-hanhua: settings subscription");
    } catch (error) {
      logWarn(ctx, "[gui-hanhua] 配置订阅失败（将只在启动时同步一次）: " + String(error && error.message ? error.message : error));
    }

    // 首次启动写入默认字典（仅在字典为空时写，避免每次启动都改 profile 补丁）
    Promise.resolve()
      .then(function () {
        const doc = normalizeDoc(readDoc(ctx, config), false);
        const toolsEmpty = !doc.tools || Object.keys(doc.tools).length === 0;
        const pluginsEmpty = !doc.plugins || Object.keys(doc.plugins).length === 0;
        const commandsEmpty = !doc.commands || Object.keys(doc.commands).length === 0;
        if (!toolsEmpty && !pluginsEmpty && !commandsEmpty) return null;
        return writeDoc(ctx, {
          flags: Object.assign({}, FLAG_DEFAULTS, doc.flags || {}),
          tools: toolsEmpty ? DEFAULT_TOOLS : doc.tools,
          plugins: pluginsEmpty ? DEFAULT_PLUGINS : doc.plugins,
          commands: commandsEmpty ? DEFAULT_COMMANDS : doc.commands,
          presets: doc.presets && Object.keys(doc.presets).length > 0 ? doc.presets : DEFAULT_PRESETS
        });
      })
      .then(function () { refreshCommandDict(); })
      .catch(function (error) {
        logWarn(ctx, "[gui-hanhua] 初始化默认配置失败: " + String(error && error.message ? error.message : error));
      });
  };

  try {
    ctx.inject(["settings"], function () { bootstrap(); });
  } catch (error) {
    // 没有注入机制的老内核：直接执行（settings 由 readDoc/writeDoc 自身兜底）
    logWarn(ctx, "[gui-hanhua] settings 注入调度失败，直接初始化: " + String(error && error.message ? error.message : error));
    bootstrap();
  }

  // 4) 启动 6 秒后自动检查一次版本（失败只告警）
  try {
    ctx.effect(function () {
      return ctx.timeout(function () { checkForUpdate(ctx); }, 6000);
    }, "gui-hanhua: 启动版本检查");
  } catch (error) {
    logWarn(ctx, "[gui-hanhua] 启动版本检查调度失败: " + String(error && error.message ? error.message : error));
  }
}
