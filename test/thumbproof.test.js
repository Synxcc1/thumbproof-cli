import assert from "node:assert/strict";
import test from "node:test";
import { parseImageInfo, renderContactSheet, validateCount, validateImage } from "../src/index.js";

function png(width, height) {
  const buffer = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer);
  buffer.writeUInt32BE(13, 8);
  buffer.write("IHDR", 12, "ascii");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function jpeg(width, height) {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08,
    height >> 8, height & 0xff, width >> 8, width & 0xff,
    0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9,
  ]);
}

function webpLossless(width, height) {
  const buffer = Buffer.alloc(25);
  buffer.write("RIFF", 0, "ascii");
  buffer.writeUInt32LE(17, 4);
  buffer.write("WEBP", 8, "ascii");
  buffer.write("VP8L", 12, "ascii");
  buffer.writeUInt32LE(5, 16);
  buffer[20] = 0x2f;
  buffer.writeUInt32LE((width - 1) | ((height - 1) << 14), 21);
  return buffer;
}

test("parses PNG, JPEG, WebP, and GIF dimensions without dependencies", () => {
  assert.deepEqual(parseImageInfo(png(1280, 480)), { format: "png", width: 1280, height: 480 });
  assert.deepEqual(parseImageInfo(jpeg(1024, 576)), { format: "jpeg", width: 1024, height: 576 });
  assert.deepEqual(parseImageInfo(webpLossless(800, 450)), { format: "webp", width: 800, height: 450 });
  const gif = Buffer.alloc(10);
  gif.write("GIF89a", 0, "ascii");
  gif.writeUInt16LE(320, 6);
  gif.writeUInt16LE(180, 8);
  assert.deepEqual(parseImageInfo(gif), { format: "gif", width: 320, height: 180 });
});

test("validates dimensions, size, format, aspect, and count", () => {
  const image = { path: "cover.jpg", width: 1280, height: 480, format: "jpeg", sizeBytes: 200 * 1024 };
  assert.equal(validateImage(image, {
    maxWidth: 1280, maxHeight: 480, maxSizeKiB: 256, formats: ["jpeg", "png"], aspect: "8:3",
  }).ok, true);

  const failed = validateImage(image, { maxSizeKiB: 128, aspect: "16:9", formats: ["png"] });
  assert.equal(failed.ok, false);
  assert.equal(failed.errors.length, 3);
  assert.deepEqual(validateCount(2, { minCount: 3, maxCount: 4 }), ["found 2 image(s), minimum is 3"]);
});

test("renders an escaped thumbnail contact sheet", () => {
  const html = renderContactSheet([{
    path: "/tmp/<cover>.jpg", width: 1280, height: 480, format: "jpeg", sizeBytes: 1024,
    ok: true, errors: [],
  }], { sheetDir: "/tmp" });
  assert.match(html, /320 px feed/);
  assert.match(html, /160 px thumbnail/);
  assert.match(html, /&lt;cover&gt;\.jpg/);
  assert.doesNotMatch(html, /<cover>/);
});
