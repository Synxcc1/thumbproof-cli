# thumbproof-cli

Validate game and app screenshots against a publishing budget, then generate a thumbnail contact sheet so you can see what still reads at feed size.

Most screenshot failures are not code failures. The image is too large, the aspect ratio is wrong, there are too few screenshots, or the focal subject and key numbers disappear when a store or feed shrinks the cover to a thumbnail. `thumbproof` checks the measurable rules in CI and gives you a 320 px / 160 px proof sheet for the visual check.

## Features

- Zero runtime dependencies; Node.js 20 or newer
- Reads PNG, JPEG, WebP, and GIF dimensions directly from file headers
- Checks exact/min/max dimensions, file size, format, aspect ratio, and image count
- Accepts image files or directories
- Human-readable output, JSON output, and CI-friendly exit codes
- Generates a standalone HTML contact sheet at 320 px and 160 px widths
- Usable as a CLI or as a small JavaScript library

## Install

```bash
npm install --global thumbproof-cli
```

Or run it from a clone:

```bash
git clone https://github.com/Synxcc1/thumbproof-cli.git
cd thumbproof-cli
node src/cli.js --help
```

## Quick start

Check a folder of game screenshots against a 1280×480, 256 KiB budget:

```bash
thumbproof \
  --max-width 1280 \
  --max-height 480 \
  --max-size-kib 256 \
  --min-count 3 \
  --max-count 4 \
  --sheet proof.html \
  screenshots/
```

Example output:

```text
PASS screenshots/01-cover.jpg — 1280×480, jpeg, 183.4 KiB
PASS screenshots/02-gameplay.jpg — 1280×480, jpeg, 201.2 KiB
FAIL screenshots/03-menu.png — 1920×1080, png, 842.0 KiB
  ✗ width is 1920px, maximum is 1280px
  ✗ height is 1080px, maximum is 480px
  ✗ size is 842.0 KiB, maximum is 256 KiB
Contact sheet: /path/to/proof.html
Screenshot budget check failed.
```

Open `proof.html` and inspect every image at both sizes. If the main subject, rule, or important number is not readable at 160 px, the screenshot needs a stronger focal point even if every file rule passes.

## Configuration file

Rules can live in JSON so a project keeps one screenshot budget:

```json
{
  "maxWidth": 1280,
  "maxHeight": 480,
  "maxSizeKiB": 256,
  "formats": ["jpeg", "png", "webp"],
  "aspect": "8:3",
  "minCount": 3,
  "maxCount": 4
}
```

```bash
thumbproof --config thumbproof.json --sheet proof.html screenshots/
```

Command-line options override values from the config file. See [`examples/thumbproof.json`](examples/thumbproof.json).

## Options

| Option | Purpose |
| --- | --- |
| `--config <file>` | Load rules from JSON |
| `--sheet <file.html>` | Write the thumbnail contact sheet |
| `--width`, `--height` | Require exact dimensions |
| `--min-width`, `--max-width` | Width bounds |
| `--min-height`, `--max-height` | Height bounds |
| `--max-size-kib` | Maximum file size in KiB |
| `--aspect 8:3` | Require an aspect ratio |
| `--aspect-tolerance 0.01` | Relative aspect tolerance |
| `--formats jpeg,png` | Allowed formats |
| `--min-count`, `--max-count` | Required screenshot count range |
| `--json` | Machine-readable output |

Exit codes: `0` when every rule passes, `1` when a screenshot budget fails, and `2` for usage or file errors.

## Library API

```js
import { parseImageInfo, validateImage } from "thumbproof-cli";

const info = parseImageInfo(buffer);
const result = validateImage(
  { path: "cover.jpg", sizeBytes: buffer.length, ...info },
  { maxWidth: 1280, maxHeight: 480, maxSizeKiB: 256 },
);
```

## Development

```bash
npm test
```

The test suite constructs image headers in memory, so it needs no binary fixtures or network access.

## Contributing

Issues and pull requests are welcome. Useful contributions include additional image formats, preset budgets for common stores, and accessibility improvements to the contact sheet. Please add a test for parser or validation changes.

## License

MIT
