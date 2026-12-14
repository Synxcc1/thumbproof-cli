const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function fail(message) {
  throw new Error(message);
}

export function parseImageInfo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 10) fail("file is too small to be an image");

  if (PNG_SIGNATURE.every((byte, index) => buffer[index] === byte)) {
    if (buffer.length < 24 || buffer.toString("ascii", 12, 16) !== "IHDR") fail("invalid PNG header");
    return { format: "png", width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8) return parseJpeg(buffer);

  const gifHeader = buffer.toString("ascii", 0, 6);
  if (gifHeader === "GIF87a" || gifHeader === "GIF89a") {
    return { format: "gif", width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
  }

  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return parseWebp(buffer);
  }

  fail("unsupported image format (expected PNG, JPEG, WebP, or GIF)");
}

function parseJpeg(buffer) {
  let offset = 2;
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) fail("invalid JPEG marker");
    let marker = buffer[offset + 1];
    while (marker === 0xff && offset + 2 < buffer.length) {
      offset += 1;
      marker = buffer[offset + 1];
    }
    offset += 2;

    if (marker === 0xd9 || marker === 0xda) break;
    if (marker >= 0xd0 && marker <= 0xd7) continue;
    if (offset + 2 > buffer.length) fail("truncated JPEG segment");

    const length = buffer.readUInt16BE(offset);
    if (length < 2 || offset + length > buffer.length) fail("truncated JPEG segment");

    if (startOfFrame.has(marker)) {
      if (length < 7) fail("invalid JPEG frame header");
      return {
        format: "jpeg",
        height: buffer.readUInt16BE(offset + 3),
        width: buffer.readUInt16BE(offset + 5),
      };
    }
    offset += length;
  }
  fail("JPEG dimensions not found");
}

function parseWebp(buffer) {
  if (buffer.length < 21) fail("truncated WebP header");
  const chunk = buffer.toString("ascii", 12, 16);

  if (chunk === "VP8X") {
    if (buffer.length < 30) fail("truncated WebP VP8X header");
    return {
      format: "webp",
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    };
  }

  if (chunk === "VP8L") {
    if (buffer.length < 25 || buffer[20] !== 0x2f) fail("invalid WebP VP8L header");
    const bits = buffer.readUInt32LE(21);
    return {
      format: "webp",
      width: 1 + (bits & 0x3fff),
      height: 1 + ((bits >> 14) & 0x3fff),
    };
  }

  if (chunk === "VP8 ") {
    if (buffer.length < 30 || buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) {
      fail("invalid WebP VP8 header");
    }
    return {
      format: "webp",
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }

  fail(`unsupported WebP chunk ${chunk.trim() || "(empty)"}`);
}
