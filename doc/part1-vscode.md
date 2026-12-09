# 第一部分：VSCode 插件实践（A.3 分析草稿）

> 对应扩展源码：[`vscode-svg/`](../vscode-svg/)  
> 对应需求：`phase_cli_2-研-1.md` 第一部分 A.1 / A.2 / A.3

---

## 1. 实现概述

| 需求 | 实现 | 位置 |
|---|---|---|
| A.1 `.svg` 文件显示 `[]` | `FileDecorationProvider`，返回 `badge: "[]"`；先判断扩展名，再用 `workspace.fs.stat` 排除目录 | [`SvgFileDecorationProvider.ts`](../vscode-svg/src/fileDecoration/SvgFileDecorationProvider.ts) |
| A.2 SVG 大纲 | `DocumentSymbolProvider` + 容错标签扫描器；节点带 `range` / `selectionRange` | [`SvgDocumentSymbolProvider.ts`](../vscode-svg/src/outline/SvgDocumentSymbolProvider.ts)、[`SvgOutlineParser.ts`](../vscode-svg/src/outline/SvgOutlineParser.ts) |
| 编辑后刷新 | VSCode 根据文档内容变化重新请求符号；provider 每次解析 `document.getText()`，包括未保存文本 | [`SvgDocumentSymbolProvider.ts`](../vscode-svg/src/outline/SvgDocumentSymbolProvider.ts) |
| 不完整 XML 不崩溃 | 解析器只做容错扫描；异常时 provider 返回 `[]` | [`SvgOutlineParser.ts`](../vscode-svg/src/outline/SvgOutlineParser.ts) |

文件标记只是 UI 元数据：扩展没有重命名文件，也没有写文件内容。

---

## 2. VSCode 与插件各自的职责

### VSCode 负责

- 维护 Explorer、编辑器文档模型、Outline 视图和文件事件；
- 决定何时向扩展查询数据；
- 渲染文件标记和大纲树；
- 处理点击、展开/折叠、主题和布局。

### 插件负责

- 在 `activate()` 中注册 provider；
- 对“这个文件要不要标记”给出 `FileDecoration`；
- 对“这个 SVG 文档的元素树是什么”给出 `DocumentSymbol[]`；
- 每次查询都使用当前文档文本，避免返回过期缓存；
- 不直接绘制 UI，不修改文件内容。

### 注册与调用过程

```text
扩展 activate()
  ├── window.registerFileDecorationProvider(provider)
  └── languages.registerDocumentSymbolProvider({ pattern: "**/*.svg" }, provider)

VSCode 渲染 Explorer
  └── provider.provideFileDecoration(uri)
        └── 返回 { badge: "[]", tooltip, propagate }

VSCode 打开/刷新 Outline
  └── provider.provideDocumentSymbols(document)
        ├── SvgOutlineParser.parse(document.getText())
        └── 映射为 DocumentSymbol（range + selectionRange + children）

用户编辑 SVG
  └── VSCode 文档模型发生变化
        └── Outline 由宿主调度重新请求 provideDocumentSymbols
              └── document.getText() 返回最新的未保存文本
```

关键点：**VSCode 是调用方，插件是被调用方**。插件不控制 UI 生命周期，只提供数据；注册通过 `context.subscriptions` 自动释放。`DocumentSymbolProvider` 没有 `onDidChangeDocumentSymbols` 事件；原实现自行声明的事件不被宿主订阅，已移除。实际刷新由 VSCode 的 Outline 文档监听与调度负责。

---

## 3. 文件装饰与经典 Decorator / Adapter 的对应关系

### 3.1 与经典 Decorator 的对比

| 维度 | 经典 Decorator（GoF） | VSCode 文件装饰 |
|---|---|---|
| 是否包装原对象 | 是，装饰器持有组件引用，实现同一接口 | 否，文件对象仍由 VSCode 持有 |
| 行为扩展方式 | 对象组合，可递归嵌套 | 独立 provider 返回 UI 元数据 |
| 客户端看到什么 | 替换后的装饰对象 | 原文件对象 + 渲染时附加的 badge |
| 生命周期 | 装饰对象与客户端同生命周期 | provider 注册一次，按需回调 |
| 是否改变原对象 | 不改变原对象，但替换客户端拿到的引用 | 不改变文件，只影响显示 |
| 模式归类 | Decorator | 更接近 Provider/Strategy；装饰由宿主渲染 |

结论：`FileDecorationProvider` **不是经典 Decorator**。它没有包装文件对象，也没有实现文件的同一接口；它是 VSCode 在渲染 Explorer 时查询的扩展点。把“badge”称为“装饰”是 UI 语义，不是 GoF 的对象组合语义。

### 3.2 与 Adapter 的对应关系

`provideFileDecoration(uri)` 把扩展看到的文件路径/状态适配成 VSCode 的 `FileDecoration`：

```text
URI + FileStat（扩展侧输入）
        ↓ 适配
FileDecoration { badge, tooltip, propagate }（VSCode 协议）
```

`provideDocumentSymbols(document)` 同样是把内部模型适配成 VSCode 协议：

```text
SvgOutlineNode { tag, id, offsets, children }（扩展内部模型）
        ↓ 适配
DocumentSymbol { name, kind, range, selectionRange, children }（VSCode 协议）
```

因此从职责看，**两个 provider 都承担 Adapter 角色**：目标接口是 VSCode 定义的 provider / DocumentSymbol / FileDecoration，适配对象是扩展自己的文件判断和 XML 树。从注册机制看，它们又是插件/策略式扩展点：VSCode 定义接口，插件提供实现，宿主在合适时机调用。

### 3.3 为什么不用经典 Decorator 实现文件标记

如果按经典 Decorator 做，需要包装一个“文件对象”并替换 Explorer 使用的引用；但 Explorer 的文件树由 VSCode 内部拥有，插件拿不到可替换的对象。VSCode 提供的是**查询式扩展点**，所以正确做法是实现 `FileDecorationProvider`，而不是包装文件对象。

---

## 4. Phase 1 解析、模型和遍历代码的复用评估

| Phase 1 模块 | 复用可能性 | 原因 |
|---|---|---|
| [`SvgDocumentReader`](../src/svg/SvgDocumentReader.ts) | 低 | 从文件读，对完整输入执行 Phase 1 支持子集的结构与属性校验，依赖 `ShapeFactory` 构造领域模型；不保留源码位置，也不能直接解析编辑器中的未保存文本 |
| [`Shape`](../src/domain/Shape.ts) / [`SvgDocument`](../src/domain/SvgDocument.ts) | 低–中 | 大纲只需要 XML 标签层级；领域模型包含 fill/stroke/几何等额外语义；可复用 id/属性命名规则，但模型本身超出需求 |
| [`ShapeVisitor`](../src/domain/ShapeVisitor.ts) / 遍历代码 | 低 | 遍历的是领域图形，不是任意 XML 元素；A.2 需要标签、属性和源码范围 |
| `@xmldom/xmldom` | 中 | 0.9.12 默认启用 locator，节点提供 `lineNumber` / `columnNumber`；可用于起始位置。仍需补齐元素结束偏移、标签名范围，以及编辑中不完整 XML 的恢复策略；不能说它没有位置信息 |
| 测试用 SVG、id/属性解析思路 | 中 | 可复用示例文件、id 唯一性规则、错误输入样例 |

### 结论

A.2 没有直接复用 Phase 1 的 reader/model/visitor，而是实现了一个独立的、位置感知的轻量标签扫描器。原因：

1. 大纲需要**源码位置**，Phase 1 reader 在构造领域模型时丢掉了位置；
2. 大纲需要**容错**，而 Phase 1 reader 面向完整文档校验；
3. 大纲处理的是**任意 XML 元素**，不是六种领域图形；
4. VSCode 扩展是独立包，直接引入 Phase 1 的 `ShapeFactory`/文件 IO 会增加耦合和构建复杂度。

可复用的是**规则和样例**：id 唯一性、属性解析、示例 SVG、异常输入测试思路。如果后续把 Phase 1 解析器重构成“从字符串解析 + 保留位置”的共享模块，再考虑让两部分共用。

---

## 5. 验证清单

- [x] Explorer 中 `.svg` 文件显示 `[]`；
- [x] 非 SVG 文件、普通目录、名为 `*.svg` 的目录不显示；
- [x] 文件名和文件内容不变（真实文件系统集成检查）；
- [x] Outline 显示 `svg > g#flow > rect#start` 等嵌套层级；
- [x] 无 id 元素只显示标签名（如 `text`）；
- [x] 点击 `rect#start` 定位到源码第 4 行第 6 列，`circle#dot` 定位到第 7 行第 8 列；
- [x] 未保存地修改 id 为 `edited` 并新增 `path#added`，Outline 自动更新；
- [x] 不完整 XML 时 UI 保留 `svg > g`，恢复完整文本后正常显示；真实 Extension Host 符号检查也通过；
- [x] `npm test` 通过（11 个用例，含数字实体和非法实体恢复）；
- [x] `npm run compile` 通过；
- [x] VSCode 1.147.0 界面操作验证（Explorer badge、Outline 点击定位）；
- [x] 截图保存到 `vscode-svg/docs/images/`。

命令证据见 [Extension Host 集成检查](verification/member1/vscode-host.txt)。运行使用临时用户数据、临时扩展目录和 SVG 副本；没有更改用户原来的 VSCode 工作区。VSCode 1.85 和 macOS/Linux 仍未验证。

---

## 6. 截图

2026-11-25 在真实 Extension Development Host 捕获：

1. [文件标记](../vscode-svg/docs/images/vscode-svg-badge.jpg)：Explorer 中 `demo.svg` 右侧 `[]`，`note.txt`、`sample.ts`、普通目录、`fake.svg` 目录无标记。
2. [大纲定位](../vscode-svg/docs/images/vscode-svg-outline.jpg)：Outline 完整嵌套树，点击 `rect#start` 后状态栏为第 4 行第 6 列。
3. [未保存编辑刷新](../vscode-svg/docs/images/vscode-svg-edit.jpg)：`rect#edited` 和 `path#added` 自动出现。
4. [不完整 XML](../vscode-svg/docs/images/vscode-svg-incomplete.jpg)：输入 `<svg><g><rect`，Outline 保留可恢复的 `svg > g`，扩展未崩溃。

演示工作区将 `*.svg` 关联到文本编辑器（`examples/.vscode/settings.json`）。本机默认的图像预览会在点击大纲时重新打开预览，因此演示与验收明确使用文本编辑器。

截图步骤见 [`vscode-svg/README.md`](../vscode-svg/README.md#截图)。
