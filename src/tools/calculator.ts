/**
 * 工具：数学表达式计算
 */
import type { Tool } from "../types";

const calculatorTool: Tool = {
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
};

export default calculatorTool;
