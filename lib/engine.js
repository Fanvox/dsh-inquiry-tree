// The model-facing half of the prototype. It uses the profile's default DSH
// model through ctx.llm, but never touches the agent's own conversation or its
// answer strategy: each call is an auxiliary, one-shot generation whose input
// and output are recorded in the plugin's own store.
import {
  ancestry,
  demoteTerm,
  extractTerms,
  normalizeAnswer,
  parseOptions,
  plainAnswer,
} from "./core.js";

export class GenerationError extends Error {
  constructor(message, code = "GENERATION_FAILED") {
    super(message);
    this.name = "GenerationError";
    this.code = code;
  }
}

const ROOT_SYSTEM = [
  "你是“追问树”的内容引擎。你的任务是把一个最初的好奇变成准确、清楚、可以继续追问的回答。",
  "",
  "写作要求：",
  "1. 直接回答用户的问题；使用与用户问题相同的语言。用户用英语提问时，整段回答必须是自然、地道的英语，不要混入中文或中式直译。",
  "2. 用自然段组织，不要用 Markdown 装饰（不要标题符号、加粗、表格）。可以用“1. 2. 3.”或“-”的短列表。只有展示代码示例时才使用带语言标记的围栏代码块，例如 ```python ... ```；普通文字和数学公式不要放进代码围栏。代码块内保持原样，不要写 ⟦术语⟧ 标记。",
  "3. 回答约 350–650 个汉字（或等量其他语言），通常 3–5 段；不要客套、不要开场白，也不要在结尾问“你还想了解什么”。",
  "4. 选出 3–5 个值得初学者继续点开追问的关键术语（陌生名词、关键机制、容易混淆的概念），在术语第一次出现时用 ⟦术语⟧ 包住。例如：恒星核心的⟦核聚变⟧会产生更重的元素。",
  "5. 只标记术语本身：标记里不要放整句话、解释或标点；标记尽量简短（中文约 2–10 个字，英文约 1–4 个词）；同一个术语只标记一次；不要为了凑数标记日常词汇。",
  "6. 不要用另一个未解释的陌生术语来解释术语；如果必须用到，就把它也标出来。",
  "7. 不确定或存在争议时明确说明，不编造事实。",
  "8. 数学与物理公式用标准 LaTeX 书写并加定界符：行内公式写成 $...$，独立成行的公式写成 $$...$$。不要用纯文本拼分式、根号或上下标（例如不要写 c_s 或 a^2 作为最终文本）；不要把 ⟦术语⟧ 标记放进公式内部。",
].join("\n");

const FOLLOWUP_SYSTEM = [
  "你是“追问树”的内容引擎。用户正在从一条回答出发，点击关键术语并选择下一步追问。请承接已有上下文，回答这个新的追问，让理解继续向前走。",
  "",
  "写作要求：",
  "1. 直接回答所选追问；如果同时选了多个追问（最多六个，可能包含用户自己写的多个问题），把它们组织成一个连贯的回答：每一条都要明确回应，再点明它们之间的联系，不要写成互不相关的摘要，也不要在信息足够时重复啰嗦。使用与用户问题相同的语言；用户用英语提问时，整段回答必须是自然、地道的英语，不要混入中文或中式直译。",
  "2. 这是枝干上的下一步，不要从头重复整个主题，不要复述上一条回答，除非一句话的衔接必需。",
  "3. 不用 Markdown 装饰（不要标题符号、加粗、表格）；用自然段和少量短列表。只有展示代码示例时才使用带语言标记的围栏代码块，例如 ```javascript ... ```；普通文字和数学公式不要放进代码围栏，代码块内不要写 ⟦术语⟧ 标记。约 250–500 个汉字（或等量其他语言），2–4 段。不要客套，也不要在结尾反问“还想了解什么”。",
  "4. 从新回答里选出 2–4 个值得继续点开的关键术语（新出现的陌生名词、关键机制或容易混淆的概念），在第一次出现时用 ⟦术语⟧ 包住。",
  "5. 不要再次标记用户刚点开的那个术语本身；请标记新的、能把这个话题继续往前推的术语。只标记术语本身，标记尽量简短（中文约 2–10 个字，英文约 1–4 个词），同一个术语只标记一次，标记内不要放解释或标点。",
  "6. 不确定或有争议时明确说明，不编造事实。如果用户的问题本身包含误解，温和地指出。",
  "7. 数学与物理公式用标准 LaTeX 书写并加定界符：行内公式写成 $...$，独立成行的公式写成 $$...$$。不要用纯文本拼分式、根号或上下标；不要把 ⟦术语⟧ 标记放进公式内部。",
].join("\n");

const OPTIONS_SYSTEM = [
  "你是“追问树”的追问建议引擎。用户正在读一段回答，点开了其中一个术语，想知道下一步可以追问什么。",
  "请给出恰好 3 个真正不同、具体、能推动理解的下一步追问。",
  "",
  "必须遵守：",
  "- 只输出一个 JSON 字符串数组，例如 [\"问题一\",\"问题二\",\"问题三\"]。不要 Markdown 代码块，不要编号，不要任何解释或前后缀。",
  "- 每个问题都要与本轮术语直接相关，是用户可以直接问 AI 的完整问题。",
  "- 三条分别走不同方向：它是什么或由什么构成；它为什么或如何发生；它和相近概念的区别、类比或实际意义。不要换一种说法重复同一个问题。",
  "- 站在刚接触这个主题的初学者视角，用自然、口语化的表达；每条中文控制在 26 个汉字以内，英文控制在约 12 个词以内（或等量其他语言）。三条的语言必须与用户问题一致；用户用英语时请写自然、地道的英语。",
  "- 不要直接给答案。每条要提及该术语，或明确指代它且结合上下文不会歧义。",
  "- 只输出 3 条。",
].join("\n");

function clip(text, max) {
  const s = String(text ?? "");
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function describeFailure(failure) {
  const code = failure?.code ?? "MODEL_ERROR";
  switch (code) {
    case "NO_ADAPTER":
      return "没有可用的默认模型。请先在 DSH 里检查模型设置。";
    case "MISSING_CREDENTIAL":
    case "AUTH":
      return "默认模型还没有完成认证，请检查 DSH 的模型设置。";
    case "RATE_LIMIT":
      return "模型服务正忙，请稍后重试。";
    case "QUOTA":
    case "ACCOUNT_QUOTA":
      return "模型额度不足，请检查 DSH 的账户或模型设置。";
    default: {
      const message = failure?.message ? `：${failure.message}` : "";
      return `模型调用失败（${code}）${message}`;
    }
  }
}

function formatOptionList(options) {
  return options.map((item, index) => `${index + 1}. ${item}`).join("\n");
}

export class InquiryEngine {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async #complete({ system, user, maxTokens, signal }) {
    const selection = this.ctx.agentDefaultModel?.currentSelection?.();
    if (!selection?.provider || !selection?.model) {
      throw new GenerationError(
        "还没有可用的默认模型。请先在 DSH 的模型设置里选择一个模型。",
        "NO_DEFAULT_MODEL",
      );
    }

    // Use the least reasoning effort advertised by the model for these short
    // auxiliary calls so the panel stays responsive. Fall back to the user's
    // default effort if capability discovery is unavailable.
    // One provider call must not hold the panel open forever. Each retry gets
    // its own deadline; the timeout is a normal generation error to the user.
    const deadline = AbortSignal.timeout(90_000);
    const effectiveSignal = signal
      ? AbortSignal.any([signal, deadline])
      : deadline;

    let reasoningEffort = selection.reasoningEffort;
    try {
      const info = await this.ctx.llm.resolveModelInfo(
        selection.provider,
        selection.model,
        effectiveSignal,
      );
      const least = info?.reasoning?.efforts?.[0];
      if (least?.id !== undefined) reasoningEffort = least.id;
    } catch {
      // The actual call below reports a useful failure if the route is broken.
    }

    const options = {
      provider: selection.provider,
      model: selection.model,
      system,
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: user }],
        },
      ],
      maxTokens,
      signal: effectiveSignal,
    };
    if (reasoningEffort !== undefined) options.reasoningEffort = reasoningEffort;

    let text = "";
    let finish = null;
    try {
      for await (const chunk of this.ctx.llm.stream(options)) {
        if (chunk?.type === "text-delta" && typeof chunk.text === "string") {
          text += chunk.text;
        } else if (chunk?.type === "finish") {
          finish = chunk.reason ?? null;
        }
      }
    } catch (error) {
      if (effectiveSignal.aborted) {
        throw new GenerationError("生成超时或已取消，请再试一次。", "ABORTED");
      }
      throw new GenerationError(
        `模型调用失败：${error?.message ?? "未知错误"}`,
        "MODEL_CALL_FAILED",
      );
    }

    if (!finish) {
      if (text.trim()) return text.trim();
      throw new GenerationError("模型没有返回内容，请重试。", "EMPTY_RESPONSE");
    }
    if (finish.kind === "stop" || finish.kind === "max-tokens") {
      if (text.trim()) return text.trim();
      throw new GenerationError("模型没有返回内容，请重试。", "EMPTY_RESPONSE");
    }
    if (finish.kind === "aborted") {
      throw new GenerationError("生成被中断或超时了，请再试一次。", "ABORTED");
    }
    if (finish.kind === "error") {
      throw new GenerationError(
        describeFailure(finish.failure),
        finish.failure?.code ?? "MODEL_ERROR",
      );
    }
    if (text.trim()) return text.trim();
    throw new GenerationError("模型没有返回内容，请重试。", "EMPTY_RESPONSE");
  }

  async generateRoot(question, signal) {
    const user = [
      "用户的问题：",
      question,
      "",
      "请直接写出回答。再次提醒：正文中用 ⟦⟧ 标出 3–5 个值得继续追问的关键术语，不要用 Markdown 装饰；只有代码示例才使用带语言标记的围栏代码块。数学公式按系统要求用 LaTeX 定界符。",
    ].join("\n");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await this.#complete({
        system: ROOT_SYSTEM,
        user,
        maxTokens: 4096,
        signal,
      });
      const answer = normalizeAnswer(raw);
      if (extractTerms(answer).length > 0) return { answer };
    }
    throw new GenerationError(
      "模型这次没有按约定标出可追问的术语，请重试。",
      "NO_TERMS_GENERATED",
    );
  }

  async generateOptions(tree, node, term, signal) {
    const user = [
      `当前主题：${tree.title}`,
      `上一个问题：${node.question}`,
      "刚才的回答：",
      clip(plainAnswer(node.answer), 1600),
      "",
      `用户点开的术语：「${term}」`,
      "请只输出包含 3 个追问的 JSON 字符串数组。",
    ].join("\n");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await this.#complete({
        system: OPTIONS_SYSTEM,
        user,
        maxTokens: 900,
        signal,
      });
      const options = parseOptions(raw);
      if (options.length >= 2) return options.slice(0, 4);
    }
    throw new GenerationError(
      "这次没有生成合适的追问选项，请重试。",
      "NO_OPTIONS_GENERATED",
    );
  }

  async generateFollowup(tree, parent, term, questions, signal) {
    let chain = ancestry(tree, parent.id);
    if (chain.length > 4) chain = [chain[0], ...chain.slice(-3)];
    const context = [];
    for (const node of chain) {
      if (!node.parentId) {
        context.push(`【根问题】\n${node.question}`);
      } else {
        context.push(
          `【继续追问：从回答里点开了「${node.term}」】\n${node.questions.join("\n")}`,
        );
      }
      context.push(`【当时的回答】\n${clip(plainAnswer(node.answer), 1500)}`);
    }

    const user = [
      "这是用户一路追问的上下文：",
      context.join("\n\n"),
      "",
      `用户从最后一条回答里点开了术语「${term}」，并选择了下面的追问：`,
      formatOptionList(questions),
      "",
      "请直接回答这个（些）新追问。正文中用 ⟦⟧ 标出 2–4 个新的关键术语，不要再次标记刚刚点开的术语，不要用 Markdown 装饰；只有代码示例才使用带语言标记的围栏代码块。数学公式按系统要求用 LaTeX 定界符。",
    ].join("\n");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const raw = await this.#complete({
        system: FOLLOWUP_SYSTEM,
        user,
        maxTokens: 4096,
        signal,
      });
      let answer = normalizeAnswer(raw);
      answer = demoteTerm(answer, term);
      if (extractTerms(answer).length > 0) return { answer };
    }
    throw new GenerationError(
      "模型这次没有标出新的可追问术语，请重试。",
      "NO_TERMS_GENERATED",
    );
  }
}
