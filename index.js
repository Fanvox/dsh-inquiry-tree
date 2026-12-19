// Host entry for the Inquiry Tree bundle.
// It owns the separate inquiry graph, its model calls, and the JSON bridge the
// Web client uses. Nothing in ZHIXU's course graph is read or modified.
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InquiryStore } from "./lib/store.js";
import { InquiryEngine } from "./lib/engine.js";
import { InquiryService } from "./lib/service.js";
import { createApiHandler } from "./lib/http.js";
import { createAssetHandler } from "./lib/assets.js";

export const inject = ["llm", "agentDefaultModel", "webServer"];

const API_PREFIX = "/api/inquiry-tree";
const ASSET_PREFIX = "/api/inquiry-tree-assets";

function registerAgentTool(ctx, service) {
  const tools = ctx.get("tools");
  if (!tools) return;
  const definition = {
    name: "inquiry_tree",
    description:
      "Read or extend the saved Inquiry Tree (追问树), the separate personal exploration tree shown by the DSH plugin. Actions: state reads saved trees; create starts a new tree from a root question with an AI answer; options suggests follow-up questions for a term anchored in an answer; expand answers chosen follow-up questions and adds a child branch. Use exact suggested question strings from options for selected. In addition to suggested options, up to four free-form custom questions can be supplied. This is not a course knowledge graph.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: ["state", "create", "options", "expand"],
          description: "Which Inquiry Tree operation to perform.",
        },
        treeId: { type: "string", description: "Tree id for options or expand." },
        nodeId: { type: "string", description: "Answer-node id for options or expand." },
        term: { type: "string", description: "An anchored term from that answer." },
        question: { type: "string", description: "Root question for create." },
        selected: {
          type: "array",
          items: { type: "string" },
          description: "Exact suggested follow-up question strings from options.",
        },
        custom: {
          type: "string",
          description: "One optional free-form follow-up under the same term (legacy singular form).",
        },
        customs: {
          type: "array",
          items: { type: "string" },
          description: "Optional free-form follow-ups under the same term; up to four total with custom. Combined with selected; at most six unique questions per answer.",
        },
      },
      required: ["action"],
      additionalProperties: false,
    },
    output: {
      schema: { type: "string" },
      render: (_args, value) => [{ type: "text", text: String(value) }],
    },
    async execute(args, exec) {
      if (!args || typeof args !== "object" || Array.isArray(args)) {
        throw new Error("action is required");
      }
      let result;
      switch (args.action) {
        case "state":
          result = service.state(args.treeId);
          break;
        case "create":
          result = await service.create(args.question, exec.signal);
          break;
        case "options":
          result = await service.options({
            treeId: args.treeId,
            nodeId: args.nodeId,
            term: args.term,
            signal: exec.signal,
          });
          break;
        case "expand":
          result = await service.expand({
            treeId: args.treeId,
            nodeId: args.nodeId,
            term: args.term,
            selected: args.selected,
            custom: args.custom,
            customs: args.customs,
            signal: exec.signal,
          });
          break;
        default:
          throw new Error("unknown inquiry_tree action");
      }
      return JSON.stringify(result, null, 2);
    },
  };

  ctx.effect(() => {
    try {
      return tools.register(definition);
    } catch (error) {
      console.error("[inquiry-tree] could not register agent tool", error);
      return () => {};
    }
  }, "inquiry-tree: agent tool");
}

export function apply(ctx) {
  const home = process.env.DSH_HOME || path.join(os.homedir(), ".dsh");
  const store = new InquiryStore(path.join(home, "inquiry-tree", "store.json"));
  const engine = new InquiryEngine(ctx);
  const service = new InquiryService({ store, engine });

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: "prefix",
        path: API_PREFIX,
        auth: "required",
        handler: createApiHandler(service, API_PREFIX),
      }),
    "inquiry-tree: Web API",
  );

  // The request paths are /api/inquiry-tree-assets/katex/dist/…, so the
  // handler's document root is the vendor folder that contains katex/.
  const katexRoot = fileURLToPath(new URL("./vendor/", import.meta.url));
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: "prefix",
        path: ASSET_PREFIX,
        auth: "required",
        handler: createAssetHandler(katexRoot, ASSET_PREFIX),
      }),
    "inquiry-tree: KaTeX assets",
  );

  registerAgentTool(ctx, service);
}
