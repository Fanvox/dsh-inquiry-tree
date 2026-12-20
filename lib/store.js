// Small local-first store owned by the plugin. It is deliberately separate
// from DSH sessions and from ZHIXU's course knowledge graph.
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { visibleNodeCount } from "./core.js";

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

function subtreeNodeIds(tree, nodeId) {
  const ids = [];
  const pending = [nodeId];
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (seen.has(id)) continue;
    const node = tree?.nodes?.[id];
    if (!node) continue;
    seen.add(id);
    ids.push(id);
    for (const child of Object.values(tree.nodes)) {
      if (child.parentId === id) pending.push(child.id);
    }
  }
  return ids;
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
        nodeCount: visibleNodeCount(tree),
        archived: Boolean(tree.archivedAt),
        archivedAt: tree.archivedAt ?? null,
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
    const tree = this.data.trees[treeId];
    if (!tree || tree.archivedAt) return null;
    this.data.activeTreeId = treeId;
    return tree;
  }

  #nextActiveTreeId() {
    return (
      Object.values(this.data.trees)
        .filter((tree) => !tree.archivedAt)
        .sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? null
    );
  }

  archiveTree(treeId) {
    const tree = this.getTree(treeId);
    if (!tree) return null;
    if (!tree.archivedAt) {
      tree.archivedAt = Date.now();
      tree.updatedAt = tree.archivedAt;
    }
    if (this.data.activeTreeId === treeId) {
      this.data.activeTreeId = this.#nextActiveTreeId();
    }
    return this.snapshot();
  }

  restoreTree(treeId) {
    const tree = this.getTree(treeId);
    if (!tree) return null;
    delete tree.archivedAt;
    tree.updatedAt = Date.now();
    this.data.activeTreeId = treeId;
    return this.snapshot(treeId);
  }

  deleteTree(treeId) {
    if (!this.data.trees[treeId]) return null;
    delete this.data.trees[treeId];
    if (this.data.activeTreeId === treeId) {
      this.data.activeTreeId = this.#nextActiveTreeId();
    }
    return this.snapshot();
  }

  archiveNode(treeId, nodeId) {
    const tree = this.getTree(treeId);
    const node = tree?.nodes?.[nodeId];
    if (!tree || !node || !node.parentId) return null;
    if (!node.archivedAt) node.archivedAt = Date.now();
    tree.updatedAt = node.archivedAt;
    if (subtreeNodeIds(tree, nodeId).includes(tree.currentNodeId)) {
      tree.currentNodeId = node.parentId;
    }
    return this.snapshot(treeId);
  }

  restoreNode(treeId, nodeId) {
    const tree = this.getTree(treeId);
    const node = tree?.nodes?.[nodeId];
    if (!tree || !node || !node.parentId) return null;
    delete node.archivedAt;
    tree.updatedAt = Date.now();
    tree.currentNodeId = nodeId;
    return this.snapshot(treeId);
  }

  deleteNode(treeId, nodeId) {
    const tree = this.getTree(treeId);
    const node = tree?.nodes?.[nodeId];
    if (!tree || !node || !node.parentId) return null;
    const ids = subtreeNodeIds(tree, nodeId);
    for (const id of ids) delete tree.nodes[id];
    if (ids.includes(tree.currentNodeId)) tree.currentNodeId = node.parentId;
    tree.updatedAt = Date.now();
    return this.snapshot(treeId);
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
