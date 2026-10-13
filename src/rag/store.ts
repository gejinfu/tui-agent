/**
 * RAG 文档存储：文档切分 + JSON 文件持久化（data/rag/store.json）
 * 一期无外部依赖，纯文本方案；后续可平滑升级为向量库
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data/rag");
const STORE_FILE = path.join(DATA_DIR, "store.json");

/** 单文档内容上限（200KB 文本，防止超大文件撑爆存储） */
const MAX_DOC_CHARS = 200_000;
/** 分块大小与重叠 */
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 60;

export interface RagDoc {
  id: string;
  name: string;
  uploadedAt: number;
  chunkCount: number;
}

export interface RagChunk {
  docId: string;
  docName: string;
  index: number;
  text: string;
  /** 文本向量（向量化成功时写入；缺失时检索自动降级为 TF-IDF） */
  vector?: number[];
}

interface Store {
  docs: RagDoc[];
  chunks: RagChunk[];
}

function load(): Store {
  try {
    if (fs.existsSync(STORE_FILE)) {
      return JSON.parse(fs.readFileSync(STORE_FILE, "utf-8")) as Store;
    }
  } catch {
    // 文件损坏时重建
  }
  return { docs: [], chunks: [] };
}

function save(store: Store): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(store), "utf-8");
}

/**
 * 文本分块：优先按段落边界切，段落累加到 CHUNK_SIZE 附近换块，
 * 块间保留 CHUNK_OVERLAP 字符重叠，避免语义在边界处被截断
 */
export function chunkText(
  text: string,
  size = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP
): string[] {
  const paragraphs = text.split(/\n{2,}|\r?\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    const t = current.trim();
    if (t) chunks.push(t);
    // 下一块携带尾部重叠
    current = t.slice(-overlap);
  };

  for (const p of paragraphs) {
    // 单段超过块大小：硬切
    if (p.length >= size) {
      if (current.trim()) flush();
      for (let i = 0; i < p.length; i += size - overlap) {
        chunks.push(p.slice(i, i + size));
      }
      current = "";
      continue;
    }
    if (current.length + p.length + 1 > size) {
      flush();
    }
    current += (current ? "\n" : "") + p;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

/** 新增文档：切分 + 向量化入库，返回文档元信息 */
export async function addDocument(name: string, content: string): Promise<RagDoc> {
  const cleanName = String(name || "未命名文档").trim().slice(0, 80);
  const cleanContent = String(content || "").trim();
  if (!cleanContent) throw new Error("文档内容为空");
  if (cleanContent.length > MAX_DOC_CHARS) {
    throw new Error(`文档过大（${cleanContent.length} 字符），上限 ${MAX_DOC_CHARS}`);
  }

  const texts = chunkText(cleanContent);
  // 向量化（失败返回 null，退化为纯关键词检索，不影响入库）
  const { embedTexts } = await import("./embed");
  const vectors = await embedTexts(texts);

  const store = load();
  const doc: RagDoc = {
    id: `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    uploadedAt: Date.now(),
    chunkCount: 0,
  };
  doc.chunkCount = texts.length;

  store.docs.push(doc);
  texts.forEach((text, index) => {
    store.chunks.push({
      docId: doc.id,
      docName: doc.name,
      index,
      text,
      vector: vectors?.[index],
    });
  });
  save(store);
  return doc;
}

export function listDocuments(): RagDoc[] {
  return load().docs.sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export function deleteDocument(id: string): boolean {
  const store = load();
  const before = store.docs.length;
  store.docs = store.docs.filter((d) => d.id !== id);
  if (store.docs.length === before) return false;
  store.chunks = store.chunks.filter((c) => c.docId !== id);
  save(store);
  return true;
}

export function getChunks(docId?: string): RagChunk[] {
  const store = load();
  return docId ? store.chunks.filter((c) => c.docId === docId) : store.chunks;
}
