// The rules that compare the files in a packed package with what package.json allows and
// names. npm always packs package.json, the README, the license, the file of "main" and the
// files of "bin", whatever "files" says; the rest must match an entry of "files". Nothing here
// reads a file, so every rule is tested without one.

/** One path, or one path for each condition, such as "types" and "default". */
type ConditionTarget = string | Readonly<Record<string, string>>;

/**
 * One path, or a target for each condition, as "exports" gives them. "import" and "require" may
 * hold conditions of their own; nothing goes deeper than that.
 */
export type ExportTarget = string | Readonly<Record<string, ConditionTarget>>;

/** The fields of package.json that decide what a package holds. */
export interface PackManifest {
  readonly files: readonly string[];
  readonly main?: string | undefined;
  readonly types?: string | undefined;
  readonly bin?: string | Readonly<Record<string, string>> | undefined;
  readonly exports?: Readonly<Record<string, ExportTarget>> | undefined;
}

// npm packs these whatever "files" says, in any case and with any extension.
const ALWAYS = /^(?:package\.json|readme(?:\..*)?|licen[cs]e(?:\..*)?)$/iu;
const PATTERN = /[*?[\]{}!]/u;

// A path as npm writes it in the package: without "./" at its start.
function plain(path: string): string {
  return path.startsWith('./') ? path.slice(2) : path;
}

// Whether an entry of "files" (a file, or a folder) covers the path.
function covers(entry: string, path: string): boolean {
  const name = entry.endsWith('/') ? entry.slice(0, -1) : entry;
  return path === name || path.startsWith(`${name}/`);
}

function binPaths(bin: PackManifest['bin']): readonly string[] {
  if (bin === undefined) {
    return [];
  }
  return typeof bin === 'string' ? [bin] : Object.values(bin);
}

function conditionPaths(target: ConditionTarget): readonly string[] {
  return typeof target === 'string' ? [target] : Object.values(target);
}

function exportPaths(exports: PackManifest['exports']): readonly string[] {
  return Object.values(exports ?? {}).flatMap(target =>
    typeof target === 'string'
      ? [target]
      : Object.values(target).flatMap(conditionPaths),
  );
}

// Every file package.json names: npm packs some of them always, and all must be there.
function named(manifest: PackManifest): readonly string[] {
  const paths = [
    ...(manifest.main === undefined ? [] : [manifest.main]),
    ...(manifest.types === undefined ? [] : [manifest.types]),
    ...binPaths(manifest.bin),
    ...exportPaths(manifest.exports),
  ];
  return [...new Set(paths.map(plain))];
}

// The files in the package that npm does not always pack and no entry of "files" covers.
function notAllowed(
  manifest: PackManifest,
  packed: readonly string[],
): readonly string[] {
  // npm packs the file of "main" and the files of "bin" whatever "files" says.
  const always = new Set(
    [
      ...(manifest.main === undefined ? [] : [manifest.main]),
      ...binPaths(manifest.bin),
    ].map(plain),
  );
  return packed
    .filter(
      path =>
        !ALWAYS.test(path) &&
        !always.has(path) &&
        !manifest.files.some(entry => covers(entry, path)),
    )
    .map(
      path =>
        `${path} is in the package, but "files" in package.json does not allow it.`,
    );
}

/**
 * What is wrong with the package, one sentence each: a file "files" does not allow, an entry
 * of "files" that matches nothing, or a file package.json names that the package lacks.
 * Empty when nothing is.
 */
export function packProblems(
  manifest: PackManifest,
  packed: readonly string[],
): readonly string[] {
  const patterns = manifest.files.filter(entry => PATTERN.test(entry));
  if (patterns.length > 0) {
    return patterns.map(
      entry =>
        `"files" in package.json holds the pattern ${entry}. This check reads file and folder names only.`,
    );
  }
  return [
    ...notAllowed(manifest, packed),
    ...manifest.files
      .filter(entry => !packed.some(path => covers(entry, path)))
      .map(
        entry =>
          `${entry} is in "files" in package.json, but nothing in the package matches it.`,
      ),
    ...named(manifest)
      .filter(path => !packed.includes(path))
      .map(
        path =>
          `${path} is named in package.json, but it is not in the package.`,
      ),
  ];
}
