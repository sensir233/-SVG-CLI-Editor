# SVG Outline & Badge

Lab2 第一部分的 VSCode 扩展：

- **A.1 文件标记**：Explorer 中 `.svg` 文件右侧显示 `[]`，非 SVG 文件和目录不显示。
- **A.2 SVG 大纲**：在 VSCode 原生 Outline 中展示 SVG 元素的嵌套层级，有 `id` 时显示 `标签#id`，点击可定位到源码。
- 标记和大纲都是 UI 附加信息，不会修改文件名或文件内容。

## 安装与启动

```bash
cd vscode-svg
npm install
npm run compile
```

然后在 VSCode 中打开 `vscode-svg/`，按 **F5** 启动 Extension Development Host。

演示宿主会打开 `examples/` 工作区；其中 `.vscode/settings.json` 将 SVG 关联到文本编辑器。若在自己的工作区默认打开成图片预览，请把该工作区的 `workbench.editorAssociations` 设为 `{ "*.svg": "default" }` 再打开文件，否则大纲跳转可能重新进入图片预览。这是工作区设置，不需要修改全局编辑器偏好。

也可以直接用命令行启动：

```bash
code --extensionDevelopmentPath="<绝对路径>/vscode-svg" "<绝对路径>/vscode-svg/examples" "<绝对路径>/vscode-svg/examples/demo.svg"
```

打开示例文件后：

- Explorer 中 `demo.svg` 右侧应出现 `[]`；
- 打开 Outline 视图，应看到：

```text
svg
└── g#flow
    ├── rect#start
    ├── text#start-label
    └── g#nested
        ├── circle#dot
        └── text
```

点击 `rect#start` 应定位到第 4 行左右的 `<rect ...>`。

## 测试

```bash
npm test
```

测试覆盖：

- 嵌套分组；
- 有 id / 无 id 元素；
- 编辑后源码变化（解析器按新文本重新生成节点）；
- 不完整 XML（不抛异常，保留可恢复部分）；
- 注释、CDATA、自闭合标签；
- `.svg` 扩展名判断。

当前有 11 个单元测试。编辑刷新由 VSCode 原生 Outline 调度，provider 每次读取最新文本；不依赖自定义刷新事件。

另可使用已安装的 VSCode 运行真实 Extension Host 集成检查：

```bash
npm run test:host
```

Windows 自动从 `code.cmd` 查找 `Code.exe`；其他安装方式可设置 `VSCODE_EXECUTABLE` 为程序绝对路径。脚本使用临时用户数据和扩展目录，检查真实文件系统装饰、符号注册、源码范围、未保存编辑、不完整 XML 恢复与数字实体。此检查会短暂打开独立窗口；界面点击和显示效果另见截图及验证记录。

## 示例

`examples/demo.svg` 包含：

- 根 `<svg>`；
- 容器 `g#flow`、嵌套 `g#nested`；
- 叶子 `rect#start`、`text#start-label`、`circle#dot`；
- 一个无 id 的 `<text>`，用于验证只显示标签名。

## 截图

真实 Extension Development Host 截图（VSCode 1.147.0，2026-11-25）位于 `docs/images/`：

- [vscode-svg-badge.jpg](docs/images/vscode-svg-badge.jpg)：Explorer 中 `.svg` 有 `[]`，普通文件和目录没有；
- [vscode-svg-outline.jpg](docs/images/vscode-svg-outline.jpg)：Outline 嵌套树 + 点击 `rect#start` 定位到源码第 4 行；
- [vscode-svg-edit.jpg](docs/images/vscode-svg-edit.jpg)：未保存地修改 id、新增元素后，大纲自动更新。
- [vscode-svg-incomplete.jpg](docs/images/vscode-svg-incomplete.jpg)：不完整 XML 时显示可恢复树，恢复文本后继续正常工作。

截图步骤：

1. F5 启动 Extension Development Host；
2. 打开 `examples/demo.svg`；
3. 展开 Explorer 和 Outline；
4. 选中 `rect#start`，确认光标跳到源码；
5. 截图。

## 已知限制

- 解析器只恢复元素树和源码位置，不做完整 SVG/XML 规范校验。
- XML 不完整时允许只显示可恢复部分或清空大纲，不保证恢复所有元素。
- 只处理本地 `file` scheme 的 `.svg`；远程/untitled 文档不注册大纲。
- 文件标记依赖 `vscode.workspace.fs.stat` 排除目录，文件不存在时不显示。

## A.3 分析

见 [../doc/part1-vscode.md](../doc/part1-vscode.md)。
