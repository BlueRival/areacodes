// The one error the library throws on purpose.

/**
 * A phone number, a country, a point or a limit that you passed is wrong. `message` says what is
 * wrong with it.
 */
export class InvalidInputError extends Error {
  public override readonly name = 'InvalidInputError';
}
