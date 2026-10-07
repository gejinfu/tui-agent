/**
 * Agent 核心：ReAct（推理 → 工具调用 → 再推理）循环
 * TUI（index.mjs）和 Web API（server/api.mjs）共用本模块
 */
import * as dotenv from "dotenv";// 引入环境变量模块
dotenv.config();// 加载环境变量

import OpenAI from "openai";// 引入 OpenAI 模块
import { toOpenAITools, executeTool } from "./tools/index.mjs";// 引入工具模块
import { getSkillPrompts } from "./skills/takeaway.mjs";// 引入 Skill 提示词

const openai = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,// 从环境变量获取 DashScope API 密钥
  baseURL: process.env.BASE_URL,// 从环境变量获取 DashScope API 基础 URL
});

const MODEL = process.env.MODEL || "qwen-plus";// 从环境变量获取模型名称，默认 qwen-plus

const skillPrompts = getSkillPrompts();
const skillSection = skillPrompts.length > 0
  ? "\n\n## 附加能力\n" + skillPrompts.map((p, i) => `${i + 1}. ${p}`).join("\n")
  : "";

export const SYSTEM_PROMPT = `你是一个有用的助手，可以调用工具来回答问题。
当你需要查询时间、天气、股票行情、和平精英武器资料、音乐歌曲、做数学计算或生成图片时，请调用相应的工具。
查询股票、武器或音乐时，把用户给的名称/代码原样传给工具即可，不要自行编造数据。
用户想要图片时，调用 generate_image 工具生成，回复中保留图片地址原文。
用中文回答，保持简洁友好。${skillSection}`;// 系统提示，引导模型调用工具回答问题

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
 * @returns {Promise<{reply:string, steps:Array}>} 回复文本 + 调用工具的步骤
 * @throws {Error} 如果 API 调用失败
 */
export async function runAgent({ history = [], onStep } = {}) {
  // 组装上下文：系统提示 + 经过清洗的历史对话
  const convo = [{ role: "system", content: SYSTEM_PROMPT }];// 系统提示，引导模型调用工具回答问题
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
      model: MODEL,// 模型名称
      messages: convo,// 上下文消息
      tools: toOpenAITools(),// 转换为 OpenAI 格式的工具列表
    });

    const message = completion.choices?.[0]?.message;// 模型回复消息
    if (!message) break;// 模型未返回消息，跳出循环
    convo.push(message);// 模型回复消息加入上下文

    // 模型要求调用工具 → 执行后把结果回填，进入下一轮推理
    if (message.tool_calls?.length) {
      for (const toolCall of message.tool_calls) {
        const name = toolCall.function?.name;// 工具名称
        if (!name) continue;// 工具名称为空，跳过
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
