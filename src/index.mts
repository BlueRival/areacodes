// The entry point for import. It hands on the functions and the error class of the module that
// require gets, so there is one copy of areacodes and one InvalidInputError, and a default with
// the same members. Without this file, Node.js reads the names out of the CommonJS file and
// also shows __esModule and module.exports.

import * as areaCodes from './index.js';

export const { all, find, get, InvalidInputError, lookup, nearest } = areaCodes;
export default Object.freeze({
  all,
  find,
  get,
  InvalidInputError,
  lookup,
  nearest,
});
export type InvalidInputError = areaCodes.InvalidInputError;
export type {
  AreaCode,
  AreaCodeType,
  Location,
  LookupOptions,
  Nearby,
  NearestOptions,
  Query,
} from './index.js';
