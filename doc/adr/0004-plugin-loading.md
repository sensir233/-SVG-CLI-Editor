# ADR 0004 · 插件清单校验与注册回滚

已采纳。

代码装配和配置装配都进入 `PluginLoader.activate`。宿主传给实例一个仅开放注册的上下文。注册先进入该插件的暂存区，检查类别、实现方法、名称以及和已发布项之间的冲突。激活结束后，加载器按类别比较清单与实际名称集合。四类声明缺省为空，名称比较忽略声明顺序。只有一致时宿主按注册顺序发布。

以下情况终止当前插件的暂存，保留之前发布的插件，并继续处理后续项。

| 情况 | 诊断 |
| --- | --- |
| 找不到配置指定的顶层模块 | `error: plugin not found: <module>` |
| 模块没有默认导出 | `error: plugin has no default export: <module>` |
| 清单格式或名称集合与注册不符 | `error: plugin manifest mismatch: <name> (declared: …, registered: …)` |
| 激活或模块求值失败，包括依赖加载失败 | `error: plugin failed to activate: <name> (<reason>)` |
| 同类名称重复 | `error: duplicate registration: <category>/<name>` |

激活采用同步接口，保证从暂存到发布之间没有异步交错。暂存注册失败后，即使扩展捕获异常，加载器仍拒绝整批贡献。注册上下文只在该次激活内有效。CLI 仅在选择方式 A 时加载代码装配模块，配置模式的启停由相应配置项决定。配置 JSON 损坏或结构无效时输出 `error: invalid plugin config`，继续提供默认内置能力。

[加载器测试](../../tests/host/PluginLoader.test.ts) 以临时包验证配置位置解析、包的 ESM 入口、`options`、装配顺序、诊断与回滚。
