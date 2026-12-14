import path from "node:path";

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

export function renderContactSheet(images, { title = "Screenshot thumbnail proof", sheetDir = process.cwd() } = {}) {
  const cards = images.map((image) => {
    const relative = path.relative(sheetDir, image.path).split(path.sep).join("/");
    const src = relative.startsWith(".") ? relative : `./${relative}`;
    const status = image.ok ? "PASS" : "FAIL";
    const details = `${image.width}×${image.height} · ${image.format.toUpperCase()} · ${(image.sizeBytes / 1024).toFixed(1)} KiB`;
    const errors = image.errors.length
      ? `<ul>${image.errors.map((error) => `<li>${escapeHtml(error)}</li>`).join("")}</ul>`
      : "";
    return `<article class="card ${image.ok ? "pass" : "fail"}">
      <header><strong>${escapeHtml(path.basename(image.path))}</strong><span>${status}</span></header>
      <div class="sizes">
        <figure><img src="${escapeHtml(encodeURI(src))}" width="320" alt=""><figcaption>320 px feed</figcaption></figure>
        <figure><img src="${escapeHtml(encodeURI(src))}" width="160" alt=""><figcaption>160 px thumbnail</figcaption></figure>
      </div>
      <p>${escapeHtml(details)}</p>${errors}
    </article>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, sans-serif; background:#10131a; color:#eef2ff; }
  body { margin:0; padding:28px; }
  h1 { margin:0 0 8px; font-size:28px; }
  .intro { color:#aeb8d0; margin:0 0 24px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(360px,1fr)); gap:18px; }
  .card { background:#191e2a; border:1px solid #2b3449; border-radius:16px; padding:16px; }
  .card.fail { border-color:#b84a5b; }
  header { display:flex; justify-content:space-between; gap:16px; margin-bottom:14px; }
  header span { font-weight:800; letter-spacing:.08em; }
  .pass header span { color:#62d99a; } .fail header span { color:#ff8296; }
  .sizes { display:flex; align-items:flex-start; gap:18px; flex-wrap:wrap; }
  figure { margin:0; } img { display:block; max-width:100%; height:auto; border-radius:8px; background:#05070b; }
  figcaption, p { color:#aeb8d0; font-size:13px; }
  ul { color:#ffb3bf; padding-left:20px; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p class="intro">Check whether the focal subject, rule, and key numbers still read at feed and thumbnail size.</p>
<main class="grid">
${cards}
</main>
</body>
</html>
`;
}
