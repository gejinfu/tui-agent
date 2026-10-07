// 统一的接口请求封装
// 开发环境通过 Vite 代理转发到 Node API 服务
// 生产环境通过环境变量 VITE_API_BASE_URL 指向后端服务
const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

async function get(path, params) {
  const qs = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString()
  const res = await fetch(`${API_BASE}/api${path}${qs ? `?${qs}` : ''}`)
  const json = await res.json()
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || `请求失败（${res.status}）`)
  }
  return json
}

export const stockApi = {
  query: (keyword) => get('/stock', { keyword }),
}

export const musicApi = {
  search: (keyword, page = 1, pageSize = 10) =>
    get('/music', { keyword, page, pageSize }),
}

export const weaponApi = {
  list: (category) => get('/weapons', { category }),
  detail: (name) => get('/weapon', { name }),
}

// Agent 对话：发送历史消息，返回模型回复和工具调用轨迹
export const chatApi = {
  send: (messages) =>
    fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    }).then(async (res) => {
      const json = await res.json()
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `请求失败（${res.status}）`)
      }
      return json
    }),
}

// AI 生图：提交画面描述，返回图片地址
export const imageApi = {
  generate: (prompt, size = '1024*1024') =>
    fetch(`${API_BASE}/api/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, size }),
    }).then(async (res) => {
      const json = await res.json()
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `请求失败（${res.status}）`)
      }
      return json
    }),
  // 手动保存到本地 downloads/
  save: (url, prompt) =>
    fetch(`${API_BASE}/api/image/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, prompt }),
    }).then(async (res) => {
      const json = await res.json()
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `请求失败（${res.status}）`)
      }
      return json
    }),
}
