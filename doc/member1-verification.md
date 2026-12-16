# 成员一修复后验证记录

验证日期：2026-11-25（Asia/Seoul）。对象：本地 `p2` 工作区，基于 `0bdcbc6` 的未提交修复；未提交、未 push。`final` 仍指向 Phase 1 基线 `46eba5b`。

2026-12-16 在小组 `p2` 的 `8cb0a59` 上补验 P3-5 真实模型调用。

本表使用原验证文档第 4 节编号。29 项中 **28 PASS、1 UNVERIFIED**；PASS 仅指表中注明的方法和环境，不代表未测试的版本或平台。

## 环境与命令证据

- Windows / PowerShell；Node v24.21.0、npm 11.19.0、pnpm 11.25.0。
- VSCode 实际运行版本 1.147.0，锁定的类型包 1.146.0；未验证 1.85 运行时。
- dsh 0.2.2-rc.5；插件开发依赖 dsh-tools 0.2.3-alpha.2。
- [VSCode 11 个单测](verification/member1/vscode-unit.txt)、[编译](verification/member1/vscode-build.txt)、[真实 Extension Host 集成检查](verification/member1/vscode-host.txt)。
- [dsh 15 个单测](verification/member1/dsh-unit.txt)、[构建](verification/member1/dsh-build.txt)。
- [本地安装摘要](verification/member1/dsh-install-summary.txt)、[plugin add 输出](verification/member1/dsh-plugin-add.txt)、[Web HTTP 200](verification/member1/dsh-http.txt)。
- [alpha 管线 8 类输入](verification/member1/dsh-pipeline-alpha.txt)、[rc 管线 8 类输入](verification/member1/dsh-pipeline-rc.txt)。
- [真实模型会话调用](verification/member1/dsh-real-model-call.txt)：dsh 0.2.2-rc.5 headless 会话，临时模型配置。

本地安装在当前源码的临时副本完成，`npm ci` 会执行 prepare。临时 DSH_HOME 的 profile 先由 `--from-default-profile web` 初始化，再安装插件绝对路径；最终同时存在 base、web-app、dsh-svg-validate 三个 bundle。真正启动命令为 `--profile svg-demo --no-open --port 0`，不追加 `web` 位置参数。服务启动后带本地访问令牌的 URL 返回 HTTP 200，验证后已停止服务；证据文件不包含令牌。

## 源码修复与回归

| 问题 | 修复 | 回归 |
|---|---|---|
| 缺少/非法尺寸返回 undefined，违反宿主无损 JSON 契约 | [validateSvg](../dsh-plugin/src/core/validateSvg.ts) 省略无效可选字段 | 6 个新增输出契约用例；两个版本的真实管线各 8 类输入通过 |
| 数字实体 id 原样显示 | [解析器](../vscode-svg/src/outline/SvgOutlineParser.ts) 单次解码十进制、十六进制实体；非法码点保留原样 | 含补充平面字符、双重解码和非法实体的回归测试 |
| 自定义刷新事件未被 VSCode 订阅 | [provider](../vscode-svg/src/outline/SvgDocumentSymbolProvider.ts) 移除无效事件，按宿主请求读取当前文本 | 未保存编辑后 UI 自动出现 rect#edited、path#added |
| xmldom 位置信息分析错误 | [A.3 分析](part1-vscode.md) 说明 locator 的起始行列及结束范围/容错的额外需求 | 与安装的 0.9.12 实现对应 |
| 安装路径与 Web profile 启动说明有误 | [插件 README](../dsh-plugin/README.md) 使用绝对路径、Web profile 初始化和正确启动参数 | 全新临时副本安装、配置检查、服务 HTTP 200 |
| 图像预览接管大纲跳转 | [演示工作区设置](../vscode-svg/examples/.vscode/settings.json) 将 SVG 关联到文本编辑器 | 点击 rect 和 circle 分别到源码第 4、7 行 |

## 真实界面证据

截图直接来自独立 Extension Development Host；临时工作区中包括 SVG 副本、note.txt、sample.ts、folder 和 fake.svg 目录。编辑验证只改临时编辑器缓冲区，结束后撤销恢复；仓库示例没有被改写。

- [文件标记](../vscode-svg/docs/images/vscode-svg-badge.jpg)：仅 demo.svg 有 `[]`，普通文件和两类目录无标记。
- [大纲与点击定位](../vscode-svg/docs/images/vscode-svg-outline.jpg)：根/嵌套分组/叶子/无 id 文本均显示，rect#start 定位第 4 行第 6 列。
- [未保存编辑刷新](../vscode-svg/docs/images/vscode-svg-edit.jpg)：rect#edited、path#added 自动出现，标签页仍为未保存状态。
- [不完整 XML](../vscode-svg/docs/images/vscode-svg-incomplete.jpg)：输入 `<svg><g><rect` 后保留 svg > g，随后恢复完整输入，大纲正常恢复。

## 逐项结果

| 编号 | 结论 | 证据 |
|---|---|---|
| A1-1 SVG 显示 [] | PASS | 文件标记截图 |
| A1-2 非 SVG 无标记 | PASS | 截图中的 note.txt、sample.ts |
| A1-3 普通目录无标记 | PASS | 截图中的 folder；真实 fs 集成检查 |
| A1-4 .svg 目录无标记 | PASS | 截图中的 fake.svg；真实 fs 集成检查 |
| A1-5 名称/内容不变 | PASS | provider 只读；集成检查读取前后内容一致；临时 UI 编辑未保存 |
| A1-6 仅 file scheme | PASS | SvgFileDecorationProvider.provideFileDecoration 提前返回 |
| A1-7 stat 排除目录 | PASS | 真实 Directory 位检查及集成检查 |
| A2-1 嵌套层级 | PASS | 大纲截图；注册到真实宿主的符号树检查 |
| A2-2 标签#id | PASS | 大纲截图；数字实体解码单测与宿主检查 |
| A2-3 无 id 只显示标签 | PASS | 大纲截图中的 text；单测 |
| A2-4 点击定位 | PASS | rect#start → 第 4 行第 6 列，circle#dot → 第 7 行第 8 列 |
| A2-5 编辑后更新 | PASS | 未保存编辑刷新截图，无需保存或手动刷新 |
| A2-6 不完整 XML 不崩溃 | PASS | 不完整 XML 截图；撤销后正常恢复；真实宿主检查 |
| A2-7 根/容器/叶子都出现 | PASS | 大纲截图中的 svg、g、rect、text、circle |
| A2-8 注释/CDATA 忽略 | PASS | outlineParser.test.ts 对应用例通过 |
| A2-9 自闭合不误入栈 | PASS | 单测及真实宿主中的叶子兄弟结构 |
| A3-1 职责 | PASS | part1-vscode.md §2 |
| A3-2 注册/调用 | PASS | §2 与 extension.ts、provider 对应；不再声明不存在的刷新事件 |
| A3-3 Decorator 对比 | PASS | §3.1 明确不属于经典包装式 Decorator |
| A3-4 Adapter 对应 | PASS | §3.2 对应内部树到 DocumentSymbol 的转换 |
| A3-5 Phase 1 复用评估 | PASS | §4 更正 xmldom locator，区分现有领域模型与完整源码范围 |
| A3-6 复用理由 | PASS | §4 的文件 IO、容错、领域模型与位置需求理由 |
| P3-1 构建 | PASS | dsh-build.txt，退出码 0 |
| P3-2 核心单测 | PASS | 核心 7 个通过，含入口/输出契约共 15 个 |
| P3-3 入口注册 | PASS | plugin.test.ts 8 个用例通过；实际 dsh 加载 |
| P3-4 实际加载 | PASS | 本地 profile 配置含插件，实际服务加载并 HTTP 200 |
| P3-5 真实模型调用 | PASS | 2026-12-16 真实会话中模型两次调用 `svg_validate`：重复 id 返回 `SVG is invalid: duplicate id: start`，改名后返回 `SVG is valid: 420x220, 3 elements, ids: start, end`；[调用记录](verification/member1/dsh-real-model-call.txt) |
| P3-6 安装到 profile | PASS | pnpm 本地 link 安装退出码 0，bundle 与配置均检查 |
| P3-7 市场发布 | UNVERIFIED | 可选项，未发布，也未验证 git/npm 远程安装 |

## 复验入口

```powershell
cd D:\course\高级软件\lab1\vscode-svg
npm ci --no-audit --no-fund
npm test
npm run test:host

cd ..\dsh-plugin
npm ci --no-audit --no-fund
npm test
npm run test:pipeline
```

安装与真实 Web 启动请按 [dsh README](../dsh-plugin/README.md) 的本地安装段落执行。除 P3-5 的真实会话外，其余检查均未调用模型。真实会话的复现步骤见[调用记录](verification/member1/dsh-real-model-call.txt)末尾的“课堂复现”。

## 剩余边界

- VSCode 1.85、macOS/Linux、其他 dsh 版本及 git/npm 发布安装路径未验证。
- 市场 id 仍为占位值；发布前再补命名空间与发布资料，本次不发布。
- 原有 doc/README.md 修改、图片删除、demo.svg 和 other.svg 未跟踪项均保留；本次未更改其内容，也未修改 Phase 1 CLI 源码。
