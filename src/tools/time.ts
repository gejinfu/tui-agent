/**
 * 工具：获取当前时间
 */
import type { Tool } from "../types";

const timeTool: Tool = {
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
};

export default timeTool;
