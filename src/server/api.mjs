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
 */
import http from "node:http";
import { URL } from "node:url";
import { queryStockRaw, searchMusicRaw } from "../tools.mjs";
import { WEAPONS, findWeapon } from "../weapons-data.mjs";
import { runAgent } from "../agent.mjs";

const PORT = process.env.API_PORT || 3001;
// 对话请求体上限（1MB，足够承载多轮文本历史）
const MAX_BODY_SIZE = 1024 * 1024;

function sendJson(res, statusCode, body) {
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
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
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
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf-8")) : {});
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

  const url = new URL(req.url, `http://${req.headers.host}`);
  const { pathname } = url;
  const query = Object.fromEntries(url.searchParams);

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
      const list = category ? WEAPONS.filter((w) => w.category.includes(category)) : WEAPONS;
      return sendJson(res, 200, { ok: true, total: list.length, data: list });
    }

    if (pathname === "/api/weapon") {
      const weapon = findWeapon(query.name);
      if (!weapon) {
        return sendJson(res, 404, { ok: false, error: `未找到武器「${query.name || ""}」` });
      }
      return sendJson(res, 200, { ok: true, data: weapon });
    }

    if (pathname === "/api/chat" && req.method === "POST") {
      const body = await readJsonBody(req);
      const history = Array.isArray(body.messages) ? body.messages : [];
      const { reply, steps } = await runAgent({ history });
      return sendJson(res, 200, { ok: true, reply, steps });
    }

    sendJson(res, 404, { ok: false, error: "接口不存在" });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`工具 API 服务已启动: http://localhost:${PORT}`);
});
