import { WEAPONS, findWeapon } from "./weapons-data.mjs";

/**
 * 工具注册表
 * Agent 可调用的本地工具
 */

/**
 * 把股票代码规范化为腾讯行情接口需要的带前缀格式（sh/sz/bj + 6位代码）
 * 纯数字代码按规则推断市场：6 开头沪市，0/3 开头深市，4/8 开头北交所
 * 无法识别（如股票名称）时返回 null
 */
function normalizeStockCode(input) {
  const s = String(input || "").trim().toLowerCase();
  if (/^(sh|sz|bj)\d{6}$/.test(s)) return s;
  if (/^\d{6}$/.test(s)) {
    if (s.startsWith("6")) return "sh" + s;
    if (s.startsWith("0") || s.startsWith("3")) return "sz" + s;
    if (s.startsWith("4") || s.startsWith("8")) return "bj" + s;
  }
  return null;
}

/**
 * 通过股票名称/简称搜索代码（东方财富搜索接口）
 * 返回 { symbol, name } 或 null
 */
async function searchStockByName(keyword) {
  const url =
    "https://searchapi.eastmoney.com/api/suggest/get?input=" +
    encodeURIComponent(keyword) +
    "&type=14&token=D43BF722C8E33BDC906FB84D85E326E8&count=5";
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const json = await res.json();
  const list = json?.QuotationCodeTable?.Data;
  if (!Array.isArray(list) || list.length === 0) return null;
  // 优先 A 股结果，避免港股/美股同名干扰
  const item = list.find((x) => x.Classify === "AStock") || list[0];
  if (!item?.Code) return null;

  let prefix = "sz";
  const typeName = item.SecurityTypeName || "";
  if (typeName.includes("沪")) prefix = "sh";
  else if (typeName.includes("深")) prefix = "sz";
  else if (typeName.includes("北")) prefix = "bj";
  else if (item.MktNum === "1" || String(item.QuoteID).startsWith("1.")) prefix = "sh";

  return { symbol: prefix + item.Code, name: item.Name };
}

/**
 * 拉取腾讯实时行情，接口返回 GBK 编码
 */
async function fetchStockQuote(symbol) {
  const res = await fetch("https://qt.gtimg.cn/q=" + symbol, {
    signal: AbortSignal.timeout(8000),
  });
  const text = new TextDecoder("gbk").decode(await res.arrayBuffer());
  const matched = text.match(/="([^"]*)"/);
  if (!matched || !matched[1]) return null;

  const f = matched[1].split("~");
  // 代码无效时名称为空
  if (!f[1] || f[3] === "") return null;

  const rawTime = f[30] || "";
  const dataTime = rawTime
    ? `${rawTime.slice(0, 4)}-${rawTime.slice(4, 6)}-${rawTime.slice(6, 8)} ${rawTime.slice(8, 10)}:${rawTime.slice(10, 12)}:${rawTime.slice(12, 14)}`
    : "";

  return {
    name: f[1],
    code: f[2],
    market: symbol.startsWith("sh") ? "SH" : symbol.startsWith("bj") ? "BJ" : "SZ",
    price: f[3],
    prevClose: f[4],
    open: f[5],
    high: f[33],
    low: f[34],
    change: f[31],
    pct: f[32],
    volumeHands: Number(f[36] || 0), // 手
    amountWan: Number(f[37] || 0), // 万元
    turnoverRate: f[38],
    pe: f[39],
    floatMv: f[44], // 流通市值（亿）
    totalMv: f[45], // 总市值（亿）
    pb: f[46],
    dataTime,
  };
}
// 格式化股票行情
// 输入：股票行情对象
// 输出：格式化后的字符串
// 格式：股票名称（股票代码.市场）
//       最新价：当前价格（涨跌、涨跌幅）
//       今开：开盘价  最高：最高价  最低：最低价  昨收：昨收价
//       成交量：成交量（手）  成交额：成交额（万元）
//       换手率：换手率（%）
//       市盈率：市盈率（%）
//       市净率：市净率（%）
//       总市值：总市值（亿）
//       数据时间：数据时间（非交易时段为最近收盘价）
function formatStockQuote(q) {
  const lines = [
    `${q.name}（${q.code}.${q.market}）`,
    `最新价：${q.price} 元（${q.change}，${q.pct}%）`,
    `今开：${q.open}  最高：${q.high}  最低：${q.low}  昨收：${q.prevClose}`,
    `成交量：${(q.volumeHands / 10000).toFixed(2)} 万手  成交额：${(q.amountWan / 10000).toFixed(2)} 亿元`,
  ];
  const extras = [];
  if (q.turnoverRate) extras.push(`换手率 ${q.turnoverRate}%`);
  if (q.pe) extras.push(`市盈率 ${q.pe}`);
  if (q.pb) extras.push(`市净率 ${q.pb}`);
  if (q.totalMv) extras.push(`总市值 ${q.totalMv} 亿`);
  if (extras.length) lines.push(extras.join("  "));
  if (q.dataTime) lines.push(`数据时间：${q.dataTime}（非交易时段为最近收盘价）`);
  return lines.join("\n");
}
// 新增查询日期时间的工具
// 输入：无
// 输出：当前时间（中文格式）
/**
 * 股票查询（结构化结果，供 TUI 和 HTTP API 复用）
 * 返回 { ok: true, data: quote } 或 { ok: false, error }
 */
export async function queryStockRaw(keywordRaw) {
  const keyword = String(keywordRaw || "").trim();
  if (!keyword) return { ok: false, error: "请提供股票代码或名称" };

  let symbol = normalizeStockCode(keyword);
  // 代码无法直接识别时，按名称搜索
  if (!symbol) {
    const found = await searchStockByName(keyword);
    if (!found) return { ok: false, error: `未找到与「${keyword}」相关的 A 股，请确认代码或名称` };
    symbol = found.symbol;
  }

  try {
    const quote = await fetchStockQuote(symbol);
    if (!quote) return { ok: false, error: `未找到股票 ${symbol}，请检查代码是否正确` };
    return { ok: true, data: quote };
  } catch (err) {
    return { ok: false, error: `查询股票行情失败：${err.message}` };
  }
}

/**
 * 音乐搜索（结构化结果，供 TUI 和 HTTP API 复用）
 * options.page / options.pageSize 控制分页，默认第 1 页、每页 10 条
 * 返回 { ok: true, total, page, pageSize, songs } 或 { ok: false, error }
 */
export async function searchMusicRaw(keywordRaw, options = {}) {
  const keyword = String(keywordRaw || "").trim();
  if (!keyword) return { ok: false, error: "请提供搜索关键词" };

  const page = Math.max(1, Number(options.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(options.pageSize) || 10));
  const offset = (page - 1) * pageSize;

  try {
    const url =
      "https://music.163.com/api/search/get/web?csrf_token=&s=" +
      encodeURIComponent(keyword) +
      `&type=1&offset=${offset}&total=true&limit=${pageSize}`;
    const res = await fetch(url, {
      headers: { Referer: "https://music.163.com/" },
      signal: AbortSignal.timeout(10000),
    });
    const json = await res.json();
    const list = json?.result?.songs;
    if (!Array.isArray(list) || list.length === 0) {
      return { ok: true, total: json?.result?.songCount || 0, page, pageSize, songs: [] };
    }
    const songs = list.map((s) => ({
      id: s.id,
      name: s.name,
      artists: s.artists?.map((a) => a.name).join("/") || "未知歌手",
      album: s.album?.name || "未知专辑",
      duration: s.duration || 0,
      url: `https://music.163.com/song?id=${s.id}`,
    }));
    return {
      ok: true,
      total: json?.result?.songCount || songs.length,
      page,
      pageSize,
      songs,
    };
  } catch (err) {
    return { ok: false, error: `搜索音乐失败：${err.message}` };
  }
}

export const tools = [
  {
    name: "get_current_time",
    description: "获取当前时间。当你需要知道现在几点、今天是几号时使用。",
    parameters: { type: "object", properties: {} },
    execute: () => {
      return new Date().toLocaleString("zh-CN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
    },
  },
  // 新增查询天气的工具
  // 输入：city 城市名称
  // 输出：天气描述（如晴、多云、阴、小雨、雷阵雨）
  {
    name: "get_current_weather",
    description: "查询指定城市的天气。当你需要知道某个城市今天天气如何时使用。",
    parameters: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "城市名称，如北京、上海、杭州",
        },
      },
      required: ["city"],
    },
    execute: (args) => {
      const city = String(args.city || "");
      const weathers = ["晴", "多云", "阴", "小雨", "雷阵雨"];
      const temp = Math.floor(Math.random() * 15) + 15;
      const weather = weathers[Math.floor(Math.random() * weathers.length)];
      return `${city}今天${weather}，气温 ${temp}°C`;
    },
  },
  // 新增数学计算工具
  // 输入：expression 数学表达式
  // 输出：计算结果
  {
    name: "calculator",
    description: "执行数学计算。当你需要计算数值、做加减乘除时使用。",
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "数学表达式，如 1+2*3、100/4、Math.sqrt(16)",
        },
      },
      required: ["expression"],
    },
    execute: (args) => {
      try {
        const expr = String(args.expression || "");
        const result = new Function("return " + expr)();
        return String(result);
      } catch {
        return "计算错误：请检查表达式格式";
      }
    },
  },
  {
    name: "get_stock_quote",
    description:
      "查询 A 股实时行情（最新价、涨跌幅、成交量、市值等）。输入股票代码（如 600519、000001、sh600519）或股票名称/简称（如 贵州茅台、茅台、平安银行）均可，不需要带市场前缀。",
    parameters: {
      type: "object",
      properties: {
        keyword: {
          type: "string",
          description: "6 位股票代码或股票名称/简称",
        },
      },
      required: ["keyword"],
    },
    execute: async (args) => {
      const result = await queryStockRaw(args.keyword);
      if (!result.ok) return result.error;
      return formatStockQuote(result.data);
    },
  },
  {
    name: "get_pubgm_weapon",
    description:
      "查询和平精英（PUBG Mobile）单把武器的详细资料：武器类型、使用弹药、单发伤害、射速、弹匣容量、开火模式、获取方式和使用特点。支持正式名称和常见别名，如 M416（可输入 M4）、Kar98K（可输入 98k）、Groza（可输入 狗杂）、Vector（可输入 短剑）、M249（可输入 大菠萝）、DP-28（可输入 大盘鸡）等。",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "武器名称或别名，如 M416、M4、98k、狗杂、短剑、大菠萝",
        },
      },
      required: ["name"],
    },
    execute: (args) => {
      const weapon = findWeapon(args.name);
      if (!weapon) {
        const names = WEAPONS.map((w) => w.name).join("、");
        return `未找到武器「${args.name}」。当前武器库收录：${names}。可用 list_pubgm_weapons 工具查看分类列表。`;
      }
      return [
        `${weapon.name}（${weapon.category}）`,
        `弹药：${weapon.ammo}`,
        `单发基础伤害：${weapon.damage}`,
        `射速：${weapon.rpm === "-" ? "栓动/半自动（无连发射速）" : weapon.rpm + " 发/分钟"}`,
        `弹匣容量：${weapon.mag}`,
        `开火模式：${weapon.modes}`,
        `获取方式：${weapon.source}`,
        `特点：${weapon.features}`,
        "（数值为社区通用参考值，游戏版本更新可能调整，以游戏内为准）",
      ].join("\n");
    },
  },
  //新增查询音乐的工具
  //使用网易云音乐API
  // 搜索音乐
  // 输入：search_music 搜索关键词
  // 输出：搜索结果
  {
    name: "search_music",
    description:
      "搜索歌曲信息（歌名、歌手、专辑、在线播放链接）。支持按歌名或歌手名搜索，如：晴天、周杰伦、七里香。",
    parameters: {
      type: "object",
      properties: {
        keyword: {
          type: "string",
          description: "歌名、歌手名或组合关键词",
        },
      },
      required: ["keyword"],
    },
    execute: async (args) => {
      const result = await searchMusicRaw(args.keyword);
      if (!result.ok) return result.error;
      if (result.songs.length === 0) {
        return `未找到与「${String(args.keyword || "").trim()}」相关的歌曲`;
      }

      const lines = [`找到 ${result.total} 首相关歌曲（展示前 ${result.songs.length} 首）：`];
      result.songs.forEach((s, i) => {
        lines.push(
          `${i + 1}. 《${s.name}》 - ${s.artists}\n` +
            `   专辑：${s.album}\n` +
            `   播放链接：${s.url}`
        );
      });
      return lines.join("\n\n");
    },
  },
  {
    name: "list_pubgm_weapons",
    description:
      "列出武器库中收录的和平精英武器。不传参数时按分类列出全部武器；也可指定分类筛选，分类包括：突击步枪、冲锋枪、狙击枪、精确射手步枪、轻机枪。",
    parameters: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "武器分类（可选）：突击步枪 / 冲锋枪 / 狙击枪 / 精确射手步枪 / 轻机枪",
        },
      },
      required: [],
    },
    execute: (args) => {
      const category = String(args.category || "").trim();
      const groups = {};
      for (const w of WEAPONS) {
        if (category && !w.category.includes(category)) continue;
        (groups[w.category] ||= []).push(w.name);
      }
      const keys = Object.keys(groups);
      if (keys.length === 0) {
        return `没有分类为「${category}」的武器。可用分类：突击步枪、冲锋枪、狙击枪、精确射手步枪、轻机枪。`;
      }
      const lines = keys.map((k) => `【${k}】${groups[k].join("、")}`);
      lines.push(`共收录 ${keys.reduce((n, k) => n + groups[k].length, 0)} 把武器，可用 get_pubgm_weapon 查询详情。`);
      return lines.join("\n");
    },
  },
];

/**
 * 将工具转换为 OpenAI function 格式
 */
export function toOpenAITools() {
  return tools.map((t) => ({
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
  const tool = tools.find((t) => t.name === name);
  if (!tool) return `未找到工具: ${name}`;
  return String(await tool.execute(args));
}
