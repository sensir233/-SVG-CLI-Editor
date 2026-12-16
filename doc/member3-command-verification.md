# 成员 3 命令插件交接

本次基于 `feat/m2-cli-plugins` 的 `803d5aa`。团队提交 `c4e9d89` 已实现两个插件，并在代码装配和配置装配中完成注册。本次补齐成员 3 的边界行为与验收，插件入口和清单沿用团队仓库的布局。

## 命令与扩展点

| 命令 | 运行入口 | `contributes.commands` | 用法 |
| --- | --- | --- | --- |
| `stats` | [StatsCommand](../src/plugins/stats/StatsCommand.ts) | `["stats"]` | `stats` |
| `dir` | [DirCommand](../src/plugins/dir/DirCommand.ts) | `["dir"]` | `dir` |

两条命令通过 `PluginContext.register("commands", command)` 注册为 `readOnly`。启用时，`help` 读取命令名、用法和说明。各插件可单独启用或禁用，禁用后执行该命令会返回 `error: unknown command: <name>`。

`stats` 从画布的直接子节点开始，用显式栈按当前兄弟顺序作深度优先遍历。容器通过公开的 `isContainer` 判断，叶子按 `kind` 首次出现顺序统计。`box` 的子节点和普通分组中的子节点按同样的规则计数。

`dir` 是适配器模式的客户端。[`DirectoryAccess`](../src/plugins/dir/DirectoryAccess.ts) 是目标接口，[`NodeDirectoryAccess`](../src/plugins/dir/NodeDirectoryAccess.ts) 适配 `process.cwd()`、`fs.readdirSync` 与 `Dirent`。测试替身实现同一个接口。目录优先，各组按 JavaScript 字符串顺序升序排列，包含点开头的隐藏项。符号链接按团队约定显示为 `[FILE]`，只列链接本身。标记后使用两个空格，文件名中的 CR、LF 显示为 `\r`、`\n`。读取失败时输出目标路径，工作目录无法解析时以 `.` 标识目标。

## 验证记录

在 Windows、Node.js `24.24.0` 下执行：

```sh
npm ci
npm test
npm run build
node node_modules/typescript/bin/tsc -p tsconfig.json
node scripts/verify-cli.mjs
node scripts/verify-cli.mjs --compiled
```

- 全量 188 项测试通过，其中 [`stats`](../tests/plugins/stats.test.ts) 3 项、[`dir`](../tests/plugins/dir.test.ts) 5 项。构建和 TypeScript 类型检查通过。
- `stats` 的回归测试验证重新排序、撤销和重做后的首次出现顺序，以及深度为 12,000 的有效容器树。旧递归实现在该深度触发 `Maximum call stack size exceeded`。
- `dir` 使用真实临时目录验证文件、隐藏项和目录连接点。测试在读入已保存 SVG 并产生未保存编辑后，验证成功和失败均保留文档、加载路径、保存点及 undo/redo。读取失败后在同一 CLI 会话继续执行 `tree` 和 `dir`。
- 使用编译后入口验证代码装配、配置只启用 `stats`、配置只启用 `dir`、无插件四种状态的命令分派和 `help`。启用时多余参数返回相应的 `usage` 错误。
- 四份会话在源码入口与编译入口均通过 A/B 字节比较。基础两份还与 `final` 对照。[命令会话](transcript/cli-2-commands.txt) 使用固定目录，覆盖初始化前 `dir`、`read/save` 前后 `dir` 和实际 `box` 的统计，stdout 的 SHA-256 前 12 位为 `deae8fa6500f`。[预期输出](transcript/expected/cli-2-commands.json)

## AI 协作记录

对照命令接口和团队提交后，沿用已注册的两个插件，将前期原型的边界用例补到仓库测试中。先复现递归溢出，再替换遍历实现并重跑。核对符号链接输出时沿用团队文档中的 `[FILE]` 约定，并用 Windows 目录连接点验证。
