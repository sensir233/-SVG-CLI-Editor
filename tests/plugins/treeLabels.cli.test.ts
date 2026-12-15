import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolve } from "import-meta-resolve";
import { expect, it } from "vitest";
import expected from "../../doc/transcript/expected/cli-5-labels.json" with { type: "json" };

it("replays the tree label transcript byte-for-byte through both CLI entry modes", ({ onTestFinished }) => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const input = readFileSync(join(root, "doc/transcript/cli-5-labels.txt"));
  const entry = ["--import", resolve("tsx", import.meta.url), join(root, "src/main.ts")];
  for (const args of [[], ["--config", join(root, "plugins.config.json")]]) {
    const cwd = mkdtempSync(join(tmpdir(), "svg-tree-cli-"));
    onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
    const run = spawnSync(process.execPath, [...entry, ...args], { cwd, input });
    if (run.error) throw run.error;
    expect(run.status, run.stderr.toString()).toBe(0);
    expect(run.stdout).toEqual(Buffer.from(expected.stdout));
    expect(readFileSync(join(cwd, "member5-demo.svg"), "utf8")).toContain('data-kind="box"');
  }
}, 15000);
