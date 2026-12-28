const animationWithAlpha = 0x12;
const replaceFrame = 2;
const origin = new Uint8Array(6);
const transparentLoop = new Uint8Array(6);

function uint24(value: number) {
  return [value & 255, (value >> 8) & 255, (value >> 16) & 255];
}

function chunk(tag: string, ...parts: BlobPart[]) {
  const data = new Blob(parts);
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, data.size, true);
  return new Blob([tag, length, data, new Uint8Array(data.size % 2)]);
}

function frameData(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const parts = [];
  let image = false;

  for (let offset = 12; offset + 8 <= buffer.byteLength;) {
    const tag = String.fromCharCode(...new Uint8Array(buffer, offset, 4));
    const length = view.getUint32(offset + 4, true);
    const end = offset + 8 + length + (length % 2);

    if (end > buffer.byteLength) {
      throw new Error("Truncated WebP chunk");
    }
    if (tag === "ALPH" || tag === "VP8 " || tag === "VP8L") {
      parts.push(new Uint8Array(buffer, offset, end - offset));
      image ||= tag !== "ALPH";
    }
    offset = end;
  }

  if (!image) {
    throw new Error("Missing WebP image");
  }
  return new Blob(parts);
}

function createWebP(size: number) {
  const side = uint24(size - 1);
  const dimensions = [...side, ...side];
  const frames: Blob[] = [];
  let previous: Uint8Array<ArrayBuffer> | undefined;
  let duration = 0;

  function flush() {
    if (previous) {
      const header = new Uint8Array([...dimensions, ...uint24(duration), replaceFrame]);
      frames.push(chunk("ANMF", origin, header, frameData(previous.buffer)));
      previous = undefined;
    }
  }

  function add(buffer: ArrayBuffer, milliseconds: number) {
    const bytes = new Uint8Array(buffer);
    const last = previous;

    if (last && last.length === bytes.length && last.every((byte, i) => bytes[i] === byte)) {
      duration += milliseconds;
      return;
    }

    flush();
    previous = bytes;
    duration = milliseconds;
  }

  function finish() {
    flush();
    const header = new Uint8Array([animationWithAlpha, 0, 0, 0, ...dimensions]);
    const file = chunk(
      "RIFF",
      "WEBP",
      chunk("VP8X", header),
      chunk("ANIM", transparentLoop),
      ...frames,
    );
    return new Blob([file], { type: "image/webp" });
  }

  return { add, finish };
}

export { createWebP };
