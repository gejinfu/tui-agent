/**
 * 工具：查询指定城市天气（本地模拟数据）
 */
const weatherTool = {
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
};

export default weatherTool;
