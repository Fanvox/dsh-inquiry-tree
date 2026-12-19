import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import katex from "../vendor/katex/dist/katex.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

test("vendored KaTeX renders inline and display formulas offline", () => {
  const inline = katex.renderToString("v = \\alpha c_s H", {
    displayMode: false,
    throwOnError: false,
  });
  assert.match(inline, /class="katex"/);
  assert.match(inline, /class="katex-mathml"/);
  assert.match(inline, /v/);

  const display = katex.renderToString("\\rho \\frac{\\partial \\mathbf{v}}{\\partial t}", {
    displayMode: true,
    throwOnError: false,
  });
  assert.match(display, /class="katex-display"/);

  const broken = katex.renderToString("\\frac{1}{", { throwOnError: false });
  assert.match(broken, /katex-error/);
});

test("every KaTeX woff2 font referenced by the stylesheet is vendored", () => {
  const css = fs.readFileSync(
    path.join(root, "vendor", "katex", "dist", "katex.min.css"),
    "utf8",
  );
  const fonts = [...css.matchAll(/url\(fonts\/([^)]+\.woff2)\)/g)].map((match) => match[1]);
  assert.equal(fonts.length >= 15, true);
  for (const font of new Set(fonts)) {
    assert.equal(
      fs.existsSync(path.join(root, "vendor", "katex", "dist", "fonts", font)),
      true,
      font,
    );
  }
});

test("KaTeX version, source, and MIT license are retained", () => {
  const version = JSON.parse(
    fs.readFileSync(path.join(root, "vendor", "katex", "VERSION.json"), "utf8"),
  );
  assert.equal(version.name, "katex");
  assert.equal(version.version, "0.19.1");
  assert.equal(version.license, "MIT");
  const license = fs.readFileSync(path.join(root, "vendor", "katex", "LICENSE"), "utf8");
  assert.match(license, /MIT License/);
  assert.equal(fs.existsSync(path.join(root, "vendor", "katex", "dist", "katex.min.js")), true);
  const client = fs.readFileSync(path.join(root, "client.js"), "utf8");
  assert.match(client, /katex\.min\.js/);
  assert.equal(/cdn\.jsdelivr|unpkg\.com|cdnjs|cdn\.katex/.test(client), false);
});
