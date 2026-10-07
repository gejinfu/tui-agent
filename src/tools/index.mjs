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
import githubTool from "./github.mjs";
import { loadMCPTools, closeAllMCP } from "./mcp/index.mjs";

export { queryStockRaw, searchMusicRaw, generateImageRaw, saveImageRaw, closeAllMCP };

/** 本地静态工具 */
const localTools = [
  timeTool,
  weatherTool,
  calculatorTool,
  stockTool,
  getPubgmWeaponTool,
  listPubgmWeaponsTool,
  musicTool,
  imageTool,
  githubTool,
];

/** MCP 动态工具 */
let mcpTools = [];
let mcpLoaded = false;

/**
 * 加载 MCP 工具（只需调用一次）
 */
export async function initMCPTools() {
  if (mcpLoaded) return;
  mcpTools = await loadMCPTools();
  mcpLoaded = true;
}

/**
 * 获取完整工具列表（本地 + MCP）
 */
export function getAllTools() {
  return [...localTools, ...mcpTools];
}

/**
 * 将工具转换为 OpenAI function 格式
 */
export function toOpenAITools() {
  return getAllTools().map((t) => ({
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
  const tool = getAllTools().find((t) => t.name === name);
  if (!tool) return `未找到工具: ${name}`;
  // MCP 工具：委托给对应的 MCPClient
  if (tool._mcpClient && tool._mcpToolName) {
    return String(await tool._mcpClient.callTool(tool._mcpToolName, args));
  }
  return String(await tool.execute(args));
}
