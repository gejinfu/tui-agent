// 统一的接口请求封装
// 开发环境通过 Vite 代理转发到 Node API 服务
// 生产环境通过环境变量 VITE_API_BASE_URL 指向后端服务
const API_BASE: string = import.meta.env.VITE_API_BASE_URL || ''

/** 后端统一响应结构 */
interface ApiResponse<T = unknown> {
  ok: boolean
  error?: string
  [key: string]: unknown
}

type QueryParams = Record<string, string | number | undefined | null>

async function get<T = unknown>(path: string, params?: QueryParams): Promise<T> {
  const qs = new URLSearchParams(
    Object.entries(params || {})
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)])
  ).toString()
  const res = await fetch(`${API_BASE}/api${path}${qs ? `?${qs}` : ''}`)
  const json = (await res.json()) as ApiResponse<T>
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || `请求失败（${res.status}）`)
  }
  return json as unknown as T
}

async function post<T = unknown>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = (await res.json()) as ApiResponse<T>
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || `请求失败（${res.status}）`)
  }
  return json as unknown as T
}

export const stockApi = {
  query: (keyword: string) => get('/stock', { keyword }),
}

export const musicApi = {
  search: (keyword: string, page = 1, pageSize = 10) =>
    get('/music', { keyword, page, pageSize }),
}

export const weaponApi = {
  list: (category?: string) => get('/weapons', { category }),
  detail: (name: string) => get('/weapon', { name }),
}

/** 对话消息 */
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

// Agent 对话：发送历史消息，返回模型回复和工具调用轨迹
export const chatApi = {
  send: (messages: ChatMessage[]) => post('/chat', { messages }),
}

/** 流式对话事件回调 */
export interface StreamHandlers {
  onToken?: (token: string) => void
  onStep?: (step: { name: string; args: Record<string, unknown>; result: string }) => void
  onDone?: (reply: string, steps: unknown[]) => void
  onError?: (error: string) => void
}

// Agent 流式对话：SSE 逐 token 推送（EventSource 不支持 POST，用 fetch reader 手动解析）
export async function chatSendStream(messages: ChatMessage[], handlers: StreamHandlers): Promise<void> {
  const res = await fetch(`${API_BASE}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
  })
  if (!res.ok || !res.body) {
    throw new Error(`请求失败（${res.status}）`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    // SSE 事件以空行分隔
    const events = buffer.split('\n\n')
    buffer = events.pop() || ''
    for (const evt of events) {
      const line = evt.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      try {
        const data = JSON.parse(line.slice(6))
        if (data.type === 'token') handlers.onToken?.(data.content)
        else if (data.type === 'step') handlers.onStep?.(data.step)
        else if (data.type === 'done') handlers.onDone?.(data.reply, data.steps || [])
        else if (data.type === 'error') handlers.onError?.(data.error || '未知错误')
      } catch {
        // 忽略不完整的事件片段
      }
    }
  }
}

// AI 生图：提交画面描述，返回图片地址
export const imageApi = {
  generate: (prompt: string, size = '1024*1024') => post('/image', { prompt, size }),
  // 手动保存到本地 downloads/
  save: (url: string, prompt: string) => post('/image/save', { url, prompt }),
  // 提示词优化：口语描述扩写成专业绘画 prompt
  optimize: (prompt: string) => post('/image/optimize', { prompt }),
}
