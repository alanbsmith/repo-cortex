/**
 * A mistake by the person running the command: a bad flag, a missing cortex, a decision that can't be
 * superseded. bin/ prints its message and exits 2. Anything else thrown is a bug, printed with its stack.
 */
export class UsageError extends Error {
  override name = "UsageError";
}
