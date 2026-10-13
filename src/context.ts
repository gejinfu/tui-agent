/**
 * 上下文压缩器：长对话时把早期历史压缩成摘要，防止上下文溢出且不失忆
 * 策略：估算 token 超阈值 → 保留最近 KEEP_RECENT 条原文，
 *       更早的消息调用模型生成摘要，以 system 消息注入
 */
import * as dotenv from "dotenv";
dotenv.config();

import OpenAI from "openai";
import type { ChatMessage } from "./types";

const client = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: process.env.BASE_URL,
});

// 摘要用小参数模型即可，未配置时沿用主模型
const SUMMARY_MODEL = process.env.SUMMARY_MODEL || process.env.MODEL || "qwen-plus";

/** 历史对话 token 预算（超出才压缩） */
const MAX_HISTORY_TOKENS = 4000;
/** 压缩时保留的最近消息条数（原文） */
const KEEP_RECENT = 6;
/** 送摘要的文本上限（超长先硬截，控制成本） */
const MAX_SUMMARY_INPUT_CHARS = 6000;
/** 摘要缓存上限（内存 Map，防无限增长） */
const MAX_CACHE_SIZE = 100;

export interface CompressedContext {
  /** 早期对话摘要（未压缩时为 null） */
  summary: string | null;
  /** 保留的最近消息（未压缩时 = 全部历史） */
  recent: ChatMessage[];
  /** 本次是否发生了压缩 */
  compressed: boolean;
  /** 压缩前的原始消息条数 */
  originalCount: number;
}

/** 摘要结果缓存：key = 旧历史指纹，避免同一长会话每轮重复摘要 */
const summaryCache = new Map<string, string>();

/** 粗略估算 token：中文约 1 字 ≈ 1 token，英文约 2 字符 ≈ 1 token，统一按 字符数/1.5 估 */
function estimateTokens(messages: ChatMessage[]): number {
  const chars = messages.reduce((sum, m) => sum + m.content.length, 0);
  return Math.ceil(chars / 1.5);
}

/** 旧历史指纹（摘内容特征做 key，不必精确） */
function fingerprint(messages: ChatMessage[]): string {
  let h = 0;
  const s = messages
    .map((m) => m.role + m.content.length + m.content.slice(0, 24))
    .join("|");
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return `${messages.length}:${h}`;
}

/** 调模型生成摘要 */
async function summarize(messages: ChatMessage[]): Promise<string> {
  const text = messages
    .map((m) => `${m.role === "user" ? "用户" : "助手"}：${m.content}`)
    .join("\n")
    .slice(0, MAX_SUMMARY_INPUT_CHARS);

  const completion = await client.chat.completions.create({
    model: SUMMARY_MODEL,
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          "你是对话摘要助手。把给定的多轮对话压缩成 200 字以内的中文摘要。" +
          "必须保留：用户的偏好与明确要求、关键事实与数据结论、未完成的任务。" +
          "只输出摘要正文，不要任何前缀和解释。",
      },
      { role: "user", content: text },
    ],
  });

  return completion.choices?.[0]?.message?.content?.trim() || "";
}

/**
 * 压缩历史对话
 * 未超阈值：原样返回；超阈值：旧历史 → 摘要，保留最近 KEEP_RECENT 条
 * 摘要失败时降级：仅保留最近消息（不留摘要），保证对话可用
 */
export async function compressHistory(
  history: ChatMessage[]
): Promise<CompressedContext> {
  const originalCount = history.length;

  if (estimateTokens(history) <= MAX_HISTORY_TOKENS) {
    return { summary: null, recent: history, compressed: false, originalCount };
  }

  const older = history.slice(0, -KEEP_RECENT);
  const recent = history.slice(-KEEP_RECENT);
  const key = fingerprint(older);

  let summary = summaryCache.get(key);
  if (summary === undefined) {
    try {
      summary = await summarize(older);
      if (summaryCache.size >= MAX_CACHE_SIZE) summaryCache.clear();
      summaryCache.set(key, summary);
    } catch {
      // 摘要失败降级：只保留最近消息
      return { summary: null, recent, compressed: true, originalCount };
    }
  }

  return { summary: summary || null, recent, compressed: true, originalCount };
}
