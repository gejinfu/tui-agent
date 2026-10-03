import * as dotenv from "dotenv";// 引入环境变量配置模块
dotenv.config();//

import * as readline from "readline";// 引入读取模块
import OpenAI from "openai";
import { toOpenAITools, executeTool } from "./tools.mjs";

const openai = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY,
  baseURL: process.env.BASE_URL,
});

const MODEL = process.env.MODEL || "qwen-plus";

const SYSTEM_PROMPT = `你是一个有用的助手，可以调用工具来回答问题。
当你需要查询时间、天气、股票行情、和平精英武器资料、音乐歌曲或做数学计算时，请调用相应的工具。
查询股票、武器或音乐时，把用户给的名称/代码原样传给工具即可，不要自行编造数据。
用中文回答，保持简洁友好。`;

const messages = [
  { role: "system", content: SYSTEM_PROMPT },
];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "\n你: ",
});

async function chat(userInput) {
  messages.push({ role: "user", content: userInput });

  let finished = false;
  while (!finished) {
    let completion;
    try {
      completion = await openai.chat.completions.create({
        model: MODEL,
        messages,
        tools: toOpenAITools(),
      });
    } catch (err) {
      console.error("API Error: " + err.message);
      console.log("\nAI: （请求出错了，请稍后再试）");
      messages.pop();
      break;
    }

    const choice = completion.choices[0];
    if (!choice) break;

    messages.push(choice.message);

    if (choice.finish_reason === "tool_calls" && choice.message.tool_calls) {
      for (const toolCall of choice.message.tool_calls) {
        const { name, arguments: argsStr } = toolCall.function;
        const args = JSON.parse(argsStr || "{}");
        console.log(`[调用工具] ${name}(${JSON.stringify(args)})`);
        const result = await executeTool(name, args);
        console.log(`[工具结果] ${result}`);
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
      }
    } else {
      const content = choice.message.content;
      console.log(`\nAI: ${content}`);
      finished = true;
    }
  }
}

async function ask() {
  if (rl.closed) return;
  rl.question("\n你: ", async (input) => {
    const trimmed = input.trim();
    if (!trimmed || trimmed === "exit" || trimmed === "quit") {
      console.log("再见！");
      rl.close();
      return;
    }
    await chat(trimmed);
    ask();
  });
}

// 不要监听 close 事件强制退出，否则 stdin EOF 时会中断正在进行的 API 调用

console.log(`TUI Agent 已启动（模型: ${MODEL}）`);
console.log("可用工具: 查时间 / 查天气 / 查股票 / 查和平精英武器 / 查音乐 / 计算器");
console.log("输入 exit 或 quit 退出\n");

ask();
