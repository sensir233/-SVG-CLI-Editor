# 成员 6 · 插件装配与联合验收

2026-12-16 在 Windows 下使用 Node.js 24.18.0、npm 11.16.0 验证。开发分支从小组 `p2` 的 `0dd2192` 建立，该版本通过 PR #3 包含成员 2、4、5 的提交。成员 3 的增量 `c32b327` 只进入本地联调。以下结果对应测试时的代码提交，后续文档提交未改变运行代码。

| 测试对象 | 类型检查及构建 | 自动化测试 | 代码与配置装配对照 | 干净本地克隆 |
| --- | --- | --- | --- | --- |
| 开发分支 `feat/m6-integration` · `a4a2f83` | 通过 | 33 个文件，213/213 | 源码、编译后各 5/5 | 全套复验通过 |
| 联调分支 `integration/m6-test` · `d784643` | 通过 | 33 个文件，217/217 | 源码、编译后各 5/5 | 全套复验通过 |
| 远程交付标签 `refs/tags/p2` | 待创建后验证 | 待验证 | 待验证 | 待验证 |

## 如何复现

在包含上期 `final` 标签、两笔 box 演示提交及其父提交的完整克隆中，从仓库根目录运行。Windows PowerShell 可使用 `npm.cmd`。

```sh
npm ci
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
npm run build
npm test
npm run verify:cli
node scripts/verify-cli.mjs --compiled
npm run verify:box-diff
```

方式 A 由代码列出插件，方式 B 读取配置。两边依次启用 `stats`、`dir`、`shape-box` 和 `modified-star`，均使用默认选项。`shape-box` 已提供 `(box)` 标签，单独的 `tree-box-label` 仅在图形包不再提供该标签时启用，避免重复注册。

每次回放重建相同路径与内容的临时目录，逐字节比较标准输出及保存的 SVG，并核对已提交的预期输出。基础和分组会话禁用全部新增插件，额外运行 `refs/tags/final` 的源码。其余会话检查 box 属性、目录清单、统计值，以及保存、撤销、重做时的标签变化。缺少任一输入、预期输出或保存文件都会使检查失败。

## 交接和独立测试

下表以远程 `p2@0dd2192` 为合入依据。CLI 分组测试在本地联调版独立运行，计数已包含在全量测试中。

| 分工 | 已合入小组 p2 | 独立验证 | A/B 联合运行 |
| --- | --- | --- | --- |
| 1 · VS Code、dsh | 是 | [原记录](member1-verification.md) 27/29 通过，真实模型与市场发布未验证，本轮未重跑 | 不适用 |
| 2 · 内核及插件框架 | 是 | 由 CLI 全量测试覆盖，未单列内核计数 | 通过 |
| 3 · 命令插件 | 初版已包含，增量 `c32b327` 未合入 | 命令测试 8/8 | 含增量的联调版通过 |
| 4 · box | 是 | [图形及属性事务](member4-box-verification.md) 15/15 | 通过 |
| 5 · 树标签 | 是 | [标签与保存点](member5-tree-labels.md) 18/18 | 通过 |
| 6 · 装配及验收 | 仅本地 | 宿主和构建测试 11/11 | 两个版本均通过 |

## 修改依据和复查入口

- **注册回滚**。插件登记后改名为 `help` 或将执行方法替换为无效值，原实现会错误接受。现在先核对整批接口再发布。失败插件不能留下命令或标签，后续插件仍可使用原名称。详见 [ADR 0004](adr/0004-plugin-loading.md)。
- **构建路径**。编译时将 `./src/plugins/stats` 映射到 `./plugins/stats`。外部插件留在原位，例如根配置的 `./plugins/example` 在 `dist/plugins.config.json` 中写为 `../plugins/example`。包名、绝对路径、选项和启停状态保持不变。
- **接入差异**。`npm run verify:box-diff` 核对 `58e03bc` 和 `ea3c3b9` 的共同父提交 `c4e9d89`、相同的新增插件目录，以及内核、加载器和旧插件的零差异。方式 A 仅改顶层装配，方式 B 仅改配置并新增图形读写及属性事务两个测试文件。脚本针对这两笔历史提交，其他变更需逐项复核。反向传入 `node scripts/verify-box-diff.mjs ea3c3b9 58e03bc` 已验证会失败。
- **阶段指标**。[开发报告](../docs/metrics/member6.md) 由 `node scripts/metrics.mjs refs/tags/final a4a2f83` 生成。联调报告仅保留在本地联调分支的 `docs/metrics/member6-joint.md`，对应 `d784643`。在有开发分支和成员 3 提交的仓库中，可临时合并两者复现相同源码，再以 `HEAD` 计算。

## 正式交付前

确认成员 3 和成员 6 的修改进入小组 `p2`，按上面命令在干净克隆复跑，更新候选版本指标。小组确认交付并创建标签后，从远程重新克隆并明确检出 `refs/tags/p2`，复跑验收并执行 `node scripts/metrics.mjs refs/tags/final refs/tags/p2`。同名分支不能替代标签。
