/**
 * 音乐工具：网易云音乐搜索
 */
import type { Tool, Result } from "../types";

/** 歌曲信息 */
export interface Song {
  id: number;
  name: string;
  artists: string;
  album: string;
  duration: number;
  url: string;
}

export interface MusicSearchOptions {
  page?: number | string;
  pageSize?: number | string;
}

interface NeteaseSongItem {
  id: number;
  name: string;
  artists?: { name: string }[];
  album?: { name: string };
  duration?: number;
}

/**
 * 音乐搜索（结构化结果，供 TUI 和 HTTP API 复用）
 * options.page / options.pageSize 控制分页，默认第 1 页、每页 10 条
 */
export async function searchMusicRaw(
  keywordRaw: unknown,
  options: MusicSearchOptions = {}
): Promise<
  Result<{ total: number; page: number; pageSize: number; songs: Song[] }>
> {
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
    const json = (await res.json()) as {
      result?: { songs?: NeteaseSongItem[]; songCount?: number };
    };
    const list = json?.result?.songs;
    if (!Array.isArray(list) || list.length === 0) {
      return {
        ok: true,
        total: json?.result?.songCount || 0,
        page,
        pageSize,
        songs: [],
      };
    }
    const songs: Song[] = list.map((s) => ({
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
    return {
      ok: false,
      error: `搜索音乐失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

const musicTool: Tool = {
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

    const lines = [
      `找到 ${result.total} 首相关歌曲（展示前 ${result.songs.length} 首）：`,
    ];
    result.songs.forEach((s, i) => {
      lines.push(
        `${i + 1}. 《${s.name}》 - ${s.artists}\n` +
          `   专辑：${s.album}\n` +
          `   播放链接：${s.url}`
      );
    });
    return lines.join("\n\n");
  },
};

export default musicTool;
