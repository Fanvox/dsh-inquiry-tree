import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { extractTerms, normalizeAnswer, splitFencedCode } from "../lib/core.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const highlightSource = fs.readFileSync(
  path.join(root, "vendor", "highlight", "highlight.min.js"),
  "utf8",
);
const sandbox = vm.createContext({ console });
vm.runInContext(highlightSource, sandbox);

test("vendored highlight.js colors code and escapes HTML offline", () => {
  const hljs = sandbox.hljs;
  assert.equal(typeof hljs?.highlight, "function");
  const python = hljs.highlight("def add(a, b):\n    return a + b", {
    language: "python",
    ignoreIllegals: true,
  });
  assert.match(python.value, /hljs-keyword/);
  assert.match(python.value, /hljs-title/);
  const unsafe = hljs.highlight("<script>alert(1)</script>", { language: "xml" }).value;
  assert.equal(unsafe.includes("<script>"), false);
  assert.match(unsafe, /&lt;/);
  const version = JSON.parse(
    fs.readFileSync(path.join(root, "vendor", "highlight", "VERSION.json"), "utf8"),
  );
  assert.equal(version.version, "11.13.0");
  assert.equal(version.license, "BSD-3-Clause");
  assert.match(fs.readFileSync(path.join(root, "vendor", "highlight", "LICENSE"), "utf8"), /BSD 3-Clause/);
});

test("fenced code stays opaque while prose still allows terms and LaTeX", () => {
  const raw =
    "看这段代码：\n\n```python\n# __name__\nprint(\"⟦不是术语⟧\")\n```\n\n其中的⟦函数⟧会解释 $x^2$。";
  const answer = normalizeAnswer(raw);
  assert.equal(answer.includes("```python\n# __name__"), true);
  assert.equal(answer.includes("print(\"不是术语\")"), true);
  assert.deepEqual(extractTerms(answer), ["函数"]);
  const parts = splitFencedCode(answer);
  assert.equal(parts[1].type, "code");
  assert.equal(parts[1].lang, "python");
  const engine = fs.readFileSync(path.join(root, "lib", "engine.js"), "utf8");
  assert.match(engine, /带语言标记的围栏代码块/);
});

test("local theme mode and syntax-color preferences are wired into the client", () => {
  const client = fs.readFileSync(path.join(root, "client.js"), "utf8");
  for (const fragment of [
    "inquiry-tree.color-mode",
    "inquiry-tree.code-highlight",
    "data-inq-mode-option",
    "data-inq-code-highlight-toggle",
    "CODE_SYNTAX_CSS",
    "const HIGHLIGHT_BASE",
    "highlight.min.js",
  ]) {
    assert.equal(client.includes(fragment), true, fragment);
  }
  assert.match(client, /hljs\.highlight/);
  assert.match(client, /hljs\.highlightAuto/);
});
