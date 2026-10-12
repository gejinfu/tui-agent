/**
 * 股票工具：代码规范化、名称搜索、行情拉取、格式化输出
 */
import type { Tool, Result } from "../types";

/** 腾讯行情数据结构 */
export interface StockQuote {
  name: string;
  code: string;
  market: string;
  price: string;
  prevClose: string;
  open: string;
  high: string;
  low: string;
  change: string;
  pct: string;
  volumeHands: number;
  amountWan: number;
  turnoverRate: string;
  pe: string;
  floatMv: string;
  totalMv: string;
  pb: string;
  dataTime: string;
}

/** 东方财富搜索结果项 */
interface EastMoneyItem {
  Code?: string;
  Name?: string;
  Classify?: string;
  SecurityTypeName?: string;
  MktNum?: string;
  QuoteID?: string | number;
}

/**
 * 把股票代码规范化为腾讯行情接口需要的带前缀格式（sh/sz/bj + 6位代码）
 * 纯数字代码按规则推断市场：6 开头沪市，0/3 开头深市，4/8 开头北交所
 * 无法识别（如股票名称）时返回 null
 */
function normalizeStockCode(input: unknown): string | null {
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
 */
async function searchStockByName(
  keyword: string
): Promise<{ symbol: string; name: string } | null> {
  const url =
    "https://searchapi.eastmoney.com/api/suggest/get?input=" +
    encodeURIComponent(keyword) +
    "&type=14&token=D43BF722C8E33BDC906FB84D85E326E8&count=5";
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const json = (await res.json()) as {
    QuotationCodeTable?: { Data?: EastMoneyItem[] };
  };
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
  else if (item.MktNum === "1" || String(item.QuoteID).startsWith("1."))
    prefix = "sh";

  return { symbol: prefix + item.Code, name: item.Name || "" };
}

/**
 * 拉取腾讯实时行情，接口返回 GBK 编码
 */
async function fetchStockQuote(symbol: string): Promise<StockQuote | null> {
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
    volumeHands: Number(f[36] || 0),
    amountWan: Number(f[37] || 0),
    turnoverRate: f[38],
    pe: f[39],
    floatMv: f[44],
    totalMv: f[45],
    pb: f[46],
    dataTime,
  };
}

/**
 * 格式化股票行情为多行文本
 */
function formatStockQuote(q: StockQuote): string {
  const lines = [
    `${q.name}（${q.code}.${q.market}）`,
    `最新价：${q.price} 元（${q.change}，${q.pct}%）`,
    `今开：${q.open}  最高：${q.high}  最低：${q.low}  昨收：${q.prevClose}`,
    `成交量：${(q.volumeHands / 10000).toFixed(2)} 万手  成交额：${(q.amountWan / 10000).toFixed(2)} 亿元`,
  ];
  const extras: string[] = [];
  if (q.turnoverRate) extras.push(`换手率 ${q.turnoverRate}%`);
  if (q.pe) extras.push(`市盈率 ${q.pe}`);
  if (q.pb) extras.push(`市净率 ${q.pb}`);
  if (q.totalMv) extras.push(`总市值 ${q.totalMv} 亿`);
  if (extras.length) lines.push(extras.join("  "));
  if (q.dataTime) lines.push(`数据时间：${q.dataTime}（非交易时段为最近收盘价）`);
  return lines.join("\n");
}

/**
 * 股票查询（结构化结果，供 TUI 和 HTTP API 复用）
 */
export async function queryStockRaw(
  keywordRaw: unknown
): Promise<Result<{ data: StockQuote }>> {
  const keyword = String(keywordRaw || "").trim();
  if (!keyword) return { ok: false, error: "请提供股票代码或名称" };

  let symbol = normalizeStockCode(keyword);
  if (!symbol) {
    const found = await searchStockByName(keyword);
    if (!found)
      return {
        ok: false,
        error: `未找到与「${keyword}」相关的 A 股，请确认代码或名称`,
      };
    symbol = found.symbol;
  }

  try {
    const quote = await fetchStockQuote(symbol);
    if (!quote)
      return { ok: false, error: `未找到股票 ${symbol}，请检查代码是否正确` };
    return { ok: true, data: quote };
  } catch (err) {
    return {
      ok: false,
      error: `查询股票行情失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

const stockTool: Tool = {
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
};

export default stockTool;
