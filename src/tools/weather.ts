/**
 * 工具：查询指定城市实时天气（Open-Meteo 开放接口，无需 API Key）
 * 流程：地理编码拿城市坐标 → 查询当前天气
 */
import type { Tool } from "../types";

/** WMO 天气码 → 中文描述 */
const WEATHER_CODES: Record<number, string> = {
  0: "晴", 1: "大致晴朗", 2: "局部多云", 3: "阴",
  45: "雾", 48: "冻雾",
  51: "毛毛雨", 53: "中等毛毛雨", 55: "强毛毛雨",
  56: "冻毛毛雨", 57: "强冻毛毛雨",
  61: "小雨", 63: "中雨", 65: "大雨",
  66: "冻雨", 67: "强冻雨",
  71: "小雪", 73: "中雪", 75: "大雪", 77: "雪粒",
  80: "小阵雨", 81: "中阵雨", 82: "强阵雨",
  85: "小阵雪", 86: "大阵雪",
  95: "雷阵雨", 96: "雷阵雨伴冰雹", 99: "强雷阵雨伴冰雹",
};

interface GeocodeResult {
  results?: { latitude: number; longitude: number; name: string; country?: string }[];
}

interface WeatherResult {
  current?: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
  };
}

export async function queryWeatherRaw(city?: string) {
  const q = String(city || "").trim();
  if (!q) return { ok: false as const, error: "请提供城市名称" };

  try {
    // 1. 地理编码：城市名 → 经纬度
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=zh&format=json`
    );
    if (!geoRes.ok) return { ok: false as const, error: `城市查询失败（${geoRes.status}）` };
    const geo = (await geoRes.json()) as GeocodeResult;
    const loc = geo.results?.[0];
    if (!loc) return { ok: false as const, error: `未找到城市「${q}」，换个写法试试` };

    // 2. 实时天气
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&timezone=auto`
    );
    if (!weatherRes.ok) return { ok: false as const, error: `天气查询失败（${weatherRes.status}）` };
    const data = (await weatherRes.json()) as WeatherResult;
    const cur = data.current;
    if (!cur) return { ok: false as const, error: "未获取到天气数据" };

    return {
      ok: true as const,
      data: {
        city: loc.name,
        country: loc.country || "",
        weather: WEATHER_CODES[cur.weather_code] || `天气码 ${cur.weather_code}`,
        temperature: cur.temperature_2m,
        feelsLike: cur.apparent_temperature,
        humidity: cur.relative_humidity_2m,
        windSpeed: cur.wind_speed_10m,
      },
    };
  } catch (err) {
    return {
      ok: false as const,
      error: `天气查询失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

const weatherTool: Tool = {
  name: "get_current_weather",
  description: "查询指定城市的实时天气。当你需要知道某个城市现在天气如何时使用。",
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
  execute: async (args) => {
    const result = await queryWeatherRaw(String(args.city || ""));
    if (!result.ok) return result.error;
    const d = result.data;
    return (
      `${d.city}${d.country ? `（${d.country}）` : ""}当前${d.weather}，` +
      `气温 ${d.temperature}°C，体感 ${d.feelsLike}°C，` +
      `湿度 ${d.humidity}%，风速 ${d.windSpeed} km/h`
    );
  },
};

export default weatherTool;
