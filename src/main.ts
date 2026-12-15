import { CliApplication } from "./cli/CliApplication.js";
import { createEditor } from "./host/createEditor.js";

const stdout = (message: string): void => {
  process.stdout.write(message + "\n");
};
const { session, loader } = createEditor(stdout);
const args = process.argv.slice(2);

if (args.length === 2 && args[0] === "--config" && args[1] !== undefined) {
  await loader.loadConfig(args[1]);
} else if (args.length === 0) {
  const { codePlugins } = await import("./host/CodePlugins.js");
  for (const plugin of codePlugins) {
    loader.activateCode(plugin);
  }
} else if (!(args.length === 1 && args[0] === "--no-plugins")) {
  stdout("error: invalid plugin config");
}

await new CliApplication(session, process.stdin, process.stdout).run();
