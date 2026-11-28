/**
 * dsh-commands 命令面板双语化钩子（内存级 patch，绝不修改 dsh 安装文件）。
 *
 * 双语策略：命令名保持英文（执行路径零风险），描述/参数提示汉化为中文。
 *
 * 为什么不再改文件：
 *   旧实现往 dsh-commands/lib/index.js 里注入代码。pnpm 用硬链接落盘，
 *   写 node_modules 会连带改掉 store 里的同一 inode，影响其它 profile；
 *   内核升级也会覆盖。这里改为给 host 进程里的 commands 服务实例包一层
 *   只读 list()：remote 通道按方法名调用，所以实例方法替换即可生效。
 *
 * 安全设计：
 *  - 只读包装：字典缺失/为空/任何异常都原样返回内核结果；
 *  - 幂等：服务实例上打标记，重复加载不会叠加包装；
 *  - 命令服务晚于插件挂载时由 ctx.inject(["commands"]) 调度；
 *  - 失败只告警，绝不抛给框架。
 */

const MARK = "__guiHanhuaCommandPatched";

/** 取字典：同上下文用 globalThis 对象，跨上下文用注入的读取函数 + JSON 文件。 */
function readDict() {
  try {
    const inMemory = globalThis.__guiHanhuaCommandDict;
    if (inMemory && typeof inMemory === "object" && Object.keys(inMemory).length > 0) return inMemory;
  } catch (e) { /* 忽略 */ }
  try {
    const read = globalThis.__guiHanhuaReadDict;
    const file = globalThis.__guiHanhuaDictFile;
    if (typeof read === "function" && typeof file === "string") {
      const dict = read(file);
      if (dict && typeof dict === "object") return dict;
    }
  } catch (e) { /* 忽略 */ }
  return null;
}

/** 复刻 descriptor 的不可变形状，只替换 description / input.hint。 */
function localize(command, entry) {
  if (!entry || entry.enabled === false) return command;
  const description = typeof entry.desc === "string" && entry.desc ? entry.desc : command.description;
  const hint = typeof entry.hint === "string" && entry.hint ? entry.hint : undefined;
  const input = command.input === undefined
    ? undefined
    : Object.freeze(Object.assign({}, command.input, hint ? { hint } : {}));
  if (description === command.description && input === command.input) return command;
  const next = { name: command.name, description };
  if (input !== undefined) next.input = input;
  return Object.freeze(next);
}

/**
 * 幂等包装 commands 服务的 list()。
 * @param {import("cordis").Context} ctx
 * @param {{info?: Function, warn?: Function}} logger
 * @returns {boolean} 是否已生效（或此前已生效）
 */
export function ensureCommandsHanhuaPatched(ctx, logger) {
  try {
    let service = null;
    try { service = typeof ctx.get === "function" ? ctx.get("commands") : ctx.commands; } catch (e) { service = null; }
    if (!service || typeof service.list !== "function") {
      logger?.warn?.("[gui-hanhua] commands 服务不可用，命令面板双语化跳过（不影响其他汉化）");
      return false;
    }
    if (service[MARK]) return true;
    const original = service.list.bind(service);
    service.list = function (agent) {
      const rows = original(agent);
      try {
        const dict = readDict();
        if (!dict) return rows;
        return Object.freeze(rows.map(function (command) {
          if (!command || typeof command !== "object") return command;
          const entry = dict[command.name];
          if (!entry) return command;
          return localize(command, entry);
        }));
      } catch (e) {
        return rows;
      }
    };
    service[MARK] = true;
    logger?.info?.("[gui-hanhua] 命令面板双语化已挂载（内存 patch，不改内核文件）");
    return true;
  } catch (error) {
    logger?.warn?.("[gui-hanhua] commands 包装失败: " + String(error && error.message ? error.message : error));
    return false;
  }
}
