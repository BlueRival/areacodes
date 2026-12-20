// Archives made by Info-ZIP's zip 3.0, so the readers are checked against a real archiver.

/** stored.txt (method 0) holds 'hello, stored\n'; deflated.txt (method 8) holds LINES. */
export const ZIP = Buffer.from(
  'UEsDBAoAAAAAAMmxkF1jqxWPDgAAAA4AAAAKAAAAc3RvcmVkLnR4dGhlbGxvLCBzdG9yZWQKUEsDBBQAAgAIAMmxkF3Q6v0AJAAAAOgDAAAMAAAAZGVmbGF0ZWQudHh0S1TIyc9LV8jJzEtVKMlILFEoSi1ITSwp5koclRiVGJUYLhIAUEsBAh4DCgAAAAAAybGQXWOrFY8OAAAADgAAAAoAAAAAAAAAAAAAAKSBAAAAAHN0b3JlZC50eHRQSwECHgMUAAIACADJsZBd0Or9ACQAAADoAwAADAAAAAAAAAABAAAApIE2AAAAZGVmbGF0ZWQudHh0UEsFBgAAAAACAAIAcgAAAIQAAAAAAA==',
  'base64',
);

export const LINES = 'a long line that repeats\n'.repeat(40);

/**
 * A workbook of xl/sharedStrings.xml and xl/worksheets/sheet1.xml. Its shared strings are
 * State, NPA, a rich text string of two runs and a phonetic run, and CO. Its rows:
 * 1: A1 State, B1 NPA. 2: A2 CO, C2 the rich text string.
 * 3: A3 the inline string 'a &lt; b', B3 the number 303, AA3 the number 7.
 */
export const XLSX = Buffer.from(
  'UEsDBBQAAgAIAMmxkF0gUOQyzwAAADIBAAAUAAAAeGwvc2hhcmVkU3RyaW5ncy54bWxV0M1KAzEQAOB7nyLMoTebVUSkTVK04MGDFrQPEHbH3UDz48xs0bd3wyq1x/nmlzHbr3hUJyQOOVm4XjWgMLW5C6m3cHh/urqHrVsYZlFTZWILg0hZa83tgNHzKhdMU+YjU/QyhdRrLoS+4wFR4lHfNM2djj4kUG0ek1i4BTWm8Dni7i92hoMz4t7ECxotzugKM77sHy6Jqj5iUjPTLPW+NRffooXpAEY6Ibilj2WjnpHoe+lL5g2fm/ZDHRT6lAm7X672b/fu9bxaT09wix9QSwMEFAACAAgAz7GQXVyg+qzfAAAAngEAABgAAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWxtkEFOwzAQRfc9heVFd3ScRAJEHVcpiAtAD2BSt7Ea25E9Sjk+0xSZtGLn+e/P/9bIzbfr2WhissHXvFgJzoxvw976Y813n+8Pz3yjFvIc4il1xiAjv0817xCHF4DUdsbptAqD8UQOITqNNMYjpCEavZ+WXA+lEI/gtPVcyUl706iVjOHMIvWS2l4eTcEZ1jzRPCohYVQS2l+2nbMiM6CMHFTmoHJmrm6DXues/D+oykHVZLa+t958YCTdJiVRabbscc2+JCDtXrS/n1bXWnFX3DRX8HTXCbOLQD61WvwAUEsBAh4DFAACAAgAybGQXSBQ5DLPAAAAMgEAABQAAAAAAAAAAQAAAKSBAAAAAHhsL3NoYXJlZFN0cmluZ3MueG1sUEsBAh4DFAACAAgAz7GQXVyg+qzfAAAAngEAABgAAAAAAAAAAQAAAKSBAQEAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbFBLBQYAAAAAAgACAIgAAAAWAgAAAAA=',
  'base64',
);

/** A zip archive that stores each file uncompressed. The CRC fields stay 0: the reader does not check them. */
export function storedZip(
  files: Readonly<Record<string, string>>,
): Uint8Array<ArrayBuffer> {
  const locals: Buffer[] = [];
  const entries: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    entries.push(entry, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(entries);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/**
 * Runs `read` and passes when it returns, or when it throws a plain Error whose message
 * holds `text`: the parser's own error, never a TypeError, a RangeError or another error
 * that tells the reader nothing about the input.
 */
export function failsOnlyWith(read: () => void, text: string): void {
  try {
    read();
  } catch (caught) {
    if (
      !(caught instanceof Error) ||
      caught.constructor !== Error ||
      !caught.message.includes(text)
    ) {
      throw caught;
    }
  }
}
