// Reads comma separated values as RFC 4180 describes them: a field in double quotes may hold
// commas, line ends and doubled quotes. Rows end with CRLF or LF.

interface Read<Value> {
  readonly value: Value;
  /** Where the text after the value starts. */
  readonly end: number;
}

function quotedField(text: string, start: number): Read<string> {
  const parts: string[] = [];
  let at = start + 1;
  let close = text.indexOf('"', at);
  while (close !== -1 && text[close + 1] === '"') {
    parts.push(text.slice(at, close + 1));
    at = close + 2;
    close = text.indexOf('"', at);
  }
  if (close === -1) {
    throw new Error(
      `CSV: the quote at character ${String(start)} is not closed`,
    );
  }
  parts.push(text.slice(at, close));
  return { value: parts.join(''), end: close + 1 };
}

function plainField(text: string, start: number): Read<string> {
  let end = start;
  while (end < text.length && !',\r\n'.includes(text.charAt(end))) {
    end += 1;
  }
  return { value: text.slice(start, end), end };
}

function field(text: string, start: number): Read<string> {
  return text[start] === '"'
    ? quotedField(text, start)
    : plainField(text, start);
}

// Where the next row starts, after the line end at `at`.
function nextRow(text: string, at: number): number {
  if (at === text.length || text[at] === '\n') {
    return at + 1;
  }
  if (text.startsWith('\r\n', at)) {
    return at + 2;
  }
  throw new Error(
    `CSV: character ${String(at)} follows a field, where a comma or a line end belongs`,
  );
}

function row(text: string, start: number): Read<readonly string[]> {
  const fields: string[] = [];
  let next = field(text, start);
  fields.push(next.value);
  while (text[next.end] === ',') {
    next = field(text, next.end + 1);
    fields.push(next.value);
  }
  return { value: fields, end: nextRow(text, next.end) };
}

/** The rows of the text, each a list of its fields. Throws on text that is not CSV. */
export function parseCsv(text: string): readonly (readonly string[])[] {
  const rows: (readonly string[])[] = [];
  let at = 0;
  while (at < text.length) {
    const next = row(text, at);
    rows.push(next.value);
    at = next.end;
  }
  return rows;
}
