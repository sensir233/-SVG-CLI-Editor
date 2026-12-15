# 成员 5 · 树标签插件

新建 box 时，`tree` 显示 `g#n1 (box) *`。保存后只保留 `(box)`。修改标题会给文字行、box 和上层容器加星，撤销回保存点后星号消失。保存点、祖先传播和拼接顺序见 [ADR 0003](adr/0003-tree-dirty.md)。

## 扩展点与实现

[TreeDecorator](../src/application/extensions/TreeDecorator.ts) 为树行提供可选后缀。[TreeFormatter.format](../src/application/TreeFormatter.ts) 每次渲染调用一次各实例的 `prepare({ current, saved })`，再逐行调用其返回的函数。根行传入 `null`，其余行传入图形。返回 `undefined` 时跳过该标签，全部禁用时沿用 Phase 1 的树输出。

| `contributes.decorators` 注册名 | 核心实现 | 插件入口与清单 |
| --- | --- | --- |
| `modified-star` | [ModifiedStar](../src/plugins/modified-star/ModifiedStar.ts) 按 ID 索引保存点，自下而上比较节点内容和结构，返回 `*`。索引和标记集合保存在实例中。 | [activate](../src/plugins/modified-star/index.ts) · [package.json](../src/plugins/modified-star/package.json) |
| `box-type-label` | [独立 BoxTypeLabel](../src/plugins/tree-box-label/BoxTypeLabel.ts) 通过公开的 `kind === "box"` 和 `isContainer` 识别容器。根、叶子和降级后的普通分组均无类型标签。 | [activate](../src/plugins/tree-box-label/index.ts) · [package.json](../src/plugins/tree-box-label/package.json) |

**装配时只注册一次 `box-type-label`。** 当前[代码装配](../src/host/CodePlugins.ts)和[配置装配](../plugins.config.json)均由成员 4 的 [shape-box](../src/plugins/shape-box/index.ts) 提供[内置类型标签](../src/plugins/shape-box/BoxTypeLabel.ts)，随后加载 `modified-star`。若图形包只提供图形和属性，则在星号插件之前加载独立的 `tree-box-label`。

[PluginLoader](../src/host/PluginLoader.ts) 遇到同名注册时报告 `error: duplicate registration: decorators/box-type-label`。缺少 `prepare` 时报告 `error: plugin failed to activate: <name> (invalid registration: decorators)`。渲染回调抛错时，CLI 输出 `error: <原因>`，随后可继续执行命令。

## 验收与交接

在仓库根目录安装依赖后运行以下命令。

```sh
npm test -- tests/plugins/modifiedStar.test.ts tests/plugins/treeDecorators.unit.test.ts tests/plugins/treeLabels.test.ts tests/plugins/treeLabels.cli.test.ts
npm run build
npm run verify:cli -- --compiled
```

- [独立测试](../tests/plugins/treeDecorators.unit.test.ts)和[会话测试](../tests/plugins/modifiedStar.test.ts)覆盖插件注册、实例隔离、编辑、保存失败、撤销和重做。
- [组合测试](../tests/plugins/treeLabels.test.ts)使用真实 box 验证标签顺序、嵌套、属性转发及降级读回。
- [CLI 重放测试](../tests/plugins/treeLabels.cli.test.ts)用同一份[命令输入](transcript/cli-5-labels.txt)分别运行两种装配，逐字节核对[预期输出](transcript/expected/cli-5-labels.json)中的 `stdout`。[基线脚本](../scripts/verify-cli.mjs)另行对照禁用可选插件后的基础会话与 `final`。

手动查看效果时，运行 `node dist/main.js`，在 `svg>` 下逐行输入以下命令。最后一次 `tree n2` 应恢复标题“处理数据”，保留 `(box)` 并清除星号。

```text
read doc/transcript/fixtures/flowchart-box.svg
set n2 label "完成"
tree n2
undo
tree n2
```

## AI 协作核对

早期方案建议额外注册类型标签。核对成员 4 的[插件清单](../src/plugins/shape-box/package.json)和入口后，确认已有同名注册。默认装配沿用现有注册，组合测试用真实 box 比较了两种标签实现的输出。
