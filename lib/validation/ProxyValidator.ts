import type { DeepReadonly } from "@cutticat/types"
import type { Problem } from "../types.ts"
import type { ValidateOptions, Validator } from "./Validator.ts"

/**
 * Forwards every call to another validator. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class DraftValidator extends ProxyValidator {
 *   override async validate(
 *     options: DeepReadonly<ValidateOptions, AbortSignal>
 *   ): Promise<Problem[]> {
 *     const problems = await super.validate(options)
 *     return problems.filter(({ locale }) => locale !== "hy")
 *   }
 * }
 *
 * const validator = new DraftValidator(new KeyValidator())
 * ```
 */
export class ProxyValidator implements Validator {
  // Fields

  /** Validator that receives every call. */
  protected readonly _validator: Validator

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param validator - Validator to forward the calls to.
   */
  constructor(validator: Validator) {
    this._validator = validator
  }

  // Methods

  /** @inheritdoc */
  validate(options: DeepReadonly<ValidateOptions, AbortSignal>): Promise<Problem[]> {
    return this._validator.validate(options)
  }
}
