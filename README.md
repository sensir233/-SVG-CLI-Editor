# SVG CLI Editor

高级软件课程作业。本分支是 **Lab1 Phase 2：插件实践与插件式重构**，包含三部分：

| 部分 | 内容 | 位置 |
|---|---|---|
| 第一部分 | VSCode 扩展：Explorer 中给 `.svg` 加 `[]` 标记，在原生 Outline 中展示 SVG 元素层级并可点击定位 | [vscode-svg/](vscode-svg/) |
| 第二部分 | CLI 插件式重构：四个扩展点、`stats`/`dir` 命令插件、`box` 图形插件、树标签插件，同一插件可用代码或配置两种方式装入 | [src/](src/) |
| 第三部分 | dsh 插件 `dsh-svg-validate`：让模型在会话中调用 `svg_validate` 校验 SVG | [dsh-plugin/](dsh-plugin/) |

**完整的架构文档见 [doc/README.md](doc/README.md)**：扩展点清单、两种装配方式与配置格式、重构前后的模块依赖图（PlantUML）、ADR、`dir` 的适配器说明、第一部分 A.3 的说明与演示，以及过程节点对应的提交。

版本：tag `final` 是 Phase 1 基线；Phase 2 在 `p2` 分支集成，交付版本为 tag `p2`。

## 运行 CLI

需要 Node.js 20 或更高版本。

```bash
npm ci
npm run build
node dist/main.js                                      # 方式 A：代码装配
node dist/main.js --config dist/plugins.config.json    # 方式 B：配置装配
node dist/main.js --no-plugins                         # 只有 Phase 1 的命令与六种图形
```

默认启用的可选插件见 [plugins.config.json](plugins.config.json)：

| 插件 | 扩展点 | 作用 |
|---|---|---|
| [stats](src/plugins/stats/) | Command | 按类型统计当前画布中的图形 |
| [dir](src/plugins/dir/) | Command | 列出当前工作目录，经 `DirectoryAccess` 适配器访问文件系统 |
| [shape-box](src/plugins/shape-box/) | ShapeProvider、AttributeHandler、TreeDecorator | 带标题的方框 `box`、`fill`/`label` 属性处理，以及树中的 `(box)` 标签 |
| [modified-star](src/plugins/modified-star/) | TreeDecorator | 与上次保存相比有变化的节点在树中带 `*` |

## 测试与验收

```bash
npm test                               # CLI 全部自动化测试
npm run verify:cli                     # 两种装配逐字节回放会话，基础会话与 final 对照
node scripts/verify-cli.mjs --compiled # 用编译产物再回放一次
npm run verify:box-diff                # 检查 box 两次接入提交的 Git 差异
node scripts/metrics.mjs refs/tags/final HEAD   # 生成重构指标
```

VSCode 扩展和 dsh 插件各有独立的依赖与测试，在仓库根目录执行：

```bash
(cd vscode-svg && npm ci && npm run compile && npm test)
(cd dsh-plugin && npm ci && npm run build && npm test)
```

扩展的手动演示（F5 启动开发宿主）见 [vscode-svg/README.md](vscode-svg/README.md)，dsh 的安装与会话演示见 [dsh-plugin/README.md](dsh-plugin/README.md)。

## 目录

| 路径 | 内容 |
|---|---|
| `src/domain` | 领域模型：图形树、ID 唯一、父子结构 |
| `src/application` | 应用内核：命令分发、撤销历史与保存点、四个扩展契约（`extensions/`）、公共契约 `plugin-api.ts` |
| `src/svg`、`src/cli` | SVG 读写适配、命令行交互 |
| `src/host`、`src/main.ts` | 宿主：插件加载与校验（`PluginLoader.ts`）、代码装配（`CodePlugins.ts`） |
| `src/plugins` | 内置图形与各个可选插件 |
| `doc/README.md` | 架构文档（交付物） |
| `doc/adr/` | 架构决策记录 |
| `doc/transcript/` | 双装配回放用的会话输入与预期输出 |
| `docs/metrics/` | 由脚本生成的重构指标 |
| `doc/part1-vscode.md`、`doc/part3-dsh.md` | 第一部分、第三部分的详细说明 |
| `doc/member*-*.md` | 各成员的验证与交接记录 |

Phase 1 的验收项见 [doc/Phase1AcceptanceChecklist.md](doc/Phase1AcceptanceChecklist.md)，原有架构说明保留在 [doc/README.md](doc/README.md) 的“Phase 1 历史文档”部分。
