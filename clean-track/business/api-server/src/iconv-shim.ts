const UTF8_ENCODINGS = new Set(["utf8", "utf-8", "unicode-1-1-utf-8"]);

function normalizeEncoding(encoding: string): string {
  return encoding.toLowerCase().replace(/[_\s]/g, "-");
}

export function encodingExists(encoding: string): boolean {
  return UTF8_ENCODINGS.has(normalizeEncoding(encoding));
}

export function decode(buffer: Uint8Array | string, encoding: string): string {
  if (!encodingExists(encoding)) {
    throw new Error(`Encoding not recognized: ${encoding}`);
  }

  return typeof buffer === "string"
    ? buffer
    : new TextDecoder("utf-8").decode(buffer);
}

export function getDecoder(encoding: string) {
  if (!encodingExists(encoding)) {
    throw new Error(`Encoding not recognized: ${encoding}`);
  }

  const decoder = new TextDecoder("utf-8");
  return {
    write(chunk: Uint8Array): string {
      return decoder.decode(chunk, { stream: true });
    },
    end(): string {
      return decoder.decode();
    },
  };
}

export default { encodingExists, decode, getDecoder };
