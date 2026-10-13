/**
 * RAG 检索：向量余弦相似度（主）+ TF-IDF 关键词（降级兜底）
 * 中文按二元组（bigram）切词，英文/数字按单词切，兼顾中英文混合语料
 */
import { getChunks, type RagChunk } from "./store";
import { embedTexts, cosine } from "./embed";

/** 向量相似度阈值：低于此值视为不相关 */
const MIN_COSINE = 0.35;

export interface SearchHit {
  docId: string;
  docName: string;
  text: string;
  score: number;
}

/** 分词：CJK 字符取相邻二元组，拉丁字母/数字取整词 */
function tokenize(text: string): string[] {
  const tokens: string[] = [];
  const lower = text.toLowerCase();

  // 拉丁词
  for (const m of lower.matchAll(/[a-z0-9_.-]+/g)) {
    tokens.push(m[0]);
  }
  // CJK 单字 + 二元组（单字保证召回，二元组保证精度）
  const cjk = lower.match(/[一-鿿]/g) || [];
  for (let i = 0; i < cjk.length; i++) {
    tokens.push(cjk[i]);
    if (i + 1 < cjk.length) tokens.push(cjk[i] + cjk[i + 1]);
  }
  return tokens;
}

/**
 * 查询分词：拉丁词 + CJK 二元组
 * 两道停用过滤，防止「的/怎么/一个」等通用词撑大分母造成误召回或漏召回：
 * 1. 含停用字（的吗了我…）的二元组直接丢弃
 * 2. 整体为疑问/泛指词（怎么/如何/什么…）的二元组丢弃
 * 过滤后为空时退回未过滤结果（保证短查询可用）
 */
const QUERY_STOP_CHARS = new Set(
  "的吗了呢吧啊么这那我你他它们在是有和就都而与及或着过一二两几".split("")
);
const QUERY_STOP_WORDS = new Set([
  "怎么", "怎样", "如何", "什么", "为啥", "为什么", "哪里", "哪个", "哪些",
  "谁呀", "请问", "能否", "可否", "是不是", "有没有", "能不能", "可以",
]);

function tokenizeQuery(query: string): string[] {
  const lower = query.toLowerCase();
  const tokens: string[] = [];

  for (const m of lower.matchAll(/[a-z0-9_.-]+/g)) {
    tokens.push(m[0]);
  }
  const cjk = lower.match(/[一-鿿]/g) || [];
  const bigrams: string[] = [];
  for (let i = 0; i + 1 < cjk.length; i++) {
    bigrams.push(cjk[i] + cjk[i + 1]);
  }
  const filtered = bigrams.filter(
    (bg) =>
      !QUERY_STOP_WORDS.has(bg) &&
      !QUERY_STOP_CHARS.has(bg[0]) &&
      !QUERY_STOP_CHARS.has(bg[1])
  );
  tokens.push(...(filtered.length || bigrams.length ? filtered : cjk));
  if (!tokens.length && cjk.length) {
    tokens.push(...cjk);
  }
  return tokens;
}

/**
 * 检索 top-K 相关片段
 * score = Σ(tk ∈ query) tf(tk, chunk) × idf(tk)，idf = ln(1 + N / df)
 */
export function searchChunks(query: string, topK = 3, docId?: string): SearchHit[] {
  const chunks = getChunks(docId);
  if (!chunks.length) return [];

  const queryTokens = [...new Set(tokenizeQuery(query))];
  if (!queryTokens.length) return [];

  // df：每个 token 出现在多少个块中
  const df = new Map<string, number>();
  const chunkTokens = chunks.map((c) => new Set(tokenize(c.text)));
  for (const set of chunkTokens) {
    for (const t of set) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const n = chunks.length;
  const scored = chunks.map((chunk, i) => {
    const set = chunkTokens[i];
    const raw = tokenize(chunk.text);
    let score = 0;
    let matched = 0;
    for (const t of queryTokens) {
      if (!set.has(t)) continue;
      matched++;
      // 词频取对数（BM25 思路）：防止「工具」类高频词靠重复次数碾压主题词
      const rawTf = raw.filter((x) => x === t).length;
      const tf = 1 + Math.log(rawTf);
      const idf = Math.log(1 + n / (df.get(t) || 1));
      score += tf * idf;
    }
    // 覆盖率：命中的查询词占比。只命中个别通用词（如「多少」）的块直接过滤
    const coverage = matched / queryTokens.length;
    // 归一化：长块不应天然占优；覆盖率高的块加权
    return {
      chunk,
      coverage,
      score: (score / Math.sqrt(raw.length + 1)) * (0.5 + coverage),
    };
  });

  // 查询词 ≥3 个时，要求至少命中 20%，防止通用词误召回
  const minCoverage = queryTokens.length >= 3 ? 0.2 : 0;

  return scored
    .filter((s) => s.score > 0 && s.coverage >= minCoverage)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((s) => ({
      docId: s.chunk.docId,
      docName: s.chunk.docName,
      text: s.chunk.text,
      score: Number(s.score.toFixed(2)),
    }));
}

/**
 * 异步检索入口：优先向量语义检索，向量化不可用或语料无向量时自动降级 TF-IDF
 */
export async function searchChunksAsync(
  query: string,
  topK = 4,
  docId?: string
): Promise<SearchHit[]> {
  const chunks = getChunks(docId);
  if (!chunks.length) return [];

  // 语料全部有向量才走向量模式（混合语料避免新旧文档不可比）
  const queryVectors = chunks.every((c) => c.vector?.length)
    ? await embedTexts([query])
    : null;
  const qv = queryVectors?.[0];

  if (!qv) {
    return searchChunks(query, topK, docId);
  }

  return chunks
    .map((c) => ({ chunk: c, score: cosine(qv, c.vector as number[]) }))
    .filter((s) => s.score >= MIN_COSINE)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((s) => ({
      docId: s.chunk.docId,
      docName: s.chunk.docName,
      text: s.chunk.text,
      score: Number(s.score.toFixed(2)),
    }));
}
