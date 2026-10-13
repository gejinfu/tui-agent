<template>
  <div class="chat-layout">
    <!-- 左侧会话列表 -->
    <div class="session-panel">
      <el-button type="primary" class="new-session-btn" @click="createSession">
        <el-icon><Plus /></el-icon>
        新建会话
      </el-button>

      <div class="session-list">
        <div
          v-for="s in sessions"
          :key="s.id"
          class="session-item"
          :class="{ active: s.id === activeId }"
          @click="switchSession(s.id)"
        >
          <el-icon class="session-icon"><ChatDotRound /></el-icon>
          <span class="session-title" :title="s.title">{{ s.title }}</span>
          <el-icon class="session-del" @click.stop="deleteSession(s.id)">
            <Close />
          </el-icon>
        </div>
        <div v-if="sessions.length === 0" class="session-empty">
          暂无会话，点击上方新建
        </div>
      </div>
    </div>

    <!-- 移动端会话抽屉 -->
    <el-drawer
      v-model="sessionDrawer"
      direction="ltr"
      size="272px"
      title="会话列表"
      class="session-drawer"
    >
      <el-button type="primary" class="new-session-btn" style="margin: 0 0 12px; width: 100%" @click="createSession(); sessionDrawer = false">
        <el-icon><Plus /></el-icon>
        新建会话
      </el-button>
      <div class="session-list">
        <div
          v-for="s in sessions"
          :key="s.id"
          class="session-item"
          :class="{ active: s.id === activeId }"
          @click="switchSession(s.id); sessionDrawer = false"
        >
          <el-icon class="session-icon"><ChatDotRound /></el-icon>
          <span class="session-title" :title="s.title">{{ s.title }}</span>
          <el-icon class="session-del" @click.stop="deleteSession(s.id)">
            <Close />
          </el-icon>
        </div>
        <div v-if="sessions.length === 0" class="session-empty">
          暂无会话，点击上方新建
        </div>
      </div>
    </el-drawer>

    <!-- 右侧对话区 -->
    <div class="chat-main">
      <!-- 移动端会话切换栏 -->
      <div class="mobile-session-bar" @click="sessionDrawer = true">
        <el-icon><ChatDotRound /></el-icon>
        <span class="mobile-session-title">{{ sessions.find(s => s.id === activeId)?.title || '会话' }}</span>
        <el-icon><ArrowDown /></el-icon>
      </div>
      <div ref="messageBox" class="message-box">
        <div
          v-for="(msg, i) in currentMessages"
          :key="i"
          class="msg-row"
          :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
        >
          <div class="avatar" :class="msg.role === 'user' ? 'avatar-user' : 'avatar-ai'">
            {{ msg.role === 'user' ? '我' : 'AI' }}
          </div>

          <div class="bubble-wrap">
            <!-- Plan 模式：执行计划卡片 -->
            <div v-if="msg.plan && msg.plan.length" class="plan-card">
              <div class="plan-title">执行计划</div>
              <div
                v-for="(p, pi) in msg.plan"
                :key="pi"
                class="plan-item"
                :class="p.status"
              >
                <span class="plan-status">
                  <el-icon v-if="p.status === 'running'" class="is-loading"><Loading /></el-icon>
                  <el-icon v-else-if="p.status === 'done'" class="plan-done-icon"><CircleCheck /></el-icon>
                  <span v-else class="plan-num">{{ pi + 1 }}</span>
                </span>
                <span class="plan-text">{{ p.title }}</span>
              </div>
            </div>

            <!-- 工具调用轨迹 -->
            <div v-if="msg.steps && msg.steps.length" class="steps">
              <div v-for="(step, si) in msg.steps" :key="si" class="step-card">
                <div class="step-head" @click="toggleStep(i, si)">
                  <span class="step-title">
                    <el-icon><Tools /></el-icon>
                    {{ friendlyToolName(step.name) }}
                  </span>
                  <span class="step-args">{{ formatArgs(step.args) }}</span>
                  <el-icon class="step-arrow" :class="{ open: openSteps[activeId + '-' + i + '-' + si] }">
                    <ArrowDown />
                  </el-icon>
                </div>
                <pre v-show="openSteps[activeId + '-' + i + '-' + si]" class="step-result">{{ step.result }}</pre>
              </div>
            </div>

            <div
              class="bubble"
              :class="{
                'bubble-user': msg.role === 'user',
                'bubble-assistant': msg.role === 'assistant',
                'bubble-error': msg.error,
              }"
            >
              <!-- 助手消息：完成后用 Markdown 渲染；流式进行中先按纯文本展示 -->
              <template v-if="msg.content">
                <div
                  v-if="msg.role === 'assistant' && !msg.loading"
                  class="markdown-body"
                  v-html="renderMarkdown(msg.content)"
                ></div>
                <span v-else class="plain-text">{{ msg.content }}</span>
              </template>
              <span v-else-if="msg.loading" class="typing">
                <i></i><i></i><i></i>
              </span>
            </div>
          </div>
        </div>

        <!-- 初始状态：能力卡片 -->
        <div v-if="isFresh" class="capability-cards">
          <div class="cap-title">我可以帮你做这些</div>
          <div class="cap-grid">
            <div
              v-for="cap in capabilities"
              :key="cap.text"
              class="cap-card"
              @click="send(cap.text)"
            >
              <div class="cap-icon">{{ cap.icon }}</div>
              <div class="cap-name">{{ cap.name }}</div>
              <div class="cap-desc">{{ cap.desc }}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="input-bar chat-input">
        <el-tooltip content="计划模式：先拆解任务再逐步执行（适合复杂任务）" placement="top">
          <div class="plan-toggle" :class="{ active: planMode }" @click="planMode = !planMode">
            计划
          </div>
        </el-tooltip>
        <el-input
          v-model="input"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          placeholder="输入你的问题，Enter 发送，Shift+Enter 换行"
          resize="none"
          :disabled="loading"
          @keydown="handleKeydown"
        />
        <el-tooltip
          :content="recognizing ? '正在识别语音…' : recording ? '正在录音，点击完成' : '按住说话，松开识别'"
          placement="top"
        >
          <el-button
            circle
            class="mic-btn"
            :class="{ recording }"
            :disabled="loading || recognizing"
            @click="toggleVoice"
          >
            <el-icon v-if="!recognizing"><Microphone /></el-icon>
            <el-icon v-else class="is-loading"><Loading /></el-icon>
          </el-button>
        </el-tooltip>
        <el-button
          type="primary"
          :icon="Promotion"
          :loading="loading"
          circle
          class="send-btn"
          @click="send()"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Promotion, Plus, Close, Tools, ArrowDown, ChatDotRound, Microphone, Loading, CircleCheck } from '@element-plus/icons-vue'
import MarkdownIt from 'markdown-it'
import { chatSendStream, chatPlanStream, asrApi, type ChatMessage } from '../api'

const STORAGE_KEY = 'tui-agent-sessions'

/** 工具调用步骤 */
interface AgentStep {
  name: string
  args: Record<string, unknown>
  result: string
}

/** 前端会话消息（扩展后端 ChatMessage，加本地状态字段） */
interface UiMessage extends ChatMessage {
  local?: boolean
  loading?: boolean
  error?: boolean
  steps?: AgentStep[]
  /** Plan 模式的执行计划 */
  plan?: PlanItem[]
}

/** 计划步骤 */
interface PlanItem {
  title: string
  status: 'pending' | 'running' | 'done'
}

/** 会话结构 */
interface Session {
  id: string
  title: string
  messages: UiMessage[]
  createdAt: number
}

const WELCOME = '你好！我是 TUI Agent 智能客服助手 🤖\n我可以联网搜索实时资讯、查询股票行情、和平精英武器资料、搜索歌曲，还能查时间天气、做数学计算和 AI 生图。试试下方的能力卡片，或直接输入问题 👇'

const capabilities = [
  { icon: '🔍', name: '联网搜索', desc: '搜索实时资讯和新闻', text: '搜一下今天有什么科技新闻' },
  { icon: '📈', name: '股票行情', desc: '查询 A 股实时行情', text: '贵州茅台现在股价多少？' },
  { icon: '🔫', name: '武器图鉴', desc: '和平精英武器资料', text: '98k 和 AWM 哪个伤害高？' },
  { icon: '🎵', name: '音乐搜索', desc: '搜索歌曲信息', text: '帮我搜一下周杰伦的晴天' },
  { icon: '🔢', name: '数学计算', desc: '快速计算表达式', text: '帮我算一下 128 * 64 等于多少' },
  { icon: '🎨', name: 'AI 生图', desc: '文字描述生成图片', text: '帮我画一只在月球上弹吉他的橘猫，赛博朋克风格' },
]

// 会话列表（持久化到 localStorage）
const sessions = ref<Session[]>(loadSessions())
const activeId = ref<string | null>(sessions.value.length ? sessions.value[0].id : null)

// 当前会话消息
const currentMessages = computed(() => {
  const s = sessions.value.find((x) => x.id === activeId.value)
  return s ? s.messages : []
})

const isFresh = computed(() => currentMessages.value.length <= 1)

const input = ref('')
const loading = ref(false)
const planMode = ref(false)
const messageBox = ref<HTMLElement | null>(null)
const openSteps = reactive<Record<string, boolean>>({})
const sessionDrawer = ref(false)

// 启动时若无会话，自动创建一个
if (!activeId.value) {
  createSession()
}

function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Session[]) : []
  } catch {
    return []
  }
}

function saveSessions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.value))
}

function createSession() {
  const id = Date.now().toString()
  sessions.value.unshift({
    id,
    title: '新会话',
    messages: [{ role: 'assistant', content: WELCOME, local: true }],
    createdAt: Date.now(),
  })
  activeId.value = id
  saveSessions()
}

function switchSession(id: string) {
  activeId.value = id
}

function deleteSession(id: string) {
  ElMessageBox.confirm('确定删除这个会话吗？', '提示', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => {
      const idx = sessions.value.findIndex((s) => s.id === id)
      if (idx >= 0) sessions.value.splice(idx, 1)
      if (activeId.value === id) {
        activeId.value = sessions.value.length ? sessions.value[0].id : null
        if (!activeId.value) createSession()
      }
      saveSessions()
      ElMessage.success('已删除')
    })
    .catch(() => {})
}

function getActiveSession() {
  return sessions.value.find((s) => s.id === activeId.value)
}

function updateTitle(text: string) {
  const s = getActiveSession()
  if (s && s.title === '新会话') {
    s.title = text.slice(0, 20)
    saveSessions()
  }
}

// 工具名 → 中文展示名（界面不暴露英文函数名）
const TOOL_LABELS: Record<string, string> = {
  get_current_time: '查询时间',
  get_weather: '查询天气',
  calculate: '数学计算',
  query_stock: '股票行情',
  search_music: '搜索音乐',
  query_weapon: '武器资料',
  list_weapons: '武器列表',
  generate_image: '生成图片',
  web_search: '网页搜索',
  github_trending: 'GitHub 热榜',
  query_document: '检索文档',
}

function friendlyToolName(name: string): string {
  if (TOOL_LABELS[name]) return TOOL_LABELS[name]
  // MCP 外部工具：mcp_{server}_{tool} → 「MCP · server」
  if (name.startsWith('mcp_')) {
    const server = name.split('_')[1]
    return server ? `MCP · ${server}` : 'MCP 工具'
  }
  return name
}

// 参数名 → 中文标签（界面不暴露原始 JSON）
const ARG_LABELS: Record<string, string> = {
  city: '城市',
  keyword: '关键词',
  query: '搜索',
  prompt: '画面',
  name: '名称',
  expression: '算式',
  size: '尺寸',
  category: '分类',
  code: '代码',
  id: '编号',
  page: '页码',
  pageSize: '每页',
  limit: '数量',
}

// 把工具参数格式化成「标签：值 · 标签：值」，不显示 JSON
function formatArgs(args: unknown): string {
  try {
    const entries = Object.entries((args || {}) as Record<string, unknown>)
    if (!entries.length) return ''
    return entries
      .map(([k, v]) => `${ARG_LABELS[k] || k}：${String(v)}`)
      .join(' · ')
      .slice(0, 60)
  } catch {
    return ''
  }
}

// 图片 URL 统一转成 markdown 图片语法，交给 markdown-it 渲染
const IMAGE_URL_RE = /https?:\/\/[^\s"'）)】]*\/api\/image\/(?:view|file)\?[^\s"'）)】]+|https?:\/\/[^\s"'）)】]+\.(?:png|jpe?g|webp|gif)(\?[^\s"'）)】]*)?/gi

// markdown-it 实例：不放开 html 注入，链接自动识别，换行转 <br>
const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

function renderMarkdown(content: string): string {
  const withImages = content.replace(IMAGE_URL_RE, (url) => `![](${url})`)
  return md.render(withImages)
}

function toggleStep(msgIdx: number, stepIdx: number) {
  const key = activeId.value + '-' + msgIdx + '-' + stepIdx
  openSteps[key] = !openSteps[key]
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    send()
  }
}

// ============ 语音输入（录音 WAV → 后端百炼 Paraformer，任何浏览器可用） ============
const recording = ref(false)
const recognizing = ref(false)
let wavRecorder: { stop: () => Promise<Blob> } | null = null
// 开始录音时输入框已有内容，识别结果追加在其后
let voiceBase = ''

/** WAV 编码：16bit PCM 单声道 */
function encodeWav(samples: Int16Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // 单声道
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // 字节率
  view.setUint16(32, 2, true) // 块对齐
  view.setUint16(34, 16, true) // 位深
  writeStr(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  new Int16Array(buffer, 44).set(samples)
  return buffer
}

/** 开始采集麦克风 PCM，返回 stop() 停止并生成 WAV Blob */
async function createWavRecorder(): Promise<{ stop: () => Promise<Blob> }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  })
  // 请求 16kHz：浏览器自动重采样，匹配后端 paraformer 模型要求并减小传输体积
  const ctx = new AudioContext({ sampleRate: 16000 })
  const source = ctx.createMediaStreamSource(stream)
  // ScriptProcessor 虽已标记过时，但兼容性最好（全浏览器支持）
  const processor = ctx.createScriptProcessor(4096, 1, 1)
  const chunks: Float32Array[] = []
  processor.onaudioprocess = (e) => {
    chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)))
  }
  source.connect(processor)
  // Chrome 需连到 destination 才会触发 onaudioprocess，经静音 Gain 避免回声
  const mute = ctx.createGain()
  mute.gain.value = 0
  processor.connect(mute)
  mute.connect(ctx.destination)

  return {
    stop: () =>
      new Promise((resolve) => {
        processor.disconnect()
        source.disconnect()
        stream.getTracks().forEach((t) => t.stop())
        const sampleRate = ctx.sampleRate
        ctx.close()

        const length = chunks.reduce((n, c) => n + c.length, 0)
        const pcm = new Int16Array(length)
        let offset = 0
        for (const c of chunks) {
          for (let i = 0; i < c.length; i++) {
            const s = Math.max(-1, Math.min(1, c[i]))
            pcm[offset++] = s < 0 ? s * 0x8000 : s * 0x7fff
          }
        }
        resolve(new Blob([encodeWav(pcm, sampleRate)], { type: 'audio/wav' }))
      }),
  }
}

async function toggleVoice() {
  // 录音中：停止并识别
  if (recording.value && wavRecorder) {
    const blob = await wavRecorder.stop()
    wavRecorder = null
    recording.value = false
    recognizing.value = true
    try {
      const text = await asrApi.recognize(blob)
      if (!text) {
        ElMessage.warning('没有听清，请靠近麦克风再试一次')
        return
      }
      input.value = ((voiceBase ? voiceBase + ' ' : '') + text).trim()
    } catch (err) {
      ElMessage.error(err instanceof Error ? err.message : '语音识别失败，请重试')
    } finally {
      recognizing.value = false
    }
    return
  }
  // 空闲：开始录音
  try {
    voiceBase = input.value
    wavRecorder = await createWavRecorder()
    recording.value = true
    ElMessage.success('录音中，说完再点一次麦克风')
  } catch {
    ElMessage.error('无法使用麦克风，请检查浏览器权限设置')
  }
}

async function scrollToBottom() {
  await nextTick()
  if (messageBox.value) messageBox.value.scrollTop = messageBox.value.scrollHeight
}

async function send(presetText?: string) {
  const text = (presetText ?? input.value).trim()
  if (!text || loading.value) return

  const session = getActiveSession()
  if (!session) return

  input.value = ''
  updateTitle(text)
  session.messages.push({ role: 'user', content: text })
  session.messages.push({ role: 'assistant', content: '', loading: true, steps: [] })
  loading.value = true
  scrollToBottom()

  const payload = session.messages
    .filter((m) => !m.local && !m.loading && !m.error && m.content)
    .map((m) => ({ role: m.role, content: m.content }))
    .slice(-20)

  const placeholder = session.messages[session.messages.length - 1]

  // ============ Plan 模式：先出计划再逐步执行 ============
  if (planMode.value) {
    try {
      await chatPlanStream(payload, {
        onPlan: (steps) => {
          placeholder.plan = steps.map((title) => ({ title, status: 'pending' as const }))
          scrollToBottom()
        },
        onStepStart: (i) => {
          if (placeholder.plan?.[i]) placeholder.plan[i].status = 'running'
          if (placeholder.content) placeholder.content += '\n\n'
          scrollToBottom()
        },
        onToken: (_i, token) => {
          placeholder.content += token
          scrollToBottom()
        },
        onTool: (_i, step) => {
          placeholder.steps = placeholder.steps || []
          placeholder.steps.push(step as AgentStep)
        },
        onStepDone: (i) => {
          if (placeholder.plan?.[i]) placeholder.plan[i].status = 'done'
          scrollToBottom()
        },
        onDone: () => {
          placeholder.loading = false
        },
        onError: (error) => {
          placeholder.loading = false
          placeholder.error = true
          placeholder.content = placeholder.content || `请求失败：${error}`
          ElMessage.error(error)
        },
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      placeholder.loading = false
      placeholder.error = true
      placeholder.content = `请求失败：${message}`
      ElMessage.error(message)
    } finally {
      loading.value = false
      saveSessions()
      scrollToBottom()
    }
    return
  }

  // ============ 普通模式：流式对话 ============
  try {
    await chatSendStream(payload, {
      // 文本增量：实时追加，打字效果
      onToken: (token) => {
        placeholder.content += token
        scrollToBottom()
      },
      // 工具调用完成：push 步骤卡片（默认收起，点击可展开查看原始结果）
      onStep: (step) => {
        placeholder.steps = placeholder.steps || []
        placeholder.steps.push(step)
        scrollToBottom()
      },
      onDone: (reply) => {
        placeholder.loading = false
        placeholder.content = reply
      },
      onError: (error) => {
        placeholder.loading = false
        placeholder.error = true
        placeholder.content = `请求失败：${error}`
        ElMessage.error(error)
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    placeholder.loading = false
    placeholder.error = true
    placeholder.content = `请求失败：${message}`
    ElMessage.error(message)
  } finally {
    loading.value = false
    saveSessions()
    scrollToBottom()
  }
}

watch(activeId, () => {
  scrollToBottom()
})
</script>

<style scoped>
.chat-layout {
  display: flex;
  height: calc(100vh - 100px);
  background: #fff;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
}

/* ============ 左侧会话面板 ============ */
.session-panel {
  width: 256px;
  border-right: 1px solid #f0f2f5;
  display: flex;
  flex-direction: column;
  background: #fafbfc;
}

.new-session-btn {
  margin: 16px;
  border-radius: 10px !important;
}

.session-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 12px;
}

.session-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 4px;
  position: relative;
  transition: all 0.2s ease;
  border: 1px solid transparent;
}

.session-item:hover {
  background: #f0f2f5;
}

.session-item.active {
  background: var(--brand-soft-bg);
}

.session-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 20px;
  background: linear-gradient(180deg, var(--brand-primary), var(--brand-primary-deep));
  border-radius: 0 3px 3px 0;
}

.session-icon {
  flex-shrink: 0;
  font-size: 16px;
  color: #909399;
}

.session-item.active .session-icon {
  color: var(--brand-primary);
}

.session-title {
  flex: 1;
  font-size: 13px;
  color: #303133;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.session-item.active .session-title {
  color: #303133;
  font-weight: 500;
}

.session-del {
  flex-shrink: 0;
  font-size: 14px;
  color: #c0c4cc;
  transition: all 0.2s;
  padding: 2px;
  border-radius: 4px;
}

.session-del:hover {
  color: #f56c6c;
  background: #fef0f0;
}

.session-empty {
  text-align: center;
  color: #909399;
  font-size: 13px;
  padding: 48px 16px;
}

/* 移动端会话切换栏（默认隐藏） */
.mobile-session-bar {
  display: none;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  background: #fff;
  border-bottom: 1px solid #f0f2f5;
  font-size: 14px;
  color: #303133;
  cursor: pointer;
}

.mobile-session-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ============ 右侧对话区 ============ */
.chat-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #f7f8fa;
}

.message-box {
  flex: 1;
  overflow-y: auto;
  padding: 24px 32px 20px;
}

.msg-row {
  display: flex;
  gap: 12px;
  margin-bottom: 22px;
  animation: msg-in 0.32s ease both;
}

/* 消息入场：上浮淡入 */
@keyframes msg-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.msg-row.is-user {
  flex-direction: row-reverse;
}

/* 头像：字母圆形 */
.avatar {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  transition: transform 0.2s ease;
}

.msg-row:hover .avatar {
  transform: scale(1.05);
}

.avatar-user {
  background: linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-primary-deep) 100%);
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
}

.avatar-ai {
  background: linear-gradient(135deg, #7c5cff 0%, var(--brand-primary-deep) 100%);
  box-shadow: 0 2px 8px rgba(124, 92, 255, 0.35);
}

.bubble-wrap {
  max-width: 76%;
  display: flex;
  flex-direction: column;
}

.is-user .bubble-wrap {
  align-items: flex-end;
}

/* 气泡 */
.bubble {
  padding: 12px 16px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.75;
  word-break: break-word;
}

/* 流式进行中的纯文本展示 */
.plain-text {
  white-space: pre-wrap;
}

/* ============ Markdown 渲染样式 ============ */
.markdown-body :deep(p) {
  margin: 0 0 8px;
}
.markdown-body :deep(p:last-child) {
  margin-bottom: 0;
}
.markdown-body :deep(pre) {
  position: relative;
  background: #1e2130;
  color: #e6e8f0;
  padding: 34px 14px 12px;
  border-radius: 8px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
  margin: 8px 0;
}

/* Mac 风格窗口圆点 */
.markdown-body :deep(pre)::before {
  content: '';
  position: absolute;
  top: 12px;
  left: 14px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ff5f57;
  box-shadow: 16px 0 #febc2e, 32px 0 #28c840;
}
.markdown-body :deep(code) {
  font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
}
.markdown-body :deep(:not(pre) > code) {
  background: #f0f2f8;
  color: var(--brand-primary-deep);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 13px;
}
.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  padding-left: 20px;
  margin: 6px 0;
}
.markdown-body :deep(li) {
  margin: 3px 0;
}
.markdown-body :deep(table) {
  border-collapse: collapse;
  margin: 8px 0;
  font-size: 13px;
}
.markdown-body :deep(th),
.markdown-body :deep(td) {
  border: 1px solid #e4e7ed;
  padding: 6px 12px;
}
.markdown-body :deep(th) {
  background: #f5f7fa;
  font-weight: 600;
}
.markdown-body :deep(blockquote) {
  border-left: 3px solid var(--brand-primary);
  padding: 2px 12px;
  margin: 8px 0;
  color: #909399;
}
.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3),
.markdown-body :deep(h4) {
  margin: 12px 0 6px;
  line-height: 1.4;
}
.markdown-body :deep(img) {
  max-width: 320px;
  border-radius: 10px;
  margin: 6px 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  display: block;
}
.markdown-body :deep(a) {
  color: var(--brand-primary);
  text-decoration: none;
}
.markdown-body :deep(a:hover) {
  text-decoration: underline;
}

.bubble-assistant {
  background: #fff;
  color: #303133;
  border: 1px solid #eef0f3;
  border-top-left-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.bubble-user {
  background: linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-primary-deep) 100%);
  color: #fff;
  border-top-right-radius: 4px;
  box-shadow: 0 2px 10px rgba(99, 102, 241, 0.3);
}

.bubble-error {
  background: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fde2e2;
  box-shadow: none;
}

/* ============ 工具调用卡片 ============ */
.steps {
  width: 100%;
  margin-bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.step-card {
  border: 1px solid #e8ebf0;
  border-left: 3px solid var(--brand-primary);
  border-radius: 10px;
  background: #fff;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.step-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  cursor: pointer;
  font-size: 13px;
  background: #fafbfc;
  transition: background 0.2s;
}

.step-head:hover {
  background: #f5f7fa;
}

.step-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--brand-primary-deep);
  font-weight: 600;
  white-space: nowrap;
}

/* 工具图标小徽章 */
.step-title :deep(.el-icon) {
  background: var(--brand-soft-bg);
  border-radius: 6px;
  padding: 3px;
  font-size: 13px;
}

.step-args {
  color: #909399;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.step-arrow {
  color: #c0c4cc;
  transition: transform 0.2s;
}

.step-arrow.open {
  transform: rotate(180deg);
}

.step-result {
  margin: 0;
  padding: 10px 12px;
  border-top: 1px solid #f0f2f5;
  font-size: 12px;
  line-height: 1.7;
  color: #606266;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 240px;
  overflow-y: auto;
  font-family: 'JetBrains Mono', Consolas, Monaco, monospace;
  background: #fcfcfd;
}

/* ============ 打字动画 ============ */
.typing {
  display: inline-flex;
  gap: 5px;
  padding: 6px 2px;
}

.typing i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand-primary);
  opacity: 0.75;
  animation: blink 1.4s infinite ease-in-out;
}

.typing i:nth-child(2) {
  animation-delay: 0.2s;
}

.typing i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%, 60%, 100% { opacity: 0.3; transform: scale(0.8); }
  30% { opacity: 1; transform: scale(1); }
}

/* ============ 能力卡片 ============ */
.capability-cards {
  margin-top: 24px;
}

.cap-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 16px;
}

.cap-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 14px;
}

.cap-card {
  padding: 20px;
  border: 1px solid #eef0f3;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.25s ease;
  background: #fff;
  position: relative;
  overflow: hidden;
}

.cap-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--brand-primary), #7c5cff);
  opacity: 0;
  transition: opacity 0.25s;
}

.cap-card:hover {
  border-color: #c7d8ff;
  box-shadow: 0 8px 24px rgba(99, 102, 241, 0.12);
  transform: translateY(-3px);
}

.cap-card:hover::before {
  opacity: 1;
}

.cap-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, #f0f5ff 0%, #eef0ff 100%);
  transition: transform 0.25s ease;
}

.cap-card:hover .cap-icon {
  transform: scale(1.1) rotate(-4deg);
}

.cap-name {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 4px;
}

.cap-desc {
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}

.msg-image {
  display: block;
  max-width: 320px;
  border-radius: 10px;
  margin: 6px 0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* ============ 输入栏 ============ */
.input-bar {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 16px 32px 20px;
  background: #fff;
  border-top: 1px solid #f0f2f5;
}

/* Element Plus 用 .focus class 而非 :focus 伪类标识聚焦态 */
.input-bar :deep(.el-textarea__inner.focus) {
  background: #fff !important;
  border-color: var(--brand-primary) !important;
  box-shadow: 0 0 0 1px var(--brand-primary) inset, 0 0 0 4px rgba(99, 102, 241, 0.12) !important;
}

.mic-btn {
  flex-shrink: 0;
  height: 44px !important;
  width: 44px !important;
  font-size: 18px;
  color: #606266;
  border: 1px solid #dcdfe6;
  background: #fff;
  transition: all 0.25s;
}

.mic-btn:hover:not(:disabled) {
  color: var(--brand-primary);
  border-color: var(--brand-primary);
}

/* 录音中：红底 + 脉冲扩散环 */
.mic-btn.recording {
  color: #fff;
  background: #f56c6c;
  border-color: #f56c6c;
  animation: mic-pulse 1.2s ease-out infinite;
}

@keyframes mic-pulse {
  0% { box-shadow: 0 0 0 0 rgba(245, 108, 108, 0.45); }
  70% { box-shadow: 0 0 0 12px rgba(245, 108, 108, 0); }
  100% { box-shadow: 0 0 0 0 rgba(245, 108, 108, 0); }
}

.send-btn {
  flex-shrink: 0;
  height: 44px !important;
  width: 44px !important;
}

/* ============ Plan 模式 ============ */
.plan-toggle {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: #909399;
  border: 1px solid #dcdfe6;
  border-radius: 999px;
  padding: 6px 12px;
  cursor: pointer;
  user-select: none;
  transition: all 0.25s;
}

.plan-toggle:hover {
  color: var(--brand-primary);
  border-color: var(--brand-primary);
}

.plan-toggle.active {
  color: #fff;
  background: var(--brand-gradient);
  border-color: transparent;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
}

.plan-card {
  background: var(--brand-soft-bg);
  border: 1px solid rgba(99, 102, 241, 0.18);
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 10px;
}

.plan-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--brand-primary-deep);
  margin-bottom: 8px;
  letter-spacing: 0.5px;
}

.plan-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #909399;
  padding: 4px 0;
  transition: color 0.25s;
}

.plan-item.running {
  color: #303133;
  font-weight: 600;
}

.plan-item.done {
  color: #67c23a;
}

.plan-status {
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.plan-num {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #e4e7ed;
  color: #909399;
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.plan-item.running .plan-num {
  background: var(--brand-primary);
  color: #fff;
}

.plan-done-icon {
  color: #67c23a;
  font-size: 16px;
}

/* 滚动条美化 */
.message-box::-webkit-scrollbar,
.session-list::-webkit-scrollbar,
.step-result::-webkit-scrollbar {
  width: 6px;
}

.message-box::-webkit-scrollbar-thumb,
.session-list::-webkit-scrollbar-thumb,
.step-result::-webkit-scrollbar-thumb {
  background: #dcdfe6;
  border-radius: 3px;
}

.message-box::-webkit-scrollbar-thumb:hover,
.session-list::-webkit-scrollbar-thumb:hover {
  background: #c0c4cc;
}

/* ============ 响应式断点 ============ */

/* 小屏：会话列表抽屉化，气泡加宽，内边距收紧 */
@media (max-width: 639px) {
  .session-panel {
    display: none;
  }
  .mobile-session-bar {
    display: flex;
  }
  .chat-layout {
    height: calc(100vh - 80px);
    border-radius: 12px;
  }
  .message-box {
    padding: 16px 14px 12px;
  }
  .bubble-wrap {
    max-width: 88%;
  }
  .input-bar {
    padding: 10px 14px 12px;
  }
  .cap-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }
  .cap-card {
    padding: 14px;
  }
  .avatar {
    width: 32px;
    height: 32px;
    font-size: 12px;
  }
}

/* 中屏：会话列表收窄 */
@media (min-width: 640px) and (max-width: 900px) {
  .session-panel {
    width: 200px;
  }
  .bubble-wrap {
    max-width: 84%;
  }
  .message-box {
    padding: 20px 18px 16px;
  }
  .input-bar {
    padding: 12px 18px 16px;
  }
}
</style>
