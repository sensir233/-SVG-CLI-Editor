const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
let executable = process.env.VSCODE_EXECUTABLE;
if (!executable && process.platform === "win32") {
  const found = spawnSync("where.exe", ["code.cmd"], { encoding: "utf8" });
  const command = found.stdout?.trim().split(/\r?\n/)[0];
  if (command) executable = path.resolve(path.dirname(command), "..", "Code.exe");
}
if (!executable || !fs.existsSync(executable)) {
  throw new Error("Set VSCODE_EXECUTABLE to the installed VSCode executable (Code.exe on Windows).");
}
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "svg-extension-test-"));
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
console.log(`Isolated VSCode test profile: ${scratch}`);
const result = spawnSync(executable, [
  "--user-data-dir", path.join(scratch, "user-data"),
  "--extensions-dir", path.join(scratch, "extensions"),
  "--extensionDevelopmentPath", root,
  "--extensionTestsPath", path.join(root, "test", "extensionHost.cjs"),
  "--disable-extensions", "--disable-workspace-trust", "--skip-welcome",
  "--skip-release-notes", "--new-window", path.join(root, "examples")
], { env, encoding: "utf8", timeout: 120000 });
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
