// 统一的接口请求封装：开发环境通过 Vite 代理转发到 Node API 服务
async function get(path, params) {
  const qs = new URLSearchParams(
    Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString()
  const res = await fetch(`/api${path}${qs ? `?${qs}` : ''}`)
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
