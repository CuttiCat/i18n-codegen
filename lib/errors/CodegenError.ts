import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { formatProblem } from "../utils/index.ts"
import type { Problem } from "../types.ts"

/** Options for {@link CodegenError}. */
export type CodegenErrorOptions = ErrorOptions &
  FullyUndefinable<{
    /** Everything that has to be fixed. */
    problems: Problem[]
  }>

/** Message of {@link CodegenError.default}. */
const defaultMessage = "Cannot generate the module"

/**
 * Thrown when the module cannot be generated.
 *
 * {@link CodegenError.problems} lists every problem at once, each with its place, so a caller can
 * show them without parsing the message.
 */
export class CodegenError extends Error {
  // Static

  /**
   * Creates an error with the default message.
   *
   * @param options - Optional problems and {@link ErrorOptions}.
   * @returns Error with the message `Cannot generate the module`.
   */
  static default(options?: DeepReadonly<CodegenErrorOptions>): CodegenError {
    return new CodegenError(defaultMessage, options)
  }

  /**
   * Creates an error whose message lists the problems, each from a new line. Without problems the
   * message is the one of {@link CodegenError.default}.
   *
   * @param options - Problems and {@link ErrorOptions}.
   * @returns Error with a message such as `ru, pages.home: missing namespace`.
   */
  static fromProblems(
    options: DeepReadonly<CodegenErrorOptions & { problems: Problem[] }>
  ): CodegenError {
    const message = options.problems.map(formatProblem).join("\n")
    return new CodegenError(message || defaultMessage, options)
  }

  // Fields

  override name = "CodegenError"

  /** Everything that has to be fixed. */
  readonly problems: DeepReadonly<Problem[]>

  // Constructor

  /**
   * Creates an error.
   *
   * @param message - Human-readable error message.
   * @param options - Optional problems and {@link ErrorOptions}.
   */
  constructor(
    message: string,
    { problems = [], ...errorOptions }: DeepReadonly<CodegenErrorOptions> = {}
  ) {
    super(message, errorOptions)
    this.problems = problems
  }
}
