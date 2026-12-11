import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const repo = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
const baseline = process.argv[2] ?? "final";
const p2 = spawnSync("git", ["show-ref", "--verify", "--quiet", "refs/tags/p2"], { cwd: repo });
const target = process.argv[3] ?? (p2.status === 0 ? "refs/tags/p2" : "HEAD");

const regions = [
  [/^src\/plugins\//, "插件", "形状、命令、属性或标签插件"],
  [/^src\/host\//, "装配处", "插件加载、校验或启动装配"],
  [/^src\/main\.ts$|^plugins\.config\.json$|^scripts\/build-plugin-assets\.mjs$/, "装配处", "启动入口、插件配置或构建资产"],
  [/^src\/application\/extensions\/|^src\/application\/plugin-api\.ts$/, "内核", "公开扩展契约、注册表或通用支持"],
  [/^src\/application\/commands\//, "内核", "Phase 1 基础命令"],
  [/^src\/application\/history\//, "内核", "快照与撤销重做"],
  [/^src\/application\/io\/|^src\/svg\//, "内核", "SVG 读写端口或适配"],
  [/^src\/application\//, "内核", "命令分发、会话、图形或显示流程"],
  [/^src\/domain\//, "内核", "领域图形或文档不变量"],
  [/^src\/(?:cli\/|AppInfo\.ts$)/, "内核", "命令行交互或版本标识"]
];

const decisions = new Set([
  ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.CaseClause, ts.SyntaxKind.CatchClause, ts.SyntaxKind.ConditionalExpression
]);
const shortCircuit = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken
]);

function cyclomatic(file, code) {
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  let complexity = 0;
  function visit(node) {
    if ((ts.isFunctionLike(node) && node.body !== undefined) || decisions.has(node.kind) ||
      (ts.isBinaryExpression(node) && shortCircuit.has(node.operatorToken.kind))) {
      complexity += 1;
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return complexity;
}

function filePurpose(name, purpose) {
  if (name.endsWith("/package.json")) return "包入口与贡献清单";
  if (/\/CodePlugins\.ts$/.test(name)) return "方式 A 的插件集合与装配顺序";
  if (/\/PluginLoader\.ts$/.test(name)) return "配置解析、模块加载、激活校验与原子注册";
  if (/\/createEditor\.ts$/.test(name)) return "组装内置命令、形状和 CLI 会话";
  if (/\/index\.ts$/.test(name)) return "插件的激活入口";
  if (/Provider\.ts$/.test(name)) return "形状处理契约或创建、读写、显示实现";
  if (/\/NodeDirectoryAccess\.ts$/.test(name)) return "Node 文件系统适配器";
  if (/\/DirectoryAccess\.ts$/.test(name)) return "目录访问端口和条目数据";
  if (/\/(?:BoxTypeLabel|ModifiedStar)\.ts$/.test(name)) return "树行标签实现";
  if (/\/BoxAttributes\.ts$/.test(name)) return "复合图形的属性传播";
  if (/\/BoxShape\.ts$/.test(name)) return "复合图形结构和部件不变量";
  if (/Command\.ts$/.test(name) && !name.endsWith("/EditorCommand.ts")) return "对应命令的参数和执行语义";
  if (name === "plugins.config.json") return "方式 B 的插件配置和顺序";
  return purpose;
}

function report(revision) {
  const files = git("ls-tree", "-r", "--name-only", "-z", revision).split("\0").filter(Boolean);
  return {
    files: files.flatMap((name) => {
      const region = regions.find(([pattern]) => pattern.test(name));
      if (region === undefined) return [];
      const [, category, purpose] = region;
      const source = git("show", `${revision}:${name}`);
      const lines = source.match(/[^\n]*\n|[^\n]+$/g)?.length ?? 0;
      return [{ name, category, purpose: filePurpose(name, purpose), lines, complexity: name.endsWith(".json") ? 0 : cyclomatic(name, source) }];
    }),
    vscode: files.filter((name) => name.startsWith("vscode-svg/")).length
  };
}

const before = report(baseline);
const after = report(target);
const groups = ["内核", "装配处", "插件"];
function sum(files, category, field) {
  return files.filter((item) => item.category === category).reduce((total, item) => total + item[field], 0);
}

const ref = (revision) => git("rev-parse", "--short", `${revision}^{tree}`).trim();
const output = [
  "# CLI 重构指标",
  "",
  `数据取自 Git 树 \`${ref(baseline)}\`（${baseline}）与 \`${ref(target)}\`（${target}）。`,
  "",
  "统计范围包括 CLI 运行源码、插件清单、装配配置和构建资产脚本。测试、文档、依赖包、锁文件和构建产物均排除。VS Code 扩展由 Git 单独统计文件数。",
  "",
  "行数统计物理行。圈复杂度按有函数体的函数或方法每个计 1，另加条件、循环、case、catch、三元表达式及短路运算符各 1。JSON 的复杂度为 0。",
  "",
  "| 分类 | 基线行数 | 当前行数 | 行数增量 | 基线复杂度 | 当前复杂度 | 复杂度增量 |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...groups.map((group) => {
    const oldLines = sum(before.files, group, "lines");
    const newLines = sum(after.files, group, "lines");
    const oldComplexity = sum(before.files, group, "complexity");
    const newComplexity = sum(after.files, group, "complexity");
    return `| ${group} | ${oldLines} | ${newLines} | ${newLines - oldLines} | ${oldComplexity} | ${newComplexity} | ${newComplexity - oldComplexity} |`;
  }),
  "",
  `VS Code 扩展跟踪文件数为 ${before.vscode} → ${after.vscode}。`,
  "",
  "| 文件 | 分类 | 职责 | 基线行数 | 当前行数 | 复杂度增量 |",
  "| --- | --- | --- | ---: | ---: | ---: |"
];
const oldByName = new Map(before.files.map((item) => [item.name, item]));
const newByName = new Map(after.files.map((item) => [item.name, item]));
for (const name of [...new Set([...oldByName.keys(), ...newByName.keys()])].sort()) {
  const old = oldByName.get(name);
  const current = newByName.get(name);
  const { category, purpose } = current ?? old;
  output.push(`| \`${name}\` | ${category} | ${purpose} | ${old?.lines ?? 0} | ${current?.lines ?? 0} | ${(current?.complexity ?? 0) - (old?.complexity ?? 0)} |`);
}
process.stdout.write(output.join("\n") + "\n");
