/**
 * 和平精英武器工具：单把查询 + 分类列表
 */
import { WEAPONS, findWeapon } from "../weapons-data";
import type { Tool } from "../types";

export const getPubgmWeaponTool: Tool = {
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
};

export const listPubgmWeaponsTool: Tool = {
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
    const groups: Record<string, string[]> = {};
    for (const w of WEAPONS) {
      if (category && !w.category.includes(category)) continue;
      (groups[w.category] ||= []).push(w.name);
    }
    const keys = Object.keys(groups);
    if (keys.length === 0) {
      return `没有分类为「${category}」的武器。可用分类：突击步枪、冲锋枪、狙击枪、精确射手步枪、轻机枪。`;
    }
    const lines = keys.map((k) => `【${k}】${groups[k].join("、")}`);
    lines.push(
      `共收录 ${keys.reduce((n, k) => n + groups[k].length, 0)} 把武器，可用 get_pubgm_weapon 查询详情。`
    );
    return lines.join("\n");
  },
};
