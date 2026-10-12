/**
 * 工具：网页搜索（抓取 Bing 搜索结果页，无需 API Key）
 * 返回前几条结果的标题、链接和摘要，供模型整理答案
 */
import type { Tool } from "../types";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** 去掉 HTML 标签和多余空白 */
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export async function searchWebRaw(keyword?: string, count = 5) {
  const q = String(keyword || "").trim();
  if (!q) return { ok: false as const, error: "请提供搜索关键词" };

  try {
    const url = `https://www.bing.com/search?q=${encodeURIComponent(q)}&count=${Math.min(count, 10)}`;
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (!res.ok) {
      return { ok: false as const, error: `搜索请求失败（${res.status}）` };
    }
    const html = await res.text();

    // Bing 结果项：<li class="b_algo"> ... <h2><a href="...">标题</a></h2> ... <p>摘要</p>
    const items: { title: string; url: string; snippet: string }[] = [];
    const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) || [];
    for (const block of blocks.slice(0, count)) {
      const linkMatch = block.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
      if (!linkMatch) continue;
      const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      items.push({
        title: stripHtml(linkMatch[2]),
        url: linkMatch[1],
        snippet: snippetMatch ? stripHtml(snippetMatch[1]) : "",
      });
    }

    if (!items.length) {
      return { ok: false as const, error: "没有搜到相关结果，换个关键词试试" };
    }
    return { ok: true as const, total: items.length, data: items };
  } catch (err) {
    return {
      ok: false as const,
      error: `搜索失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

const searchTool: Tool = {
  name: "web_search",
  description:
    "联网搜索网页。当用户询问实时资讯、新闻、你不确定的事实，或明确要求上网搜索时使用。",
  parameters: {
    type: "object",
    properties: {
      keyword: {
        type: "string",
        description: "搜索关键词，尽量精炼",
      },
      count: {
        type: "number",
        description: "返回结果条数，默认 5，最多 10",
      },
    },
    required: ["keyword"],
  },
  execute: async (args) => {
    const result = await searchWebRaw(
      String(args.keyword || ""),
      Number(args.count) || 5
    );
    if (!result.ok) return result.error;
    return result.data
      .map(
        (item, i) =>
          `${i + 1}. ${item.title}\n链接：${item.url}\n摘要：${item.snippet}`
      )
      .join("\n\n");
  },
};

export default searchTool;
