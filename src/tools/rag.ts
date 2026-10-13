/**
 * 文档问答工具：当用户询问已上传文档/知识库内容时，检索相关片段供模型回答
 */
import type { Tool } from "../types";
import { searchChunksAsync } from "../rag/search";
import { listDocuments, getChunks } from "../rag/store";

const ragTool: Tool = {
  name: "query_document",
  description:
    "当用户询问已上传的文档、资料、知识库内容时调用（例如「文档里说了什么」「根据我上传的资料…」）。按问题检索最相关的文档片段。",
  parameters: {
    type: "object",
    properties: {
      question: {
        type: "string",
        description: "检索问题，用用户原话即可",
      },
      docId: {
        type: "string",
        description: "可选，限定只检索某个文档的 ID",
      },
    },
    required: ["question"],
  },
  async execute(args) {
    const question = String(args.question || "").trim();
    if (!question) return "问题为空";
    const docId = args.docId ? String(args.docId) : undefined;

    const hits = await searchChunksAsync(question, 4, docId);
    if (!hits.length) {
      const docs = listDocuments();
      if (!docs.length) {
        return "知识库还是空的，请先在「文档问答」页面上传文档。";
      }
      // 兜底：泛泛的问题（如「文档讲了什么」）没有关键词可匹配，
      // 返回各文档开头片段作为概览，让模型有话可说
      const overviews = docs.slice(0, 3).map((d) => {
        const first = getChunks(d.id)[0];
        const preview = first ? first.text.slice(0, 300) : "（空文档）";
        return `【${d.name}】共 ${d.chunkCount} 个片段，开头内容：\n${preview}`;
      });
      return (
        `未检索到与问题精确匹配的片段。知识库现有 ${docs.length} 个文档，以下为概览：\n\n` +
        overviews.join("\n\n") +
        "\n\n如果用户想了解具体细节，请提示用户用更具体的关键词再次提问。"
      );
    }
    return hits
      .map((h, i) => `【片段${i + 1}】来自「${h.docName}」（相关度 ${h.score}）\n${h.text}`)
      .join("\n\n");
  },
};

export default ragTool;
