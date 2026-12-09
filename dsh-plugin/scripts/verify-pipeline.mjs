import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { apply } from "../lib/index.js";

// Optional absolute path selects another installed host's pipeline for compatibility checks.
const pipelineModule = process.argv[2]
  ? pathToFileURL(process.argv[2]).href
  : "@deepseek-ai/dsh-tools/pipeline";
const { ToolExecutionPipeline } = await import(pipelineModule);
let tool;
apply({ tools: { register(definition) { tool = definition; } } });

// No model/approval hooks: use the library's public prepare/dispatch stages.
const ctx = {
  tools: { checkGuards() {} },
  waterfall(_scope, _event, ...args) { return args.at(-1)(); }
};
const pipeline = new ToolExecutionPipeline(ctx, { get: name => name === tool.name ? tool : undefined });
const cases = [
  ["valid", '<svg width="420px" height="220px"><g id="flow"><rect id="start"/></g></svg>', true],
  ["missing both dimensions", "<svg/>", false],
  ["missing height", '<svg width="10"/>', false],
  ["missing width", '<svg height="10"/>', false],
  ["nonpositive dimensions", '<svg width="0" height="-1"/>', false],
  ["invalid dimension", '<svg width="bad" height="10"/>', false],
  ["duplicate id", '<svg width="10" height="10"><rect id="a"/><rect id="a"/></svg>', false],
  ["malformed XML", "<svg><g></svg", false]
];
for (const [label, source, ok] of cases) {
  const prepared = await pipeline.prepare({
    name: tool.name, arguments: { source }, callId: label,
    signal: new AbortController().signal
  });
  assert.equal(prepared.kind, "dispatch", JSON.stringify(prepared));
  const { result } = await pipeline.dispatch(prepared.exec);
  assert.equal(result.isError, false, JSON.stringify(result));
  assert.equal(result.value.ok, ok);
  console.log(`PASS ${label}: ${result.content[0].text}`);
}
console.log(`PASS ${cases.length} cases through dsh prepare/dispatch/output validation/render (no model call)`);
