# dsh-svg-validate

DeepSeek Harness（dsh）工具插件：让模型在会话里校验 SVG 源码，返回画布尺寸、元素数量、id 列表和错误。

- 插件名：`dsh-svg-validate`
- 工具名：`svg_validate`
- 扩展点：`ctx.tools.register()`（工具插件）
- 运行时依赖：`@deepseek-ai/dsh-tools`、`@deepseek-ai/cordis`（由 dsh 宿主提供）
- 解析依赖：`@xmldom/xmldom`

## 安装

### 从本地 checkout 安装

先构建（本地 checkout 不会自动执行 `prepare`）：

```bash
cd dsh-plugin
npm install
npm run build
```

然后安装：

```bash
dsh plugin --profile svg-demo add ./dsh-plugin
```

验证插件层已被加载：

```bash
dsh --profile svg-demo --dump-config
# 输出中应出现 "# == dsh-svg-validate" 或对应的 patch 层
```

启动：

```bash
dsh --profile svg-demo web
```

### 从 git 安装（发布后）

```bash
dsh plugin --profile svg-demo add github:<your-name>/dsh-svg-validate#<commit-sha>
```

> dsh 从 git 安装的是源码，需要 `prepare` 脚本构建；第一次安装会被 pnpm 的构建授权拦住，按提示把包键加入 profile 的 `pnpm-workspace.yaml` 的 `allowBuilds`，再重新执行。只对可信源码授权。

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
SVG is invalid: duplicate id: start; missing or invalid height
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
```

- `src/core/validateSvg.ts`：纯逻辑，不依赖 dsh，可直接单测。
- `src/index.ts`：dsh 插件入口，只做 `tools` 注入、工具注册和结果渲染。
- `test/validateSvg.test.ts`：正常 SVG、重复 id、畸形 XML、非 SVG 根、空输入、DOCTYPE/ENTITY、缺尺寸。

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
- `defineTool` 负责参数校验、输出 schema 校验和 `render` 转换。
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

- `npm test`：9 个用例通过（核心校验 7 个 + 插件入口 2 个）；
- `npm run build`：TypeScript 编译通过，产物在 `lib/`；
- 用 dsh `0.2.2-rc.5` 的临时 profile + patch overlay 实际加载插件，终端输出 `[dsh-svg-validate] plugin loaded`，说明 `apply` 和 `ctx.tools.register` 执行成功；
- 尚未在真实模型会话中让模型调用 `svg_validate`（需要 dsh 会话/模型凭据）；安装后请按上面的步骤验证，并把会话截图/日志补到 `doc/part3-dsh.md`。

## 设计说明

见 [../doc/part3-dsh.md](../doc/part3-dsh.md)。