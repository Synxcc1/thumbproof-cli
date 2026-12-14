export function validateImage(image, rules = {}) {
  const errors = [];
  const warnings = [];
  const aspect = image.width / image.height;

  if (!image.width || !image.height) errors.push("dimensions must be greater than zero");
  if (rules.width && image.width !== rules.width) errors.push(`width is ${image.width}px, expected ${rules.width}px`);
  if (rules.height && image.height !== rules.height) errors.push(`height is ${image.height}px, expected ${rules.height}px`);
  if (rules.minWidth && image.width < rules.minWidth) errors.push(`width is ${image.width}px, minimum is ${rules.minWidth}px`);
  if (rules.maxWidth && image.width > rules.maxWidth) errors.push(`width is ${image.width}px, maximum is ${rules.maxWidth}px`);
  if (rules.minHeight && image.height < rules.minHeight) errors.push(`height is ${image.height}px, minimum is ${rules.minHeight}px`);
  if (rules.maxHeight && image.height > rules.maxHeight) errors.push(`height is ${image.height}px, maximum is ${rules.maxHeight}px`);

  if (rules.maxSizeKiB && image.sizeBytes > rules.maxSizeKiB * 1024) {
    errors.push(`size is ${formatKiB(image.sizeBytes)}, maximum is ${rules.maxSizeKiB} KiB`);
  }

  if (rules.formats?.length && !rules.formats.includes(image.format)) {
    errors.push(`format is ${image.format}, expected ${rules.formats.join(" or ")}`);
  }

  if (rules.aspect) {
    const expected = parseAspect(rules.aspect);
    const tolerance = rules.aspectTolerance ?? 0.01;
    if (Math.abs(aspect - expected) / expected > tolerance) {
      errors.push(`aspect ratio is ${aspect.toFixed(3)}, expected ${rules.aspect} (${expected.toFixed(3)})`);
    }
  }

  if (image.sizeBytes > 1024 * 1024) warnings.push(`large file (${formatKiB(image.sizeBytes)}) may load slowly in feeds`);

  return { ...image, aspect, ok: errors.length === 0, errors, warnings };
}

export function validateCount(count, rules = {}) {
  const errors = [];
  if (rules.minCount && count < rules.minCount) errors.push(`found ${count} image(s), minimum is ${rules.minCount}`);
  if (rules.maxCount && count > rules.maxCount) errors.push(`found ${count} image(s), maximum is ${rules.maxCount}`);
  return errors;
}

export function parseAspect(value) {
  if (typeof value === "number" && value > 0) return value;
  const match = String(value).match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (!match) throw new Error(`invalid aspect ratio "${value}" (use a form like 16:9)`);
  return Number(match[1]) / Number(match[2]);
}

export function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}
