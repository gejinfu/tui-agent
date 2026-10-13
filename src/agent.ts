/**
 * Agent 核心：ReAct（推理 → 工具调用 → 再推理）循环
 * TUI（index.ts）和 Web API（server/api.ts）共用本模块
 */
import * as dotenv from "dotenv"; // 引入环境变量模块
dotenv.config(); // 加载环境变量

import OpenAI from "openai"; // 引入 OpenAI 模块
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { toOpenAITools, executeTool, initMCPTools } from "./tools/index"; // 引入工具模块
import { getSkillPrompts } from "./skills/takeaway"; // 引入 Skill 提示词
import { compressHistory } from "./context"; // 上下文压缩器
import type { ChatMessage, AgentStep } from "./types";

const openai = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY, // 从环境变量获取 DashScope API 密钥
  baseURL: process.env.BASE_URL, // 从环境变量获取 DashScope API 基础 URL
});

const MODEL = process.env.MODEL || "qwen-plus"; // 从环境变量获取模型名称，默认 qwen-plus

const BASE_PROMPT = `你是一个有用的助手，可以调用工具来回答问题。
当你需要查询时间、天气、股票行情、和平精英武器资料、音乐歌曲、做数学计算、生成图片或联网搜索时，请调用相应的工具。
查询股票、武器或音乐时，把用户给的名称/代码原样传给工具即可，不要自行编造数据。
遇到实时资讯、新闻或你不确定的事实，调用 web_search 联网搜索，并根据搜索结果回答。
用户询问已上传的文档、资料或知识库内容时，调用 query_document 工具检索，基于检索到的片段回答并注明来源文档。
用户想要图片时，调用 generate_image 工具生成，回复中保留图片地址原文。
用中文回答，保持简洁友好。`;

// 系统提示 = 基础提示 + 所有 Skill 提示词
export const SYSTEM_PROMPT = [BASE_PROMPT, ...getSkillPrompts()].join("\n\n");

// 防止模型陷入无限工具调用
const MAX_ROUNDS = 5;
// 工具结果过长时截断，避免撑爆上下文
const MAX_TOOL_RESULT = 1500;

export interface RunAgentOptions {
  /** 历史对话（仅 user/assistant 文本消息，工具消息由本函数内部管理） */
  history?: ChatMessage[];
  /** 每调用一次工具的回调（TUI 用来打印日志） */
  onStep?: (step: AgentStep) => void;
  /** 文本增量回调（流式输出时每个 token 触发，用于 SSE 推送） */
  onToken?: (token: string) => void;
  /** 历史过长被压缩时的回调（TUI 打印提示） */
  onCompress?: (info: { originalCount: number; keptCount: number }) => void;
}

export interface RunAgentResult {
  reply: string;
  steps: AgentStep[];
}

/**
 * 执行一轮完整的 Agent 对话
 */
export async function runAgent({
  history = [],
  onStep,
  onToken,
  onCompress,
}: RunAgentOptions = {}): Promise<RunAgentResult> {
  // 首次调用时惰性加载 MCP 外部工具（未配置 MCP_SERVERS 时立即返回）
  await initMCPTools();

  // 清洗历史：只保留 user/assistant 非空文本消息
  const cleaned: ChatMessage[] = history.filter(
    (m) =>
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.trim()
  );

  // 上下文压缩：超长时早期历史 → 摘要，保留最近几条原文
  const ctx = await compressHistory(cleaned);
  if (ctx.compressed) {
    onCompress?.({ originalCount: ctx.originalCount, keptCount: ctx.recent.length });
  }

  // 组装上下文：系统提示 + （可选）对话摘要 + 最近历史
  const convo: ChatCompletionMessageParam[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];
  if (ctx.summary) {
    convo.push({
      role: "system",
      content: `以下是用户与助手此前对话的摘要，请记住其中的偏好、事实和未完成任务：\n${ctx.summary}`,
    });
  }
  for (const m of ctx.recent) {
    convo.push({ role: m.role, content: m.content });
  }

  const steps: AgentStep[] = [];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    // 流式请求：文本增量实时回调 onToken，tool_calls 分片按 index 累积拼接
    const stream = await openai.chat.completions.create({
      model: MODEL, // 模型名称
      messages: convo, // 上下文消息
      tools: toOpenAITools(), // 转换为 OpenAI 格式的工具列表
      stream: true, // 开启流式输出
    });

    let content = "";
    // 流式 tool_calls：同一 index 的分片需要拼接 arguments
    const toolCalls: {
      index: number;
      id: string;
      name: string;
      arguments: string;
    }[] = [];

    for await (const chunk of stream) {
      const delta = chunk.choices?.[0]?.delta;
      if (!delta) continue;
      if (delta.content) {
        content += delta.content;
        onToken?.(delta.content);
      }
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          let acc = toolCalls.find((t) => t.index === idx);
          if (!acc) {
            acc = { index: idx, id: "", name: "", arguments: "" };
            toolCalls.push(acc);
          }
          if (tc.id) acc.id = tc.id;
          if (tc.function?.name) acc.name += tc.function.name;
          if (tc.function?.arguments) acc.arguments += tc.function.arguments;
        }
      }
    }

    // 把本轮模型回复加入上下文（与官方 message 结构保持一致）
    const message: ChatCompletionMessageParam = {
      role: "assistant",
      content: content || null,
      ...(toolCalls.length
        ? {
            tool_calls: toolCalls.map((t) => ({
              id: t.id,
              type: "function" as const,
              function: { name: t.name, arguments: t.arguments },
            })),
          }
        : {}),
    };
    convo.push(message);

    // 模型要求调用工具 → 执行后把结果回填，进入下一轮推理
    if (toolCalls.length) {
      for (const toolCall of toolCalls) {
        const name = toolCall.name; // 工具名称
        if (!name) continue; // 工具名称为空，跳过
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(toolCall.arguments || "{}");
        } catch {
          args = {};
        }

        const rawResult = await executeTool(name, args);
        const result =
          rawResult.length > MAX_TOOL_RESULT
            ? rawResult.slice(0, MAX_TOOL_RESULT) + "\n…（结果过长，已截断）"
            : rawResult;

        const step: AgentStep = { name, args, result };
        steps.push(step);
        onStep?.(step);

        convo.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: rawResult,
        });
      }
    } else {
      // 模型给出最终文本回复
      return { reply: content || "（模型未返回内容）", steps };
    }
  }

  return { reply: "（工具调用轮次过多，已停止，请换个问法试试）", steps };
}

/**
 * 把用户的口语画面描述扩写成专业的文生图提示词（生图页「优化描述」按钮用）
 */
export async function optimizeImagePrompt(text: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          "你是 AI 绘画提示词专家。把用户的画面描述扩写成一段专业的文生图提示词，" +
          "补充风格、光影、构图、材质细节和画质词。直接输出扩写后的提示词本身，" +
          "不要解释、不要加引号，中文，控制在 100 字以内。",
      },
      { role: "user", content: text },
    ],
  });
  return completion.choices?.[0]?.message?.content?.trim() || text;
}

/**
 * Plan 模式：把复杂目标拆解为 3-6 个可执行步骤
 */
export async function createPlan(goal: string): Promise<string[]> {
  const completion = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.4,
    messages: [
      {
        role: "system",
        content:
          "你是任务规划助手。把用户目标拆解为 3-6 个可独立执行的步骤，每步一句话、具体可执行。" +
          "只输出编号列表（如「1. xxx」），不要任何解释和前后缀。",
      },
      { role: "user", content: goal },
    ],
  });
  const text = completion.choices?.[0]?.message?.content || "";
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:\d+[.、)]|[-*•])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 6);
}
