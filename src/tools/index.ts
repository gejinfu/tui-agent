/**
 * 工具注册表：聚合所有工具，提供 toOpenAITools / executeTool
 * 同时重新导出 queryStockRaw / searchMusicRaw 等供 HTTP API 复用
 */
import timeTool from "./time";
import weatherTool from "./weather";
import calculatorTool from "./calculator";
import stockTool, { queryStockRaw } from "./stock";
import musicTool, { searchMusicRaw } from "./music";
import { getPubgmWeaponTool, listPubgmWeaponsTool } from "./pubgm";
import imageTool, { generateImageRaw, saveImageRaw } from "./image";
import githubTool from "./github";
import searchTool, { searchWebRaw } from "./search";
import type { Tool } from "../types";

export { queryStockRaw, searchMusicRaw, generateImageRaw, saveImageRaw, searchWebRaw };

export const tools: Tool[] = [
  timeTool,
  weatherTool,
  calculatorTool,
  stockTool,
  getPubgmWeaponTool,
  listPubgmWeaponsTool,
  musicTool,
  imageTool,
  githubTool,
  searchTool,
];

/**
 * 将工具转换为 OpenAI function 格式
 */
export function toOpenAITools() {
  return tools.map((t) => ({
    type: "function" as const,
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
export async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `未找到工具: ${name}`;
  return String(await tool.execute(args));
}
