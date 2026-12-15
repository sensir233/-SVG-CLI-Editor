export type CommandEffect = "none" | "document";

export class CommandResult {
  public constructor(
    public readonly message: string,
    public readonly effect: CommandEffect = "none",
    public readonly savePoint = false
  ) {}
}
