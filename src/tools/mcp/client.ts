/**
 * MCP 客户端基类：通过 stdio 与 MCP Server 通信
 * 遵循 Model Context Protocol 规范
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { EventEmitter } from "node:events";
import type { Tool } from "../../types";

interface JsonRpcMessage {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { message?: string };
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
}

interface MCPToolCallResult {
  content?: { type: string; text?: string }[];
}

export class MCPClient extends EventEmitter {
  name: string;
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv;
  process: ChildProcessWithoutNullStreams | null = null;
  requestId = 0;
  pendingRequests = new Map<number, PendingRequest>();
  tools: Tool[] = [];
  initialized = false;

  constructor(
    name: string,
    command: string,
    args: string[] = [],
    env: Record<string, string> = {}
  ) {
    super();
    this.name = name;
    this.command = command;
    this.args = args;
    this.env = { ...process.env, ...env };
  }

  /**
   * 启动 MCP Server 进程
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.process = spawn(this.command, this.args, {
          env: this.env,
          stdio: ["pipe", "pipe", "pipe"],
          // Windows 下 npx 等命令是 .cmd 脚本，需要 shell 才能拉起
          shell: process.platform === "win32",
        });

        let buffer = "";
        this.process.stdout.on("data", (chunk: Buffer) => {
          buffer += chunk.toString();
          // MCP 使用 JSON-RPC over stdio，每条消息以换行分隔
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const msg = JSON.parse(line) as JsonRpcMessage;
              this.handleMessage(msg);
            } catch {
              // 忽略非 JSON 输出
            }
          }
        });

        this.process.stderr.on("data", (chunk: Buffer) => {
          const msg = chunk.toString().trim();
          if (msg) console.error(`[MCP ${this.name}] stderr: ${msg}`);
        });

        this.process.on("error", (err: Error) => {
          reject(new Error(`MCP ${this.name} 启动失败: ${err.message}`));
        });

        this.process.on("exit", (code: number | null) => {
          this.initialized = false;
          this.emit("exit", code);
        });

        // 发送 initialize 请求
        this.sendRequest("initialize", {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "tui-agent", version: "1.0.0" },
        })
          .then(() => {
            this.initialized = true;
            resolve();
          })
          .catch(reject);
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * 发送 JSON-RPC 请求
   */
  sendRequest(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (!this.process || !this.process.stdin.writable) {
        return reject(new Error("MCP 进程未启动或 stdin 不可写"));
      }

      const id = ++this.requestId;
      this.pendingRequests.set(id, { resolve, reject });

      const request = {
        jsonrpc: "2.0",
        id,
        method,
        params,
      };

      this.process.stdin.write(JSON.stringify(request) + "\n");

      // 60 秒超时（首次经 npx 拉取 MCP Server 包可能较慢）
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`MCP 请求超时: ${method}`));
        }
      }, 60000);
    });
  }

  /**
   * 处理 MCP Server 返回的消息
   */
  handleMessage(msg: JsonRpcMessage): void {
    if (msg.id && this.pendingRequests.has(msg.id)) {
      const pending = this.pendingRequests.get(msg.id);
      this.pendingRequests.delete(msg.id);
      if (!pending) return;
      if (msg.error) {
        pending.reject(new Error(msg.error.message || "MCP 错误"));
      } else {
        pending.resolve(msg.result);
      }
    } else if (msg.method) {
      // 处理通知
      this.emit("notification", msg);
    }
  }

  /**
   * 发现 Server 提供的工具列表
   */
  async listTools(): Promise<Tool[]> {
    const result = (await this.sendRequest("tools/list")) as {
      tools?: { name: string; description?: string; inputSchema?: Tool["parameters"] }[];
    };
    this.tools = (result.tools || []).map((t) => ({
      // mcp_ 前缀：防止与本地工具重名，前端凭此前缀展示「MCP」标识
      name: `mcp_${this.name}_${t.name}`,
      description: `[MCP:${this.name}] ${t.description || t.name}`,
      parameters: t.inputSchema || { type: "object" as const, properties: {} },
      execute: async (args: Record<string, unknown>) => this.callTool(t.name, args),
      _mcpToolName: t.name,
      _mcpClient: this,
    }));
    return this.tools;
  }

  /**
   * 调用 MCP 工具
   */
  async callTool(toolName: string, args: Record<string, unknown>): Promise<string> {
    const result = (await this.sendRequest("tools/call", {
      name: toolName,
      arguments: args,
    })) as MCPToolCallResult;
    // MCP 返回格式: { content: [{type: 'text', text: '...'}] }
    if (result.content && Array.isArray(result.content)) {
      return result.content
        .filter((c) => c.type === "text")
        .map((c) => c.text || "")
        .join("\n");
    }
    return JSON.stringify(result);
  }

  /**
   * 关闭连接
   */
  async close(): Promise<void> {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    this.initialized = false;
  }
}
