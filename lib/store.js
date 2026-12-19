// Small local-first store owned by the plugin. It is deliberately separate
// from DSH sessions and from ZHIXU's course knowledge graph.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { countNodes } from "./core.js";

const STORE_VERSION = 1;

function emptyData() {
  return { version: STORE_VERSION, activeTreeId: null, trees: {} };
}

function makeId(prefix) {
  return `${prefix}_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export class InquiryStore {
  constructor(file) {
    this.file = file;
    this.data = this.#load();
  }

  #load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(this.file, "utf8"));
      if (
        isObject(parsed) &&
        parsed.version === STORE_VERSION &&
        isObject(parsed.trees)
      ) {
        return parsed;
      }
      throw new Error("unsupported store shape");
    } catch (error) {
      if (error && error.code === "ENOENT") return emptyData();
      console.error("[inquiry-tree] could not read store; keeping a backup", error);
      try {
        const backup = `${this.file}.corrupt-${Date.now()}`;
        if (fs.existsSync(this.file)) fs.renameSync(this.file, backup);
      } catch (backupError) {
        console.error("[inquiry-tree] could not back up unreadable store", backupError);
      }
      return emptyData();
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporary = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.data, null, 2), "utf8");
    fs.renameSync(temporary, this.file);
  }

  summaries() {
    return Object.values(this.data.trees)
      .map((tree) => ({
        id: tree.id,
        title: tree.title,
        nodeCount: countNodes(tree),
        createdAt: tree.createdAt,
        updatedAt: tree.updatedAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  activeTree() {
    const id = this.data.activeTreeId;
    return id ? (this.data.trees[id] ?? null) : null;
  }

  getTree(treeId) {
    return this.data.trees[treeId] ?? null;
  }

  snapshot(treeId) {
    const tree = treeId === undefined ? this.activeTree() : this.getTree(treeId);
    return { trees: this.summaries(), tree: tree ?? null };
  }

  createTree(question, answer) {
    const now = Date.now();
    const treeId = makeId("tree");
    const nodeId = makeId("node");
    const tree = {
      id: treeId,
      title: question,
      rootId: nodeId,
      currentNodeId: nodeId,
      createdAt: now,
      updatedAt: now,
      nodes: {
        [nodeId]: {
          id: nodeId,
          parentId: null,
          term: null,
          questions: [],
          question,
          answer,
          optionCache: {},
          createdAt: now,
        },
      },
    };
    this.data.trees[treeId] = tree;
    this.data.activeTreeId = treeId;
    return tree;
  }

  selectTree(treeId) {
    if (!this.data.trees[treeId]) return null;
    this.data.activeTreeId = treeId;
    return this.data.trees[treeId];
  }

  cacheOptions(treeId, nodeId, term, options) {
    const tree = this.getTree(treeId);
    const node = tree?.nodes?.[nodeId];
    if (!node) return null;
    if (!isObject(node.optionCache)) node.optionCache = {};
    node.optionCache[term] = [...options];
    tree.updatedAt = Date.now();
    return options;
  }

  addChild(treeId, parentId, { term, questions, question, answer }) {
    const tree = this.getTree(treeId);
    const parent = tree?.nodes?.[parentId];
    if (!tree || !parent) return null;
    const now = Date.now();
    const childId = makeId("node");
    tree.nodes[childId] = {
      id: childId,
      parentId,
      term,
      questions: [...questions],
      question,
      answer,
      optionCache: {},
      createdAt: now,
    };
    tree.currentNodeId = childId;
    tree.updatedAt = now;
    return { tree, child: tree.nodes[childId] };
  }
}
