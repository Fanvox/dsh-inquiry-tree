// Same-origin JSON bridge between the Web panel and the Host service.
// WebServer enforces DSH's normal browser authentication/trust policy.
import { InquiryError } from "./core.js";

const MAX_BODY_BYTES = 256 * 1024;

function sendJson(res, status, value) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new InquiryError(413, "请求内容太大了。", "BODY_TOO_LARGE");
    }
    chunks.push(chunk);
  }
  if (size === 0) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("not an object");
    }
    return value;
  } catch {
    throw new InquiryError(400, "请求格式不正确。", "INVALID_JSON");
  }
}

export function createApiHandler(service, prefix) {
  return async function inquiryTreeApi(req, res, peer) {
    // Closing the panel (or pressing Escape / Cancel) aborts the browser
    // fetch. Abort the matching model call here so the service lock is
    // released immediately and no partial branch is saved.
    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.once("close", onClose);
    try {
      if (peer?.principal?.kind !== "owner") {
        sendJson(res, 403, { error: "只有当前 DSH 的所有者可以使用追问树。", code: "OWNER_ONLY" });
        return;
      }

      const url = new URL(req.url ?? "/", "http://localhost");
      let pathname = url.pathname;
      if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");
      const route = pathname.slice(prefix.length) || "/";

      if (req.method === "GET" && route === "/state") {
        const treeId = url.searchParams.get("treeId") || undefined;
        sendJson(res, 200, service.state(treeId));
        return;
      }

      if (req.method !== "POST") {
        res.setHeader("Allow", "GET, POST");
        sendJson(res, 405, { error: "不支持这个请求方法。", code: "METHOD_NOT_ALLOWED" });
        return;
      }

      const body = await readJson(req);
      let result;
      switch (route) {
        case "/archive-tree":
          result = await service.archiveTree(body.treeId);
          break;
        case "/restore-tree":
          result = await service.restoreTree(body.treeId);
          break;
        case "/delete-tree":
          result = await service.deleteTree(body.treeId);
          break;
        case "/archive-node":
          result = await service.archiveNode({ treeId: body.treeId, nodeId: body.nodeId });
          break;
        case "/restore-node":
          result = await service.restoreNode({ treeId: body.treeId, nodeId: body.nodeId });
          break;
        case "/delete-node":
          result = await service.deleteNode({ treeId: body.treeId, nodeId: body.nodeId });
          break;
        case "/select":
          result = await service.select(body.treeId);
          break;
        case "/create":
          result = await service.create(body.question, controller.signal);
          break;
        case "/options":
          result = await service.options({
            treeId: body.treeId,
            nodeId: body.nodeId,
            term: body.term,
            signal: controller.signal,
          });
          break;
        case "/expand":
          result = await service.expand({
            treeId: body.treeId,
            nodeId: body.nodeId,
            term: body.term,
            selected: body.selected,
            custom: body.custom,
            customs: body.customs,
            signal: controller.signal,
          });
          break;
        default:
          throw new InquiryError(404, "没有这个追问树接口。", "NOT_FOUND");
      }
      sendJson(res, 200, result);
    } catch (error) {
      if (controller.signal.aborted || res.destroyed) return;
      if (error instanceof InquiryError) {
        sendJson(res, error.status, { error: error.message, code: error.code });
        return;
      }
      console.error("[inquiry-tree] API error", error);
      sendJson(res, 500, {
        error: "追问树处理失败了，请稍后重试。",
        code: "INTERNAL_ERROR",
      });
    } finally {
      res.off("close", onClose);
    }
  };
}
