/**
 * RAG 向量化：调百炼 text-embedding-v3（OpenAI 兼容 embeddings 接口）
 * 失败时返回 null，检索层自动降级为关键词 TF-IDF，功能始终可用
 */
import * as dotenv from "dotenv";
dotenv.config();

import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: process.env.BASE_URL,
});

const EMBED_MODEL = process.env.EMBED_MODEL || "text-embedding-v3";
// text-embedding-v3 单次输入上限 10 条，留点余量
const BATCH_SIZE = 8;

/** 批量向量化；任一失败返回 null（调用方走降级） */
export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (!texts.length) return [];
  try {
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const res = await client.embeddings.create({
        model: EMBED_MODEL,
        input: batch,
      });
      // 按 index 对齐，防御返回顺序不一致
      const sorted = [...res.data].sort((a, b) => a.index - b.index);
      for (const item of sorted) {
        vectors.push(item.embedding);
      }
    }
    return vectors.length === texts.length ? vectors : null;
  } catch (err) {
    console.error(
      `[RAG] 向量化失败，降级关键词检索: ${err instanceof Error ? err.message : String(err)}`
    );
    return null;
  }
}

/** 余弦相似度 */
export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}
