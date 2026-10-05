# TUI Agent

基于 **OpenAI SDK + 阿里云百炼（通义千问）** 的简易 Agent，提供命令行对话（TUI）和 Web 工具面板两种使用方式。模型通过 **Function Calling** 自主决策调用本地工具，完成股票行情、音乐搜索、和平精英武器资料查询等任务。

## 功能特性

- **ReAct Agent 循环**：模型推理 → 调用工具 → 结果回填 → 再推理，支持多轮连续工具调用
- **多轮对话上下文**：TUI 和 Web 均保留完整对话历史
- **8 个内置工具**：

  | 工具 | 能力 | 数据来源 |
  | --- | --- | --- |
  | `get_current_time` | 获取当前时间 | 本地系统 |
  | `get_current_weather` | 查询城市天气 | 模拟数据 |
  | `calculator` | 数学计算 | 本地执行 |
  | `get_stock_quote` | A 股实时行情（代码/名称/别名查询） | 腾讯行情 + 东方财富搜索 |
  | `search_music` | 歌曲搜索（服务端分页） | 网易云音乐 |
  | `get_pubgm_weapon` | 和平精英武器详情（含别名/模糊匹配） | 本地资料库（18 把） |
  | `list_pubgm_weapons` | 按分类列出武器 | 本地资料库 |
  | `generate_image` | AI 生图（通义万相） | 阿里云百炼 |

- **两种使用形态，共用同一套 Agent 核心**：
  - TUI：终端交互式问答
  - Web：后台管理布局（侧边导航 + 顶部 Header），包含 AI 智能客服、AI 生图、股票行情、武器图鉴、音乐搜索五个页面
- 后端零 Web 框架，仅用 Node.js 内置模块实现 HTTP API

## 技术栈

| 层 | 技术 |
| --- | --- |
| 大模型 | 阿里云百炼兼容模式（qwen-plus，OpenAI 协议接入） |
| AI 生图 | 通义万相 wanx2.1-t2i-turbo（DashScope 原生异步 API） |
| 后端 | Node.js（ESM）、openai、dotenv，原生 http |
| 前端 | Vue 3（`<script setup>`）、Vite 5、Element Plus、Vue Router 4 |

## 项目结构

```
tui-agent/
├── .env.example            # 环境变量模板
├── package.json
├── downloads/              # AI 生图本地保存目录（.gitignore 忽略）
└── src/
    ├── agent.mjs           # Agent 核心：ReAct 循环（TUI/Web 共用）
    ├── index.mjs           # TUI 入口（readline 交互）
    ├── weapons-data.mjs    # 和平精英武器资料库
    ├── tools/              # 工具模块（按工具拆分）
    │   ├── index.mjs       # 工具注册表 + toOpenAITools/executeTool
    │   ├── time.mjs        # get_current_time
    │   ├── weather.mjs     # get_current_weather
    │   ├── calculator.mjs  # calculator
    │   ├── stock.mjs       # get_stock_quote + queryStockRaw
    │   ├── music.mjs       # search_music + searchMusicRaw
    │   ├── pubgm.mjs       # get_pubgm_weapon / list_pubgm_weapons
    │   └── image.mjs       # generate_image + saveImageRaw（AI 生图）
    └── server/
        └── api.mjs         # HTTP API 服务（端口 3001）

web/                        # Vue 3 前端（独立 package）
├── vite.config.js          # /api 代理到 3001
└── src/
    ├── main.js             # 入口（注册 Element Plus + Vue Router）
    ├── App.vue             # 根组件（router-view + 全局样式）
    ├── api.js              # 接口封装
    ├── router/             # 路由配置
    │   └── index.js
    ├── layout/
    │   └── Layout.vue      # 后台管理布局（侧边导航 + Header）
    └── views/
        ├── ChatView.vue    # AI 智能客服（多会话 + 工具轨迹 + 图片展示）
        ├── ImageView.vue   # AI 生图（提示词 + 尺寸 + 历史记录 + 手动保存）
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

启动后直接输入问题即可，例如「茅台股价多少」「98k 和 AWM 哪个伤害高」。工具调用过程会以日志形式打印。输入 `exit` 或 `quit` 退出。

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

- **AI 智能客服**（`/chat`）：多会话管理（localStorage 持久化）、能力卡片快捷提问、工具调用轨迹折叠展示、生图结果直接渲染
- **AI 生图**（`/image`）：提示词 + 尺寸（1:1 / 16:9 / 9:16）+ 灵感参考，生成后可选「保存到本地」（存入 `downloads/`）或直接「下载」
- **数据查询**：股票行情（`/stock`）、武器图鉴（`/weapon`）、音乐搜索（`/music`）

## HTTP API

服务默认监听 `3001` 端口：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/chat` | Agent 对话，body：`{ "messages": [{ "role": "user", "content": "..." }] }`，返回 `{ ok, reply, steps }` |
| `GET` | `/api/stock?keyword=茅台` | A 股行情 |
| `GET` | `/api/music?keyword=晴天&page=1&pageSize=10` | 音乐搜索（分页） |
| `GET` | `/api/weapons?category=突击步枪` | 武器列表（category 可省略） |
| `GET` | `/api/weapon?name=98k` | 单把武器详情 |
| `POST` | `/api/image` | AI 生图，body：`{ "prompt": "...", "size": "1024*1024" }`（size 可选 `1024*1024` / `1280*720` / `720*1280`），返回 `{ ok, url, prompt, size }` |
| `POST` | `/api/image/save` | 保存图片到本地 `downloads/`，body：`{ "url": "...", "prompt": "..." }`，返回 `{ ok, localUrl, localPath }` |
| `GET` | `/api/image/view?url=...` | 图片展示代理（绕过浏览器跨域，内联输出） |
| `GET` | `/api/image/file?name=xx.png` | 读取本地 `downloads/` 中的图片 |
| `GET` | `/api/image/download?url=...&name=...` | 图片下载代理（附加 Content-Disposition: attachment） |

`POST /api/chat` 响应示例：

```json
{
  "ok": true,
  "reply": "贵州茅台当前股价为 1258.62 元，上涨 1.86%……",
  "steps": [
    {
      "name": "get_stock_quote",
      "args": { "keyword": "茅台" },
      "result": "【贵州茅台(600519)】最新价：1258.62……"
    }
  ]
}
```

## 扩展工具

在 `src/tools/` 下新建一个工具文件（如 `mytool.mjs`），导出一个工具对象，并在 [src/tools/index.mjs](src/tools/index.mjs) 中 import 并加入 `tools` 数组即可，Agent 会根据 `name` 和 `description` 自动识别并在合适的时机调用：

```js
// src/tools/mytool.mjs
const myTool = {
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

然后在 `src/tools/index.mjs` 中：

```js
import myTool from "./mytool.mjs";
export const tools = [/* ...其它工具 */, myTool];
```

参考 `image.mjs` 的实现，复杂工具可拆分为「原始能力」+「工具对象」两部分：
- `generateImageRaw(prompt, options)` 返回 `{ ok, url }` —— 供接口调用
- `saveImageRaw(url, prompt)` 返回 `{ ok, localUrl, localPath }` —— 手动保存
- 工具对象的 `execute` 中包装提示信息并返回代理展示地址 —— 供 Agent 对话渲染

## 说明

- 股票行情来自腾讯/东方财富公开接口，盘中为实时价，非交易时段为最近收盘价；音乐数据来自网易云公开搜索接口，深页排序可能存在波动
- 武器伤害等数值为社区通用参考值，游戏版本更新可能调整，以游戏内为准
- AI 生图使用通义万相 `wanx2.1-t2i-turbo` 模型，生成耗时约 10-20 秒；生成的图片默认经后端代理展示，点击「保存到本地」会写入 `downloads/` 目录
- AI 智能客服的对话历史保存在浏览器 `localStorage`（key: `tui_agent_chat_sessions_v1`），不上传服务器
- `.env` 含 API Key，已在 `.gitignore` 中忽略，请勿提交
