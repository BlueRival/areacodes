// The one error the library throws on purpose.

/** The input cannot be what the function asks for: a phone number, a point, a limit. */
export class InvalidInputError extends Error {
  public override readonly name = 'InvalidInputError';
}
