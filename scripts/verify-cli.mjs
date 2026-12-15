import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolve } from "import-meta-resolve";

const root = fileURLToPath(new URL("../", import.meta.url));
const loader = resolve("tsx", import.meta.url);
const transcriptDir = join(root, "doc", "transcript");
const compiled = process.argv.includes("--compiled");
const record = process.argv.includes("--record");
const baseline = mkdtempSync(join(root, "node_modules", ".svgframe-final-"));
const workspace = mkdtempSync(join(tmpdir(), "svgframe-transcript-"));
const baselineConfig = join(workspace, "empty.json");
const currentEntry = join(root, compiled ? "dist/main.js" : "src/main.ts");
const config = join(root, compiled ? "dist/plugins.config.json" : "plugins.config.json");

const cases = [
  { name: "cli-1", legacy: true, saved: "demo.svg" },
  { name: "cli-1-groups", legacy: true, saved: "flowchart.svg" },
  { name: "cli-1-box", legacy: false, saved: "flowchart-box.svg" },
  { name: "cli-2-commands", legacy: false, saved: "../outputs/saved.svg" },
  { name: "cli-5-labels", legacy: false, saved: "member5-demo.svg" }
];

function populateBaseline() {
  const git = (...args) => execFileSync("git", args, { cwd: root, maxBuffer: 8 * 1024 * 1024 });
  const files = git("ls-tree", "-r", "--name-only", "-z", "refs/tags/final", "--", "src", "package.json")
    .toString("utf8").split("\0").filter(Boolean);
  assert.ok(files.includes("src/main.ts"), "The final tag must contain the Phase 1 CLI");
  for (const name of files) {
    const dest = join(baseline, name);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, git("show", "refs/tags/final:" + name));
  }
}

function execute(entry, args, input, cwd, built = false) {
  const nodeArgs = built ? [] : ["--import", loader];
  const result = spawnSync(process.execPath, [...nodeArgs, entry, ...args], {
    cwd, input, maxBuffer: 4 * 1024 * 1024
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString("utf8"));
  assert.equal(result.stderr.length, 0, result.stderr.toString("utf8"));
  return result.stdout;
}

function assertBytes(actual, expected, description) {
  if (actual.equals(expected)) return;
  const lines = actual.toString("utf8").split("\n");
  const expectedLines = expected.toString("utf8").split("\n");
  let index = 0;
  while (index < Math.max(lines.length, expectedLines.length) && lines[index] === expectedLines[index]) {
    index += 1;
  }
  assert.fail(`${description} differs on line ${index + 1}\nexpected: ${JSON.stringify(expectedLines[index])}\nactual:   ${JSON.stringify(lines[index])}`);
}

function setup(cwd, name) {
  // Recreate the same input tree even if a previous run left extra files.
  rmSync(join(workspace, name), { recursive: true, force: true });
  mkdirSync(cwd, { recursive: true });
  const fixture = join(transcriptDir, "fixtures", "other.svg");
  if (name === "cli-1") copyFileSync(fixture, join(cwd, "other.svg"));
  if (name === "cli-2-commands") {
    mkdirSync(join(cwd, "docs"));
    mkdirSync(join(cwd, "plugins"));
    mkdirSync(join(cwd, "..", "outputs"));
    copyFileSync(fixture, join(cwd, "docs", "input.svg"));
    copyFileSync(fixture, join(cwd, "demo.svg"));
    writeFileSync(join(cwd, ".hidden"), "");
    writeFileSync(join(cwd, "package.json"), "{}\n");
  }
}

function ensureOutput(name, output, svg) {
  const text = output.toString("utf8");
  if (name === "cli-5-labels") {
    assert.ok(!text.includes("error:"));
    assert.ok(text.includes("g#n1 (box) *\n"));
    assert.ok(text.includes("undo complete\nsvg> svg (800x600)\n└── g#n1 (box)\n"));
    assert.ok(text.includes("redo complete\nsvg> g#n1 (box) *\n"));
    const saved = svg.toString("utf8");
    assert.ok(saved.includes('data-kind="box"') && saved.includes("开始") && !saved.includes("完成"));
  }
  if (name === "cli-1-box") {
    assert.ok(text.includes('box#n2 label updated: "处理数据 v2"'));
    assert.ok(text.includes("g#n2 (box) *"));
    assert.ok(text.includes("svg> g#n2 (box)\n"));
    assert.ok(text.includes("rect: 2  text: 2  line: 1  (total 5, containers 3)"));
    assert.ok(svg.toString("utf8").includes('<g id="n2" data-kind="box">'));
    assert.ok(!text.includes("error:"));
  }
  if (name === "cli-2-commands") {
    const listing = "[DIR]  docs\n[DIR]  plugins\n[FILE]  .hidden\n[FILE]  demo.svg\n[FILE]  package.json";
    assert.equal(text.split(listing).length - 1, 3, "dir output must stay the same before and after read/save");
    assert.ok(text.includes("rect: 2  text: 1  circle: 1  (total 4, containers 2)"));
    assert.ok(!text.includes("error:"));
  }
}

try {
  populateBaseline();
  writeFileSync(baselineConfig, '{"plugins":[]}\n');
  for (const { name, legacy, saved } of cases) {
    const cwd = join(workspace, name, "cwd");
    setup(cwd, name);
    const input = readFileSync(join(transcriptDir, name + ".txt"));
    const savedPath = join(cwd, saved);
    const code = execute(currentEntry, legacy ? ["--no-plugins"] : [], input, cwd, compiled);
    const codeSvg = readFileSync(savedPath);
    setup(cwd, name);
    const configured = execute(currentEntry, ["--config", legacy ? baselineConfig : config], input, cwd, compiled);
    const configuredSvg = readFileSync(savedPath);
    assertBytes(configured, code, name + " code/config stdout");
    assertBytes(configuredSvg, codeSvg, name + " code/config SVG");
    if (legacy) {
      setup(cwd, name);
      const original = execute(join(baseline, "src/main.ts"), [], input, cwd);
      assertBytes(code, original, name + " final stdout");
      assertBytes(codeSvg, readFileSync(savedPath), name + " final SVG");
    }
    ensureOutput(name, code, codeSvg);
    const expected = join(transcriptDir, "expected", name + ".json");
    if (record) {
      mkdirSync(dirname(expected), { recursive: true });
      writeFileSync(expected, JSON.stringify({ stdout: code.toString("utf8") }, null, 2) + "\n");
    } else {
      assertBytes(code, Buffer.from(JSON.parse(readFileSync(expected, "utf8")).stdout), name + " expected stdout");
    }
    const digest = createHash("sha256").update(code).digest("hex").slice(0, 12);
    console.log(`${name} | code = config${legacy ? " = final" : ""} | SHA-256 ${digest}`);
  }
} finally {
  rmSync(workspace, { recursive: true, force: true });
  rmSync(baseline, { recursive: true, force: true });
}
