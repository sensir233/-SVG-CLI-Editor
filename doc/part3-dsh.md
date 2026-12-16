# 第三部分：dsh 插件（dsh-svg-validate）

> 插件源码：[`dsh-plugin/`](../dsh-plugin/)  
> 需求：`phase_cli_2-研-1.md` 第三部分（必做）

---

## 1. 问题与目标用户

### 问题

使用智能体生成 SVG 时，模型经常返回“看起来像 SVG”的文本，但可能存在：

- XML 不合法；
- 根元素不是 `<svg>`；
- 缺少画布尺寸；
- id 重复；
- 包含危险的 `DOCTYPE` / `ENTITY` 声明。

在把 SVG 保存到文件或交给 CLI 编辑器之前，需要一个不依赖图形界面的快速校验工具。

### 目标用户

- 在 dsh 会话里生成/修改 SVG 的开发者；
- 需要把模型输出接入 SVG CLI 编辑器（Lab1/2）的流程；
- 想在保存前发现结构性错误的用户。

### 方案

一个 dsh **工具插件** `dsh-svg-validate`，向模型暴露 `svg_validate` 工具：

```text
输入：SVG 源码字符串
输出：ok / width / height / elements / ids / errors
```

它不读文件、不写文件、不联网，只做解析和结构校验。

---

## 2. 为什么选工具插件

dsh 是“一切都是插件”的微内核架构。课程文档给出的插件形态包括工具、钩子、UI、协议驱动等。选择工具插件的原因：

1. **范围可控**：一个 `ctx.tools.register()` 扩展点即可完成；
2. **与项目相关**：SVG CLI 编辑器需要可靠的 SVG 输入；
3. **容易验证**：核心逻辑是纯函数，可脱离 dsh 单测；
4. **容易演示**：模型调用工具，返回结构化摘要和错误；
5. **不依赖 UI/网络/付费 API**。

---

## 3. dsh 插件机制调研结论

参考的官方文档：

- [第一个插件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/index.zh.md)
- [开发一个工具](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/tool.zh.md)
- [工具编写参考](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/cookbook/adding-a-tool.zh.md)
- [打包与安装插件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)

确认的事实：

| 问题 | 结论 |
|---|---|
| 插件是什么 | 导出 `apply` 函数的模块（也支持对象/类形式） |
| 如何声明依赖 | `export const inject = ['tools']`，Cordis 等依赖就绪后执行 `apply` |
| 如何注册工具 | `ctx.tools.register(defineTool({...}))` |
| 生命周期 | 通过 `ctx` 的注册随插件卸载自动清理 |
| 参数校验 | `defineTool` 根据 `parameters` 推导并校验 `args` |
| 输出 | `output.schema` 声明规范值，`output.render` 转成模型可见内容 |
| 安装 | 包声明 `dsh.bundle.patch`，通过 `dsh plugin --profile <name> add <pkg>` 安装进 profile |
| 版本约束 | `engines.dsh` + peerDependencies |
| 第三方发布 | npm 发布或 git 安装；git 安装需要 `prepare` 构建和用户授权 |

尚未确认/未验证：

- 插件已用 dsh `0.2.2-rc.5` 的 patch overlay 实际加载，并在真实模型会话里被模型调用（见第 5 节）；其他宿主版本的模型会话未验证；
- 本次仅复验 dsh `0.2.2-rc.5` 的安装/启动和 dsh-tools `0.2.2-rc.5`、`0.2.3-alpha.2` 的执行管线；peer 范围内的其他版本尚未验证。

---

## 4. 插件设计

### 4.1 包结构

```text
dsh-plugin/
  package.json          # dsh.bundle.patch、engines.dsh、peerDependencies
  dsh.plugin.json       # 插件市场元数据
  cordis.patch.yml      # 安装时插入的插件行
  src/
    index.ts            # 插件入口：inject + ctx.tools.register
    core/
      validateSvg.ts    # 纯逻辑：解析、校验、汇总
  test/
    validateSvg.test.ts
  README.md
```

### 4.2 分层

```text
dsh 宿主
  └── src/index.ts（适配层）
        ├── defineTool：参数/输出 schema
        └── validateSvg（core，纯逻辑）
              └── @xmldom/xmldom
```

- `core/validateSvg.ts` 不 import dsh，可独立测试；
- `index.ts` 只负责注册、schema 和 render；
- 后续若要做 UI 卡片或保存工具，只需替换适配层，不改核心校验。

### 4.3 工具契约

| 项 | 值 |
|---|---|
| 工具名 | `svg_validate` |
| 参数 | `source: string`（必填） |
| 输出 | `{ ok, width?, height?, elements, ids, errors }` |
| 成功 | `ok: true`，无错误 |
| 失败 | `ok: false`，`errors` 非空；不抛异常给模型 |
| 副作用 | 无；不读写文件、不联网 |
| 安全 | 拒绝 `DOCTYPE` / `ENTITY` |

### 4.4 校验规则

- 空输入 → 错误；
- `<!DOCTYPE` / `<!ENTITY` → 错误（避免外部实体）；
- XML 解析失败 → 错误；
- 根元素不是 `<svg>` → 错误；
- `width` / `height` 缺失、非正数或非数字（允许 `px`）→ 错误；
- 重复 id → 错误；
- 元素计数包含根 `<svg>`；
- 没有 id 的元素不进入 `ids`。

---

## 5. 实现与验证

### 已完成的本地验证

```bash
cd dsh-plugin
npm install
npm test
npm run build
```

结果：

- `npm test`：15 个用例通过（核心校验 7 个 + 入口与输出契约 8 个）；
- `npm run build`：TypeScript 编译通过，产物在 `lib/`；
- 覆盖：正常 SVG、重复 id、畸形 XML、非 SVG 根、空输入、DOCTYPE/ENTITY、缺尺寸。

### 已完成的 dsh 加载验证

用 dsh `0.2.2-rc.5` 的临时 profile 和 patch overlay 加载插件：

```bash
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- \
  --profile svgtest \
  --from-default-profile web \
  --patch <patch-with-plugin-path> \
  --help
```

终端输出包含：

```text
[dsh-svg-validate] plugin loaded
```

说明插件入口 `apply` 被调用，且加载命令正常退出。2026-11-25 又使用 pnpm 11.25.0 在全新临时 `DSH_HOME` 复验了本地安装：先用 `--from-default-profile web` 初始化，再用插件绝对路径执行 `plugin add`。profile 同时包含 base、web-app、dsh-svg-validate 三个 bundle，配置中出现插件层。实际服务启动后，使用终端提供的本地带令牌地址访问，HTTP 返回 200；验证后已停止该临时服务，提交证据中省略访问令牌。

安装与启动的完整 PowerShell 步骤见 [插件 README](../dsh-plugin/README.md#从本地-checkout-安装)。显式指定 `--profile` 后不能再追加位置参数 `web`，否则真正启动时会报 too many arguments；不能仅以 `--help` 成功判断服务已启动。

### 执行管线回归

```bash
cd dsh-plugin
npm run test:pipeline
```

脚本使用 dsh-tools 的公开 `prepare` / `dispatch` 阶段，执行 8 类输入，覆盖正常 SVG、缺宽/高、非正数、非法尺寸、重复 id 和畸形 XML。缺失尺寸字段从结果对象中省略，保证返回值是无损 JSON，再通过输出 schema 校验和 render。安装的 `0.2.3-alpha.2` 和宿主 `0.2.2-rc.5` 管线均已通过。上下文只提供无模型的测试替身；这不等于真实模型会话验证。

证据：[安装摘要](verification/member1/dsh-install-summary.txt)、[HTTP 验证](verification/member1/dsh-http.txt)、[alpha 管线](verification/member1/dsh-pipeline-alpha.txt)、[rc 管线](verification/member1/dsh-pipeline-rc.txt)。

### 真实模型会话验证

2026-12-16 在小组 `p2` 的 `8cb0a59` 上验证。宿主为 dsh `0.2.2-rc.5`，以 headless `--json` 只读方式运行，使用临时模型配置，通过临时 patch 加载该提交编译出的 `dsh-plugin/lib/index.js`。提示词要求模型只用 `svg_validate`，先校验含重复 id 的 SVG，再把第二个 `start` 改成 `end` 后重新校验：

| 调用 | 输入 | 工具返回 |
|---|---|---|
| 第 1 次 | `rect#start` 与 `circle#start` | `SVG is invalid: duplicate id: start` |
| 第 2 次 | 第二个 id 改为 `end`，其他不变 | `SVG is valid: 420x220, 3 elements, ids: start, end` |

两次 `tool_result` 的 `status` 都是 `completed`，第一次表示工具正常返回了“无效”结论。输入由模型修改，插件只读。成对的 `tool_call` / `tool_result` 事件、课堂复现步骤和无网络时的替代演示见 [调用记录](verification/member1/dsh-real-model-call.txt)。记录已去掉会话、路径和账号信息。

畸形 XML 的失败路径没有在真实会话中重复，由上面的无模型管线覆盖。

如需在自己的环境复现，先按 README 创建并安装 Web profile，再执行 `npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- --profile svg-demo --no-open`，并自行配置模型凭据。

### 演示脚本

成功：

```text
Use svg_validate on:
<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220">
  <g id="flow"><rect id="start" width="150" height="60"/></g>
</svg>
```

预期：`SVG is valid: 420x220, 3 elements, ids: flow, start`

失败：

```text
Use svg_validate on:
<svg width="10" height="10"><rect id="a"/><rect id="a"/></svg>
```

预期：`SVG is invalid: duplicate id: a`

---

## 6. 与 Lab2 CLI 插件框架的对比（可选）

| 维度 | Lab2 CLI 插件 | dsh 插件 |
|---|---|---|
| 插件声明 | `package.json` 的 `contributes` + 自定义加载器 | `package.json` 的 `dsh.bundle` + Cordis loader |
| 入口 | 默认导出/`activate(ctx)` | 导出 `apply(ctx)` + `inject` |
| 注册 | 四个扩展点注册表 | `ctx.tools.register` / `ctx.on` 等 |
| 清理 | 加载器回滚/注册表 | Cordis fiber 自动 dispose |
| 打包 | workspace 包 + `plugins.config.json` | npm 包 + profile bundle patch |
| 错误处理 | 加载器失败分类 | 插件 `apply` 抛错 → fiber FAILED |

共同点：**内核只依赖接口，插件提供实现；注册通过上下文；卸载要能回滚**。这正好对应 Lab2 的 OCP/插件式重构目标。

---

## 7. 安全说明

- 不读文件、不写文件、不发起网络请求。
- 输入只作为字符串解析。
- 拒绝 `DOCTYPE` / `ENTITY`，避免实体扩展类问题。
- 不执行 SVG 中的脚本或外部引用。
- 安装第三方 dsh 插件前先审查源码；git 安装会运行 `prepare`，只对可信包授权。

---

## 8. 限制与未来工作

限制：

- 只做结构校验，不做完整 SVG 规范/CSS/引用校验；
- 缺少 `width`/`height`、只有 `viewBox` 的 SVG 目前判为无效；
- 真实模型会话只在 dsh `0.2.2-rc.5` 的 headless 模式下验证过一次（重复 id 和修正后两次调用），Web 界面中的模型会话未截图；
- 未实现 SVG 渲染/预览卡片。

未来工作：

- 增加 `svg_save` 工具，把校验通过的 SVG 写入指定文件；
- 增加 UI 卡片/预览；
- 支持 `viewBox` 尺寸推导；
- 支持从文件路径读取（需明确权限与沙箱策略）；
- 加入更多 SVG 结构规则（`<text>` 内容、命名空间、引用完整性）。

---

## 9. 交付清单

- [x] `dsh-plugin/package.json`（bundle/engines/peerDependencies）
- [x] `dsh-plugin/cordis.patch.yml`
- [x] `dsh-plugin/dsh.plugin.json`
- [x] `dsh-plugin/src/index.ts`
- [x] `dsh-plugin/src/core/validateSvg.ts`
- [x] `dsh-plugin/test/validateSvg.test.ts`
- [x] `dsh-plugin/README.md`
- [x] `npm test` / `npm run build` 通过
- [x] dsh `0.2.2-rc.5` patch overlay 加载验证（`[dsh-svg-validate] plugin loaded`）
- [x] pnpm 本地安装、profile bundle 合成和 Web HTTP 200
- [x] 两个 dsh-tools 版本的 8 类输入输出管线回归
- [x] 无模型安装/执行演示日志
- [x] 真实 dsh 模型会话调用验证（headless，重复 id 与修正后各一次）
- [x] 真实模型会话日志（[调用记录](verification/member1/dsh-real-model-call.txt)）
- [ ] 发布到 npm / dsh 插件市场（可选）
