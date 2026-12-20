import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  InquiryError,
  ancestry,
  buildFollowupQuestion,
  demoteTerm,
  extractTerms,
  normalizeAnswer,
  normalizeQuestion,
  parseOptions,
  plainAnswer,
  splitFencedCode,
} from "../lib/core.js";
import { InquiryStore } from "../lib/store.js";
import { InquiryService } from "../lib/service.js";

test("question validation trims and limits input", () => {
  assert.equal(normalizeQuestion("  黑洞\t是什么？  "), "黑洞 是什么？");
  assert.throws(() => normalizeQuestion("  "), InquiryError);
  assert.throws(() => normalizeQuestion("x".repeat(301)), /300/);
});

test("answer cleanup normalises markers and strips common markdown", () => {
  const raw =
    "## 黑洞\n\n**恒星**核心的⟦**核聚变**⟧产生能量。\n\n- <term>事件视界</term>是一条边界。";
  const answer = normalizeAnswer(raw);
  assert.equal(answer.includes("**"), false);
  assert.equal(answer.startsWith("黑洞"), true);
  assert.deepEqual(extractTerms(answer), ["核聚变", "事件视界"]);
  assert.equal(
    plainAnswer(answer),
    "黑洞\n\n恒星核心的核聚变产生能量。\n\n- 事件视界是一条边界。",
  );
});

test("opening a term demotes that marker but keeps the others", () => {
  const answer = "⟦核聚变⟧和⟦核裂变⟧不同。";
  assert.equal(demoteTerm(answer, "核聚变"), "核聚变和⟦核裂变⟧不同。");
  assert.deepEqual(extractTerms(demoteTerm(answer, "核聚变")), ["核裂变"]);
});

test("fenced code blocks survive normalisation and stay out of term parsing", () => {
  const raw =
    "看代码：\n\n```python\n# __name__ 保持不变\nprint(\"⟦不是术语⟧\")\n```\n\n其中的⟦函数⟧会解释 $x^2$。";
  const answer = normalizeAnswer(raw);
  assert.equal(answer.includes("```python\n# __name__ 保持不变\nprint(\"不是术语\")\n```"), true);
  assert.deepEqual(extractTerms(answer), ["函数"]);
  const parts = splitFencedCode(answer);
  assert.equal(parts.length, 3);
  assert.equal(parts[1].type, "code");
  assert.equal(parts[1].lang, "python");
  assert.equal(parts[1].value.includes("print(\"不是术语\")"), true);
  assert.equal(parts[2].value.includes("$x^2$"), true);
  assert.equal(plainAnswer(answer).includes("⟦"), false);
});

test("option parsing accepts JSON, fenced JSON, wrappers and line lists", () => {
  assert.deepEqual(parseOptions('["A是什么？","A为什么发生？","A和B的区别？"]'), [
    "A是什么？",
    "A为什么发生？",
    "A和B的区别？",
  ]);
  assert.deepEqual(
    parseOptions('```json\n{"options":["问题一","问题二","问题三","问题四","问题五"]}\n```'),
    ["问题一", "问题二", "问题三", "问题四"],
  );
  assert.deepEqual(
    parseOptions("以下是三个追问：\n1. 核聚变是什么？\n2. 核聚变为什么会放能？\n3. 核聚变和核裂变有何不同？"),
    ["核聚变是什么？", "核聚变为什么会放能？", "核聚变和核裂变有何不同？"],
  );
});

test("selected options and custom text are merged into one follow-up", () => {
  const merged = buildFollowupQuestion(
    ["核聚变是什么？", "核聚变为什么会放能？"],
    "  太阳里也在发生吗？ ",
  );
  assert.deepEqual(merged.questions, [
    "核聚变是什么？",
    "核聚变为什么会放能？",
    "太阳里也在发生吗？",
  ]);
  assert.equal(merged.question, merged.questions.join("；"));
  assert.throws(() => buildFollowupQuestion([], " "), /至少一个/);
});

test("several custom questions can join the selected options, within clear limits", () => {
  const merged = buildFollowupQuestion(
    ["盘风损失到底是什么？"],
    ["它怎么形成？", "为什么会带走角动量？", "它和阿尔法黏度是替代还是互补？", "观测上怎么区分？"],
  );
  assert.deepEqual(merged.questions, [
    "盘风损失到底是什么？",
    "它怎么形成？",
    "为什么会带走角动量？",
    "它和阿尔法黏度是替代还是互补？",
    "观测上怎么区分？",
  ]);
  assert.throws(
    () => buildFollowupQuestion(["A？", "B？", "C？"], ["D？", "E？", "F？", "G？"]),
    /最多追问 6 个/,
  );
  assert.throws(
    () => buildFollowupQuestion([], ["一？", "二？", "三？", "四？", "五？"]),
    /最多添加 4 个/,
  );
});

test("English follow-up questions can exceed 100 characters up to the shared limit", () => {
  const longEnglish =
    "What happens to the event horizon and the surrounding spacetime when two black holes merge and eventually settle?";
  assert.equal(longEnglish.length > 100, true);
  const merged = buildFollowupQuestion([longEnglish], []);
  assert.equal(merged.questions[0], longEnglish);
  assert.deepEqual(parseOptions(JSON.stringify([longEnglish, "What is spin?", "Why do they ring?"])), [
    longEnglish,
    "What is spin?",
    "Why do they ring?",
  ]);
});

test("store persists branches and rebuilds ancestry", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    const store = new InquiryStore(file);
    const tree = store.createTree("黑洞是什么？", "黑洞是⟦时空弯曲⟧形成的。");
    store.cacheOptions(tree.id, tree.rootId, "时空弯曲", ["是什么？", "为什么？", "和什么不同？"]);
    const added = store.addChild(tree.id, tree.rootId, {
      term: "时空弯曲",
      questions: ["是什么？"],
      question: "是什么？",
      answer: "时空弯曲是⟦质量⟧造成的。",
    });
    store.save();

    const reloaded = new InquiryStore(file);
    const loaded = reloaded.getTree(tree.id);
    assert.equal(Object.keys(loaded.nodes).length, 2);
    assert.deepEqual(reloaded.snapshot(tree.id).trees[0].nodeCount, 2);
    assert.deepEqual(
      ancestry(loaded, added.child.id).map((node) => node.question),
      ["黑洞是什么？", "是什么？"],
    );
    assert.deepEqual(loaded.nodes[tree.rootId].optionCache["时空弯曲"], [
      "是什么？",
      "为什么？",
      "和什么不同？",
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("store archives, restores, and deletes branches and trees", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    const store = new InquiryStore(file);
    const tree = store.createTree("黑洞是什么？", "黑洞是⟦时空弯曲⟧形成的。");
    const first = store.addChild(tree.id, tree.rootId, {
      term: "时空弯曲",
      questions: ["是什么？"],
      question: "是什么？",
      answer: "第一支。",
    });
    const grandchild = store.addChild(tree.id, first.child.id, {
      term: "质量",
      questions: ["质量是什么？"],
      question: "质量是什么？",
      answer: "第二层。",
    });
    const second = store.addChild(tree.id, tree.rootId, {
      term: "事件视界",
      questions: ["视界是什么？"],
      question: "视界是什么？",
      answer: "另一支。",
    });
    const summary = (id) => store.snapshot(tree.id).trees.find((item) => item.id === id);
    assert.equal(summary(tree.id).nodeCount, 4);

    const archived = store.archiveNode(tree.id, first.child.id);
    assert.equal(archived.tree.nodes[first.child.id].archivedAt > 0, true);
    assert.equal(archived.tree.currentNodeId, second.child.id);
    assert.equal(summary(tree.id).nodeCount, 2);
    assert.equal(store.selectTree(tree.id).id, tree.id);

    const restored = store.restoreNode(tree.id, first.child.id);
    assert.equal(restored.tree.nodes[first.child.id].archivedAt, undefined);
    assert.equal(restored.tree.currentNodeId, first.child.id);
    assert.equal(summary(tree.id).nodeCount, 4);

    const deleted = store.deleteNode(tree.id, first.child.id);
    assert.equal(deleted.tree.nodes[first.child.id], undefined);
    assert.equal(deleted.tree.nodes[grandchild.child.id], undefined);
    assert.ok(deleted.tree.nodes[second.child.id]);
    assert.equal(deleted.tree.currentNodeId, tree.rootId);
    assert.equal(summary(tree.id).nodeCount, 2);

    const another = store.createTree("第二棵树", "另一段回答。");
    const archivedTree = store.archiveTree(another.id);
    assert.equal(archivedTree.tree.id, tree.id);
    assert.equal(archivedTree.trees.find((item) => item.id === another.id).archived, true);
    assert.equal(store.selectTree(another.id), null);
    const restoredTree = store.restoreTree(another.id);
    assert.equal(restoredTree.tree.id, another.id);
    assert.equal(restoredTree.trees.find((item) => item.id === another.id).archived, false);
    const afterDelete = store.deleteTree(another.id);
    assert.equal(afterDelete.tree.id, tree.id);
    assert.equal(afterDelete.trees.length, 1);
    store.save();
    assert.equal(new InquiryStore(file).getTree(tree.id).nodes[first.child.id], undefined);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

class FakeEngine {
  constructor() {
    this.rootCalls = 0;
    this.optionCalls = 0;
    this.followupCalls = 0;
  }
  async generateRoot() {
    this.rootCalls += 1;
    return { answer: "黑洞来自⟦恒星坍缩⟧，边界叫⟦事件视界⟧，核心有⟦奇点⟧。" };
  }
  async generateOptions() {
    this.optionCalls += 1;
    return ["恒星坍缩是什么？", "恒星为什么会坍缩？", "坍缩和爆炸的区别？"];
  }
  async generateFollowup(_tree, _parent, term, questions) {
    this.followupCalls += 1;
    return { answer: `关于${term}的回答：${questions.join("、")}。新的术语是⟦质量⟧。` };
  }
}

test("service caches options, expands a branch, and reuses an identical follow-up", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    const store = new InquiryStore(file);
    const engine = new FakeEngine();
    const service = new InquiryService({ store, engine });
    const created = await service.create("黑洞是什么？");
    assert.equal(engine.rootCalls, 1);
    assert.equal(created.tree.title, "黑洞是什么？");
    const rootId = created.tree.rootId;

    const first = await service.options({ treeId: created.tree.id, nodeId: rootId, term: "恒星坍缩" });
    assert.equal(first.options.length, 3);
    const cached = await service.options({ treeId: created.tree.id, nodeId: rootId, term: "恒星坍缩" });
    assert.equal(cached.options.length, 3);
    assert.equal(engine.optionCalls, 1);

    const bad = await service
      .expand({ treeId: created.tree.id, nodeId: rootId, term: "恒星坍缩", selected: ["伪造的选项"], custom: "" })
      .catch((error) => error);
    assert.equal(bad.code, "STALE_OPTIONS");

    const expanded = await service.expand({
      treeId: created.tree.id,
      nodeId: rootId,
      term: "恒星坍缩",
      selected: ["恒星坍缩是什么？", "恒星为什么会坍缩？"],
      custom: "",
    });
    assert.equal(expanded.reused, false);
    assert.equal(engine.followupCalls, 1);
    assert.equal(expanded.tree.currentNodeId, expanded.childId);
    assert.deepEqual(expanded.tree.nodes[expanded.childId].questions, [
      "恒星坍缩是什么？",
      "恒星为什么会坍缩？",
    ]);

    const again = await service.expand({
      treeId: created.tree.id,
      nodeId: rootId,
      term: "恒星坍缩",
      selected: ["恒星坍缩是什么？", "恒星为什么会坍缩？"],
      custom: "",
    });
    assert.equal(again.reused, true);
    assert.equal(again.childId, expanded.childId);
    assert.equal(engine.followupCalls, 1);
    assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).trees[created.tree.id].nodes[expanded.childId].term, "恒星坍缩");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("service accepts a list of custom questions for one follow-up node", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    const store = new InquiryStore(file);
    const engine = new FakeEngine();
    const service = new InquiryService({ store, engine });
    const created = await service.create("黑洞是什么？");
    const expanded = await service.expand({
      treeId: created.tree.id,
      nodeId: created.tree.rootId,
      term: "恒星坍缩",
      selected: [],
      customs: ["坍缩是谁先提出的？", "坍缩和宇宙大爆炸有关吗？", "观测能直接看到坍缩吗？"],
    });
    assert.equal(expanded.tree.currentNodeId, expanded.childId);
    assert.deepEqual(expanded.tree.nodes[expanded.childId].questions, [
      "坍缩是谁先提出的？",
      "坍缩和宇宙大爆炸有关吗？",
      "观测能直接看到坍缩吗？",
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("service rejects edits under archived branches and supports restore and delete", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    const store = new InquiryStore(file);
    const engine = new FakeEngine();
    const service = new InquiryService({ store, engine });
    const created = await service.create("黑洞是什么？");
    const rootId = created.tree.rootId;
    await service.options({ treeId: created.tree.id, nodeId: rootId, term: "恒星坍缩" });
    const expanded = await service.expand({
      treeId: created.tree.id,
      nodeId: rootId,
      term: "恒星坍缩",
      selected: ["恒星坍缩是什么？"],
    });
    await service.archiveNode({ treeId: created.tree.id, nodeId: expanded.childId });
    const blocked = await service
      .expand({
        treeId: created.tree.id,
        nodeId: expanded.childId,
        term: "质量",
        selected: [],
        custom: "质量是什么？",
      })
      .catch((error) => error);
    assert.equal(blocked.code, "NODE_ARCHIVED");
    const archived = service.state().trees.find((item) => item.id === created.tree.id);
    assert.equal(archived.nodeCount, 1);
    const restored = await service.restoreNode({ treeId: created.tree.id, nodeId: expanded.childId });
    assert.equal(restored.tree.nodes[expanded.childId].archivedAt, undefined);
    assert.equal(service.state().trees.find((item) => item.id === created.tree.id).nodeCount, 2);
    const removed = await service.deleteNode({ treeId: created.tree.id, nodeId: expanded.childId });
    assert.equal(Object.keys(removed.tree.nodes).length, 1);
    assert.equal(removed.tree.currentNodeId, rootId);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
