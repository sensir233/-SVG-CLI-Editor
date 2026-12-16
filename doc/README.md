# SVG 命令行编辑器架构
github地址：https://github.com/sensir233/-SVG-CLI-Editor.git

## Lab1 Phase 2 · 第一部分 VSCode 扩展

扩展源码在 [vscode-svg/](../vscode-svg/)，示例文件为 [demo.svg](../vscode-svg/examples/demo.svg)。本节是 A.3 的说明与演示，完整分析见 [part1-vscode.md](part1-vscode.md)，29 项验证及命令输出见 [成员一验证记录](member1-verification.md)。

### 安装与启动

```bash
cd vscode-svg
npm ci
npm run compile
npm test
npm run test:host
```

`npm test` 运行 11 个解析器和路径判断的单元测试。`npm run test:host` 用本机安装的 VSCode 启动真实 Extension Host，检查文件标记、符号注册、源码范围、未保存编辑和不完整 XML。手动演示时，在 VSCode 中打开 `vscode-svg/` 并按 F5，开发宿主会打开 `examples/` 工作区。该工作区把 `*.svg` 关联到文本编辑器，避免默认的图像预览挡住 Outline。

### 演示

![Explorer 中 demo.svg 右侧显示 []，普通文件和目录没有标记](../vscode-svg/docs/images/vscode-svg-badge.jpg)

*文件标记：`demo.svg` 右侧显示 `[]`。`note.txt`、`sample.ts`、普通目录和名为 `fake.svg` 的目录都没有标记，文件名不变。*

![Outline 展示 svg、g#flow、rect#start 等嵌套层级，点击 rect#start 后光标位于第 4 行](../vscode-svg/docs/images/vscode-svg-outline.jpg)

*大纲定位：Outline 展示 `svg > g#flow > rect#start` 等层级，无 id 的元素只显示 `text`。点击 `rect#start` 后光标落在第 4 行第 6 列。*

另有两张截图：[未保存编辑后大纲自动更新](../vscode-svg/docs/images/vscode-svg-edit.jpg)、[不完整 XML 时保留可恢复部分且扩展不崩溃](../vscode-svg/docs/images/vscode-svg-incomplete.jpg)。

实现前先观察了 VSCode 现有的大纲（[part1-vscode.md §0](part1-vscode.md)）。`.svg` 在 VSCode 中属于 `xml` 语言，内置 xml 扩展只有语法高亮，没有注册符号提供器，所以 SVG 文本原本没有大纲。VSCode 已有通用的 Outline、面包屑和跟随光标，扩展只需要补上“SVG 文本 → 符号树”这一数据来源。

### VSCode 与插件的职责

VSCode 拥有 Explorer、文本文档模型和 Outline 视图，决定何时向扩展查询数据，并负责渲染、点击和刷新。插件不画界面，也不改文件，只在被调用时返回数据。

[extension.ts](../vscode-svg/src/extension.ts) 的 `activate()` 注册两个提供器，并放入 `context.subscriptions` 以便停用时释放：

```text
activate()
  ├─ window.registerFileDecorationProvider(SvgFileDecorationProvider)
  └─ languages.registerDocumentSymbolProvider({ pattern: "**/*.svg" }, SvgDocumentSymbolProvider)

Explorer 渲染文件行   → provideFileDecoration(uri)        → { badge: "[]", tooltip }
Outline 需要符号      → provideDocumentSymbols(document)  → DocumentSymbol[]（含 range、selectionRange、children）
用户编辑未保存文本    → VSCode 重新请求符号                → 解析 document.getText() 的最新内容
```

调用方向始终是 VSCode 调用插件。用 `pattern` 而不是 `language: "xml"` 注册，是为了不给 `.csproj`、`.xaml` 等其他 xml 文件生成 SVG 大纲。

### 文件装饰与 Decorator、Adapter

- **不是经典 Decorator。** GoF Decorator 持有被装饰对象，实现同一接口，并替换客户端拿到的引用，可以层层嵌套。`FileDecorationProvider` 既不包装文件对象，也不实现文件的接口，Explorer 的文件树仍由 VSCode 持有。插件只是一个被查询的提供器，返回的 `FileDecoration` 是一份 UI 元数据，由 VSCode 在渲染时附加到原来的文件行上。“装饰”在这里是界面含义，不是对象组合含义。
- **更接近 Adapter。** 两个提供器都把扩展内部的数据转换成 VSCode 规定的目标接口：文件路径和 `FileStat` 转成 `FileDecoration`；扫描器得到的 `SvgOutlineNode { tag, id, offsets, children }` 转成 `DocumentSymbol { name, kind, range, selectionRange, children }`。从注册机制看，它们又是 VSCode 定义接口、插件提供实现、宿主按需调用的策略式扩展点。

### Phase 1 代码的复用评估

| Phase 1 模块 | 能否复用 | 原因 |
|---|---|---|
| [`SvgDocumentReader`](../src/svg/SvgDocumentReader.ts) | 不能直接复用 | 从文件读取完整文档，按 Phase 1 支持的子集校验后交给 `ShapeFactory` 构造领域对象。它不保留源码位置，也不面向编辑中的未保存文本和不完整 XML。 |
| [`Shape`](../src/domain/Shape.ts)、[`SvgDocument`](../src/domain/SvgDocument.ts) | 只能复用规则 | 大纲只需要任意 XML 元素的标签、id 和层级。领域模型只覆盖六种图形，还带几何和样式语义。可以复用的是 id 唯一性和属性命名规则。 |
| [`ShapeVisitor`](../src/domain/ShapeVisitor.ts) 等遍历代码 | 不能直接复用 | 遍历对象是领域图形，不是 XML 元素，也拿不到源码范围。 |
| `@xmldom/xmldom` | 部分可用 | 0.9.12 的 locator 能给出元素起始行列，但没有结束范围和标签名范围，也不能从不完整 XML 中恢复。 |
| 示例 SVG 和异常输入用例 | 可以复用 | 嵌套分组、无 id 元素、重复 id 等样例可以直接用于扩展测试。 |

因此扩展实现了一个独立的、带源码位置的容错标签扫描器（[SvgOutlineParser.ts](../vscode-svg/src/outline/SvgOutlineParser.ts)）。如果以后把 Phase 1 的解析器重构为“从字符串解析并保留位置”的共享模块，两部分才可能共用解析代码。

## Lab1 Phase 2 · CLI 插件式重构

CLI 以小组的 `p2` 分支为集成基线。第一部分见上一节。第三部分仍在本仓库，见 [dsh 插件说明](part3-dsh.md)。

### 启动与装配

[成员 6 联合验收记录](member6-integration.md) 汇总开发与联调版本、复现命令、分模块测试和后续交付条件。

```bash
npm ci
npm run build
node dist/main.js
node dist/main.js --config dist/plugins.config.json
node dist/main.js --no-plugins
```

源码入口也支持 `node --import tsx src/main.ts` 与 `node --import tsx src/main.ts --config plugins.config.json`。这两条命令可以直接在 PowerShell 中运行。构建会把插件清单复制到 `dist/plugins/` 并生成对应运行目录的配置。日常修改仓库根目录的 [plugins.config.json](../plugins.config.json)。

- **方式 A · 代码装配**。在 [CodePlugins.ts](../src/host/CodePlugins.ts) 导入插件实例，把实例和清单路径交给 `packagedPlugin`，再将返回值加入 `codePlugins`。装配项可传入 `options`。
- **方式 B · 配置装配**。在 `plugins` 数组加入例如 `{ "module": "./src/plugins/shape-box", "options": { "fill": "#f5a623" } }`。可以使用包名或相对路径。包名按 Node ESM 规则从配置位置解析。相对路径以配置文件所在目录为基准，可指向入口文件或带 `package.json` 的目录。目录以 `main` 为入口，缺省为 `./index.js`。
- 插件按各自数组顺序加载。配置项的 `enabled: false` 跳过模块解析、求值和注册。`options` 原样交给默认导出实例的同步 `activate(context, options)`。`box` 的 `fill` 配置是新建框的默认色，缺省为 `#4a90d9`。
- `--config` 选择配置中的可选插件，`--no-plugins` 只装配 Phase 1 命令与六种图形。两种方式都使用 [PluginLoader](../src/host/PluginLoader.ts) 的暂存与校验流程。

每个插件的 `package.json` 可声明 `contributes.shapes`、`commands`、`decorators` 和 `attributes` 四类注册名。缺省类别为空。加载器在激活后比较类别和名称集合，再一次性发布注册。错误输出和回滚顺序见 [ADR 0004](adr/0004-plugin-loading.md)。

### 扩展点清单

| 接口 | 职责及调用位置 | 实现 | 缺省行为 | 违反契约时的行为 |
| --- | --- | --- | --- | --- |
| [`ShapeProvider`](../src/application/extensions/ShapeProvider.ts) | [`ShapeFactory.create`、`createFromSvg`、`capture`、`restore`、`toSvg`](../src/application/ShapeFactory.ts) 分发图形的构造、读取、快照和写出。[`TreeFormatter.format`](../src/application/TreeFormatter.ts) 与 [`ShowFormatter.format`](../src/application/ShowFormatter.ts) 调用 `summary`、`details`。 | [内置六种](../src/plugins/builtin-shapes/index.ts) 与 [`BoxProvider`](../src/plugins/shape-box/BoxProvider.ts)。 | `create box` 报 `error: unknown shape type: box (is the plugin loaded?)`。带标记的 SVG 分组仍可作为普通 `g` 读入。 | 非法注册会使激活失败。返回图形的类型、ID 或容器能力不匹配时报 `error: invalid shape returned by provider: <name>`。插件读取错误会拒绝整份候选文档。 |
| [`Command`](../src/application/EditorCommand.ts) | [`EditorSession.execute`](../src/application/EditorSession.ts) 经 [`CommandRegistry.resolve`](../src/application/CommandRegistry.ts) 分发。[`HelpCommand.execute`](../src/application/commands/HelpCommand.ts) 使用注册对象的用法和描述。 | [Phase 1 命令装配](../src/host/createEditor.ts)、[`StatsCommand`](../src/plugins/stats/StatsCommand.ts)、[`DirCommand`](../src/plugins/dir/DirCommand.ts)。 | 禁用的命令从帮助移除，调用时报 `error: unknown command: <name>`。 | 缺少必要方法或命令分类非法会拒绝激活。参数错误由命令给出 `error: usage: ...`，命令异常由 CLI 显示并继续读取下一行。 |
| [`TreeDecorator`](../src/application/extensions/TreeDecorator.ts) | [`TreeFormatter.format`](../src/application/TreeFormatter.ts) 调用每个实例的 `prepare`，按注册顺序为根、容器和叶子行追加后缀。 | [`BoxTypeLabel`](../src/plugins/shape-box/BoxTypeLabel.ts) 与 [`ModifiedStar`](../src/plugins/modified-star/ModifiedStar.ts)。 | 无装饰器时直接输出 Phase 1 的树行。单个装饰器返回空值时跳过该行的后缀。 | 注册缺少 `prepare` 时拒绝插件。渲染回调抛错时本次 `tree` 输出 `error: <原因>`，CLI 仍可执行后续命令。 |
| [`AttributeHandler`](../src/application/extensions/AttributeHandler.ts) | [`SetAttributeCommand.execute`](../src/application/commands/SetAttributeCommand.ts) 定位图形，[`AttributeHandlers.apply`](../src/application/extensions/AttributeHandlers.ts) 查询并执行处理器。 | [`BoxAttributes`](../src/plugins/shape-box/BoxAttributes.ts) 处理 `fill`、`label`。 | 没有处理器命中时调用图形的 Phase 1 白名单，未知属性报 `error: unknown attribute: <attr>`。 | 重复命中报 `error: conflicting attribute handlers for <type>#<id>.<attr>: <names>`。处理器抛错时恢复快照并保持历史，CLI 输出原错误。 |

### 命令与文件访问

`stats` 在当前画布中按深度优先和子节点顺序遍历。叶子按类型首次出现的顺序展示，容器只计入 `containers`，SVG 根不参与统计。空画布输出 `(total 0, containers 0)`。

`dir` 是 Adapter 的客户端。它依赖 [`DirectoryAccess`](../src/plugins/dir/DirectoryAccess.ts) 这一目标接口，生产装配注入 [`NodeDirectoryAccess`](../src/plugins/dir/NodeDirectoryAccess.ts)。适配器把 Node 的 `process.cwd()` 与 `fs.readdirSync` 及其 `Dirent` 映射到命令需要的目录路径和条目。测试注入同一接口的替身。真实适配器使用进程工作目录，不受 `read`、`save` 所用 SVG 路径影响。

`dir` 只列直接子项，按目录和文件分组，各组按名称的 JavaScript 字符串顺序升序排列。隐藏项保留，排除 `.` 和 `..`。符号链接和其他特殊条目在文件组显示为 `[FILE]`，不跟随链接。目录为空时输出 `(empty directory)`。读取失败输出 `error: cannot read directory: <path>`。该命令在画布初始化前即可执行，也不影响编辑历史或保存点。

### 重构前后的模块依赖

重构前（`final`）

```plantuml
@startuml
component "main.ts" as Main
component "CLI / EditorSession" as Session
component "CommandRegistry" as Commands
component "ShapeFactory\n内置形状分派" as Factory
component "Tree / Show / Snapshot / SVG 访问者" as Visitors
component "具体图形与 SvgDocument" as Model
Main --> Session
Main --> Commands
Main --> Factory
Session --> Commands
Session --> Factory
Session --> Visitors
Factory --> Model
Visitors --> Model
@enduml
```

重构后（第二部分）

```plantuml
@startuml
component "main.ts / CodePlugins / PluginLoader" as Host
component "内核公开契约\nShapeProvider · Command\nTreeDecorator · AttributeHandler" as API
component "ExtensionRegistry" as Registry
component "命令、图形工厂、树渲染与 SVG 适配" as Core
component "内置图形 / stats / dir / box / modified-star" as Plugins
component "Shape / GroupShape / SvgDocument" as Domain
Host --> Plugins : 实例化
Host --> Registry : 校验后发布
Core --> Registry : 按接口调用
Registry --> API
Plugins ..> API : 实现
Core --> Domain
Plugins --> Domain : 使用公开模型
@enduml
```

### ADR

- [0001 · 属性处理器与撤销事务](adr/0001-attribute-transactions.md)
- [0002 · box 部件不变量与 SVG 降级](adr/0002-box-roundtrip.md)
- [0003 · 树标签的保存点语义和显示顺序](adr/0003-tree-dirty.md)
- [0004 · 插件清单校验与注册回滚](adr/0004-plugin-loading.md)

### 验收和过程记录

```bash
npm test
npm run build
npm run verify:cli
node scripts/verify-cli.mjs --compiled
npm run verify:box-diff
node scripts/metrics.mjs refs/tags/final HEAD
```

测试覆盖加载器的缺失模块、无默认导出、清单不匹配、激活异常、重复注册与回滚。[`dir`](../tests/plugins/dir.test.ts) 同时用测试替身和临时目录验证。[`box`](../tests/plugins/box.test.ts)、[属性事务](../tests/plugins/attributeHandlers.test.ts)、[`stats`](../tests/plugins/stats.test.ts) 和 [`modified-star`](../tests/plugins/modifiedStar.test.ts) 可以分别运行。

[会话输入](transcript) 只含命令和注释。[预期输出](transcript/expected) 单独存放，以 JSON 保存标准输出中的换行和末尾提示符空格。回放用相同的输入、插件顺序和工作目录逐字节比较终端输出及保存的 SVG。基础会话在无可选插件时另外与 `final` 对照。目录命令在固定目录中回放，生成的 SVG 存在目录之外，标准输出由脚本捕获。

| 会话 | 比较对象 | 标准输出 SHA-256 前 12 位 |
| --- | --- | --- |
| Phase 1 §6 基础会话 | A、B、`final` | `ec5fb26d4304` |
| Phase 1 §6.1 版本 A | A、B、`final` | `da3026e285be` |
| Phase 1 §6.1 版本 B | A、B | `dffa9c59a49a` |
| `stats` 与 `dir` | A、B | `deae8fa6500f` |
| 双标签、保存与撤销重做 | A、B | `29133b6fef76` |

| 过程节点 | 提交与证据 |
| --- | --- |
| VSCode 实践 | `70de69f`（PR #2）合入 [vscode-svg](../vscode-svg/) 的文件标记、SVG 大纲、示例和截图，以及 [A.3 分析](part1-vscode.md)。现有大纲的观察和本文档中的 A.3 说明由成员一的收尾提交补齐。 |
| 框架可扩展 | `f01110b` 提供四个扩展点。首份 [指标](../docs/metrics/framework.md) 随后落库。 |
| 命令插件 | `c4e9d89` 接入两个独立命令插件及目录访问适配器。 |
| `box` 方式 A | `58e03bc` 新增 `src/plugins/shape-box/`，已有运行源码中只有 `src/host/CodePlugins.ts` 修改。 |
| `box` 方式 B | `ea3c3b9` 新增同一插件和两个验收测试，已有文件仅修改 `plugins.config.json`。 |
| 标签 | `60f4585` 将独立的 `modified-star` 接入两种装配，与 `(box)` 并存。 |
| 成员 6 验收 | [成员 6 阶段指标](../docs/metrics/member6.md) 对照上期标签和开发提交 `a4a2f83`。另保留 [成员 2 阶段数据](../docs/metrics/README.md)。发布后用 `node scripts/metrics.mjs refs/tags/final refs/tags/p2` 复核交付数据。 |

撤销和重做的回显沿用 `final` 的 `undo complete` 与 `redo complete`。示范会话通过后续 `tree` 和读回核对实际状态。

两个 `box` 证明提交均基于 `c4e9d89`，且已合入同一开发历史。复现时检查完整文件清单，再检查排除新插件目录后的差异。

```bash
git diff --name-status 58e03bc^ 58e03bc
git diff --name-status ea3c3b9^ ea3c3b9
git diff 58e03bc^ 58e03bc -- src/application src/domain src/cli src/svg src/host/PluginLoader.ts src/plugins ':(exclude)src/plugins/shape-box'
git diff ea3c3b9^ ea3c3b9 -- src/application src/domain src/cli src/svg src/host src/plugins ':(exclude)src/plugins/shape-box'
git diff 60f4585^ 60f4585 -- src/application src/domain src/cli src/svg src/host/PluginLoader.ts src/plugins ':(exclude)src/plugins/modified-star'
rg -n 'import|require|switch' src/host/PluginLoader.ts
```

三个限定路径的 diff 均为空。加载器只导入通用模块解析工具和扩展注册表，并按解析后的 URL 动态导入插件。两笔 `box` 提交均无依赖或构建元数据变化。

### AI 协作检查

- 首轮 Phase 1 回归发现，读取器先解析子节点时把 `<text><tspan>` 的错误改成了 `unknown SVG element`。将容器能力纳入提供器契约，在递归前检查叶子，恢复原错误并保留原断言。
- 查验了原快照路径恢复普通 `g` 的行为。快照改为保存独立的图形类型名和只读数据，通过原提供器恢复。增加了部分修改后抛错、已有 redo 历史、同属性多命中和复合属性一次撤销的实测。
- 在 PowerShell 复验时，`npm.ps1` 消费了透传参数中的 `--`，使配置分支收不到 `--config`。验收脚本改为直接按参数数组调用 Node，并从固定目录捕获原始 stdout 字节。

## Phase 1 历史文档

## 1. 当前阶段与边界

当前已完成 Lab1 Phase 6，Phase 1 要求的全部 CLI 命令已实现。仓库支持领域图形、组合/层级操作、Memento/undo-redo、SVG read/save、canvas 和 tree/show；只剩 `box` 插件与最终验收阶段。

后续阶段才做的工作：

- 不实现 `box` 插件或任何插件注册机制的具体代码。
- 不把课程示例输出写成已通过的测试结果。

功能验收契约见 [`Phase1AcceptanceChecklist.md`](Phase1AcceptanceChecklist.md)。

## 2. 架构方案

### 2.1 分层与模块职责

计划目录如下：

```text
src/
├── domain/
│   ├── SvgDocument.ts
│   ├── Shape.ts
│   ├── ShapeVisitor.ts
│   ├── DomainError.ts
│   └── shapes/
│       ├── StyledShape.ts
│       ├── RectShape.ts
│       ├── CircleShape.ts
│       ├── EllipseShape.ts
│       ├── LineShape.ts
│       ├── TextShape.ts
│       └── GroupShape.ts
├── application/
│   ├── EditorSession.ts
│   ├── CommandRegistry.ts
│   ├── CommandArguments.ts
│   ├── EditorCommand.ts
│   ├── ShapeFactory.ts
│   ├── ShapeTypeNameVisitor.ts
│   ├── ApplicationError.ts
│   ├── ShapeSummaryVisitor.ts
│   ├── ShapeDetailsVisitor.ts
│   ├── TreeFormatter.ts
│   ├── ShowFormatter.ts
│   ├── io/
│   │   ├── DocumentReader.ts
│   │   ├── DocumentWriter.ts
│   │   └── SvgReadResult.ts
│   ├── history/
│   │   ├── CommandHistory.ts
│   │   ├── DocumentSnapshot.ts
│   │   ├── DocumentSnapshotter.ts
│   │   ├── HistoryEntry.ts
│   │   ├── ShapeSnapshot.ts
│   │   └── ShapeSnapshotVisitor.ts
│   └── commands/
│       ├── InitCommand.ts
│       ├── CreateShapeCommand.ts
│       ├── DeleteShapeCommand.ts
│       ├── MoveShapeCommand.ts
│       ├── ScaleShapeCommand.ts
│       ├── SetAttributeCommand.ts
│       ├── GroupCommand.ts
│       ├── UngroupCommand.ts
│       ├── AddToGroupCommand.ts
│       ├── FrontCommand.ts
│       ├── BackCommand.ts
│       ├── ReadCommand.ts
│       ├── SaveCommand.ts
│       ├── CanvasCommand.ts
│       ├── TreeCommand.ts
│       ├── ShowCommand.ts
│       ├── UndoCommand.ts
│       ├── RedoCommand.ts
│       └── HelpCommand.ts
├── svg/
│   ├── SvgDocumentReader.ts
│   ├── SvgDocumentWriter.ts
│   └── SvgShapeSerializer.ts
├── cli/
│   ├── CliApplication.ts
│   ├── CommandLexer.ts
│   └── CliParsingError.ts
└── main.ts

tests/
├── domain/
├── application/
├── svg/
└── cli/
```

各模块职责：

| 模块 | 职责 | 禁止事项 |
|---|---|---|
| `domain` | 画布、图形类层次、Composite 层级、几何与属性规则、ID 查找 | 不读文件、不打印、不解析 CLI、不导入外层模块 |
| `application` | 会话状态、命令对象、undo/redo 历史、SVG 端口接口、错误分类 | 不直接访问控制台；不依赖具体 XML 库 |
| `svg` | SVG 与领域文档的双向转换、缺失 ID 补全、XML 错误归一化 | 不解析 CLI 命令；不绕过领域封装直接改数据 |
| `cli` | 词法分析、语法解析、命令名注册与分发、文本输出 | 不放几何、层级或历史业务规则 |
| `main.ts` | Composition Root：组装具体实现并启动 CLI | 不承载业务逻辑 |

Phase 2 实际领域文件与上表的对应关系：

- 原计划名 `Document.ts` 按第二阶段任务改名为 `SvgDocument.ts`，类名保持一致，避免与运行时全局 `Document` 概念混淆。
- 新增 `DomainError.ts` 统一表达重复 ID、非法数值、层级循环等领域失败。
- 新增 `ShapeVisitor.ts` 作为双重分派契约；具体访问者留到显示和 SVG 序列化阶段实现。
- `StyledShape.ts` 封装 `fill`、`stroke`、`stroke-width`，被五种叶子和 `GroupShape` 共同继承。

Phase 3 实际应用/CLI 结构：

- `EditorSession` 持有当前 `SvgDocument`，并向命令提供文档、图形和容器查询，是 CLI 的唯一应用入口。
- `CommandRegistry` 集中完成命令名分派；每个命令类独立处理自己的参数和业务编排。
- `ShapeFactory` 集中完成图形类型名到构造器的映射，且不包含 `box`。
- `CommandLexer` 只处理空行、注释、空白和双引号；`CliApplication` 负责提示符、逐行读取、错误文本和输出流。

Phase 5 历史结构：

- `DocumentSnapshotter` 通过 `ShapeSnapshotVisitor` 捕获完整文档，并通过 `ShapeFactory.restore` 集中重建全部图形类型。
- `DocumentSnapshot` 冻结画布尺寸和根节点快照；每个图形快照及 Group 子数组也被冻结。
- `CommandHistory` 持有 undo/redo 两个栈、一个 IO barrier 和统一错误规则。
- `EditorSession` 根据命令分类元数据决定普通执行、文档命令屏障或完整编辑事务；CLI 不接触历史栈。

Phase 6 IO/显示结构：

- Application 通过 `DocumentReader`/`DocumentWriter` 端口读取和写入文档，不导入 `node:fs`。
- `src/svg` 实现端口：Reader 负责 XML DOM、候选文档、自动 ID 和警告；Writer 负责序列化和安全文件替换。
- Reader 使用 `ShapeFactory.createFromSvg` 集中完成 SVG 标签/允许属性到领域构造器的映射。
- Writer 使用 `SvgShapeSerializer` 访问者输出六种图形，不在 Writer 中按类型 switch。
- `TreeFormatter`/`ShowFormatter` 使用独立 ShapeVisitor 生成显示文本，CLI 和 Domain 不负责格式化。
- `CommandResult.effect` 表达执行后效果；canvas 查询为 `none`，尺寸实际改变为 `document`，由 Session 统一触发 IO 屏障。

### 2.2 组件/包依赖图

```plantuml
@startuml
skinparam componentStyle rectangle
skinparam packageStyle rectangle

package "src/main.ts" {
  [Composition Root] as Main
}

package "src/cli" {
  [CLI Application] as Cli
  [Lexer / Command Registry] as Parser
}

package "src/application" {
  [Editor Session] as Session
  [Editor Commands] as Commands
  [Command Registry] as Registry
  [Shape Factory] as Factory
  [Snapshotter / Memento] as Snapshot
  [Command History] as History
  [Document Ports] as Ports
}

package "src/svg" {
  [SVG Reader / Writer] as Svg
}

package "src/domain" {
  [SvgDocument Aggregate] as Document
  [Shape Hierarchy] as Shapes
}

Main --> Cli
Main --> Session
Main --> Registry
Main --> Factory
Main --> Snapshot
Main --> Svg
Main --> Shapes
Cli --> Session
Cli --> Parser
Session --> Registry
Session --> Snapshot
Session --> History
Registry --> Commands
Commands --> Factory
Session --> Document
Snapshot --> Document
Snapshot --> Factory
History --> Snapshot
Commands --> Document
Commands --> Shapes
Svg ..|> Ports : implements
Svg --> Document
Svg --> Shapes
Document --> Shapes

note right of Ports
  application 只声明端口；
  具体 SVG 实现位于 svg。
end note
note bottom of Shapes
  domain 是依赖叶子，
  不依赖任何外层模块。
end note
@enduml
```

### 2.3 依赖方向规则

允许的依赖：

1. `domain` 只能依赖 TypeScript 标准库和自身内部模块。
2. `application` 可以依赖 `domain`，不能依赖 `svg` 或 `cli` 的具体实现。
3. `svg` 可以依赖 `domain`，并可实现 `application` 声明的端口。
4. `cli` 可以依赖 `application`，不能直接修改领域对象。
5. `main.ts` 是唯一 Composition Root，可以依赖全部模块以完成注入和启动。
6. 测试可以依赖被测模块和测试辅助代码，但测试辅助代码不得成为生产依赖。

这样安排的原因是：领域规则不知道文件、终端或 XML；IO 和交互可以替换而无需修改图形模型；CLI 的语法变化不会蔓延到文档模型。出现反向导入即记为架构违规并在后续阶段修正。

### 2.4 图形类层次与 Composite 语义

`Shape` 是统一抽象基类，封装 `id`、`move`、`scale`、`setAttribute`、子节点统一访问和显示/序列化访问者入口。具体叶类继承它：

- `RectShape`、`CircleShape`、`EllipseShape`、`LineShape`、`TextShape` 分别封装自己的强类型几何字段和白名单属性。
- `GroupShape` 同样继承 `Shape`，额外持有有序子项集合，并递归实现 `move`/`scale`。
- `SvgDocument` 表示 SVG 根画布，持有宽高和顶层有序图形，不等同于普通 `<g>`，也不暴露可修改的公共数据袋。

父子关系由 `SvgDocument` 的私有映射集中维护，而不是让每个图形各自保存一个可被任意改写的 parent 字段。这样添加整棵子树时可以一次性完成全局 ID 和父子关系校验，删除时也能准确清理全部索引。`GroupShape` 自身仍通过公开只读快照暴露子项，并负责防止局部父子循环。

Phase 4 对树结构修改增加了所有权约束：

- 未加入文档的 Group 可用 `appendChild/removeChild` 组装独立子树，保持原有构建接口。
- Group 注册到 `SvgDocument` 后由文档标记为 managed；公开 `appendChild/removeChild` 会拒绝直接修改，避免图形树与 `_shapesById/_parentsById` 脱节。
- `SvgDocument` 使用不可从外部获得的私有 capability token 调用受控领域内部入口，完成已入档子树的插入、移除和重排；Application 命令只调用 `groupShapes/ungroupShape/addShapeToGroup/bringToFront/sendToBack` 五个聚合 API。外部即使知道内部方法名，没有 token 也不能修改 managed Group。

调用方只面向 `Shape`：

```text
move(id, dx, dy)  -> shape.move(dx, dy)
scale(id, factor) -> shape.scale(factor)
set(id, attr, v)  -> shape.setAttribute(attr, v)
```

这样叶子与容器在命令层具有一致语义。`GroupShape` 的 `move`/`scale` 通过多态递归子项，不需要在命令中写 `if (shape is group)`。删除、插入、重排由父级 Composite 的封装 API 完成；命令层负责先验证、再原子执行。

各具体图形实现 `accept(visitor)`，由子类调用对应访问方法。树形显示、属性明细和 SVG 序列化使用不同访问者，以双重分派替代 `switch(tag)`。按名称创建图形的映射集中在 `ShapeFactory`，这是课程允许的“图形工厂”分派点。

`GroupShape` 的内部追加入口在修改前检查直接自包含和间接循环。`SvgDocument.addShape` 在修改树之前预检目标父容器、候选子树内部重复 ID、与文档已有 ID 的冲突以及跨子树循环；失败时文档根列表和两个索引均不改变。

统一结构 API 与语义：

| API | 结构语义 |
|---|---|
| `groupShapes(newId, members)` | 成员按当前文档树前序（SVG 绘制顺序）排列；同父时插入在原首个成员位置，跨父时新 Group 追加到根末尾 |
| `ungroupShape(groupId)` | 仅允许嵌套 Group；直接子项按原顺序替换 Group 的原位置，根级 Group 拒绝 |
| `addShapeToGroup(groupId, shapeId)` | 原地移动同一对象和整个子树，追加为目标 Group 最后一个子项；已在末尾时无操作 |
| `bringToFront(id)` | 只调整当前父容器内的兄弟顺序 |
| `sendToBack(id)` | 只调整当前父容器内的兄弟顺序 |

### 2.5 Command 模式与历史

每条命令是一个独立对象，实现统一的 `EditorCommand` 接口：

```text
EditorCommand
├── name / usage / description
└── execute(context, args)
```

Phase 3–4 已落地 `InitCommand`、`CreateShapeCommand`、`DeleteShapeCommand`、`MoveShapeCommand`、`ScaleShapeCommand`、`SetAttributeCommand`、`GroupCommand`、`UngroupCommand`、`AddToGroupCommand`、`FrontCommand`、`BackCommand` 和 `HelpCommand`。`CommandRegistry` 是唯一按命令名分派的入口，`ShapeFactory` 是唯一按图形类型创建实例的位置。两者都是课程允许的字符串分派集中点。

调用链为：

```text
CliApplication
  -> EditorSession.execute(commandName, tokens)
  -> CommandRegistry
  -> concrete EditorCommand
  -> SvgDocument / Shape polymorphic operations
```

CLI 只负责词法分析和文本 I/O；参数个数、类型、容器存在性等命令语法由 application 命令处理；几何和层级规则仍由 domain 处理。`EditorSession` 是当前工作文档和命令执行的单一入口，不会解析具体命令语法。

Phase 6 扩展了统一执行效果：

- `read`、`save` 静态声明为 `document`，成功后由 Session 清空历史并启用 IO 屏障。
- `tree`、`show` 静态声明为 `readOnly`，不进入历史。
- `canvas` 静态声明为 `readOnly`，但 `CommandResult.effect` 可动态声明 `document`。查询或尺寸未变化不触发屏障；实际修改尺寸触发屏障。Session 只读取分类/effect，不判断命令名。

Phase 5 已实现通用历史机制：

- `EditorCommand.category` 将命令声明为 `edit`、`document`、`readOnly` 或 `history`；`EditorSession` 按元数据处理，不使用大量命令名条件分支。
- CLI 与 `CommandExecutor` 接口未改变；所有命令仍只经过 `EditorSession.execute`。
- 编辑命令由 Session 统一捕获 before/after `DocumentSnapshot`，成功后才调用 `CommandHistory.record`。十个既有编辑命令没有新增任何逆操作。
- `CommandHistory` 维护 undo/redo 栈；undo/redo 先尝试恢复快照，恢复成功后才移动栈指针。失败不会丢历史项。
- 普通验证失败若未改变文档，不重建对象，保持原 `SvgDocument` 和 Shape 引用；未预期异常若导致部分修改，则用 before 快照恢复。
- 成功 undo/redo 会完整重建新的 `SvgDocument`，旧 Shape 引用失效；后续命令始终按 ID 从当前文档重新查询。
- 文档命令成功后清空两个栈并设置 IO 屏障。下一次成功编辑解除屏障并创建新单元，不能跨 init 恢复旧文档。
- 只读命令与历史命令不进入编辑历史。
- 每步保存整份文档，时间和空间复杂度为 O(文档大小)。本课程规模优先选择完整 Memento 的可靠性和扩展性；若文档变大，可保持 Command/History 接口而替换为增量补丁。

命令名 `Map<string, EditorCommand>` 只在 `CommandRegistry` 中做名称到实现的查找；图形类型名只由 `ShapeFactory` 负责。除这两处外没有按字符串标签执行的图形分派。

### 2.6 SVG 端口与适配

`application` 声明并实际使用以下同步端口：

```text
DocumentReader.read(path): ReadResult
DocumentWriter.write(document, path): void
```

`svg` 模块实现这些端口：

- Reader 使用 `@xmldom/xmldom` 的 DOM Parser，解析前拒绝 DOCTYPE/ENTITY，parser 的 warning/error 都视为失败。
- Reader 校验 SVG 根、命名空间、画布尺寸、元素和属性；`transform`、未知元素、叶子子元素等不能无损表达的内容显式拒绝。
- 先收集全文档显式 ID 并检查大小写敏感重复，再按文档顺序为缺失 ID 分配 `标签名+序号`，跳过已有冲突，并返回 `warning:` 行。
- 候选文档完整构建成功后才交给 ReadCommand；失败不影响当前文档、路径、历史和屏障。
- Writer 通过 `SvgShapeSerializer` 访问者生成 XML，正确转义 text 和属性值，省略的样式不写入默认值。
- Writer 先完整序列化并写同目录临时文件，再 rename 覆盖；目标为目录等非法路径会被拒绝，失败不替换目标。
- no-argument `save` 只使用最近一次 `read` 路径；成功保存到其他显式路径不会改变 loadedPath。

### 2.7 错误模型与状态不变性

领域和应用层使用有语义的错误类型，例如非法参数、未找到、重复 ID、层级循环、IO 屏障。CLI 最外层统一映射为规定的一行 `error: ...` 文本。

每个命令遵循“验证 → 生成候选状态 → 提交”的顺序。任何验证或执行异常都不会提交候选状态，因此输入错误时文档、当前选中状态和历史栈保持不变。

Phase 2 已实现 `DomainError.code` 和稳定的领域错误消息。当前覆盖非法 ID、非法数字、非正缩放因子、未知属性、重复 ID、未找到图形、非法父节点、层级循环和非法画布尺寸；Phase 3 完成了 CLI 文本映射。

Phase 3 新增 `ApplicationError` 表达无文档、未知命令、参数用法和未知图形类型，并在 `EditorSession` 边界把 `DomainError` 归一为应用错误。CLI 统一输出 `error: <message>`，因此 REPL 不需要导入领域层。失败命令不替换文档，也不会让 REPL 退出。

领域为“缩放溢出”增加了无副作用的 `assertCanScale` 预检：叶子验证全部缩放结果有限，Group 先递归验证所有后代再开始修改。这样超大但有限的 factor 导致中间值溢出时，不会留下部分缩放状态。

Phase 4 同时增加 `assertCanMove`：所有叶子预检移动后的全部坐标有限，Group 递归预检整棵子树后才执行移动。极大有限坐标与极大有限偏移导致 `Infinity` 时抛出 `NUMERIC_OVERFLOW`，已有子项不会先被移动。

已入档 Group 的公开树修改会抛出 `INVALID_TREE_MUTATION`，要求外部通过 `SvgDocument` 的结构 API。该错误与 `INVALID_STRUCTURE_OPERATION` 一起保证 Application 不会绕过索引。

Phase 5 的 `CommandHistory` 使用 `HISTORY_UNAVAILABLE`、`IO_BARRIER` 和 `INVALID_SNAPSHOT` 表达历史边界与快照错误。IO 屏障下 undo/redo 统一输出 `undo not allowed after io command`；空栈分别输出 `nothing to undo`/`nothing to redo`。

Phase 6 XML/文件错误统一为 ApplicationError：不可读文件输出 `cannot read file: <path>`，不可写文件输出 `cannot write file: <path>`；非法 XML、缺失/非法画布尺寸、重复 ID、未知 SVG 元素、未知属性和不安全 DTD 均显式失败。read/save 失败不会触发 `document` effect，因此旧历史与屏障状态保持不变。

## 3. 变化点与预留策略

| 可能变化 | 影响位置 | 当前策略/理由 |
|---|---|---|
| 增加 `box` 等复合图形插件 | 插件注册、图形模板、序列化标记 | 内核面向 `Shape`/Composite 语义；当前不提前实现插件。后续由 ShapeProvider 扩展，不修改命令调用方 |
| 新增基础图形类型 | `ShapeFactory`、具体 Shape、显示/序列化访问者 | 保留类层次和双重分派；新增形状的影响局限在工厂与访问者实现。插件阶段不应依赖这条路径扩展 |
| Command 增加操作类型 | `application/commands`、命令注册表 | 一条命令一个类，历史只面向统一接口，无需修改 `CommandHistory` |
| 文档规模增大，快照成本过高 | `DocumentSnapshot`、`DocumentSnapshotter`、`CommandHistory` | 保持 Command/History API，未来可替换为增量 Memento；当前优先完整快照的正确性 |
| SVG 语法或第三方 XML 库变化 | `svg` 适配器 | 领域不依赖 XML DOM；端口隔离具体库和格式细节 |
| SVG 增加基础标签/属性 | `ShapeFactory.createFromSvg`、Reader 校验、Serializer 访问者 | 标签构造仍集中在 Factory；未知且不能无损表达的语义显式拒绝 |
| 显示格式变化 | `TreeFormatter`、`ShowFormatter`、摘要访问者 | 格式化独立于 Domain 和 CLI 输出循环 |
| 文件路径/保存策略变化 | `ReadCommand`、`SaveCommand`、EditorSession loadedPath | 唯一 read 更新 loadedPath；显式 save 不覆盖读入路径语义 |
| CLI 语法扩展 | lexer/parser/command registry | 解析、分派和业务执行分离；语法变化不进入 domain |
| 修改历史策略或 IO 限制 | `CommandHistory`、文档命令 | 历史策略集中，不散落在各命令或 CLI |
| 图形新增可编辑属性 | 对应具体 Shape 的白名单实现 | 属性语义由类型自身多态处理，不在全局写大分支 |
| 后续需要持久化扩展状态 | DocumentSnapshot 与 SVG 属性 | 快照封装完整领域状态；扩展标记需同时补读回测试 |
| 新增组合/层级命令 | `SvgDocument` 结构 API + 新 EditorCommand | 验证、索引维护和提交集中；Application 只做参数和结果编排 |
| 图形类型增加容器变体 | `GroupShape`/Shape 契约 + 访问者 | 统一树结构操作留在 domain；插件不应直接操作文档索引 |
| 兄弟顺序规则变化 | `SvgDocument` 的排序/插入辅助方法 | 使用真实兄弟数组，不引入额外 zIndex 状态 |

暂不预留的部分：

- 不为尚未定义的插件加载格式创建空接口或空目录，避免“为了模式而模式”的死抽象。
- 不实现多用户并发编辑和持久化数据库，课程仅要求单进程 CLI。
- 不提前优化大文档 undo 性能；先以可验证的原子快照保证正确性。

## 4. 过程记录

### 轮次 1：需求提取与阶段边界（2026-10-23）

- 实际请求指向 `requirements/phase_cli_1.md`，工作区中的完整需求文件实际位于根目录 `phase_cli_1.md`；已完整读取根目录文件并核对要求截图。没有虚构不存在的路径。
- 初稿倾向逐命令编写逆操作。复核 `group`、`ungroup`、递归 `scale`、删除整棵子树以及未来插件结构后，逆操作数量多且容易在异常路径产生部分回滚。
- 改为 Command 模式与 DocumentSnapshot Memento 协作：每条命令仍是独立对象和历史单元，但恢复逻辑统一、原子性更易验证。记录其 O(n) 快照成本作为后续可替换点。
- 明确 `switch(tag)` 不是唯一问题，字符串分派必须收口到命令注册表和图形工厂两处；其他位置使用多态和访问者。
- 明确第一阶段绝不实现 `box`，避免把后续插件能力提前固化进内核。

### 轮次 2：工程初始化与环境问题（2026-10-23）

- 工作区初始只有需求 Markdown 和截图，不是 Git 仓库；系统 `PATH` 中也找不到 Git。
- 先尝试 Winget 安装 Git，下载 GitHub 安装包时报 `InternetOpenUrl() failed 0x80072efd`。没有把失败写成成功；随后从国内镜像取得官方 MinGit 2.55.0 的便携包，放入用户程序目录并加入用户 `PATH`。
- 建立严格 TypeScript 配置，选择 Vitest 作为测试运行器，并提供构建、测试和 CLI 启动脚本。
- 第一阶段测试只验证工程契约和目录骨架。功能测试会在对应实现阶段加入，避免空测试伪造覆盖率。
- 系统未配置 Git 作者身份。为避免冒用用户身份，本仓库仅在本地配置了明确的智能体提交身份；用户如希望使用个人身份，可在后续提交前修改本地 `user.name`/`user.email`。

### 轮次 3：第二阶段领域模型首轮实现（2026-10-23）

- 从 Phase 1 基线 `e1f1633` 开始，确认工作区干净且本地与远程一致；没有重新初始化 Git，也没有改写提交历史。
- 采用 `Shape -> StyledShape -> 五种叶子/GroupShape` 的继承层次。所有几何字段为私有字段，只通过只读 getter 和类型自身的 `setAttribute` 白名单修改。
- `move` 与 `scale` 在修改前验证参数。`GroupShape` 先验证一次参数，再通过 `Shape` 多态递归子项，命令层无需再判断容器类型。
- `SvgDocument` 采用 `Map<string, Shape>` 和 `Map<string, Shape | null>` 分别维护大小写敏感的 ID 索引和父子关系；根节点顺序使用独立有序数组。
- 父关系没有存放为 `Shape.parent` 可写字段，而是集中存于 `SvgDocument` 私有索引。代价是图形对象脱离文档后不携带父信息，收益是全局唯一性和整树增删能够原子提交。
- 组样式语义初稿存在“递归改子项”和“仅设置 g 自身”两种选择。需求只要求容器的 move/scale 递归；因此采用 SVG 标准语义，仅设置 `g` 容器自身样式，由 SVG 继承规则影响未显式覆盖的后代，不在领域层强制覆盖子项样式。

首轮代码完成后，`npm run build` 通过，Vitest 为 6 个测试文件、33 项测试通过。

### 轮次 4：自审与纠正（2026-10-23）

- 自审代码时发现 `SvgDocument` 构造函数通过 `Shape["parsePositiveNumber"]` 绕过 `protected` 限制完成画布尺寸校验。该写法可以编译，但依赖 TypeScript 的索引访问绕过访问控制，违背字段封装和清晰依赖的目标。已改为 `SvgDocument` 自己持有的私有画布尺寸校验方法。
- 增加全项目 `npx tsc -p tsconfig.json --noEmit` 检查，发现 `SvgDocument.test.ts` 有未使用的 `DomainError` 导入。Vitest 转译不报此问题，严格类型检查会失败；删除导入后重新验证通过。
- 同时补充访问者多态测试、非有限 movement 的原子性测试和“领域层没有 `box` 文件/关键字”的架构测试。最终测试为 36 项，其中 33 项为领域行为/架构测试，3 项为原有工程 scaffold 测试。
- 全程未修改 `application`、`svg`、`cli` 或入口文件，第二阶段改动范围保持在领域层与对应测试/文档内。

### 轮次 5：领域接入 CLI 前的接口审查（2026-10-23）

- 逐项检查现有 `Shape`、`SvgDocument` 和测试后，确认创建、删除、查询、父子关系和递归操作已有足够接口，不重写领域图形逻辑。
- 发现现有 `scale` 只验证 factor 本身，极大但仍有限的 factor 可能把坐标或尺寸乘成 `Infinity`；Group 逐子项缩放还可能出现前几个子项成功、后一个失败的部分修改。
- 最小修改领域：为 `Shape` 增加公开的无副作用缩放预检契约 `assertCanScale`，叶子预计算并检查所有缩放结果，Group 递归预检全部后代后才执行缩放。新增 `NUMERIC_OVERFLOW` 领域错误。
- 该修改保持 Shape 多态调用不变，应用 `scale` 命令仍只调用 `shape.scale(factor)`，不增加类型分支。

### 轮次 6：应用层首轮实现与编译纠正（2026-10-23）

- 按职责新增 `CommandRegistry`、`ShapeFactory`、`EditorSession`、命令上下文/结果/接口，以及七个独立命令类；CLI 新增词法器、解析错误和 REPL。
- 初次编译失败：多个命令类错误地把局部变量命名为 `arguments`，严格模式类体禁止该标识符；同时可选数组索引在 `rejectUsage()` 后未稳定收窄，产生字符串可能为 `undefined` 的错误。
- 纠正为 `commandArguments` 命名，并在 `CommandArguments` 中新增 `required(index): string`，统一完成索引校验和类型收窄。随后 `npm run build` 与全项目类型检查通过。
- 实现前自审发现容器判断最初计划用“是否存在 `appendChild/children`”做结构探测，叶子也满足这些成员，会误判；改为仅在应用边界查询容器时使用 `shape instanceof GroupShape`。几何操作仍未按类型分支。

### 轮次 7：自动化测试失败与纠正（2026-10-23）

- 首次运行应用与 CLI 测试：11 个测试文件、64 项中 63 项通过。失败项是“连续命令”测试把初始宽度 100 经 2 倍缩放后的期望误写为 400，实际正确值为 200。
- 全项目类型检查同时发现测试误调用不存在的 `SvgDocument.findRoot`；该调用只是冗余状态断言，删除后以对象身份不变验证替代。
- 修正的是测试期望和测试代码，而不是为了让错误断言通过而修改业务实现。修正后 11 个文件、64 项全部通过。
- 新增测试覆盖六种创建、`in` 容器、ID/容器/类型错误、参数错误、move/scale/set/delete、嵌套 Group、失败状态不变、连续命令、无文档、未知命令、词法解析、真实流式 REPL、依赖隔离和缩放溢出原子性。

### 轮次 8：手动验收与架构影响（2026-10-23）

- 通过 `npm run cli` 管道实际回放课程正常序列；启动行、提示符、创建、移动、缩放、属性修改、删除和 help 输出均符合本阶段范围。
- 在同一文档上继续执行重复 ID、负宽度、缺失图形、`scale 0`、`hexagon` 五类错误，全部输出 `error:`；随后 `set r1 fill blue` 成功，证明 REPL 未退出且原文档仍可编辑。
- `git diff` 范围分为：domain 的缩放预检及测试、application 命令体系、cli 解析/REPL、`main.ts` 组装和文档。没有修改 `svg` 模块，也没有提前实现 tree/show/save/undo。
- 依赖检查：domain 无外层导入；application 不导入 CLI、SVG 或 Node API；CLI 不直接导入 domain，只依赖应用的 `CommandExecutor` 与错误文本。

### 轮次 9：第四阶段前置问题复现（2026-10-23）

- 人工审查提出两个风险后，先新增 `treeInvariant.test.ts`，没有先改实现。测试直接调用已入档 `GroupShape.appendChild/removeChild`，并用嵌套 Group 的第一个安全、第二个溢出的移动场景验证原子性。
- 首轮运行 3 项测试全部失败：直接增删确实成功；极大有限偏移把后一个子项变成 `Infinity`，且前一个子项已经被移动。这证明两个问题都真实存在，而非仅理论风险。
- 结构修复采用 managed 所有权约束：未入档 Group 保留原有 append/remove 构建能力；进入文档后公开修改被拒绝，`SvgDocument` 通过受控内部入口维护两个索引。回归测试验证直接修改失败时根顺序、父关系和 ID 索引均不变。
- 移动修复增加 `assertCanMove` 和 `movedValue`。叶子先计算全部新坐标并验证有限，嵌套 Group 先递归验证整棵树，再执行实际移动。原 3 项回归测试随后全部通过。

### 轮次 10：组合与排序结构 API（2026-10-23）

- 设计初稿只考虑同父节点分组，无法满足课程允许跨父容器分组的要求。最终明确策略：同父时在最早原成员位置插入新 Group；跨父时把新 Group 追加到根末尾。子项内部不在最终版本中采用参数输入顺序，详见轮次 13。
- 跨父分组初稿用“修改前根节点长度”作为根末尾索引；自审发现若成员中包含根节点，移除后索引会越界。改为预计算并从根长度扣除将被移除的根成员数，保持“先验证、后修改”。
- 所有结构操作集中在 `SvgDocument`：分组、解除分组、移动归属和前后排序均预先判断重复 ID、缺失节点、祖先/后代、父索引和插入位置。Application 新增五个命令，仅解析参数并调用这些领域 API。
- `ungroup` 保留课程特例：任何 SVG 根级 Group 都拒绝，错误文本为 `cannot ungroup top-level container: <id>`；普通嵌套 Group 在原子项位置提升直接子项。
- `addto` 对已经直接属于目标 Group 的图形采用“移动到末尾”语义；若已在末尾则为无操作。front/back 只对真实兄弟数组做去尾/插首，不引入 zIndex。
- 领域结构测试 16 项与应用组合测试 8 项首次运行即通过；连同前置回归测试，本轮新增 27 项验证全部通过。

### 轮次 11：第四阶段全量回归与手动验收（2026-10-23）

- 全量测试达到 14 个文件、92 项全部通过；`npm run build` 与包含测试文件的全项目 TypeScript 检查通过。
- `npm run cli` 实际回放附件中的正常组合序列：group、递归 move、addto、front/back、嵌套 ungroup 均返回成功。
- 实际回放顶层 Group 场景，`ungroup top` 正确输出 `error: cannot ungroup top-level container: top`。
- `help` 只列出 Phase 4 真实可用命令，没有提前出现 tree/show/save/undo。
- Composite 设计差异已明确：几何 Composite 通过 Shape 多态的 move/scale/set 统一处理；树结构 Composite 会修改全局 ID/父/兄弟索引，因此必须经过文档聚合根验证和提交，不能仅调用 Group 的局部数组方法。

### 轮次 12：入档结构入口加固（2026-10-23）

- 第一版 managed 修复已经阻止常规 `appendChild/removeChild`，但自审发现内部方法仍是普通 public 方法，外部可以尝试直接调用而绕过托管检查。
- 在不改变公开 Group 构建接口的前提下，`GroupShape` 改为使用 JavaScript 私有字段保存文档 capability token；`appendChildForDocument/insertChildForDocument/removeChildForDocument` 必须携带完全相同的 token，绑定和释放也通过 token 校验。
- `SvgDocument` 自己持有不可从外部读取的 token，并在子树注册、分组、移动、解除分组和删除时统一传递。Architecture 测试继续确保 Application/CLI 不调用任何 Group 内部结构方法。
- 回归测试新增“伪造空 token 仍被拒绝”。能力令牌加固后全量 92 项测试仍全部通过。

### 轮次 13：group 顺序与原始需求一致性审查（2026-10-23）

- 重新以 `phase_cli_1.md` 的“从各自原父容器摘出，保持相对顺序”为最高依据，对 `a,b,c` 中执行 `group newGroup c a` 增加回归测试。
- 修复前测试真实失败，实际新 Group 子顺序为 `c,a`。这会反转两个成员的 SVG 绘制层级，与课程文字要求不一致。
- 最小修复不改命令语法：所有成员在验证后先映射到当前文档树的前序位置，再按该位置排序。同父时自然恢复原兄弟顺序；跨父时使用整棵文档树的绘制前序，避免参数排列影响结果。
- 同父分组仍锚定在最早原成员位置；跨父分组仍把新 Group 追加到根末尾。成员相对顺序与 Group 插入位置是两个独立语义。
- 新增 `a,b,c → group newGroup c a → a,c` 回归断言，并同步修正同父、跨父和 Application 测试期望；旧测试没有被简单放宽。
- 审查同时强化运行期测试：managed Group 对伪造 token 的 append/insert/remove/bind/release 全部拒绝，原生私有字段不出现在对象属性名中。group/ungroup/addto 的失败测试补充了形状几何状态断言。

### 轮次 14：第五阶段历史架构实现（2026-10-23）

- 设计初稿考虑为每个命令编写逆操作，但删除、重排、跨父分组和递归变换的逆状态复杂。最终采用 Session 统一事务 + 完整 Memento，保持一命令一类的 Command 体系不变。
- 新增 `DocumentSnapshotter`/`ShapeSnapshotVisitor` 捕获六种图形、画布尺寸和完整层级；`ShapeFactory.restore` 复用原图形构造映射集中恢复类型，没有新增散落类型 switch。
- 每个既有编辑命令只增加一行 `category = "edit"`；InitCommand、HelpCommand 和新 Undo/RedoCommand 分别声明其余三类。十个编辑命令的 execute 实现均未改写。
- 文档快照中的对象和数组均冻结；测试验证修改原文档不会影响快照、快照对象不能被外部写入，并验证恢复后 ID、父关系、顺序、样式、文本和 Group capability token 均正确。

### 轮次 15：实际失败与纠正（2026-10-23）

- 首轮编译暴露 `ShapeVisitor<T>` 的泛型推断问题：实现对具体快照子类型返回值时，递归传给 Shape 基类会被推断成单一 Rect 快照。改为显式 `accept<ShapeSnapshot>`，保持一个访问者处理所有图形。
- 旧测试仍断言 undo 是未知命令、help 不含 undo；第五阶段这是预期功能变化，更新为 save/tree 等仍未实现命令，并确认 help 显示 undo/redo。没有删除旧测试。
- 架构测试最初禁止 Application 出现任何 Group append；但 ShapeFactory 恢复一个尚未入档的 Group 子树必须使用该合法构建接口。测试改为继续禁止命令/Session 绕过文档，同时允许 Factory 仅构建未入档对象。
- 跨父结构历史测试的期望顺序初稿写错；按第四阶段确定的文档前序实际为 `nested, root, tail`，修正测试期望而非业务实现。
- 自审发现保留的 `CommandRegistry.execute` 可让调用方绕过 Session 历史事务；移除该公开旁路，只保留 `resolve`，使 `EditorSession.execute` 成为唯一执行入口。
- 全量专项测试稳定后，升级为 17 个测试文件、118 项通过。

### 轮次 16：CLI 撤销与 IO 屏障验收（2026-10-23）

- 实际回放两步 undo/redo：第一次 undo 恢复 move 前坐标，第二次恢复 group 前结构；两次 redo 依次恢复。
- 实际回放 undo → 新编辑 → redo，最终 redo 输出 `error: nothing to redo`。
- 实际回放 init → undo，以及再次 init 后 undo，均输出 `error: undo not allowed after io command`。
- 手工验收之前增加自动化测试，覆盖 init 失败保留旧历史、IO 后失败编辑不解除屏障、首个成功编辑解除屏障、恢复失败不移动栈指针、中途异常回滚和普通验证失败保持对象身份。
- 最后补充 CommandHistory 栈重置、真实 CLI undo/redo 流、before/after 快照捕获失败与执行旁路架构测试，最终为 17 个测试文件、123 项全部通过。

### 轮次 17：第六阶段 IO 架构实现（2026-10-26）

- Application 新增同步 `DocumentReader`/`DocumentWriter` 端口、`SvgReadResult` 和 loadedPath 状态；EditorSession 仍是唯一命令入口。
- 静态 `document` 分类继续处理 read/save；canvas 保持 `readOnly` 分类，但通过 `CommandResult.effect` 在执行后声明是否实际修改文档。Session 不按命令名判断。
- Reader 使用 `@xmldom/xmldom`，先拒绝 DTD/ENTITY，再构建完整候选文档。显式 ID 先全量收集并查重，缺失 ID 再按文档顺序分配，避让所有显式 ID。
- `ShapeFactory.createFromSvg` 成为命令创建、快照恢复之外的统一 SVG 标签入口，严格校验支持属性；transform、未知元素、叶子子元素和不能无损表达的属性显式失败。
- Writer 使用独立 `SvgShapeSerializer` 访问者输出 XML；样式省略保持 undefined，text/属性值分别转义。文件采用同目录临时文件 + rename，且拒绝把目录作为文件覆盖。
- loadedPath 只由成功 read 更新；显式 save 到其他路径不改变后续无参 save 目标；未 read 的无参 save 明确失败。

### 轮次 18：实际失败与纠正（2026-10-26）

- 专项首轮 21/36 通过。`@xmldom/xmldom` 类型声明包含 `getAttributeNames()`，但当前运行时 Element 未实现；改为遍历 `attributes.item()`，避免依赖不存在的 DOM 方法。
- Writer 首轮测试在 Group 已入档后直接 appendChild，被第四阶段所有权约束正确拒绝；测试改用 `SvgDocument.addShape(text, group)`，没有放宽领域约束。
- Reader 全类型测试把“外层 Group + 内层 Group + 五叶子”的数量误写为 6，实际正确为 7；修正断言。
- 为严格满足非法 XML 失败策略，把 parser 的 warning 也从容忍改为失败，避免带病读取。
- 发现叶子元素包含子元素时会静默忽略，增加显式拒绝；发现 Writer 可能把目录当作可覆盖目标，增加 regular-file 检查和临时文件清理测试。

### 轮次 19：第六阶段全量与 CLI 验收（2026-10-26）

- 全量测试达到 22 个测试文件、161 项全部通过；构建和包含测试的严格类型检查通过。
- 真实 CLI 会话 A 创建两节点流程图，tree/show 输出正确中文与几何属性，保存后 undo 被 IO 屏障拒绝。
- 新 CLI 进程会话 B read 回完整层级，move node2 后 undo/redo 正常，save updated.svg 后 undo 被屏障拒绝。
- 会话 C 验证 canvas 查询不触发屏障、修改后显示新尺寸，undo 被拒绝。
- Windows PowerShell 5.1 默认管道代码页曾把中文参数变成 `??`；设置 UTF-8 管道编码后同一会话完整通过。该问题是终端环境，不修改编辑器协议。
- 最后补充 read 清空旧历史、SVG 适配器依赖和只读屏障保持测试，最终为 23 个测试文件、165 项全部通过。

## 5. 一致性自查

本节在每个开发阶段结束时更新；当前为 Phase 6 状态。

1. 模块划分：domain 保留类层次并负责缩放/移动预检、受控树结构和全局索引；application 具有会话、命令、端口、工厂、快照/历史、显示格式化；svg 实现 Reader/Writer/Serializer；cli 保持词法器与 REPL。实际结构与方案一致。
2. 依赖方向：domain 无 `node:*`、application、SVG、CLI 导入；application 可依赖 domain，无 CLI/SVG/Node API 导入；CLI 只依赖 application 接口和 Node 标准流/readline，没有直接导入 domain。`domainArchitecture.test.ts` 与 `cliArchitecture.test.ts` 自动检查。
3. 分派集中：命令名只通过 `CommandRegistry` 映射；CLI/快照/SVG 标签的图形创建集中到 `ShapeFactory`；XML 输出通过访问者。application/CLI 中没有 `switch`。
4. 结构修改集中：Application 源码不调用 Group 的 append/remove 内部入口；五个结构命令调用 `SvgDocument` 聚合 API。已入档 Group 的直接公开修改由回归测试验证为拒绝。
5. 历史集中：CLI 不访问历史栈；`CommandHistory` 和 Memento 只在 Application 中；Domain 不知道 undo/redo。`EditorSession.execute` 是唯一公共执行入口，`CommandRegistry` 只负责解析命令对象。
6. 快照分派：捕获通过 ShapeVisitor 双重分派，恢复通过现有 `ShapeFactory` 的集中类型映射；没有新增图形类型 switch，也没有依赖 SVG 文件序列化。
7. IO 分派：Application 端口隔离具体文件与 XML 实现；read 失败不提交候选文档；save 先临时文件后替换；`CommandResult.effect` 统一支持 canvas 动态 IO 语义。
8. 阶段边界：Phase 1 全部 CLI 命令已实现；`box` 插件和最终验收尚未实现。
9. 错误与状态：应用边界把领域错误归一为 `ApplicationError`；CLI 捕获所有命令错误并继续循环。测试覆盖编辑失败、快照恢复失败、历史空栈、XML/文件失败、IO 屏障、对象身份与中途异常回滚。

## 6. 质量保证手段

阶段 1 的验证命令：

```text
npm install
npm run build
npm test
npm run cli
git diff --check
git status --short
```

第一阶段测试覆盖：npm 脚本契约、计划目录存在性、应用标识类可实例化。功能验收项均明确标记为后续阶段，不计算为已完成。

后续质量门槛：领域单元测试覆盖类型与 Composite；命令测试覆盖原子性和历史；SVG 测试覆盖解析、警告与 round-trip；CLI 集成测试回放课程 transcript。最终报告中记录真实命令输出、提交 hash 和未覆盖风险。

### Phase 1 实际验证结果（2026-10-23）

| 命令 | 结果 |
|---|---|
| `npm install --no-audit --no-fund` | 成功安装 55 个包并生成 `package-lock.json` |
| `npm run build` | 退出码 0，TypeScript 无诊断 |
| `npm test` | 1 个测试文件、3 个测试全部通过 |
| `npm run cli` | 退出码 0，输出 `svg-editor 0.1` 和 Phase 1 占位提示 |
| `git diff --check`（暂存后执行 `--cached --check`） | 提交前检查空白错误 |

上述测试只证明 Phase 1 工程契约，不证明图形编辑、命令历史或 SVG IO 已实现。

### Phase 2 实际验证结果（2026-10-23）

| 命令 | 结果 |
|---|---|
| `npm run build` | 退出码 0，领域代码通过 TypeScript 严格编译 |
| `npm test` | 6 个测试文件、36 项测试全部通过，其中 33 项为领域行为/架构测试 |
| `npx tsc -p tsconfig.json --noEmit` | 退出码 0，包含测试文件的全项目严格类型检查通过 |
| `git diff --cached --check` | 提交前检查新增领域代码和测试的空白错误 |
| 领域导入检查 | `src/domain` 未依赖 `node:*`、`application`、`svg` 或 `cli` |

本阶段只证明领域模型行为，命令行参数解析、命令历史、SVG 读写、tree/show 显示和插件仍属于未完成需求。

### Phase 3 实际验证结果（2026-10-23）

| 命令/验证 | 结果 |
|---|---|
| `npm run build` | 退出码 0 |
| `npm test` | 11 个测试文件、64 项测试全部通过 |
| `npx tsc -p tsconfig.json --noEmit` | 退出码 0，包含测试文件 |
| `npm run cli` 正常序列 | 启动文案、提示符和 7 个功能交互正常 |
| `npm run cli` 错误序列 | 5 类错误均带 `error:`，随后编辑仍成功 |
| 依赖导入检查 | domain、application、CLI 方向符合分层规则 |
| `git diff --cached --check` | 提交前检查新增源码、测试和文档的空白错误 |

本阶段测试覆盖真实 REPL 输入流、双引号参数、注释/空行、错误后继续、六种图形、`in`、ID 与容器错误、move/scale/set/delete、Group 递归操作、参数校验、未初始化文档、未知命令、失败原子性和缩放溢出。

仍未完成：tree/show、canvas、read/save、group/ungroup/addto、front/back、CommandHistory、undo/redo、IO 屏障、SVG round-trip 和 box 插件。

### Phase 4 实际验证结果（2026-10-23）

| 命令/验证 | 结果 |
|---|---|
| 前置问题回归测试首轮 | 3 项全部失败，真实复现树索引绕过与 Group 部分移动 |
| 修复后定向测试 | 树不变量、结构操作、应用组合命令共 27 项通过 |
| `npm run build` | 退出码 0 |
| `npm test` | 14 个测试文件、93 项全部通过 |
| `npx tsc -p tsconfig.json --noEmit` | 退出码 0，包含测试文件 |
| CLI 正常结构序列 | group/addto/front/back/ungroup 实际成功 |
| CLI 根级 ungroup | 按规定拒绝顶层 Group |
| `git diff --cached --check` | 提交前检查空白错误 |

新增结构测试覆盖同父/跨父分组、容器嵌套、原始绘制顺序、组内 move/scale、失败原子性、锚定位置、嵌套 ungroup、空 Group、addto 跨容器和同容器、循环拒绝、根级拒绝、front/back 根级与嵌套排序、重复边界操作，以及真实 CLI 连续流程。

仍未完成：tree/show、canvas、read/save、CommandHistory、undo/redo、IO 屏障、SVG round-trip、插件和 box。

### Phase 5 实际验证结果（2026-10-23）

| 命令/验证 | 结果 |
|---|---|
| `npm run build` | 退出码 0 |
| `npm test` | 17 个测试文件、123 项全部通过 |
| `npx tsc -p tsconfig.json --noEmit` | 退出码 0，包含测试文件 |
| CLI 两步 undo/redo | move/group 状态按顺序恢复与重放 |
| CLI undo → 新编辑 → redo | redo 报 `nothing to redo` |
| CLI init barrier | undo/redo 均报 `undo not allowed after io command` |
| `git diff --check` | 提交前检查空白错误 |

专项覆盖六种图形完整快照、快照不可变、恢复顺序/样式/文本/父子关系/Group token、十类编辑命令撤销重做、复杂结构、redo 清理、失败编辑原子性、空栈、IO 屏障、init 失败保留历史、恢复失败不移动栈指针及中途异常回滚。

仍未完成：tree/show、canvas、read/save、IO 命令的 SVG round-trip、插件和 box。

### Phase 6 实际验证结果（2026-10-26）

| 命令/验证 | 结果 |
|---|---|
| `npm run build` | 退出码 0 |
| `npm test` | 23 个测试文件、165 项全部通过 |
| `npx tsc -p tsconfig.json --noEmit` | 退出码 0，包含测试文件 |
| SVG Reader | 六类图形、嵌套、自动 ID、XML/属性/文件错误共 14 项测试通过 |
| SVG Writer | 全类型、转义、覆盖、目录拒绝、临时文件清理共 4 项通过 |
| Round-trip | DocumentSnapshot 语义完全相同 |
| CLI 会话 A | tree/show 正确，save 后 undo 被屏障拒绝 |
| CLI 会话 B | read 后结构与保存前一致，move undo/redo 正常，save 后屏障生效 |
| CLI 会话 C | canvas 查询无屏障，修改后屏障生效 |
| `git diff --check` | 提交前检查空白错误 |

