import { CommandArguments, CommandResult } from "../../application/plugin-api.js";
import type { Command, CommandContext } from "../../application/plugin-api.js";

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

    const pending = [...context.requireDocument().rootChildren].reverse();
    while (pending.length > 0) {
      const shape = pending.pop()!;
      if (shape.isContainer) {
        containers += 1;
        const children = shape.children;
        // Push in reverse so siblings are visited in document order.
        for (let index = children.length - 1; index >= 0; index -= 1) {
          pending.push(children[index]!);
        }
        continue;
      }

      counts.set(shape.kind, (counts.get(shape.kind) ?? 0) + 1);
      total += 1;
    }

    const parts = Array.from(counts, ([kind, count]) => `${kind}: ${count}`);
    parts.push(`(total ${total}, containers ${containers})`);
    return new CommandResult(parts.join("  "));
  }
}
