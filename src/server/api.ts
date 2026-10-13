/**
 * 工具数据 + Agent 对话 HTTP API 服务
 * 把 TUI Agent 的查询能力以 JSON 接口暴露给前端页面
 * 仅使用 Node 内置模块，无需安装额外依赖
 *
 * 接口：
 *   GET  /api/stock?keyword=茅台        查询 A 股行情
 *   GET  /api/music?keyword=晴天        搜索歌曲（支持 page/pageSize）
 *   GET  /api/weapons?category=突击步枪  武器列表（category 可选）
 *   GET  /api/weapon?name=98k           单把武器详情
 *   POST /api/chat                      Agent 对话（body: { messages: [...] }）
 *   POST /api/image                     AI 生图（body: { prompt, size? }）
 *   GET  /api/image/file?name=xx.png    本地图片服务
 *   GET  /api/image/download?url=xx     图片下载代理
 */
import http from "node:http";
import { URL } from "node:url";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  queryStockRaw,
  searchMusicRaw,
  generateImageRaw,
  saveImageRaw,
} from "../tools/index";
import { WEAPONS, findWeapon } from "../weapons-data";
import { runAgent, optimizeImagePrompt, createPlan } from "../agent";
import { recognizeWav, readRawBody } from "../server/asr";
import { closeAllMCP } from "../tools/index";
import { addDocument, listDocuments, deleteDocument } from "../rag/store";
import type { ChatMessage } from "../types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOWNLOAD_DIR = path.resolve(__dirname, "../../downloads");

const PORT = Number(process.env.API_PORT) || 3001;
// 对话请求体上限（1MB，足够承载多轮文本历史）
const MAX_BODY_SIZE = 1024 * 1024;
// API 鉴权：配置 API_TOKEN 后，除图片展示代理外的接口都要求 Bearer Token
const API_TOKEN = process.env.API_TOKEN || "";
// <img> 标签无法携带请求头，图片展示/下载代理保持开放（只读代理，风险低）
const AUTH_EXEMPT_PATHS = new Set(["/api/image/view", "/api/image/file", "/api/image/download"]);

function sendJson(res: http.ServerResponse, statusCode: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    // Vite 代理已处理跨域，这里也放开方便直连调试
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(json);
}

/**
 * 读取并解析 JSON 请求体
 */
function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_SIZE) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(
          chunks.length
            ? JSON.parse(Buffer.concat(chunks).toString("utf-8"))
            : {}
        );
      } catch {
        reject(new Error("请求体不是合法的 JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host}`);
  const { pathname } = url;
  const query = Object.fromEntries(url.searchParams);

  // 鉴权检查：配置了 API_TOKEN 才启用
  if (API_TOKEN && pathname.startsWith("/api/") && !AUTH_EXEMPT_PATHS.has(pathname)) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${API_TOKEN}`) {
      return sendJson(res, 401, { ok: false, error: "未授权：缺少或错误的 API Token" });
    }
  }

  try {
    if (pathname === "/api/stock") {
      const result = await queryStockRaw(query.keyword);
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    if (pathname === "/api/music") {
      const result = await searchMusicRaw(query.keyword, {
        page: query.page,
        pageSize: query.pageSize,
      });
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    if (pathname === "/api/weapons") {
      const category = String(query.category || "").trim();
      const list = category
        ? WEAPONS.filter((w) => w.category.includes(category))
        : WEAPONS;
      return sendJson(res, 200, { ok: true, total: list.length, data: list });
    }

    if (pathname === "/api/weapon") {
      const weapon = findWeapon(query.name);
      if (!weapon) {
        return sendJson(res, 404, {
          ok: false,
          error: `未找到武器「${query.name || ""}」`,
        });
      }
      return sendJson(res, 200, { ok: true, data: weapon });
    }

    if (pathname === "/api/chat" && req.method === "POST") {
      const body = await readJsonBody(req);
      const history: ChatMessage[] = Array.isArray(body.messages)
        ? (body.messages as ChatMessage[])
        : [];
      const { reply, steps } = await runAgent({ history });
      return sendJson(res, 200, { ok: true, reply, steps });
    }

    // SSE 流式对话：token 增量实时推送，工具调用完成后推送 step
    if (pathname === "/api/chat/stream" && req.method === "POST") {
      const body = await readJsonBody(req);
      const history: ChatMessage[] = Array.isArray(body.messages)
        ? (body.messages as ChatMessage[])
        : [];

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });

      const sendEvent = (data: unknown) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      try {
        const { reply, steps } = await runAgent({
          history,
          onToken: (token) => sendEvent({ type: "token", content: token }),
          onStep: (step) => sendEvent({ type: "step", step }),
        });
        sendEvent({ type: "done", reply, steps });
      } catch (err) {
        sendEvent({
          type: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
      res.end();
      return;
    }

    // Plan 模式：先生成计划，再逐步执行，全程 SSE 推送
    if (pathname === "/api/plan/stream" && req.method === "POST") {
      const body = await readJsonBody(req);
      const history: ChatMessage[] = Array.isArray(body.messages)
        ? (body.messages as ChatMessage[])
        : [];
      const goal = [...history].reverse().find((m) => m.role === "user")?.content || "";

      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });
      const sendEvent = (data: unknown) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      try {
        const planSteps = await createPlan(goal);
        if (!planSteps.length) throw new Error("计划生成失败，请换个描述试试");
        sendEvent({ type: "plan", steps: planSteps });

        // 逐步执行：每步独立跑一轮 Agent，上下文带着此前步骤的结论
        const execHistory: ChatMessage[] = [...history];
        let finalReply = "";
        for (let i = 0; i < planSteps.length; i++) {
          sendEvent({ type: "step_start", index: i });
          const stepMsg: ChatMessage = {
            role: "user",
            content: `执行计划第 ${i + 1} 步：${planSteps[i]}\n（只需完成这一步，简洁输出本步结果）`,
          };
          const { reply } = await runAgent({
            history: [...execHistory, stepMsg],
            onToken: (token) => sendEvent({ type: "token", index: i, content: token }),
            onStep: (step) => sendEvent({ type: "tool", index: i, step }),
          });
          execHistory.push(stepMsg, { role: "assistant", content: reply });
          finalReply = reply;
          sendEvent({ type: "step_done", index: i, reply });
        }
        sendEvent({ type: "done", reply: finalReply });
      } catch (err) {
        sendEvent({
          type: "error",
          error: err instanceof Error ? err.message : String(err),
        });
      }
      res.end();
      return;
    }

    // 语音识别：接收 WAV 二进制，转调百炼 Paraformer
    if (pathname === "/api/asr" && req.method === "POST") {
      const audio = await readRawBody(req);
      const text = await recognizeWav(audio);
      return sendJson(res, 200, { ok: true, text });
    }

    // RAG 知识库：上传文档（前端读为纯文本后提交 JSON）
    if (pathname === "/api/rag/docs" && req.method === "POST") {
      const body = await readJsonBody(req);
      try {
        const doc = await addDocument(String(body.name || ""), String(body.content || ""));
        return sendJson(res, 200, { ok: true, data: doc });
      } catch (err) {
        return sendJson(res, 400, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    // RAG 知识库：文档列表
    if (pathname === "/api/rag/docs" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, data: listDocuments() });
    }

    // RAG 知识库：删除文档
    if (pathname === "/api/rag/docs" && req.method === "DELETE") {
      const ok = deleteDocument(String(query.id || ""));
      return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: "文档不存在" });
    }

    if (pathname === "/api/image" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await generateImageRaw(String(body.prompt || ""), {
        size: body.size ? String(body.size) : undefined,
      });
      return sendJson(res, result.ok ? 200 : 400, result);
    }

    // 提示词优化：把口语描述扩写成专业绘画 prompt
    if (pathname === "/api/image/optimize" && req.method === "POST") {
      const body = await readJsonBody(req);
      const prompt = String(body.prompt || "").trim();
      if (!prompt) {
        return sendJson(res, 400, { ok: false, error: "请输入画面描述" });
      }
      const optimized = await optimizeImagePrompt(prompt);
      return sendJson(res, 200, { ok: true, prompt: optimized });
    }

    // 图片展示代理：未保存到本地的图片，经后端转发给浏览器（绕过跨域）
    if (pathname === "/api/image/view") {
      const imageUrl = String(query.url || "");
      if (!/^https?:\/\//.test(imageUrl)) {
        return sendJson(res, 400, { ok: false, error: "无效的图片地址" });
      }
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) {
        return sendJson(res, 502, {
          ok: false,
          error: `图片拉取失败（${imgRes.status}）`,
        });
      }
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      res.writeHead(200, {
        "Content-Type": imgRes.headers.get("content-type") || "image/png",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(buffer);
      return;
    }

    // 手动保存到本地
    if (pathname === "/api/image/save" && req.method === "POST") {
      const body = await readJsonBody(req);
      const result = await saveImageRaw(
        String(body.url || ""),
        String(body.prompt || "")
      );
      return sendJson(res, result.ok ? 200 : 500, result);
    }

    // 本地图片服务：返回 downloads/ 目录下的文件
    if (pathname === "/api/image/file") {
      const name = String(query.name || "");
      if (!name || name.includes("..")) {
        return sendJson(res, 400, { ok: false, error: "无效的文件名" });
      }
      const filePath = path.join(DOWNLOAD_DIR, name);
      if (!fs.existsSync(filePath)) {
        return sendJson(res, 404, { ok: false, error: "文件不存在" });
      }
      const ext = path.extname(name).slice(1).toLowerCase();
      const mime =
        (
          {
            png: "image/png",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            webp: "image/webp",
            gif: "image/gif",
          } as Record<string, string>
        )[ext] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
        "Access-Control-Allow-Origin": "*",
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // 图片下载代理：跨域 OSS 链接无法直接 download，经后端转发并附加下载头
    if (pathname === "/api/image/download") {
      const imageUrl = String(query.url || "");
      if (!/^https?:\/\//.test(imageUrl)) {
        return sendJson(res, 400, { ok: false, error: "无效的图片地址" });
      }
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) {
        return sendJson(res, 502, {
          ok: false,
          error: `图片拉取失败（${imgRes.status}）`,
        });
      }
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      const name = String(query.name || "image")
        .replace(/[\\/:*?"<>|\s]/g, "_")
        .slice(0, 50);
      res.writeHead(200, {
        "Content-Type": imgRes.headers.get("content-type") || "image/png",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(name)}.png"`,
        "Access-Control-Allow-Origin": "*",
      });
      res.end(buffer);
      return;
    }

    sendJson(res, 404, { ok: false, error: "接口不存在" });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
});

server.listen(PORT, () => {
  console.log(`工具 API 服务已启动: http://localhost:${PORT}`);
});

// 退出时先关闭 MCP 子进程，避免残留
async function shutdown() {
  await closeAllMCP();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
