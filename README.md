# TUI Agent

基于 **OpenAI SDK + 阿里云百炼（通义千问）** 的简易 Agent，提供命令行对话（TUI）和 Web 工具面板两种使用方式。模型通过 **Function Calling** 自主决策调用本地工具，完成股票行情、音乐搜索、和平精英武器资料、实时天气、网页搜索、AI 生图等任务。

## 功能特性

- **ReAct Agent 循环**：模型推理 → 调用工具 → 结果回填 → 再推理，支持多轮连续工具调用（上限 5 轮）
- **流式输出（SSE）**：Web 端逐字渲染 AI 回复，工具调用过程实时展示（`token` / `step` / `done` / `error` 四种事件）
- **多轮对话上下文**：TUI 和 Web 均保留完整对话历史
- **Skill 提示词注入**：除工具外，支持通过 system prompt 注入纯对话引导能力（如「点外卖助手」），见 `src/skills/`
- **10 个内置工具**：

  | 工具 | 能力 | 数据来源 |
  | --- | --- | --- |
  | `get_current_time` | 获取当前时间 | 本地系统 |
  | `get_current_weather` | 查询城市实时天气 | Open-Meteo（免 Key） |
  | `calculator` | 数学计算 | 本地执行 |
  | `get_stock_quote` | A 股实时行情（代码/名称/别名查询） | 腾讯行情 + 东方财富搜索 |
  | `search_music` | 歌曲搜索（服务端分页） | 网易云音乐 |
  | `get_pubgm_weapon` | 和平精英武器详情（含别名/模糊匹配） | 本地资料库（18 把） |
  | `list_pubgm_weapons` | 按分类列出武器 | 本地资料库 |
  | `generate_image` | AI 生图（生成后自动落盘本地） | 通义万相（阿里云百炼） |
  | `get_github_commits` | 查询仓库最近提交 | GitHub REST API |
  | `web_search` | 网页搜索 | Bing（免 Key 抓取） |

- **MCP 扩展（实验性）**：`src/tools/mcp/` 实现了 stdio MCP 客户端，可从 `MCP_SERVERS` 环境变量加载外部 MCP Server 工具。**当前尚未接入 Agent 主流程**，仅提供加载/调用能力
- **两种使用形态，共用同一套 Agent 核心**：
  - TUI：终端交互式问答（非流式）
  - Web：品牌视觉体系 + 全站响应式（桌面侧边栏 / 平板图标栏 / 手机抽屉），包含 AI 智能客服、AI 生图、股票行情、武器图鉴、音乐搜索五个页面
- 后端零 Web 框架，仅用 Node.js 内置模块实现 HTTP API

## 技术栈

| 层 | 技术 |
| --- | --- |
| 大模型 | 阿里云百炼兼容模式（qwen-plus，OpenAI 协议接入，`stream: true`） |
| AI 生图 | 通义万相 wanx2.1-t2i-turbo（DashScope 原生异步 API） |
| 天气/搜索 | Open-Meteo、Bing（均免 API Key） |
| 后端 | Node.js + TypeScript（tsx 运行）、openai、dotenv，原生 http |
| 前端 | Vue 3（`<script setup>`）、Vite 5、TypeScript、Element Plus、Vue Router 4、markdown-it |

## 项目结构

```
tui-agent/
├── .env.example            # 环境变量模板
├── package.json
├── tsconfig.json
├── vercel.json
├── downloads/              # AI 生图本地保存目录（.gitignore 忽略）
└── src/
    ├── agent.ts            # Agent 核心：ReAct 流式循环（TUI/Web 共用）+ 生图提示词优化
    ├── index.ts            # TUI 入口（readline 交互）
    ├── types.ts            # 共享类型（Tool / ChatMessage / AgentStep / Result）
    ├── weapons-data.ts     # 和平精英武器资料库
    ├── skills/             # Skill 提示词（注入 system prompt，非工具）
    │   └── takeaway.ts     # 点外卖引导 Skill
    ├── tools/              # 工具模块（按工具拆分）
    │   ├── index.ts        # 工具注册表 + toOpenAITools/executeTool
    │   ├── time.ts         # get_current_time
    │   ├── weather.ts      # get_current_weather（Open-Meteo 真实天气）
    │   ├── calculator.ts   # calculator
    │   ├── stock.ts        # get_stock_quote + queryStockRaw
    │   ├── music.ts        # search_music + searchMusicRaw
    │   ├── pubgm.ts        # get_pubgm_weapon / list_pubgm_weapons
    │   ├── image.ts        # generate_image + generateImageRaw/saveImageRaw（自动落盘）
    │   ├── github.ts       # get_github_commits + queryGitHubCommitsRaw
    │   ├── search.ts       # web_search（Bing 抓取）
    │   └── mcp/            # MCP 客户端（实验性，未接入主流程）
    │       ├── client.ts   # stdio JSON-RPC MCP Client
    │       └── index.ts    # MCP_SERVERS 解析 + loadMCPTools/closeAllMCP
    └── server/
        └── api.ts          # HTTP API 服务（端口 3001，含 SSE 流式端点）

web/                        # Vue 3 前端（独立 package）
├── vite.config.js          # /api 代理到 3001
└── src/
    ├── main.ts             # 入口（注册 Element Plus + Vue Router）
    ├── App.vue             # 根组件（router-view + 品牌设计变量 + 全局样式）
    ├── api.ts              # 接口封装（含 SSE 流式解析）
    ├── router/             # 路由配置
    │   └── index.ts
    ├── layout/
    │   └── Layout.vue      # 后台管理布局（深色侧边栏 + Header，响应式抽屉）
    └── views/
        ├── ChatView.vue    # AI 智能客服（流式渲染 + Markdown + 多会话 + 工具轨迹）
        ├── ImageView.vue   # AI 生图（提示词优化 + 尺寸 + 历史记录 + 自动保存）
        ├── StockView.vue   # 股票行情
        ├── WeaponView.vue  # 武器图鉴
        └── MusicView.vue   # 音乐搜索（分页）
```

## 环境准备

- Node.js 18+（建议 20/22）
- 百炼 API Key：前往 [阿里云百炼控制台](https://bailian.console.aliyun.com/) 申请

在项目根目录创建 `.env`（可复制 `.env.example`）：

```bash
# 百炼（阿里云）API Key
DASHSCOPE_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx

# 百炼 OpenAI 兼容模式地址
BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1

# 使用的模型，如 qwen-plus / qwen-turbo / qwen-max
MODEL=qwen-plus

# （可选）HTTP API 端口，默认 3001
# API_PORT=3001

# （可选，实验性）MCP Server 配置，格式：name1:command1 arg1;name2:command2
# MCP_SERVERS=github:npx -y @modelcontextprotocol/server-github
```

安装后端依赖：

```bash
npm install
```

## 使用方式

### 1. 命令行 TUI

```bash
npm start
```

启动后直接输入问题即可，例如「茅台股价多少」「98k 和 AWM 哪个伤害高」「杭州今天天气」「最近有什么 AI 新闻」。工具调用过程会以日志形式打印。输入 `exit` 或 `quit` 退出。

### 2. Web 工具面板

需要启动两个服务（各开一个终端）：

```bash
# 终端 1：后端 API 服务（http://localhost:3001）
npm run server

# 终端 2：前端开发服务器（http://localhost:5173）
cd web
npm install
npm run dev
```

打开 http://localhost:5173 ，默认进入「AI 智能客服」页。左侧导航可切换：

- **AI 智能客服**（`/chat`）：SSE 流式逐字渲染、Markdown 展示（代码块/表格/图片）、多会话管理（localStorage 持久化）、能力卡片快捷提问、工具调用轨迹（中文工具名 + 友好参数，默认收起）
- **AI 生图**（`/image`）：提示词 + 「✨ 优化描述」（AI 扩写专业 prompt）+ 尺寸（1:1 / 16:9 / 9:16）+ 灵感参考，生成后**自动保存到本地** `downloads/`，也可直接「下载」
- **数据查询**：股票行情（`/stock`）、武器图鉴（`/weapon`）、音乐搜索（`/music`）
- **响应式**：≥900px 完整侧边栏，640–900px 收起为图标栏，<640px 抽屉菜单

### 3. 类型检查

```bash
npm run typecheck
```

## HTTP API

服务默认监听 `3001` 端口：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/chat` | Agent 对话（非流式），body：`{ "messages": [{ "role": "user", "content": "..." }] }`，返回 `{ ok, reply, steps }` |
| `POST` | `/api/chat/stream` | Agent 对话（SSE 流式），body 同上。事件：`token`（文本增量）、`step`（工具调用完成）、`done`（最终完整回复）、`error` |
| `GET` | `/api/stock?keyword=茅台` | A 股行情 |
| `GET` | `/api/music?keyword=晴天&page=1&pageSize=10` | 音乐搜索（分页） |
| `GET` | `/api/weapons?category=突击步枪` | 武器列表（category 可省略） |
| `GET` | `/api/weapon?name=98k` | 单把武器详情 |
| `POST` | `/api/image` | AI 生图，body：`{ "prompt": "...", "size": "1024*1024" }`（size 可选 `1024*1024` / `1280*720` / `720*1280`），返回 `{ ok, url, localUrl, localPath, prompt, size }`（已自动落盘） |
| `POST` | `/api/image/optimize` | 生图提示词 AI 优化，body：`{ "prompt": "..." }`，返回 `{ ok, optimized }` |
| `POST` | `/api/image/save` | 手动保存图片到本地 `downloads/`，body：`{ "url": "...", "prompt": "..." }` |
| `GET` | `/api/image/view?url=...` | 图片展示代理（绕过浏览器跨域，内联输出） |
| `GET` | `/api/image/file?name=xx.png` | 读取本地 `downloads/` 中的图片 |
| `GET` | `/api/image/download?url=...&name=...` | 图片下载代理（附加 Content-Disposition: attachment） |

`POST /api/chat/stream` 事件示例：

```
data: {"type":"token","content":"贵州茅台"}
data: {"type":"step","name":"get_stock_quote","args":{"keyword":"茅台"},"result":"..."}
data: {"type":"done","reply":"贵州茅台当前股价为……","steps":[...]}
```

## 扩展能力

### 新增工具

在 `src/tools/` 下新建一个工具文件（如 `mytool.ts`），导出一个工具对象，并在 [src/tools/index.ts](src/tools/index.ts) 中 import 并加入 `tools` 数组即可，Agent 会根据 `name` 和 `description` 自动识别并在合适的时机调用：

```ts
// src/tools/mytool.ts
import type { Tool } from "../types";

const myTool: Tool = {
  name: "my_tool",
  description: "告诉模型这个工具什么时候该用",
  parameters: { /* JSON Schema 描述入参 */ },
  async execute(args) {
    // 执行逻辑，返回字符串结果
    return "结果";
  },
};

export default myTool;
```

然后在 `src/tools/index.ts` 中：

```ts
import myTool from "./mytool";
export const tools = [/* ...其它工具 */, myTool];
```

参考 `image.ts` 的实现，复杂工具可拆分为「原始能力」+「工具对象」两部分：

- `generateImageRaw(prompt, options)` 返回 `{ ok, url, localUrl, localPath }` —— 生成并自动落盘，供接口调用
- `saveImageRaw(url, prompt)` 返回 `{ ok, localUrl, localPath }` —— 手动保存
- 工具对象的 `execute` 中包装提示信息并返回本地展示地址 —— 供 Agent 对话渲染

### 新增 Skill（纯提示词能力）

在 `src/skills/` 下定义提示词字符串，并在 `getSkillPrompts()` 中返回，Agent 会将其拼入 system prompt。适合不需要调用工具、只需对话引导的场景（参考 `takeaway.ts` 的点外卖引导）。

### 接入 MCP Server（实验性）

`src/tools/mcp/` 已实现 stdio JSON-RPC MCP 客户端和 `MCP_SERVERS` 环境变量解析。当前 `loadMCPTools()` 尚未被 Agent 主流程调用，如需启用，需在 `agent.ts` 启动时加载 MCP 工具并合并进工具注册表。

## 说明

- 股票行情来自腾讯/东方财富公开接口，盘中为实时价，非交易时段为最近收盘价；音乐数据来自网易云公开搜索接口，深页排序可能存在波动
- 天气来自 Open-Meteo 免费接口（城市名先经地理编码转经纬度）；网页搜索抓取 Bing 结果页，页面结构变化可能导致失效
- 武器伤害等数值为社区通用参考值，游戏版本更新可能调整，以游戏内为准
- AI 生图使用通义万相 `wanx2.1-t2i-turbo` 模型，生成耗时约 10-20 秒；生成成功后自动保存到 `downloads/`（万相 OSS 链接 24h 过期，本地地址永不失效）
- AI 智能客服的对话历史保存在浏览器 `localStorage`（key: `tui_agent_chat_sessions_v1`），不上传服务器
- `.env` 含 API Key，已在 `.gitignore` 中忽略，请勿提交
