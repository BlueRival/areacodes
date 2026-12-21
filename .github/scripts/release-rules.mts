// The rules that turn a pull request description into the next version. Nothing here reads
// a file, git or the network, so every rule is tested without them.

import { z } from 'zod';
import { parseWith } from './parse.mts';

const scopeSchema = z.enum(['revision', 'minor', 'major']);

/** How much a change changes for a user of the package. It decides the next version. */
export type Scope = z.infer<typeof scopeSchema>;

// One part of a version: a whole number, without a zero in front of it.
const partSchema = z
  .string()
  .regex(/^(?:0|[1-9]\d*)$/u)
  .pipe(z.coerce.number<string>())
  .pipe(z.int());

// Three whole numbers of at most 16 digits, and two dots.
const MAX_VERSION_LENGTH = 50;

// A version X.Y.Z, as its three numbers.
const versionSchema = z
  .string()
  .max(MAX_VERSION_LENGTH)
  .transform(text => text.split('.'))
  .pipe(z.tuple([partSchema, partSchema, partSchema]))
  .readonly();

type Version = z.infer<typeof versionSchema>;

// Generous: no package name, version or version range comes near it.
const MAX_TEXT_LENGTH = 1000;

const textSchema = z.string().max(MAX_TEXT_LENGTH);

// The part of a package.json that these rules read. npm owns the format of the file, and
// the file holds much more, which passes.
const manifestSchema = z
  .object({
    version: textSchema,
  })
  .readonly();

/** The part of a package.json that these rules read. */
export type Manifest = z.infer<typeof manifestSchema>;

const FIELD = /^change_scope:(.*)$/iu;
const FENCE = /^\s*```/u;
const COMMENT = /<!--[\s\S]*?(?:-->|$)/gu;

/** The scope a text names. Throws when it names none. */
export function parseScope(text: string): Scope {
  const scope = scopeSchema.safeParse(text);
  if (!scope.success) {
    throw new Error(`scope "${text}" is not revision, minor or major`);
  }
  return scope.data;
}

/** The content of a package.json, from its text. Throws when it does not fit. */
export function parseManifest(text: string): Manifest {
  return parseWith(
    manifestSchema,
    JSON.parse(text),
    'package.json is not valid',
  );
}

// Comments and fenced code blocks are dropped, so the template can explain the field, or
// show an example of it, without that text counting as the author's choice.
function visibleLines(body: string): readonly string[] {
  const lines = body.replaceAll('\r', '').replaceAll(COMMENT, '').split('\n');
  const visible: string[] = [];
  let inFence = false;
  for (const line of lines) {
    if (FENCE.test(line)) {
      inFence = !inFence;
    } else if (!inFence) {
      visible.push(line);
    }
  }
  return visible;
}

// The scope of a description that does not have the field.
function scopeWithoutField(defaultScope?: string): Scope {
  const scope = scopeSchema.safeParse(defaultScope);
  if (!scope.success) {
    throw new Error(
      'change_scope: missing. Add one line to the description: ' +
        '"change_scope: revision", "change_scope: minor" or "change_scope: major".',
    );
  }
  return scope.data;
}

/**
 * The scope a pull request description declares. `defaultScope` is for authors that cannot
 * fill in the field, such as a dependency bot; it counts only when the field is missing.
 */
export function readChangeScope(body: string, defaultScope?: string): Scope {
  const values = visibleLines(body).flatMap(line => {
    const value = FIELD.exec(line)?.[1];
    return value === undefined ? [] : [value.trim()];
  });
  const [value, ...more] = values;
  if (value === undefined) {
    return scopeWithoutField(defaultScope);
  }
  if (more.length > 0) {
    throw new Error(
      `change_scope: given ${String(values.length)} times. Give it once.`,
    );
  }
  const scope = scopeSchema.safeParse(value);
  if (!scope.success) {
    throw new Error(
      `change_scope: "${value}" is not valid. Use revision, minor or major.`,
    );
  }
  return scope.data;
}

const LOG_HEADING = /^##\s+change log\s*$/iu;
const HEADING = /^#{1,2}\s/u;
// A list item, and its text. An item with no text is one too.
const ITEM = /^[-*](?:\s+|$)(.*)$/u;
const NO_LOG =
  'Change log: missing. Add a section "## Change log" to the description, with one list ' +
  'item for each thing a user would notice, or one item that starts with "Internal:".';
const NOT_AN_ITEM =
  'Change log: every entry is a list item. Start each one with "- ".';

// The lines of the section "## Change log": from its heading to the next heading.
function changeLogLines(body: string): readonly string[] | undefined {
  const lines = visibleLines(body);
  const start = lines.findIndex(line => LOG_HEADING.test(line));
  if (start === -1) {
    return undefined;
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => HEADING.test(line));
  return end === -1 ? rest : rest.slice(0, end);
}

// The entries of the lines of a list. A line that is not an item goes on with the item
// before it, so an entry may be written over several lines.
function entriesOf(lines: readonly string[]): readonly string[] {
  let entries: readonly string[] = [];
  for (const line of lines.map(each => each.trim()).filter(Boolean)) {
    const item = ITEM.exec(line)?.[1];
    const last = entries.at(-1);
    if (item !== undefined) {
      entries = [...entries, item];
    } else if (last === undefined) {
      throw new Error(NOT_AN_ITEM);
    } else {
      entries = [...entries.slice(0, -1), `${last} ${line}`];
    }
  }
  return entries.filter(entry => entry !== '');
}

/**
 * The entries a pull request description lists under "## Change log": what a user of the
 * package would notice, one list item each. `defaultEntry` is for authors that cannot write
 * the section, such as a dependency bot; it counts only when the section is missing.
 */
export function readChangeLog(
  body: string,
  defaultEntry = '',
): readonly string[] {
  const lines = changeLogLines(body);
  const fallback = defaultEntry.trim();
  if (lines === undefined && fallback !== '') {
    return [fallback];
  }
  const entries = entriesOf(lines ?? []);
  if (entries.length === 0) {
    throw new Error(NO_LOG);
  }
  return entries;
}

/** What a release brings: its version, the day it was set, and its change log entries. */
export interface Release {
  readonly version: string;
  /** yyyy-mm-dd */
  readonly date: string;
  readonly entries: readonly string[];
}

// The heading of a release in a change log, with its version and its day.
const RELEASE = /^## (\S+) - (\d{4}-\d{2}-\d{2})\s*$/u;

/** The entries of one version in a change log, as its section lists them, for its GitHub release. */
export function releaseNotes(changeLog: string, version: string): string {
  const lines = changeLog.split('\n');
  const start = lines.findIndex(line => RELEASE.exec(line)?.[1] === version);
  const after = lines.slice(start + 1);
  const end = after.findIndex(line => RELEASE.test(line));
  const notes = after
    .slice(0, end === -1 ? after.length : end)
    .join('\n')
    .trim();
  if (start === -1 || notes === '') {
    throw new Error(`CHANGELOG.md has no entries for ${version}.`);
  }
  return `${notes}\n`;
}

/** A release as a change log shows it: its heading, then its entries as a list. */
export function releaseSection({ version, date, entries }: Release): string {
  return [
    `## ${version} - ${date}`,
    '',
    ...entries.map(each => `- ${each}`),
  ].join('\n');
}

/**
 * A change log with `release` as its newest release: under what the text holds before its
 * first release, and above the releases it has. A text whose newest release has the same
 * version gets that release replaced, so writing a release twice changes nothing.
 */
export function withRelease(text: string, release: Release): string {
  const lines = text.split('\n');
  const starts = lines.flatMap((line, index) =>
    RELEASE.test(line) ? [index] : [],
  );
  const [first = lines.length, second = lines.length] = starts;
  const same = RELEASE.exec(lines[first] ?? '')?.[1] === release.version;
  const parts = [
    lines.slice(0, first).join('\n').trim(),
    releaseSection(release),
    lines
      .slice(same ? second : first)
      .join('\n')
      .trim(),
  ];
  return `${parts.filter(part => part !== '').join('\n\n')}\n`;
}

function parseVersion(text: string): Version {
  const parsed = versionSchema.safeParse(text);
  if (!parsed.success) {
    throw new Error(`version "${text}" is not X.Y.Z`);
  }
  return parsed.data;
}

/** The version that follows `current` for a change of the given scope. */
export function nextVersion(current: string, scope: Scope): string {
  const [major, minor, revision] = parseVersion(current);
  const next: Readonly<Record<Scope, Version>> = {
    revision: [major, minor, revision + 1],
    minor: [major, minor + 1, 0],
    major: [major + 1, 0, 0],
  };
  return next[scope].join('.');
}

function compare(a: Version, b: Version): number {
  if (a[0] !== b[0]) {
    return a[0] - b[0];
  }
  if (a[1] !== b[1]) {
    return a[1] - b[1];
  }
  return a[2] - b[2];
}

/**
 * The highest X.Y.Z in the list. Anything else in the list is skipped, so a tag with a
 * suffix such as -rc.1 never counts as a release.
 */
export function highestVersion(versions: readonly string[]): string {
  const sorted = versions
    .flatMap(version => {
      const parsed = versionSchema.safeParse(version);
      return parsed.success ? [parsed.data] : [];
    })
    .toSorted(compare);
  const highest = sorted.at(-1);
  return highest === undefined ? '0.0.0' : highest.join('.');
}

/** The npm tag a release is published under: latest, or latest-<major> for an older line. */
export type PublishTag = 'latest' | `latest-${string}`;

/**
 * The tag to publish `version` under, given the version npm's latest tag points at now. A
 * version of an older major line gets the tag latest-<major>, so it never takes latest.
 */
export function publishTag(version: string, latest: string): PublishTag {
  const current = parseVersion(version);
  const top = parseVersion(latest);
  const order = compare(current, top);
  if (order === 0) {
    throw new Error(`${version} is already on npm`);
  }
  if (order > 0) {
    return 'latest';
  }
  if (current[0] === top[0]) {
    throw new Error(
      `${version} is below ${latest}, the latest on npm, in the same major line.`,
    );
  }
  return `latest-${String(current[0])}`;
}

// The X.Y.Z versions of the list, skipping anything else, such as 1.2.3-rc.1.
function releasedVersions(versions: readonly string[]): readonly Version[] {
  return versions.flatMap(version => {
    const parsed = versionSchema.safeParse(version);
    return parsed.success ? [parsed.data] : [];
  });
}

/**
 * Why `version` may not be published now, given the versions on npm; undefined when it may.
 * A version is published only when it is not on npm, nothing higher of its major line is,
 * and it follows the highest version on npm below it by one change of some scope: versions
 * reach npm in order, and none is skipped.
 */
export function releaseOrderError(
  version: string,
  published: readonly string[],
): string | undefined {
  const current = parseVersion(version);
  const released = releasedVersions(published);
  if (released.some(other => compare(other, current) === 0)) {
    return `${version} is already on npm.`;
  }
  const higher = released
    .filter(other => other[0] === current[0] && compare(other, current) > 0)
    .toSorted(compare)
    .at(-1);
  if (higher !== undefined) {
    return (
      `${version} is below ${higher.join('.')}, which is on npm already in the same major ` +
      'line. Versions reach npm in order.'
    );
  }
  return skipError(version, current, released);
}

// Why `version` skips a version, given the X.Y.Z versions on npm; undefined when it follows
// the highest of them below it by one change of some scope.
function skipError(
  version: string,
  current: Version,
  released: readonly Version[],
): string | undefined {
  const below = highestVersion(
    released
      .filter(other => compare(other, current) < 0)
      .map(other => other.join('.')),
  );
  const revision = nextVersion(below, 'revision');
  const minor = nextVersion(below, 'minor');
  const major = nextVersion(below, 'major');
  if ([revision, minor, major].includes(version)) {
    return undefined;
  }
  return (
    `${version} does not follow ${below}, the highest version on npm below it: the next is ` +
    `${revision}, ${minor} or ${major}. No version is skipped: release the one before it first.`
  );
}

// What the rules read of each pull request of a commit: its number, whether it was merged,
// its merge commit, and the branch it targets. The workflow picks these out of GitHub's answer.
const pullsSchema = z
  .array(
    z
      .object({
        number: z.number().int().positive(),
        merged: z.boolean(),
        mergeCommit: textSchema.nullable(),
        base: textSchema,
      })
      .readonly(),
  )
  .readonly();

/** The pull requests of a commit, as the rules read them. */
export type Pulls = z.infer<typeof pullsSchema>;

/** The pull requests of a commit, from their JSON. Throws when it does not fit. */
export function parsePulls(text: string): Pulls {
  return parseWith(
    pullsSchema,
    JSON.parse(text),
    'PULLS is not a list of pull requests',
  );
}

/** A pull request whose merge is released: its number and the branch it merged into. */
export interface ReleaseMerge {
  readonly pull: number;
  readonly branch: string;
}

/**
 * The pull request whose merge commit is `sha`, merged into main or into the line branch
 * main_v<major> of the version. Only such a merge is released, so anything else throws.
 */
export function releaseMerge(
  sha: string,
  version: string,
  pulls: Pulls,
): ReleaseMerge {
  const line = `main_v${String(parseVersion(version)[0])}`;
  const merge = pulls.find(
    pull =>
      pull.merged &&
      pull.mergeCommit === sha &&
      (pull.base === 'main' || pull.base === line),
  );
  if (merge === undefined) {
    throw new Error(
      `${sha} is not the merge commit of a pull request into main or ${line}. ` +
        'Only those merges are released.',
    );
  }
  return { pull: merge.number, branch: merge.base };
}
