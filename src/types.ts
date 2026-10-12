/**
 * 共享类型定义
 */

/** OpenAI function calling 参数 JSON Schema */
export interface ToolParameters {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  [key: string]: unknown;
}

/** 工具统一结构：name/description/parameters/execute */
export interface Tool {
  name: string;
  description: string;
  parameters: ToolParameters;
  execute: (args: Record<string, unknown>) => string | Promise<string>;
  /** MCP 工具专用：原始远端工具名 */
  _mcpToolName?: string;
  /** MCP 工具专用：所属客户端 */
  _mcpClient?: unknown;
}

/** 对话消息（user/assistant 文本消息） */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Agent 工具调用步骤 */
export interface AgentStep {
  name: string;
  args: Record<string, unknown>;
  result: string;
}

/** 通用结构化结果 */
export type Result<T, E = string> =
  | ({ ok: true } & T)
  | { ok: false; error: E };
