/**
 * MCP 客户端基类：通过 stdio 与 MCP Server 通信
 * 遵循 Model Context Protocol 规范
 */
import { spawn } from "child_process";
import { EventEmitter } from "events";

export class MCPClient extends EventEmitter {
  /**
   * @param {string} name - MCP Server 名称
   * @param {string} command - 启动命令
   * @param {string[]} args - 启动参数
   * @param {Object} env - 环境变量
   */
  constructor(name, command, args = [], env = {}) {
    super();
    this.name = name;
    this.command = command;
    this.args = args;
    this.env = { ...process.env, ...env };
    this.process = null;
    this.requestId = 0;
    this.pendingRequests = new Map();
    this.tools = [];
    this.initialized = false;
  }

  /**
   * 启动 MCP Server 进程
   */
  async start() {
    return new Promise((resolve, reject) => {
      try {
        this.process = spawn(this.command, this.args, {
          env: this.env,
          stdio: ["pipe", "pipe", "pipe"],
        });

        let buffer = "";
        this.process.stdout.on("data", (chunk) => {
          buffer += chunk.toString();
          // MCP 使用 JSON-RPC over stdio，每条消息以换行分隔
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const msg = JSON.parse(line);
              this.handleMessage(msg);
            } catch (e) {
              // 忽略非 JSON 输出
            }
          }
        });

        this.process.stderr.on("data", (chunk) => {
          const msg = chunk.toString().trim();
          if (msg) console.error(`[MCP ${this.name}] stderr: ${msg}`);
        });

        this.process.on("error", (err) => {
          reject(new Error(`MCP ${this.name} 启动失败: ${err.message}`));
        });

        this.process.on("exit", (code) => {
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
  sendRequest(method, params = {}) {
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

      // 10 秒超时
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id);
          reject(new Error(`MCP 请求超时: ${method}`));
        }
      }, 10000);
    });
  }

  /**
   * 处理 MCP Server 返回的消息
   */
  handleMessage(msg) {
    if (msg.id && this.pendingRequests.has(msg.id)) {
      const { resolve, reject } = this.pendingRequests.get(msg.id);
      this.pendingRequests.delete(msg.id);
      if (msg.error) {
        reject(new Error(msg.error.message || "MCP 错误"));
      } else {
        resolve(msg.result);
      }
    } else if (msg.method) {
      // 处理通知
      this.emit("notification", msg);
    }
  }

  /**
   * 发现 Server 提供的工具列表
   */
  async listTools() {
    const result = await this.sendRequest("tools/list");
    this.tools = (result.tools || []).map((t) => ({
      name: `${this.name}_${t.name}`,
      description: `[${this.name}] ${t.description || t.name}`,
      parameters: t.inputSchema || { type: "object", properties: {} },
      _mcpToolName: t.name,
      _mcpClient: this,
    }));
    return this.tools;
  }

  /**
   * 调用 MCP 工具
   */
  async callTool(toolName, args) {
    const result = await this.sendRequest("tools/call", {
      name: toolName,
      arguments: args,
    });
    // MCP 返回格式: { content: [{type: 'text', text: '...'}] }
    if (result.content && Array.isArray(result.content)) {
      return result.content
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
    }
    return JSON.stringify(result);
  }

  /**
   * 关闭连接
   */
  async close() {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    this.initialized = false;
  }
}
