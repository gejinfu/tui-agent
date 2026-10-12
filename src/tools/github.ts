/**
 * GitHub 工具：查询仓库最近提交记录
 * 使用 GitHub REST API 获取提交列表
 */
import type { Tool, Result } from "../types";

/** 提交信息 */
export interface CommitInfo {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

interface GitHubCommitItem {
  sha?: string;
  commit?: {
    message?: string;
    author?: { name?: string; date?: string };
  };
  html_url?: string;
}

/**
 * 查询 GitHub 仓库最近提交
 */
export async function queryGitHubCommitsRaw(
  owner: string,
  repo: string,
  count = 5
): Promise<Result<{ data: CommitInfo[] }>> {
  const url = `https://api.github.com/repos/${owner}/${repo}/commits?per_page=${count}`;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: {
        "User-Agent": "tui-agent",
        Accept: "application/vnd.github.v3+json",
      },
    });
    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        error: `GitHub API 请求失败（${res.status}）：${errText}`,
      };
    }
    const commits = (await res.json()) as GitHubCommitItem[];
    if (!Array.isArray(commits)) {
      return { ok: false, error: "GitHub API 返回格式异常" };
    }
    const data: CommitInfo[] = commits.map((c) => ({
      sha: c.sha?.slice(0, 7) || "",
      message: c.commit?.message?.split("\n")[0] || "",
      author: c.commit?.author?.name || "",
      date: c.commit?.author?.date || "",
      url: c.html_url || "",
    }));
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: `查询 GitHub 提交失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * 格式化提交列表为多行文本
 */
function formatCommits(commits: CommitInfo[], owner: string, repo: string): string {
  const lines = [`仓库 ${owner}/${repo} 最近 ${commits.length} 个提交：`, ""];
  commits.forEach((c, i) => {
    lines.push(`${i + 1}. [${c.sha}] ${c.message}`);
    lines.push(`   作者：${c.author}  时间：${c.date}`);
    if (i < commits.length - 1) lines.push("");
  });
  return lines.join("\n");
}

const githubTool: Tool = {
  name: "get_github_commits",
  description:
    "查询 GitHub 仓库最近的提交记录。输入仓库所有者（owner）和仓库名（repo），返回提交信息、作者和时间。",
  parameters: {
    type: "object",
    properties: {
      owner: {
        type: "string",
        description: "仓库所有者用户名，如 gejinfu",
      },
      repo: {
        type: "string",
        description: "仓库名称，如 tui-agent",
      },
      count: {
        type: "number",
        description: "返回的提交数量，默认 5",
      },
    },
    required: ["owner", "repo"],
  },
  execute: async (args) => {
    const owner = String(args.owner || "").trim();
    const repo = String(args.repo || "").trim();
    const count = Math.min(Math.max(Number(args.count) || 5, 1), 20);
    if (!owner || !repo) return "请提供仓库所有者和仓库名称";
    const result = await queryGitHubCommitsRaw(owner, repo, count);
    if (!result.ok) return result.error;
    return formatCommits(result.data, owner, repo);
  },
};

export default githubTool;
