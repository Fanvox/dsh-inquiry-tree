import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { GenerationError, InquiryEngine } from "../lib/engine.js";
import { createApiHandler } from "../lib/http.js";
import { InquiryService } from "../lib/service.js";
import { InquiryStore } from "../lib/store.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("engine forwards cancellation to the active model stream", async () => {
  let started = false;
  let sawAbort = false;
  const ctx = {
    agentDefaultModel: { currentSelection: () => ({ provider: "p", model: "m" }) },
    llm: {
      async resolveModelInfo() {
        return { reasoning: { efforts: [{ id: "low" }] } };
      },
      stream(options) {
        return (async function* () {
          started = true;
          await new Promise((resolve) => {
            options.signal.addEventListener(
              "abort",
              () => {
                sawAbort = true;
                resolve();
              },
              { once: true },
            );
          });
          yield {
            type: "finish",
            reason: { kind: "aborted", failure: { code: "ABORTED", message: "aborted" } },
          };
        })();
      },
    },
  };
  const engine = new InquiryEngine(ctx);
  const controller = new AbortController();
  const pending = engine.generateRoot("测试问题", controller.signal);
  await sleep(20);
  controller.abort();
  const error = await pending.catch((caught) => caught);
  assert.equal(error instanceof GenerationError, true);
  assert.equal(error.code, "ABORTED");
  assert.equal(started, true);
  assert.equal(sawAbort, true);
});

test("an aborted create releases the service lock without saving a partial tree", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inquiry-tree-test-"));
  const file = path.join(dir, "store.json");
  try {
    let calls = 0;
    const engine = {
      async generateRoot(_question, signal) {
        calls += 1;
        if (calls === 1) {
          await new Promise((_resolve, reject) => {
            signal.addEventListener(
              "abort",
              () => reject(new GenerationError("已取消", "ABORTED")),
              { once: true },
            );
          });
        }
        return { answer: "回答里的⟦新术语⟧。" };
      },
    };
    const store = new InquiryStore(file);
    const service = new InquiryService({ store, engine });
    const controller = new AbortController();
    const pending = service.create("会被取消的问题", controller.signal);
    await sleep(15);
    assert.equal(service.busy, true);
    controller.abort();
    await assert.rejects(pending, /已取消/);
    assert.equal(service.busy, false);
    assert.equal(Object.keys(store.data.trees).length, 0);

    const next = await service.create("取消之后的新问题");
    assert.equal(calls, 2);
    assert.equal(next.tree.title, "取消之后的新问题");
    assert.equal(Object.keys(store.data.trees).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("closing an HTTP response aborts the operation signal", async () => {
  let receivedSignal = null;
  const service = {
    create(_question, signal) {
      receivedSignal = signal;
      return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("client went away")), {
          once: true,
        });
      });
    },
  };
  const handler = createApiHandler(service, "/api/inquiry-tree");
  const req = Readable.from([
    Buffer.from(JSON.stringify({ question: "测试" }), "utf8"),
  ]);
  req.method = "POST";
  req.url = "/api/inquiry-tree/create";
  const res = Object.assign(new EventEmitter(), {
    writableEnded: false,
    destroyed: false,
    writeHead() {
      throw new Error("an aborted response must not be written");
    },
    end() {
      throw new Error("an aborted response must not be ended as success");
    },
  });
  const running = handler(req, res, { principal: { kind: "owner" } });
  await sleep(20);
  assert.equal(receivedSignal instanceof AbortSignal, true);
  assert.equal(receivedSignal.aborted, false);
  res.emit("close");
  await running;
  assert.equal(receivedSignal.aborted, true);
});
