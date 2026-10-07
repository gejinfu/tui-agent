/**
 * MCP 工具发现与注册
 * 从环境变量 MCP_SERVERS 读取 MCP Server 配置，格式：
 * name1:command1 arg1 arg2;name2:command2 arg1
 * 示例：github:npx -y @modelcontextprotocol/server-github
 */
import { MCPClient } from "./client.mjs";

const mcpClients = new Map();

/**
 * 解析 MCP_SERVERS 环境变量
 * @returns {Array<{name:string, command:string, args:string[]}>}
 */
function parseMCPServers() {
  const raw = process.env.MCP_SERVERS || "";
  if (!raw.trim()) return [];

  return raw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const colonIdx = entry.indexOf(":");
      if (colonIdx === -1) return null;
      const name = entry.slice(0, colonIdx).trim();
      const cmdLine = entry.slice(colonIdx + 1).trim();
      const parts = cmdLine.split(/\s+/);
      const command = parts[0];
      const args = parts.slice(1);
      return { name, command, args };
    })
    .filter(Boolean);
}

/**
 * 启动所有配置的 MCP Server 并获取工具
 * @returns {Promise<Array>} MCP 工具列表（可直接用于 tools 数组）
 */
export async function loadMCPTools() {
  const configs = parseMCPServers();
  if (!configs.length) return [];

  const allTools = [];

  for (const cfg of configs) {
    try {
      const client = new MCPClient(cfg.name, cfg.command, cfg.args);
      await client.start();
      const tools = await client.listTools();
      mcpClients.set(cfg.name, client);
      allTools.push(...tools);
      console.log(`[MCP] ${cfg.name} 已加载 ${tools.length} 个工具`);
    } catch (err) {
      console.error(`[MCP] ${cfg.name} 加载失败: ${err.message}`);
    }
  }

  return allTools;
}

/**
 * 获取所有 MCP 客户端（用于关闭）
 */
export function getMCPClients() {
  return Array.from(mcpClients.values());
}

/**
 * 关闭所有 MCP 连接
 */
export async function closeAllMCP() {
  for (const client of mcpClients.values()) {
    await client.close();
  }
  mcpClients.clear();
}
