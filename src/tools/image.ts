/**
 * 工具：AI 文生图（通义万相 wanx 系列模型）
 * 调用 DashScope 原生 API（异步任务模式：提交任务 → 轮询取结果）
 * 生成成功后自动把图片保存到项目 downloads/ 目录
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Tool, Result } from "../types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOWNLOAD_DIR = path.resolve(__dirname, "../../downloads");

const IMAGE_MODEL = process.env.IMAGE_MODEL || "wanx2.1-t2i-turbo";
const SUBMIT_URL =
  "https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis";
const TASK_URL_PREFIX = "https://dashscope.aliyuncs.com/api/v1/tasks/";

// 通义万相支持的尺寸（宽*高）
export const IMAGE_SIZES = ["1024*1024", "1280*720", "720*1280"] as const;

// 轮询间隔与超时
const POLL_INTERVAL = 2000;
const POLL_TIMEOUT = 90000;

export interface GenerateImageResult {
  url: string;
  prompt: string;
  size: string;
  /** 自动落盘后的本地展示地址（可能为空，落盘失败时回退到远程链接） */
  localUrl?: string;
  localPath?: string;
}

export interface SaveImageResult {
  localUrl: string;
  localPath: string;
}

interface DashScopeResponse {
  message?: string;
  output?: {
    task_id?: string;
    task_status?: string;
    results?: { url?: string }[];
  };
}

/**
 * 提交生图任务，返回 task_id
 */
async function submitTask(prompt: string, size: string): Promise<string> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  const res = await fetch(SUBMIT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "X-DashScope-Async": "enable",
    },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      input: { prompt },
      parameters: { size, n: 1 },
    }),
  });
  const json = (await res.json().catch(() => ({}))) as DashScopeResponse;
  if (!res.ok) {
    throw new Error(json?.message || `生图接口请求失败（${res.status}）`);
  }
  const taskId = json?.output?.task_id;
  if (!taskId) throw new Error("生图接口未返回任务ID");
  return taskId;
}

/**
 * 轮询任务直到完成
 */
async function waitForTask(taskId: string): Promise<string> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  const deadline = Date.now() + POLL_TIMEOUT;

  while (Date.now() < deadline) {
    const res = await fetch(TASK_URL_PREFIX + taskId, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const json = (await res.json().catch(() => ({}))) as DashScopeResponse;
    if (!res.ok) {
      throw new Error(json?.message || `查询任务失败（${res.status}）`);
    }

    const status = json?.output?.task_status;
    if (status === "SUCCEEDED") {
      const url = json?.output?.results?.[0]?.url;
      if (!url) throw new Error("任务完成但未返回图片地址");
      return url;
    }
    if (status === "FAILED" || status === "UNKNOWN") {
      throw new Error(`生图任务失败（${status}）`);
    }
    // PENDING / RUNNING → 等待后重试
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
  }
  throw new Error("生图超时，请稍后重试");
}

/**
 * 把远程图片下载保存到本地 downloads/ 目录（用户点击「保存到本地」时调用）
 */
export async function saveImageRaw(
  url: string,
  prompt: string
): Promise<Result<SaveImageResult>> {
  try {
    const res = await fetch(url);
    if (!res.ok) return { ok: false, error: `图片拉取失败（${res.status}）` };
    const buffer = Buffer.from(await res.arrayBuffer());

    // 文件名：时间戳 + 提示词前 20 字（去掉非法字符）
    const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
    const safePrompt = String(prompt)
      .replace(/[\\/:*?"<>|\s]/g, "_")
      .slice(0, 20);
    const fileName = `${stamp}_${safePrompt || "image"}.png`;

    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
    const filePath = path.join(DOWNLOAD_DIR, fileName);
    fs.writeFileSync(filePath, buffer);
    return {
      ok: true,
      localUrl: `/api/image/file?name=${encodeURIComponent(fileName)}`,
      localPath: filePath,
    };
  } catch (err) {
    return {
      ok: false,
      error: `保存失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * 生图核心逻辑（供 Agent 工具和 HTTP API 复用）
 */
export async function generateImageRaw(
  prompt: string,
  { size = "1024*1024" }: { size?: string } = {}
): Promise<Result<GenerateImageResult>> {
  const text = String(prompt || "").trim();
  if (!text) return { ok: false, error: "请输入画面描述" };
  if (!(IMAGE_SIZES as readonly string[]).includes(size)) size = "1024*1024";

  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) return { ok: false, error: "未配置 DASHSCOPE_API_KEY" };

  try {
    const taskId = await submitTask(text, size);
    const url = await waitForTask(taskId);
    // 生成成功后自动落盘：万相 OSS 链接 24h 过期，本地文件才能保证历史记录可用
    const saved = await saveImageRaw(url, text);
    return {
      ok: true,
      url,
      prompt: text,
      size,
      localUrl: saved.ok ? saved.localUrl : undefined,
      localPath: saved.ok ? saved.localPath : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

const imageTool: Tool = {
  name: "generate_image",
  description:
    "根据文字描述生成图片（AI 绘画）。当用户想要画画、生成图片、生成海报/插画/头像时使用。",
  parameters: {
    type: "object",
    properties: {
      prompt: {
        type: "string",
        description:
          "画面描述，越具体越好，例如：一只在月球上弹吉他的橘猫，赛博朋克风格",
      },
      size: {
        type: "string",
        enum: IMAGE_SIZES,
        description: "图片尺寸，默认 1024*1024；横版 1280*720，竖版 720*1280",
      },
    },
    required: ["prompt"],
  },
  execute: async (args) => {
    const result = await generateImageRaw(String(args.prompt || ""), {
      size: args.size ? String(args.size) : undefined,
    });
    if (!result.ok) return `图片生成失败：${result.error}`;
    // 优先返回本地文件地址（永不过期）；落盘失败时回退到后端代理的远程地址
    const port = process.env.API_PORT || 3001;
    const displayUrl = result.localUrl
      ? `http://localhost:${port}${result.localUrl}`
      : `http://localhost:${port}/api/image/view?url=${encodeURIComponent(result.url)}`;
    return `图片已生成：${displayUrl}`;
  },
};

export default imageTool;
