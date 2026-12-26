// The entry for import hands on the functions of the module that require gets, and names each of its functions.

import { describe, expect, it } from 'vitest';
import * as cjs from '../../src/index';
import esm, * as named from '../../src/index.mts';

describe('the entry for import', () => {
  it('has a default with the same functions and error class', () => {
    expect(esm).toEqual({
      find: cjs.find,
      InvalidInputError: cjs.InvalidInputError,
      lookup: cjs.lookup,
      nearest: cjs.nearest,
    });
    expect(Object.isFrozen(esm)).toBe(true);
  });

  it('names each function and the error class of that module', () => {
    expect([
      named.find,
      named.lookup,
      named.nearest,
      named.InvalidInputError,
    ]).toEqual([cjs.find, cjs.lookup, cjs.nearest, cjs.InvalidInputError]);
  });
});
