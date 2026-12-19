import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const client = fs.readFileSync(path.join(root, "client.js"), "utf8");

test("every translated UI key exists in both languages", () => {
  const used = new Set(
    [...client.matchAll(/\b(?:tr|t)\("([A-Za-z0-9]+)"\)/g)].map((match) => match[1]),
  );
  const zhBlock = client.slice(client.indexOf("const zh = {"), client.indexOf("const en = {"));
  const enBlock = client.slice(client.indexOf("const en = {"), client.indexOf("const DICTS ="));
  const keysOf = (block) =>
    new Set([...block.matchAll(/^ {6}([A-Za-z0-9]+):/gm)].map((match) => match[1]));
  const zhKeys = keysOf(zhBlock);
  const enKeys = keysOf(enBlock);
  assert.equal(used.size > 30, true);
  assert.deepEqual([...used].filter((key) => !zhKeys.has(key)), []);
  assert.deepEqual([...used].filter((key) => !enKeys.has(key)), []);
  assert.deepEqual([...zhKeys].filter((key) => !enKeys.has(key)), []);
  assert.deepEqual([...enKeys].filter((key) => !zhKeys.has(key)), []);
  const errorMapStart = client.indexOf("const ERROR_KEY_BY_CODE = {");
  const errorMapEnd = client.indexOf("};", errorMapStart);
  const errorKeys = [
    ...client.slice(errorMapStart, errorMapEnd).matchAll(/:\s*"([A-Za-z0-9]+)"/g),
  ].map((match) => match[1]);
  assert.equal(errorKeys.length > 20, true);
  assert.deepEqual(errorKeys.filter((key) => !zhKeys.has(key)), []);
  assert.deepEqual(errorKeys.filter((key) => !enKeys.has(key)), []);
  const themesStart = client.indexOf("const THEME_PRESETS = [");
  const themesEnd = client.indexOf("];", themesStart);
  const themeLabelKeys = [
    ...client.slice(themesStart, themesEnd).matchAll(/labelKey: "([A-Za-z0-9]+)"/g),
  ].map((match) => match[1]);
  assert.equal(themeLabelKeys.length, 7);
  assert.deepEqual(themeLabelKeys.filter((key) => !zhKeys.has(key)), []);
  assert.deepEqual(themeLabelKeys.filter((key) => !enKeys.has(key)), []);
});

test("manifest exports, files and original icon are present and valid", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  for (const target of Object.values(pkg.exports)) {
    const local = target.replace(/^\.\//, "");
    if (local.includes("*")) {
      const dir = path.dirname(path.join(root, local));
      assert.equal(fs.readdirSync(dir).length > 0, true, target);
    } else {
      assert.equal(fs.existsSync(path.join(root, local)), true, target);
    }
  }
  assert.equal(pkg.dsh.bundle.patch, "./cordis.patch.yml");
  assert.equal(pkg.dsh.client.platform, "web");
  assert.equal(pkg.files.includes("vendor"), true);
  const patch = fs.readFileSync(path.join(root, "cordis.patch.yml"), "utf8");
  assert.equal(patch.includes(`name: '${pkg.name}'`), true, "bundle row and package name agree");
  const clientModule = client.match(/__ModuleLoader__\.load\(\{\s*\n\s*id: "([^"]+)"/);
  assert.equal(clientModule?.[1], pkg.name, "client module id and package name agree");
  const icon = fs.readFileSync(path.join(root, "icon.svg"), "utf8");
  assert.equal(Buffer.byteLength(icon) < 256 * 1024, true);
  assert.equal(/<script|<foreignObject|\son\w+=/i.test(icon), false);
  for (const locale of ["zh", "en"]) {
    const data = JSON.parse(fs.readFileSync(path.join(root, "locale", `${locale}.json`), "utf8"));
    assert.ok(data.meta.title);
    assert.ok(data.meta.description);
    assert.equal(data.meta.detail, undefined, "no feature image is declared");
  }
  assert.equal(fs.existsSync(path.join(root, "README.md")), true);
});

test("client bundle uses theme tokens for UI colors and no host UI imports", () => {
  const cssStart = client.indexOf("const CSS = `");
  const cssEnd = client.indexOf("`;\n\n    return {", cssStart);
  assert.equal(cssStart > 0 && cssEnd > cssStart, true);
  const css = client.slice(cssStart, cssEnd);
  assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(css), false);
  assert.equal(/@deepseek-ai\/dsh-client-ui-primitives/.test(client), false);
  assert.equal(/document\.body|createRoot\(/.test(client), false);
});
