/**
 * 语音识别（ASR）：前端录音 WAV → DashScope WebSocket 实时识别（paraformer-realtime-v2）
 * 音频直接分片走 WebSocket，无需文件上传与公网 URL，任何现代浏览器均可用
 *
 * 协议（参照官方 dashscope SDK）：
 *   run-task(JSON) → task-started → 音频二进制分片 → finish-task(JSON)
 *   ← result-generated（句子滚动更新）← task-finished
 */
import * as dotenv from "dotenv";
dotenv.config();

import { randomUUID } from "node:crypto";
import WebSocket from "ws";

const API_KEY = process.env.DASHSCOPE_API_KEY || "";
const WS_URL = "wss://dashscope.aliyuncs.com/api-ws/v1/inference/";
const ASR_MODEL = "paraformer-realtime-v2";
// 单次音频上限 10MB（16kHz 16bit 单声道约 5 分钟）
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
// 音频分片大小 32KB
const CHUNK_SIZE = 32 * 1024;
// 整体超时
const TIMEOUT_MS = 30000;

/** 读取请求体二进制（带大小限制） */
export function readRawBody(req: import("node:http").IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_AUDIO_BYTES) {
        reject(new Error("音频过大（上限 10MB）"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

interface WsHeader {
  action: string;
  task_id: string;
  streaming: string;
  event?: string;
  error_code?: string;
  error_message?: string;
}

interface WsPayload {
  output?: {
    sentence?: { begin_time: number; end_time: number; text: string };
  };
}

/**
 * 识别 WAV 音频，返回文本（无语音内容时返回空字符串）
 */
export function recognizeWav(audio: Buffer): Promise<string> {
  if (!API_KEY) return Promise.reject(new Error("未配置 DASHSCOPE_API_KEY"));
  if (audio.length < 1000) return Promise.reject(new Error("录音太短，请长按麦克风说话"));

  return new Promise((resolve, reject) => {
    const taskId = randomUUID().replace(/-/g, "");
    const ws = new WebSocket(WS_URL, {
      headers: { Authorization: `Bearer ${API_KEY}` },
    });

    // begin_time -> text：句子会滚动更新，每句保留最终版本
    const sentences = new Map<number, string>();
    let finished = false;
    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        try { ws.close(); } catch { /* 忽略 */ }
        reject(new Error("识别超时，请缩短录音后重试"));
      }
    }, TIMEOUT_MS);

    const sendJson = (obj: unknown) => ws.send(JSON.stringify(obj));

    ws.on("open", () => {
      // 步骤一：发起识别任务
      sendJson({
        header: { action: "run-task", task_id: taskId, streaming: "duplex" },
        payload: {
          model: ASR_MODEL,
          task_group: "audio",
          task: "asr",
          function: "recognition",
          input: { format: "wav", sample_rate: 16000 },
          parameters: { language_hints: ["zh", "en"] },
        },
      });
    });

    ws.on("message", (data: WebSocket.RawData, isBinary: boolean) => {
      if (isBinary) return;
      let msg: { header?: WsHeader; payload?: WsPayload };
      try {
        msg = JSON.parse(data.toString());
      } catch {
        return;
      }
      const header = msg.header;
      if (!header) return;

      if (header.event === "task-started") {
        // 步骤二：任务已启动，分片发送音频
        for (let offset = 0; offset < audio.length; offset += CHUNK_SIZE) {
          ws.send(audio.subarray(offset, offset + CHUNK_SIZE));
        }
        // 步骤三：发送完毕
        sendJson({
          header: { action: "finish-task", task_id: taskId, streaming: "duplex" },
          payload: { input: {} },
        });
      } else if (header.event === "result-generated") {
        // 句子滚动更新，同 begin_time 的文本以后到的为准
        const s = msg.payload?.output?.sentence;
        if (s && s.text) sentences.set(s.begin_time, s.text);
      } else if (header.event === "task-finished") {
        finished = true;
        clearTimeout(timer);
        ws.close();
        const text = [...sentences.keys()]
          .sort((a, b) => a - b)
          .map((k) => sentences.get(k) || "")
          .join("")
          .trim();
        resolve(text);
      } else if (header.event === "task-failed") {
        finished = true;
        clearTimeout(timer);
        ws.close();
        reject(new Error(`识别失败：${header.error_message || header.error_code || "未知错误"}`));
      }
    });

    ws.on("error", (err: Error) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        reject(new Error(`识别服务连接失败：${err.message}`));
      }
    });

    ws.on("close", () => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        reject(new Error("识别服务连接中断"));
      }
    });
  });
}
