# 成员 4 · box 插件与属性处理

基于成员 2 的 `803d5aa` 开发。仓库在 `58e03bc` 和 `ea3c3b9` 已分别接入代码装配和配置装配。本次补齐插件公开接口、独立读回时的 ID 校验、真实 box 的事务测试和降级样例。内核、加载器、装配与树标签均沿用基线。

## 接入及交接

[插件入口](../src/plugins/shape-box/index.ts) 默认导出带 `activate` 的插件。成员 5 可以通过公开的 `shape.kind === "box"` 识别容器，或从该入口导入 `BOX_KIND` 和 `BoxShape`。根节点为 `null` 时应跳过。现有包内已注册 `box-type-label`，无需重复注册。

| [清单](../src/plugins/shape-box/package.json) | 调用位置 | 启用后的行为 | 禁用或失败时 |
| --- | --- | --- | --- |
| `shapes: box` | [ShapeFactory](../src/application/ShapeFactory.ts) 的 create、createFromSvg、toSvg、capture 和 restore | [BoxProvider](../src/plugins/shape-box/BoxProvider.ts) 创建、读写并恢复容器。可通过 options.fill 指定新框颜色，默认为 `#4a90d9` | 禁用后创建报 unknown shape type，读回使用普通 g。启用时结构非法则拒绝读入 |
| `attributes: box-attributes` | [AttributeHandlers.apply](../src/application/extensions/AttributeHandlers.ts) | [BoxAttributes](../src/plugins/shape-box/BoxAttributes.ts) 转发 fill 和 label | 未命中沿用原白名单，多重命中报冲突 |
| `decorators: box-type-label` | [TreeFormatter.format](../src/application/TreeFormatter.ts) | 现有装饰器在容器行追加 (box) | 禁用后普通 g 不显示该标签 |

## 设计决策与测试依据

- [ADR 0002](adr/0002-box-roundtrip.md) 规定两个必要部件是直接子节点。按 ID 和类型识别矩形与标题，允许其他子节点和嵌套 box。构造时拒绝同级重名和子项与容器重名。文档层在挂接前预检整棵子树，SVG 读取器对整个文件查重。缺少部件、类型错误或把部件放在孙级均拒绝读入，避免将损坏的 box 当作有效对象。直接删除、换父容器、重新分组必要部件和解散 box 均被拒绝。
- [ADR 0001](adr/0001-attribute-transactions.md) 规定按注册顺序查询，多个处理器命中时全部拒绝。单一命中时，`set n2 fill gold` 只改 `n2-rect`，`set n2 label "完成"` 只改 `n2-label`。一次 set 共享一对前后快照。中途抛错时恢复原文档，保留保存点和两侧历史，不执行默认写入。
- [box 测试](../tests/plugins/box.test.ts) 注册测试专用处理器，验证两个子部件同时修改后的一次撤销与重做。另一处理器在写完两处后抛错，测试随后执行 redo 和两次 undo，验证历史内容。普通图形的对照见[属性契约测试](../tests/plugins/attributeHandlers.test.ts)。

## 会话复现与降级

成员 6 可复用 [Phase 1 §6.1 版本 B 输入](transcript/cli-1-box.txt)和[预期输出](transcript/expected/cli-1-box.json)。[flowchart-box.svg](transcript/fixtures/flowchart-box.svg) 是该会话首次保存的结果。8 个元素包含外层分组、两个 box、两个矩形、两段文字和一条连线。标题已撤销为“处理数据”，矩形仍为 `#f5a623`。仓库的撤销回显为 `undo complete`，默认装配另有未保存标记，逐字节比较使用仓库预期输出。

构建后分别用 `node dist/main.js` 和 `node dist/main.js --no-plugins` 启动，在仓库根目录下执行同一段命令。

```text
read doc/transcript/fixtures/flowchart-box.svg
tree n2
set n2 label "完成"
tree n2
```

启用时显示 `g#n2 (box)`，标题更新为“完成”。禁用时显示 `g#n2`，设置 label 报 `error: unknown attribute: label`，仍可用 `set n2-label text "完成"` 修改标题。降级后另存会移除类型标记，再次启用插件也会按普通分组读回。

## 验证记录

在 macOS、Node.js 24.22.3 下，按锁文件安装依赖后执行以下命令。

```sh
npm test -- tests/plugins/box.test.ts tests/plugins/attributeHandlers.test.ts
npm test
node node_modules/typescript/bin/tsc --noEmit
npm run build
node scripts/verify-cli.mjs
node scripts/verify-cli.mjs --compiled
```

模块测试 15 项，全量 29 个文件共 192 项通过。类型检查与构建通过。源码及编译入口的四份会话均通过代码装配和配置装配的 stdout、SVG 字节对照。box 会话 stdout 的 SHA-256 前 12 位为 `dffa9c59a49a`。

## AI 协作记录

对照真实目录和 Git 历史后，复用既有插件与 ADR。单独调用 provider 时，曾观察到两个 `n1-rect` 同时进入容器。确认文件读取器已有全局查重后，把直接子项的校验放在 BoxShape 构造阶段，并用独立测试复现。配置测试也改为检查插件实际注册的 provider，避免手工创建同色实例导致测试误通过。
