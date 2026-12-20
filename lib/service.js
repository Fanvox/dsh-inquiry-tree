// Application operations shared by the HTTP UI bridge and the agent tool.
import {
  InquiryError,
  buildFollowupQuestion,
  extractTerms,
  isNodeArchived,
  normalizeQuestion,
} from "./core.js";
import { GenerationError } from "./engine.js";

function requireTree(store, treeId) {
  if (typeof treeId !== "string" || !treeId) {
    throw new InquiryError(400, "缺少追问树标识。", "TREE_ID_REQUIRED");
  }
  const tree = store.getTree(treeId);
  if (!tree) {
    throw new InquiryError(404, "没有找到这棵追问树，它可能已被移除。", "TREE_NOT_FOUND");
  }
  return tree;
}

function requireNode(tree, nodeId) {
  if (typeof nodeId !== "string" || !nodeId) {
    throw new InquiryError(400, "缺少节点标识。", "NODE_ID_REQUIRED");
  }
  const node = tree.nodes[nodeId];
  if (!node) {
    throw new InquiryError(404, "没有找到这个回答节点。", "NODE_NOT_FOUND");
  }
  return node;
}

function cleanTerm(term) {
  if (typeof term !== "string") {
    throw new InquiryError(400, "缺少术语。", "TERM_REQUIRED");
  }
  const value = term.replace(/\s+/g, " ").trim();
  if (!value || [...value].length > 48) {
    throw new InquiryError(400, "术语格式不正确。", "INVALID_TERM");
  }
  return value;
}

function sameQuestions(a, b) {
  return (
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((value, index) => value === b[index])
  );
}

export class InquiryService {
  constructor({ store, engine }) {
    this.store = store;
    this.engine = engine;
    this.busy = false;
  }

  async #exclusive(task) {
    if (this.busy) {
      throw new InquiryError(
        409,
        "上一轮生成还没结束，请稍等几秒再试。",
        "BUSY",
      );
    }
    this.busy = true;
    try {
      return await task();
    } catch (error) {
      if (error instanceof InquiryError) throw error;
      if (error instanceof GenerationError) {
        throw new InquiryError(502, error.message, error.code);
      }
      throw error;
    } finally {
      this.busy = false;
    }
  }

  state(treeId) {
    if (treeId !== undefined) requireTree(this.store, treeId);
    return this.store.snapshot(treeId);
  }

  async select(treeId) {
    return this.#exclusive(async () => {
      const tree = this.store.selectTree(treeId);
      if (!tree) {
        throw new InquiryError(404, "没有找到这棵追问树。", "TREE_NOT_FOUND");
      }
      this.store.save();
      return this.store.snapshot(treeId);
    });
  }

  async archiveTree(treeId) {
    return this.#exclusive(() => {
      requireTree(this.store, treeId);
      const snapshot = this.store.archiveTree(treeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这棵追问树。", "TREE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  async restoreTree(treeId) {
    return this.#exclusive(() => {
      requireTree(this.store, treeId);
      const snapshot = this.store.restoreTree(treeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这棵追问树。", "TREE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  async deleteTree(treeId) {
    return this.#exclusive(() => {
      requireTree(this.store, treeId);
      const snapshot = this.store.deleteTree(treeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这棵追问树。", "TREE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  async archiveNode({ treeId, nodeId }) {
    return this.#exclusive(() => {
      const { tree } = this.#nodeForChange({ treeId, nodeId });
      if (isNodeArchived(tree, nodeId)) {
        throw new InquiryError(409, "这一支已经归档了。", "NODE_ARCHIVED");
      }
      const snapshot = this.store.archiveNode(treeId, nodeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这个回答节点。", "NODE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  async restoreNode({ treeId, nodeId }) {
    return this.#exclusive(() => {
      this.#nodeForChange({ treeId, nodeId });
      const snapshot = this.store.restoreNode(treeId, nodeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这个回答节点。", "NODE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  async deleteNode({ treeId, nodeId }) {
    return this.#exclusive(() => {
      this.#nodeForChange({ treeId, nodeId });
      const snapshot = this.store.deleteNode(treeId, nodeId);
      if (!snapshot) throw new InquiryError(404, "没有找到这个回答节点。", "NODE_NOT_FOUND");
      this.store.save();
      return snapshot;
    });
  }

  #nodeForChange({ treeId, nodeId }) {
    const tree = requireTree(this.store, treeId);
    const node = requireNode(tree, nodeId);
    if (!node.parentId) {
      throw new InquiryError(
        400,
        "根问题不能单独操作，请归档或删除整棵树。",
        "ROOT_NODE_PROTECTED",
      );
    }
    return { tree, node };
  }

  async create(question, signal) {
    return this.#exclusive(async () => {
      const cleanQuestion = normalizeQuestion(question);
      const { answer } = await this.engine.generateRoot(cleanQuestion, signal);
      const tree = this.store.createTree(cleanQuestion, answer);
      this.store.save();
      return { treeId: tree.id, ...this.store.snapshot(tree.id) };
    });
  }

  async options({ treeId, nodeId, term, signal }) {
    const tree = requireTree(this.store, treeId);
    const node = requireNode(tree, nodeId);
    if (isNodeArchived(tree, nodeId)) {
      throw new InquiryError(409, "这个回答已经归档，请先恢复后再继续。", "NODE_ARCHIVED");
    }
    const clean = cleanTerm(term);
    const terms = extractTerms(node.answer);
    if (!terms.includes(clean)) {
      throw new InquiryError(
        400,
        "这个术语不在当前回答里，请点击回答中高亮的术语。",
        "TERM_NOT_IN_ANSWER",
      );
    }
    const cached = node.optionCache?.[clean];
    if (Array.isArray(cached) && cached.length > 0) {
      return { options: [...cached], ...this.store.snapshot(treeId) };
    }
    return this.#exclusive(async () => {
      const again = this.store.getTree(treeId)?.nodes?.[nodeId]?.optionCache?.[clean];
      if (Array.isArray(again) && again.length > 0) {
        return { options: [...again], ...this.store.snapshot(treeId) };
      }
      const options = await this.engine.generateOptions(tree, node, clean, signal);
      this.store.cacheOptions(treeId, nodeId, clean, options);
      this.store.save();
      return { options: [...options], ...this.store.snapshot(treeId) };
    });
  }

  async expand({ treeId, nodeId, term, selected, custom, customs, signal }) {
    const tree = requireTree(this.store, treeId);
    const node = requireNode(tree, nodeId);
    if (isNodeArchived(tree, nodeId)) {
      throw new InquiryError(409, "这个回答已经归档，请先恢复后再继续。", "NODE_ARCHIVED");
    }
    const clean = cleanTerm(term);
    if (!extractTerms(node.answer).includes(clean)) {
      throw new InquiryError(
        400,
        "这个术语不在当前回答里，请重新选择。",
        "TERM_NOT_IN_ANSWER",
      );
    }

    const cached = node.optionCache?.[clean] ?? [];
    const selectedList = Array.isArray(selected) ? selected : [];
    for (const item of selectedList) {
      if (typeof item !== "string" || !cached.includes(item)) {
        throw new InquiryError(
          400,
          "这些追问选项已经失效，请重新点开术语再选择。",
          "STALE_OPTIONS",
        );
      }
    }
    const customInputs = [];
    if (custom !== undefined && custom !== null && custom !== "") customInputs.push(custom);
    if (customs !== undefined) {
      if (!Array.isArray(customs)) {
        throw new InquiryError(400, "自定义追问格式不正确。", "INVALID_CUSTOM_QUESTION");
      }
      customInputs.push(...customs);
    }
    const { questions, question } = buildFollowupQuestion(selectedList, customInputs);

    // Asking for the exact same follow-up beneath the same term reuses the
    // existing branch instead of paying for a duplicate answer.
    for (const existing of Object.values(tree.nodes)) {
      if (
        existing.parentId === nodeId &&
        existing.term === clean &&
        sameQuestions(existing.questions, questions)
      ) {
        return {
          childId: existing.id,
          reused: true,
          ...this.store.snapshot(treeId),
        };
      }
    }

    return this.#exclusive(async () => {
      const { answer } = await this.engine.generateFollowup(
        tree,
        node,
        clean,
        questions,
        signal,
      );
      const added = this.store.addChild(treeId, nodeId, {
        term: clean,
        questions,
        question,
        answer,
      });
      if (!added) {
        throw new InquiryError(404, "原来的回答节点已不存在。", "NODE_NOT_FOUND");
      }
      this.store.save();
      return {
        childId: added.child.id,
        reused: false,
        ...this.store.snapshot(treeId),
      };
    });
  }
}
