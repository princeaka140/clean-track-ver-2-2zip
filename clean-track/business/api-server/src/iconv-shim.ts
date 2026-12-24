import { Transform } from "node:stream";

export function encodingExists() {
  return true;
}

export function decode(buf: Buffer) {
  return buf.toString("utf8");
}

export function encode(str: string) {
  return Buffer.from(str, "utf8");
}

export function getDecoder() {
  return new Transform({
    transform(chunk, _encoding, callback) {
      callback(null, chunk.toString("utf8"));
    },
  });
}

export function getEncoder() {
  return new Transform({
    transform(chunk, _encoding, callback) {
      callback(null, Buffer.from(String(chunk), "utf8"));
    },
  });
}

export default {
  encodingExists,
  decode,
  encode,
  getDecoder,
  getEncoder,
};
