// Pure domain helpers for the Inquiry Tree plugin.
// Kept dependency-free so the same rules can be exercised with `node --test`.

export const TERM_RE = /⟦([^⟦⟧\r\n]{1,48})⟧/g;
export const MAX_QUESTION = 300;
export const MAX_CUSTOM_QUESTION = 160;
export const MAX_FOLLOWUP_OPTION = 160;
export const MAX_ANSWER = 12000;
export const MAX_FOLLOWUPS = 6;
export const MAX_CUSTOM_QUESTIONS = 4;

export class InquiryError extends Error {
  constructor(status, message, code = "INQUIRY_ERROR") {
    super(message);
    this.name = "InquiryError";
    this.status = status;
    this.code = code;
  }
}

/** Validate and normalise the root question typed by the user. */
export function normalizeQuestion(raw) {
  if (typeof raw !== "string") {
    throw new InquiryError(400, "请写下你想问的问题。", "INVALID_QUESTION");
  }
  const question = raw
    .replace(/\r\n?/g, "\n")
    .trim()
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n");
  if (!question) {
    throw new InquiryError(400, "请写下你想问的问题。", "INVALID_QUESTION");
  }
  if ([...question].length > MAX_QUESTION) {
    throw new InquiryError(
      400,
      `问题有点长，请控制在 ${MAX_QUESTION} 个字以内。`,
      "QUESTION_TOO_LONG",
    );
  }
  return question;
}

/** Validate the optional free-form follow-up typed by the user. */
export function normalizeCustomQuestion(raw) {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") {
    throw new InquiryError(400, "自定义追问格式不正确。", "INVALID_CUSTOM_QUESTION");
  }
  const question = raw
    .replace(/\r\n?/g, "\n")
    .trim()
    .replace(/[ \t]+/g, " ")
    .replace(/\n+/g, " ");
  if ([...question].length > MAX_CUSTOM_QUESTION) {
    throw new InquiryError(
      400,
      `自定义追问请控制在 ${MAX_CUSTOM_QUESTION} 个字以内。`,
      "CUSTOM_QUESTION_TOO_LONG",
    );
  }
  return question;
}

/**
 * Split an answer into prose and fenced code blocks. A fence must start on
 * its own line as ```lang (the language token is optional). Unclosed fences
 * are left as ordinary prose.
 */
export function splitFencedCode(answer) {
  const lines = String(answer ?? "").replace(/\r\n?/g, "\n").split("\n");
  const parts = [];
  let prose = [];
  let code = null;
  const pushProse = () => {
    if (prose.length) {
      parts.push({ type: "text", value: prose.join("\n") });
      prose = [];
    }
  };
  for (const line of lines) {
    if (!code) {
      const open = /^ {0,3}```[ \t]*([^\s`]*)[ \t]*$/.exec(line);
      if (open) {
        pushProse();
        const rawLang = (open[1] ?? "").toLowerCase();
        const lang = /^[a-z0-9_+#.-]{1,24}$/.test(rawLang) ? rawLang : "";
        code = { opening: line, lang, lines: [] };
      } else {
        prose.push(line);
      }
    } else if (/^ {0,3}```[ \t]*$/.test(line)) {
      parts.push({ type: "code", lang: code.lang, value: code.lines.join("\n") });
      code = null;
    } else {
      code.lines.push(line);
    }
  }
  if (code) prose.push(code.opening, ...code.lines);
  pushProse();
  return parts;
}

function normalizeProse(text) {
  let s = text;

  // Accept the common alternative term syntaxes too.
  s = s.replace(/<term\b[^>]*>([^<>\n]{1,40})<\/term>/gi, "⟦$1⟧");
  s = s.replace(/【【\s*([^【】\n]{1,40}?)\s*】】/g, "⟦$1⟧");

  // A little Markdown cleanup: the reading surface is intentionally plain text.
  s = s.replace(/\*\*([^*\n]{1,160})\*\*/g, "$1");
  s = s.replace(/__([^_\n]{1,160})__/g, "$1");
  s = s.replace(/^#{1,6}[ \t]+/gm, "");
  s = s.replace(/`([^`\n]+)`/g, "$1");
  s = s.replace(/[ \t]+$/gm, "");

  // Strip accidental decorative quotes inside markers and drop empty markers.
  s = s.replace(/⟦\s*([^⟦⟧\r\n]{1,48}?)\s*⟧/g, (_match, rawTerm) => {
    const term = String(rawTerm)
      .replace(/^[\s"'“”‘’《》]+|[\s"'“”‘’《》]+$/g, "")
      .trim();
    return term ? `⟦${term}⟧` : "";
  });
  s = s.replace(/⟦\s*⟧/g, "");
  return s;
}

/**
 * Clean up model formatting and normalise term markers while keeping fenced
 * code blocks byte-for-byte readable (their content is not Markdown-cleaned).
 */
export function normalizeAnswer(raw) {
  const source = String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .trim();
  const pieces = [];
  for (const part of splitFencedCode(source)) {
    if (part.type === "code") {
      const code = plainAnswer(part.value).replace(/^\n+|\n+$/g, "");
      if (code.trim() !== "" || part.lang) {
        pieces.push(`\`\`\`${part.lang}\n${code}\n\`\`\``);
      }
      continue;
    }
    const cleaned = normalizeProse(part.value).trim();
    if (cleaned) pieces.push(cleaned);
  }
  let s = pieces.join("\n\n");
  s = s.replace(/\n{3,}/g, "\n\n");

  if (s.length > MAX_ANSWER) s = s.slice(0, MAX_ANSWER);
  return s.trim();
}

/** Return unique anchored terms in first-appearance order. */
export function extractTerms(answer) {
  const seen = new Set();
  const out = [];
  for (const part of splitFencedCode(answer)) {
    if (part.type !== "text") continue;
    TERM_RE.lastIndex = 0;
    let match;
    while ((match = TERM_RE.exec(part.value)) !== null) {
      const term = match[1].trim();
      if (term && !seen.has(term)) {
        seen.add(term);
        out.push(term);
      }
    }
  }
  return out;
}

/** Model context and exports use plain text rather than the visible markers. */
export function plainAnswer(answer) {
  TERM_RE.lastIndex = 0;
  return String(answer ?? "")
    .replace(TERM_RE, "$1")
    .replace(/[⟦⟧]/g, "");
}

/** Demote markers for one term, e.g. don't immediately re-offer the term just opened. */
export function demoteTerm(answer, term) {
  if (!term) return answer;
  const wanted = term.trim().toLocaleLowerCase();
  TERM_RE.lastIndex = 0;
  return String(answer ?? "").replace(TERM_RE, (marker, candidate) =>
    candidate.trim().toLocaleLowerCase() === wanted ? candidate.trim() : marker,
  );
}

function normalizeOption(raw) {
  return String(raw ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/^\s*(?:[-*•·]|\d{1,2}[.、):：]|[（(]\d{1,2}[)）])\s*/, "")
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/^\*\*([\s\S]+)\*\*$/, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parse the model's three suggested follow-ups. JSON is requested, but a
 * newline/Numbered-list fallback keeps the interaction usable if it slips.
 */
export function parseOptions(raw) {
  const text = String(raw ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryJson = (candidate) => {
    try {
      const value = JSON.parse(candidate);
      if (Array.isArray(value)) {
        return value.filter((item) => typeof item === "string");
      }
      if (value && typeof value === "object") {
        for (const key of ["options", "questions", "items"]) {
          if (Array.isArray(value[key])) {
            return value[key].filter((item) => typeof item === "string");
          }
        }
      }
    } catch {
      // fall through to the plain-text parser
    }
    return null;
  };

  let parsed = tryJson(text);
  if (!parsed) {
    const start = text.indexOf("[");
    const end = text.lastIndexOf("]");
    if (start >= 0 && end > start) parsed = tryJson(text.slice(start, end + 1));
  }

  let items = parsed;
  if (!items) {
    items = text
      .split(/\n+/)
      .map(normalizeOption)
      .filter(Boolean)
      .filter(
        (line) =>
          !/^(?:以下是|当然|好的|这里有|三个|追问建议|希望这些)/.test(line),
      );
  }

  const seen = new Set();
  const out = [];
  for (const rawItem of items) {
    const item = normalizeOption(rawItem);
    if (item.length < 2 || item.length > MAX_FOLLOWUP_OPTION) continue;
    const key = item.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length === 4) break;
  }
  return out;
}

/** Combine ticked options and one or more custom questions into one child-node question. */
export function buildFollowupQuestion(selected, custom = "") {
  if (!Array.isArray(selected)) {
    throw new InquiryError(400, "追问选项格式不正确。", "INVALID_SELECTION");
  }
  const cleaned = [];
  for (const item of selected) {
    if (typeof item !== "string") {
      throw new InquiryError(400, "追问选项格式不正确。", "INVALID_SELECTION");
    }
    const value = item.replace(/\s+/g, " ").trim();
    if (!value) continue;
    if ([...value].length > MAX_FOLLOWUP_OPTION) {
      throw new InquiryError(400, "追问选项有点长。", "SELECTION_TOO_LONG");
    }
    cleaned.push(value);
  }
  let rawCustoms;
  if (Array.isArray(custom)) rawCustoms = custom;
  else if (typeof custom === "string") rawCustoms = [custom];
  else if (custom === undefined || custom === null) rawCustoms = [];
  else {
    throw new InquiryError(400, "自定义追问格式不正确。", "INVALID_CUSTOM_QUESTION");
  }
  if (rawCustoms.length > MAX_CUSTOM_QUESTIONS) {
    throw new InquiryError(
      400,
      `一次最多添加 ${MAX_CUSTOM_QUESTIONS} 个自定义追问。`,
      "TOO_MANY_CUSTOM_QUESTIONS",
    );
  }
  const customTexts = rawCustoms
    .map((item) => normalizeCustomQuestion(item))
    .filter(Boolean);
  const unique = [...new Set([...cleaned, ...customTexts])];
  if (unique.length === 0) {
    throw new InquiryError(
      400,
      "请选择至少一个追问，或者写下你自己的问题。",
      "EMPTY_SELECTION",
    );
  }
  if (unique.length > MAX_FOLLOWUPS) {
    throw new InquiryError(
      400,
      `一次最多追问 ${MAX_FOLLOWUPS} 个问题。`,
      "TOO_MANY_SELECTIONS",
    );
  }
  return { questions: unique, question: unique.join("；") };
}

/** Root → node chain, used for breadcrumbs and for grounded model context. */
export function ancestry(tree, nodeId) {
  const path = [];
  const guard = new Set();
  let current = tree?.nodes?.[nodeId];
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    path.unshift(current);
    if (!current.parentId) break;
    current = tree.nodes[current.parentId];
  }
  return path;
}

export function countNodes(tree) {
  return tree?.nodes ? Object.keys(tree.nodes).length : 0;
}

/** True when the node itself or any ancestor has been archived. */
export function isNodeArchived(tree, nodeId) {
  const seen = new Set();
  let node = tree?.nodes?.[nodeId];
  while (node && !seen.has(node.id)) {
    if (node.archivedAt) return true;
    seen.add(node.id);
    node = node.parentId ? tree.nodes[node.parentId] : null;
  }
  return false;
}

/** Count the nodes currently visible in the exploration map (archived branches excluded). */
export function visibleNodeCount(tree) {
  if (!tree?.nodes) return 0;
  return Object.values(tree.nodes).filter((node) => !isNodeArchived(tree, node.id)).length;
}
