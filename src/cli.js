#!/usr/bin/env node
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseImageInfo } from "./image-info.js";
import { renderContactSheet } from "./sheet.js";
import { formatKiB, validateCount, validateImage } from "./validate.js";

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const VALUE_OPTIONS = new Map([
  ["--config", "config"], ["--sheet", "sheet"], ["--width", "width"], ["--height", "height"],
  ["--min-width", "minWidth"], ["--max-width", "maxWidth"], ["--min-height", "minHeight"],
  ["--max-height", "maxHeight"], ["--max-size-kib", "maxSizeKiB"], ["--aspect", "aspect"],
  ["--aspect-tolerance", "aspectTolerance"], ["--min-count", "minCount"], ["--max-count", "maxCount"],
  ["--formats", "formats"],
]);
const NUMBER_KEYS = new Set(["width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight", "maxSizeKiB", "aspectTolerance", "minCount", "maxCount"]);

const HELP = `thumbproof — screenshot budget checker and thumbnail contact sheet

Usage:
  thumbproof [options] <image-or-directory...>

Options:
  --config <file>          JSON rules file
  --sheet <file.html>      Write a 320px/160px thumbnail contact sheet
  --width <px>             Require an exact width
  --height <px>            Require an exact height
  --min-width <px>         Minimum width
  --max-width <px>         Maximum width
  --min-height <px>        Minimum height
  --max-height <px>        Maximum height
  --max-size-kib <KiB>     Maximum file size
  --aspect <w:h>           Require an aspect ratio, for example 8:3
  --aspect-tolerance <n>   Relative aspect tolerance (default 0.01)
  --formats <list>         Comma-separated png,jpeg,webp,gif
  --min-count <n>          Minimum number of images
  --max-count <n>          Maximum number of images
  --json                   Print machine-readable JSON
  -h, --help               Show this help

Example:
  thumbproof --max-width 1280 --max-height 480 --max-size-kib 256 --min-count 3 --max-count 4 --sheet proof.html screenshots/
`;

async function collectFiles(inputs) {
  const files = [];
  for (const input of inputs) {
    const resolved = path.resolve(input);
    const info = await stat(resolved);
    if (info.isFile()) {
      files.push(resolved);
    } else if (info.isDirectory()) {
      const entries = await readdir(resolved, { withFileTypes: true });
      for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          files.push(path.join(resolved, entry.name));
        }
      }
    }
  }
  return [...new Set(files)];
}

function parseArgs(argv) {
  const options = {};
  const inputs = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (VALUE_OPTIONS.has(arg)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      const key = VALUE_OPTIONS.get(arg);
      options[key] = NUMBER_KEYS.has(key) ? Number(value) : value;
      if (NUMBER_KEYS.has(key) && (!Number.isFinite(options[key]) || options[key] < 0)) {
        throw new Error(`${arg} must be a non-negative number`);
      }
      index += 1;
    } else if (arg.startsWith("-")) throw new Error(`unknown option ${arg}`);
    else inputs.push(arg);
  }
  if (typeof options.formats === "string") {
    options.formats = options.formats.split(",").map((format) => format.trim().toLowerCase().replace("jpg", "jpeg")).filter(Boolean);
  }
  return { options, inputs };
}

async function main() {
  const { options, inputs } = parseArgs(process.argv.slice(2));
  if (options.help || inputs.length === 0) {
    process.stdout.write(HELP);
    if (!options.help) process.exitCode = 2;
    return;
  }

  let rules = {};
  if (options.config) rules = JSON.parse(await readFile(path.resolve(options.config), "utf8"));
  const { config, sheet, json, help, ...cliRules } = options;
  rules = { ...rules, ...cliRules };
  if (typeof rules.formats === "string") {
    rules.formats = rules.formats.split(",").map((format) => format.trim().toLowerCase().replace("jpg", "jpeg"));
  }

  const files = await collectFiles(inputs);
  const images = [];
  for (const file of files) {
    const buffer = await readFile(file);
    try {
      images.push(validateImage({ path: file, sizeBytes: buffer.length, ...parseImageInfo(buffer) }, rules));
    } catch (error) {
      images.push({
        path: file, sizeBytes: buffer.length, width: 0, height: 0, format: "unknown", aspect: 0,
        ok: false, errors: [error.message], warnings: [],
      });
    }
  }

  const countErrors = validateCount(images.length, rules);
  const ok = countErrors.length === 0 && images.every((image) => image.ok);

  if (sheet) {
    const sheetPath = path.resolve(sheet);
    await writeFile(sheetPath, renderContactSheet(images, { sheetDir: path.dirname(sheetPath) }));
  }

  if (json) {
    process.stdout.write(`${JSON.stringify({ ok, count: images.length, countErrors, images }, null, 2)}\n`);
  } else {
    for (const image of images) {
      const mark = image.ok ? "PASS" : "FAIL";
      const dimensions = image.width ? `${image.width}×${image.height}` : "unknown size";
      process.stdout.write(`${mark} ${path.relative(process.cwd(), image.path)} — ${dimensions}, ${image.format}, ${formatKiB(image.sizeBytes)}\n`);
      for (const error of image.errors) process.stdout.write(`  ✗ ${error}\n`);
      for (const warning of image.warnings) process.stdout.write(`  ! ${warning}\n`);
    }
    for (const error of countErrors) process.stdout.write(`FAIL count — ${error}\n`);
    if (sheet) process.stdout.write(`Contact sheet: ${path.resolve(sheet)}\n`);
    process.stdout.write(`${ok ? "All screenshot budgets pass." : "Screenshot budget check failed."}\n`);
  }
  if (!ok) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(`thumbproof: ${error.message}\n`);
  process.exitCode = 2;
});
