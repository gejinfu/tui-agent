import * as readline from "node:readline"; // 引入读取模块
import { runAgent } from "./agent";
import type { ChatMessage } from "./types";

// TUI 本地维护的历史对话（仅 user/assistant 文本消息）
const history: ChatMessage[] = [];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "\n你: ",
});

async function chat(userInput: string): Promise<void> {
  history.push({ role: "user", content: userInput });

  try {
    const { reply } = await runAgent({
      history,
      onStep: ({ name, args, result }) => {
        console.log(`[调用工具] ${name}(${JSON.stringify(args)})`);
        console.log(`[工具结果] ${result}`);
      },
    });
    history.push({ role: "assistant", content: reply });
    console.log(`\nAI: ${reply}`);
  } catch (err) {
    console.error("API Error: " + (err instanceof Error ? err.message : String(err)));
    console.log("\nAI: （请求出错了，请稍后再试）");
    history.pop();
  }
}

async function ask(): Promise<void> {
  // @types/node 未声明 closed 属性，运行时 Node 17+ 支持
  if ((rl as readline.Interface & { closed?: boolean }).closed) return;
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

console.log("TUI Agent 已启动（模型: qwen-plus）");
console.log("可用工具: 查时间 / 查天气 / 查股票 / 查和平精英武器 / 查音乐 / 计算器");
console.log("输入 exit 或 quit 退出\n");

ask();
