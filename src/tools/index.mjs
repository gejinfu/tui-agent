/**
 * 工具注册表：聚合所有工具，提供 toOpenAITools / executeTool
 * 同时重新导出 queryStockRaw / searchMusicRaw 供 HTTP API 复用
 */
import timeTool from "./time.mjs";
import weatherTool from "./weather.mjs";
import calculatorTool from "./calculator.mjs";
import stockTool, { queryStockRaw } from "./stock.mjs";
import musicTool, { searchMusicRaw } from "./music.mjs";
import { getPubgmWeaponTool, listPubgmWeaponsTool } from "./pubgm.mjs";
import imageTool, { generateImageRaw, saveImageRaw } from "./image.mjs";

export { queryStockRaw, searchMusicRaw, generateImageRaw, saveImageRaw };

export const tools = [
  timeTool,
  weatherTool,
  calculatorTool,
  stockTool,
  getPubgmWeaponTool,
  listPubgmWeaponsTool,
  musicTool,
  imageTool,
];

/**
 * 将工具转换为 OpenAI function 格式
 */
export function toOpenAITools() {
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

/**
 * 根据名称查找并执行工具
 */
export async function executeTool(name, args) {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `未找到工具: ${name}`;
  return String(await tool.execute(args));
}
