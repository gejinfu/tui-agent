/**
 * Agent 核心：ReAct（推理 → 工具调用 → 再推理）循环
 * TUI（index.mjs）和 Web API（server/api.mjs）共用本模块
 */
import * as dotenv from "dotenv";
dotenv.config();

import OpenAI from "openai";
import { toOpenAITools, executeTool } from "./tools.mjs";

const openai = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: process.env.BASE_URL,
});

const MODEL = process.env.MODEL || "qwen-plus";

export const SYSTEM_PROMPT = `你是一个有用的助手，可以调用工具来回答问题。
当你需要查询时间、天气、股票行情、和平精英武器资料、音乐歌曲或做数学计算时，请调用相应的工具。
查询股票、武器或音乐时，把用户给的名称/代码原样传给工具即可，不要自行编造数据。
用中文回答，保持简洁友好。`;

// 防止模型陷入无限工具调用
const MAX_ROUNDS = 5;
// 工具结果过长时截断，避免撑爆上下文
const MAX_TOOL_RESULT = 1500;

/**
 * 执行一轮完整的 Agent 对话
 * @param {Object} options
 * @param {Array<{role:'user'|'assistant', content:string}>} options.history
 *        历史对话（仅 user/assistant 文本消息，工具消息由本函数内部管理）
 * @param {(step:{name:string,args:Object,result:string})=>void} [options.onStep]
 *        每调用一次工具的回调（TUI 用来打印日志）
 * @returns {Promise<{reply:string, steps:Array}>}
 */
export async function runAgent({ history = [], onStep } = {}) {
  // 组装上下文：系统提示 + 经过清洗的历史对话
  const convo = [{ role: "system", content: SYSTEM_PROMPT }];
  for (const m of history) {
    if (
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.trim()
    ) {
      convo.push({ role: m.role, content: m.content });
    }
  }

  const steps = [];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const completion = await openai.chat.completions.create({
      model: MODEL,
      messages: convo,
      tools: toOpenAITools(),
    });

    const message = completion.choices?.[0]?.message;
    if (!message) break;
    convo.push(message);

    // 模型要求调用工具 → 执行后把结果回填，进入下一轮推理
    if (message.tool_calls?.length) {
      for (const toolCall of message.tool_calls) {
        const name = toolCall.function?.name;
        let args = {};
        try {
          args = JSON.parse(toolCall.function?.arguments || "{}");
        } catch {
          args = {};
        }

        const rawResult = await executeTool(name, args);
        const result =
          rawResult.length > MAX_TOOL_RESULT
            ? rawResult.slice(0, MAX_TOOL_RESULT) + "\n…（结果过长，已截断）"
            : rawResult;

        const step = { name, args, result };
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
      return { reply: message.content || "（模型未返回内容）", steps };
    }
  }

  return { reply: "（工具调用轮次过多，已停止，请换个问法试试）", steps };
}
