# CLI 重构指标

数据取自 Git 树 `62aaa8f`（refs/tags/final）与 `4166ad5`（a4a2f83）。

统计范围包括 CLI 运行源码、插件清单、装配配置和构建资产脚本。测试、文档、依赖包、锁文件和构建产物均排除。VS Code 扩展由 Git 单独统计文件数。

行数统计物理行。圈复杂度按有函数体的函数或方法每个计 1，另加条件、循环、case、catch、三元表达式及短路运算符各 1。JSON 的复杂度为 0。

| 分类 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 内核 | 4035 | 3448 | -587 | 577 | 556 | -21 |
| 装配处 | 59 | 457 | 398 | 0 | 136 | 136 |
| 插件 | 0 | 793 | 793 | 0 | 152 | 152 |

VS Code 扩展跟踪文件数为 0 → 23。

| 文件 | 分类 | 职责 | 基线行数 | 当前行数 | 复杂度增量 |
| --- | --- | --- | ---: | ---: | ---: |
| `plugins.config.json` | 装配处 | 方式 B 的插件配置和顺序 | 0 | 8 | 0 |
| `scripts/build-plugin-assets.mjs` | 装配处 | 启动入口、插件配置或构建资产 | 0 | 34 | 10 |
| `src/AppInfo.ts` | 内核 | 命令行交互或版本标识 | 5 | 5 | 0 |
| `src/application/ApplicationError.ts` | 内核 | 命令分发、会话、图形或显示流程 | 19 | 19 | 0 |
| `src/application/CommandArguments.ts` | 内核 | 命令分发、会话、图形或显示流程 | 81 | 81 | 0 |
| `src/application/CommandContext.ts` | 内核 | 命令分发、会话、图形或显示流程 | 15 | 18 | 0 |
| `src/application/CommandExecutor.ts` | 内核 | 命令分发、会话、图形或显示流程 | 5 | 5 | 0 |
| `src/application/CommandRegistry.ts` | 内核 | 命令分发、会话、图形或显示流程 | 34 | 35 | 1 |
| `src/application/CommandResult.ts` | 内核 | 命令分发、会话、图形或显示流程 | 8 | 9 | 0 |
| `src/application/EditorCommand.ts` | 内核 | 命令分发、会话、图形或显示流程 | 15 | 17 | 0 |
| `src/application/EditorSession.ts` | 内核 | 命令分发、会话、图形或显示流程 | 165 | 174 | 2 |
| `src/application/ShapeDetailsVisitor.ts` | 内核 | 命令分发、会话、图形或显示流程 | 90 | 0 | -12 |
| `src/application/ShapeFactory.ts` | 内核 | 命令分发、会话、图形或显示流程 | 457 | 104 | -14 |
| `src/application/ShapeSummaryVisitor.ts` | 内核 | 命令分发、会话、图形或显示流程 | 52 | 0 | -11 |
| `src/application/ShapeTypeNameVisitor.ts` | 内核 | 命令分发、会话、图形或显示流程 | 33 | 0 | -6 |
| `src/application/ShowFormatter.ts` | 内核 | 命令分发、会话、图形或显示流程 | 8 | 10 | 1 |
| `src/application/TreeFormatter.ts` | 内核 | 命令分发、会话、图形或显示流程 | 37 | 46 | 7 |
| `src/application/commands/AddToGroupCommand.ts` | 内核 | 对应命令的参数和执行语义 | 30 | 29 | 0 |
| `src/application/commands/BackCommand.ts` | 内核 | 对应命令的参数和执行语义 | 25 | 24 | 0 |
| `src/application/commands/CanvasCommand.ts` | 内核 | 对应命令的参数和执行语义 | 47 | 47 | 0 |
| `src/application/commands/CreateShapeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 57 | 51 | 0 |
| `src/application/commands/DeleteShapeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 26 | 25 | 0 |
| `src/application/commands/FrontCommand.ts` | 内核 | 对应命令的参数和执行语义 | 25 | 24 | 0 |
| `src/application/commands/GroupCommand.ts` | 内核 | 对应命令的参数和执行语义 | 29 | 29 | 0 |
| `src/application/commands/HelpCommand.ts` | 内核 | 对应命令的参数和执行语义 | 29 | 29 | 0 |
| `src/application/commands/InitCommand.ts` | 内核 | 对应命令的参数和执行语义 | 35 | 35 | 0 |
| `src/application/commands/MoveShapeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 27 | 26 | 0 |
| `src/application/commands/ReadCommand.ts` | 内核 | 对应命令的参数和执行语义 | 33 | 33 | 0 |
| `src/application/commands/RedoCommand.ts` | 内核 | 对应命令的参数和执行语义 | 21 | 21 | 0 |
| `src/application/commands/SaveCommand.ts` | 内核 | 对应命令的参数和执行语义 | 38 | 39 | 0 |
| `src/application/commands/ScaleShapeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 26 | 25 | 0 |
| `src/application/commands/SetAttributeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 30 | 31 | 2 |
| `src/application/commands/ShowCommand.ts` | 内核 | 对应命令的参数和执行语义 | 29 | 29 | 0 |
| `src/application/commands/TreeCommand.ts` | 内核 | 对应命令的参数和执行语义 | 33 | 27 | 0 |
| `src/application/commands/UndoCommand.ts` | 内核 | 对应命令的参数和执行语义 | 21 | 21 | 0 |
| `src/application/commands/UngroupCommand.ts` | 内核 | 对应命令的参数和执行语义 | 24 | 24 | 0 |
| `src/application/extensions/AttributeHandler.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 9 | 0 |
| `src/application/extensions/AttributeHandlers.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 25 | 6 |
| `src/application/extensions/ExtensionRegistry.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 22 | 3 |
| `src/application/extensions/Plugin.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 21 | 0 |
| `src/application/extensions/ShapeProvider.ts` | 内核 | 形状处理契约或创建、读写、显示实现 | 0 | 28 | 0 |
| `src/application/extensions/SvgAttributes.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 42 | 11 |
| `src/application/extensions/TreeDecorator.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 13 | 0 |
| `src/application/history/CommandHistory.ts` | 内核 | 快照与撤销重做 | 68 | 68 | 0 |
| `src/application/history/DocumentSnapshot.ts` | 内核 | 快照与撤销重做 | 18 | 18 | 0 |
| `src/application/history/DocumentSnapshotter.ts` | 内核 | 快照与撤销重做 | 31 | 25 | 0 |
| `src/application/history/HistoryEntry.ts` | 内核 | 快照与撤销重做 | 10 | 10 | 0 |
| `src/application/history/ShapeSnapshot.ts` | 内核 | 快照与撤销重做 | 64 | 7 | 0 |
| `src/application/history/ShapeSnapshotVisitor.ts` | 内核 | 快照与撤销重做 | 99 | 0 | -8 |
| `src/application/io/DocumentReader.ts` | 内核 | SVG 读写端口或适配 | 5 | 5 | 0 |
| `src/application/io/DocumentWriter.ts` | 内核 | SVG 读写端口或适配 | 5 | 5 | 0 |
| `src/application/io/SvgReadResult.ts` | 内核 | SVG 读写端口或适配 | 11 | 11 | 0 |
| `src/application/plugin-api.ts` | 内核 | 公开扩展契约、注册表或通用支持 | 0 | 17 | 0 |
| `src/cli/CliApplication.ts` | 内核 | 命令行交互或版本标识 | 70 | 70 | 0 |
| `src/cli/CliParsingError.ts` | 内核 | 命令行交互或版本标识 | 6 | 6 | 0 |
| `src/cli/CommandLexer.ts` | 内核 | 命令行交互或版本标识 | 60 | 60 | 0 |
| `src/domain/DomainError.ts` | 内核 | 领域图形或文档不变量 | 23 | 23 | 0 |
| `src/domain/Shape.ts` | 内核 | 领域图形或文档不变量 | 175 | 184 | 2 |
| `src/domain/ShapeVisitor.ts` | 内核 | 领域图形或文档不变量 | 15 | 15 | 0 |
| `src/domain/SvgDocument.ts` | 内核 | 领域图形或文档不变量 | 568 | 573 | 1 |
| `src/domain/shapes/CircleShape.ts` | 内核 | 领域图形或文档不变量 | 88 | 89 | 0 |
| `src/domain/shapes/EllipseShape.ts` | 内核 | 领域图形或文档不变量 | 102 | 103 | 0 |
| `src/domain/shapes/GroupShape.ts` | 内核 | 领域图形或文档不变量 | 168 | 178 | 3 |
| `src/domain/shapes/LineShape.ts` | 内核 | 领域图形或文档不变量 | 106 | 107 | 0 |
| `src/domain/shapes/RectShape.ts` | 内核 | 领域图形或文档不变量 | 102 | 103 | 0 |
| `src/domain/shapes/StyledShape.ts` | 内核 | 领域图形或文档不变量 | 64 | 64 | 0 |
| `src/domain/shapes/TextShape.ts` | 内核 | 领域图形或文档不变量 | 86 | 87 | 0 |
| `src/host/CodePlugins.ts` | 装配处 | 方式 A 的插件集合与装配顺序 | 0 | 12 | 0 |
| `src/host/PluginLoader.ts` | 装配处 | 配置解析、模块加载、激活校验与原子注册 | 0 | 309 | 114 |
| `src/host/createEditor.ts` | 装配处 | 组装内置命令、形状和 CLI 会话 | 0 | 73 | 4 |
| `src/main.ts` | 装配处 | 启动入口、插件配置或构建资产 | 59 | 21 | 8 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 75 | 17 |
| `src/plugins/builtin-shapes/CircleProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 40 | 4 |
| `src/plugins/builtin-shapes/EllipseProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 42 | 4 |
| `src/plugins/builtin-shapes/GroupProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 30 | 4 |
| `src/plugins/builtin-shapes/LineProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 43 | 4 |
| `src/plugins/builtin-shapes/RectProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 42 | 4 |
| `src/plugins/builtin-shapes/TextProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 43 | 6 |
| `src/plugins/builtin-shapes/index.ts` | 插件 | 插件的激活入口 | 0 | 17 | 2 |
| `src/plugins/builtin-shapes/package.json` | 插件 | 包入口与贡献清单 | 0 | 16 | 0 |
| `src/plugins/dir/DirCommand.ts` | 插件 | 对应命令的参数和执行语义 | 0 | 37 | 13 |
| `src/plugins/dir/DirectoryAccess.ts` | 插件 | 目录访问端口和条目数据 | 0 | 9 | 0 |
| `src/plugins/dir/NodeDirectoryAccess.ts` | 插件 | Node 文件系统适配器 | 0 | 15 | 3 |
| `src/plugins/dir/index.ts` | 插件 | 插件的激活入口 | 0 | 14 | 2 |
| `src/plugins/dir/package.json` | 插件 | 包入口与贡献清单 | 0 | 11 | 0 |
| `src/plugins/modified-star/ModifiedStar.ts` | 插件 | 树行标签实现 | 0 | 72 | 30 |
| `src/plugins/modified-star/index.ts` | 插件 | 插件的激活入口 | 0 | 10 | 1 |
| `src/plugins/modified-star/package.json` | 插件 | 包入口与贡献清单 | 0 | 7 | 0 |
| `src/plugins/shape-box/BoxAttributes.ts` | 插件 | 复合图形的属性传播 | 0 | 18 | 7 |
| `src/plugins/shape-box/BoxProvider.ts` | 插件 | 形状处理契约或创建、读写、显示实现 | 0 | 55 | 13 |
| `src/plugins/shape-box/BoxShape.ts` | 插件 | 复合图形结构和部件不变量 | 0 | 64 | 15 |
| `src/plugins/shape-box/BoxTypeLabel.ts` | 插件 | 树行标签实现 | 0 | 10 | 3 |
| `src/plugins/shape-box/index.ts` | 插件 | 插件的激活入口 | 0 | 29 | 7 |
| `src/plugins/shape-box/package.json` | 插件 | 包入口与贡献清单 | 0 | 11 | 0 |
| `src/plugins/stats/StatsCommand.ts` | 插件 | 对应命令的参数和执行语义 | 0 | 36 | 7 |
| `src/plugins/stats/index.ts` | 插件 | 插件的激活入口 | 0 | 10 | 1 |
| `src/plugins/stats/package.json` | 插件 | 包入口与贡献清单 | 0 | 11 | 0 |
| `src/plugins/tree-box-label/BoxTypeLabel.ts` | 插件 | 树行标签实现 | 0 | 9 | 4 |
| `src/plugins/tree-box-label/index.ts` | 插件 | 插件的激活入口 | 0 | 10 | 1 |
| `src/plugins/tree-box-label/package.json` | 插件 | 包入口与贡献清单 | 0 | 7 | 0 |
| `src/svg/.gitkeep` | 内核 | SVG 读写端口或适配 | 1 | 1 | 0 |
| `src/svg/SvgDocumentReader.ts` | 内核 | SVG 读写端口或适配 | 265 | 246 | -2 |
| `src/svg/SvgDocumentWriter.ts` | 内核 | SVG 读写端口或适配 | 82 | 89 | 1 |
| `src/svg/SvgShapeSerializer.ts` | 内核 | SVG 读写端口或适配 | 134 | 32 | -8 |
