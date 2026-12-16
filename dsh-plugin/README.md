# dsh-svg-validate

DeepSeek Harness（dsh）工具插件：让模型在会话里校验 SVG 源码，返回画布尺寸、元素数量、id 列表和错误。

- 插件名：`dsh-svg-validate`
- 工具名：`svg_validate`
- 扩展点：`ctx.tools.register()`（工具插件）
- 运行时依赖：`@deepseek-ai/dsh-tools`、`@deepseek-ai/cordis`（由 dsh 宿主提供）
- 解析依赖：`@xmldom/xmldom`

## 安装

### 从本地 checkout 安装

以下命令在 PowerShell 中执行，要求 Node、npm 和 PATH 中可用的 pnpm。固定使用 dsh `0.2.2-rc.5`，无需全局安装 dsh。先进入仓库根目录，再构建；`npm ci` 会执行 `prepare`：

```powershell
cd dsh-plugin
npm ci --no-audit --no-fund
npm run build
$pluginPath = (Get-Location).Path
```

初始化带 Web 应用的临时 profile，再安装绝对路径的本地插件：

```powershell
$env:DSH_HOME = Join-Path $env:TEMP "dsh-svg-demo"
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- --profile svg-demo --from-default-profile web --dump-config
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- plugin --profile svg-demo add $pluginPath
```

新命名 profile 若直接用 `plugin add` 创建，默认只有 base bundle，不能据此认为 Web 界面已就绪。上面的第一条 dsh 命令须在首次创建 profile 时执行；已有缺少 Web bundle 的 profile 可换一个新名字重试。`$pluginPath` 来自插件目录，避免在该目录下误用 `./dsh-plugin`。

验证插件层已被加载：

```powershell
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- --profile svg-demo --dump-config
# 输出中应出现 "# == dsh-svg-validate" 或对应的 patch 层
```

启动：

```powershell
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- --profile svg-demo --help
npm exec --yes @deepseek-ai/dsh@0.2.2-rc.5 -- --profile svg-demo --no-open
```

第一条只验证应用可加载；第二条才启动服务，按终端给出的本地地址打开。显式指定 `--profile` 后，不要再添加位置参数 `web`：该版本真正启动时会报 too many arguments，而 `--help` 会提前退出并掩盖这个错误。模型调用需要自行配置 dsh 模型凭据。上述 `DSH_HOME` 只作用于当前终端；若原先已设置该变量，请记录并在验证后恢复。

### 从 git 安装（发布后）

```bash
dsh plugin --profile svg-demo add github:<your-name>/dsh-svg-validate#<commit-sha>
```

> git 安装尚未实测。从源码安装需要 `prepare` 构建；如果 pnpm 提示构建脚本被阻止，按该版本提示配置 profile 的构建授权后重试。只对可信源码授权。

### 从 npm 安装（发布后）

```bash
dsh plugin --profile svg-demo add dsh-svg-validate
```

## 使用

在会话里让模型调用：

```text
Use the svg_validate tool on this SVG:
<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220">
  <g id="flow"><rect id="start" width="150" height="60"/></g>
</svg>
```

成功输出示例：

```text
SVG is valid: 420x220, 3 elements, ids: flow, start
```

失败输出示例：

```text
SVG is invalid: missing or invalid height; duplicate id: start
```

工具参数：

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `source` | string | 是 | SVG 文档源码 |

输出字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 是否通过校验 |
| `width` / `height` | number? | 画布尺寸（缺失时省略） |
| `elements` | number | 元素总数（含根 `<svg>`） |
| `ids` | string[] | 按文档顺序出现的唯一 id |
| `errors` | string[] | 错误列表 |

## 开发

```bash
cd dsh-plugin
npm install
npm test
npm run build
npm run test:pipeline
```

- `src/core/validateSvg.ts`：纯逻辑，不依赖 dsh，可直接单测。
- `src/index.ts`：dsh 插件入口，只做 `tools` 注入、工具注册和结果渲染。
- `test/validateSvg.test.ts`：正常 SVG、重复 id、畸形 XML、非 SVG 根、空输入、DOCTYPE/ENTITY、缺尺寸。
- `scripts/verify-pipeline.mjs`：无模型上下文下使用真实 dsh-tools 执行管线验证 8 类输入的 JSON、schema 和 render；可追加其他已安装版本的 `lib/pipeline.js` 绝对路径进行兼容性复验。

## 插件机制

```ts
export const name = "dsh-svg-validate";
export const inject = ["tools"];

export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: "svg_validate",
    // parameters / output / execute
  }));
}
```

- `inject = ["tools"]`：Cordis 确保工具注册表就绪后再执行 `apply`。
- `ctx.tools.register` 的注册会随插件卸载自动清理。
- `defineTool` 编译参数和输出 schema 并校验参数；dsh 执行管线对返回值进行无损 JSON 检查、输出 schema 校验，再调用 `render`。
- 工具只解析字符串，不读文件、不写文件、不联网。

## 安全与限制

- 拒绝 `DOCTYPE` / `ENTITY`，避免外部实体类问题。
- 不渲染 SVG，不解析 CSS、外部引用或脚本。
- `width` / `height` 缺失或不是正数会报错；只有 `viewBox` 的 SVG 目前也会被判为无效。
- 元素计数包含根 `<svg>`。
- 重复 id 会报错，但工具不会修改文档。

## 发布到 dsh 插件市场（可选）

```bash
npm run build
npm publish --access public
```

`package.json` 已声明：

- `dsh.bundle.patch`：`./cordis.patch.yml`
- `dsh.plugin.json`：插件市场元数据
- `engines.dsh`：`>=0.2.0-0 <0.3.0`
- `prepare`：从 git 安装时自动构建

发布前请替换 `dsh.plugin.json` 中的 `id` 为你的实际命名空间，并补上仓库地址、LICENSE 和演示截图。

## 验证记录

已在本地完成：

- `npm test`：15 个用例通过（核心校验 7 个 + 入口与输出契约 8 个）；
- `npm run build`：TypeScript 编译通过，产物在 `lib/`；
- 用 dsh `0.2.2-rc.5` 的临时 profile + patch overlay 实际加载插件，终端输出 `[dsh-svg-validate] plugin loaded`，说明 `apply` 和 `ctx.tools.register` 执行成功；
- 用 pnpm 11.25.0 在全新临时 Web profile 安装本地插件，配置中出现插件 bundle，实际服务 HTTP 返回 200；
- 在 dsh-tools `0.2.3-alpha.2` 与 `0.2.2-rc.5` 的真实执行管线中，各 8 类输入全部通过（使用无模型上下文）；
- 2026-12-16 在 dsh `0.2.2-rc.5` 的 headless 真实模型会话中，模型两次调用 `svg_validate`：重复 id 返回无效，修正后返回有效。记录见 [`doc/verification/member1/dsh-real-model-call.txt`](../doc/verification/member1/dsh-real-model-call.txt)，复现需要自行配置 dsh 模型凭据。

## 设计说明

见 [../doc/part3-dsh.md](../doc/part3-dsh.md)。
