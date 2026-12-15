import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
const box = "src/plugins/shape-box";
const assembly = "src/host/CodePlugins.ts";
const config = "plugins.config.json";
const protectedPaths = [
  "src/application", "src/domain", "src/cli", "src/svg", "src/host/PluginLoader.ts",
  "src/plugins/builtin-shapes", "src/plugins/stats", "src/plugins/dir"
];
const additionalTests = new Map([
  ["tests/plugins/box.test.ts", "box creation and SVG round-trip"],
  ["tests/plugins/attributeHandlers.test.ts", "attribute transactions"]
]);

function inspect(mode, ref) {
  const commit = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
  const [, parent, other] = git("rev-list", "--parents", "-n1", commit).trim().split(" ");
  assert.ok(parent && !other, mode + " needs a single parent and full history");
  const before = git("ls-tree", "-r", "--name-only", "-z", parent).split("\0");
  for (const path of protectedPaths) {
    assert.ok(before.some(file => file === path || file.startsWith(path + "/")), "Missing baseline: " + path);
  }
  assert.ok(!before.some(file => file.startsWith(box + "/")), "Box must be new");
  const names = git("diff", "--no-renames", "--name-status", "-z", parent, commit, "--").split("\0");
  const allowed = mode === "A" ? assembly : config;
  const added = new Set();
  let assembled = false;
  for (let i = 0; i < names.length - 1; i += 2) {
    const status = names[i], file = names[i + 1];
    if (status === "A" && file.startsWith(box + "/")) {
      added.add(file);
    } else if (status === "M" && file === allowed) {
      assembled = true;
    } else if (mode === "B" && status === "A" && additionalTests.has(file)) {
      console.log(`B | ${file} | ${additionalTests.get(file)}`);
    } else {
      assert.fail(`${mode} unexpected change: ${status} ${file}`);
    }
  }
  assert.ok(assembled && added.has(box + "/index.ts") && added.has(box + "/package.json"),
    mode + " must add the plugin and change " + allowed);
  git("diff", "--exit-code", "--quiet", parent, commit, "--", ...protectedPaths,
    "src/plugins", ":(exclude)" + box);
  const source = git("show", commit + ":" + allowed);
  if (mode === "A") {
    assert.match(source, /from "\.\.\/plugins\/shape-box\/index\.js"/);
    assert.match(source, /implementation:\s*box\b/);
  } else {
    assert.ok(JSON.parse(source).plugins.some(p => p.module === "./" + box && p.enabled !== false));
  }
  console.log(`${mode} | ${commit.slice(0, 7)} | ${allowed} | ${added.size} new plugin files`);
  return { parent, tree: git("rev-parse", commit + ":" + box).trim() };
}

const args = process.argv.slice(2);
assert.ok(args.length === 0 || args.length === 2, "Usage: npm run verify:box-diff -- <A> <B>");
const a = inspect("A", args[0] ?? "58e03bc55bf92b1081aa48bf4244b73db1b87d6d");
const b = inspect("B", args[1] ?? "ea3c3b9eeb9ef416bd56da1a39db3fddc66dadea");
assert.equal(a.parent, b.parent, "The two demonstrations must have the same parent");
assert.equal(a.tree, b.tree, "The two demonstrations must add identical plugin files");
console.log(`PASS | base ${a.parent.slice(0, 7)} | identical box | no protected changes`);
