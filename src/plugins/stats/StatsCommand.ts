import { CommandArguments, CommandResult } from "../../application/plugin-api.js";
import type { Command, CommandContext, Shape } from "../../application/plugin-api.js";

export class StatsCommand implements Command {
  public readonly name = "stats";
  public readonly usage = "stats";
  public readonly description = "Count leaf shapes by type and count containers.";
  public readonly category = "readOnly";

  public execute(context: CommandContext, parameters: readonly string[]): CommandResult {
    new CommandArguments(parameters, this.usage).requireExactCount(0);
    const counts = new Map<string, number>();
    let total = 0;
    let containers = 0;

    function visit(shape: Shape): void {
      if (shape.isContainer) {
        containers += 1;
        for (const child of shape.children) {
          visit(child);
        }
        return;
      }

      counts.set(shape.kind, (counts.get(shape.kind) ?? 0) + 1);
      total += 1;
    }

    for (const shape of context.requireDocument().rootChildren) {
      visit(shape);
    }
    const parts = Array.from(counts, ([kind, count]) => `${kind}: ${count}`);
    parts.push(`(total ${total}, containers ${containers})`);
    return new CommandResult(parts.join("  "));
  }
}
