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

    <!-- 右侧对话区 -->
    <div class="chat-main">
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
            <!-- 工具调用轨迹 -->
            <div v-if="msg.steps && msg.steps.length" class="steps">
              <div v-for="(step, si) in msg.steps" :key="si" class="step-card">
                <div class="step-head" @click="toggleStep(i, si)">
                  <span class="step-title">
                    <el-icon><Tools /></el-icon>
                    调用工具：{{ step.name }}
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
              <template v-if="msg.content">
                <template v-for="(part, pi) in parseContent(msg.content)" :key="pi">
                  <el-image
                    v-if="part.type === 'image'"
                    :src="part.value"
                    fit="contain"
                    class="msg-image"
                    :preview-src-list="[part.value]"
                    preview-teleported
                  />
                  <span v-else>{{ part.value }}</span>
                </template>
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
        <el-input
          v-model="input"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          placeholder="输入你的问题，Enter 发送，Shift+Enter 换行"
          resize="none"
          :disabled="loading"
          @keydown="handleKeydown"
        />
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

<script setup>
import { ref, reactive, computed, nextTick, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Promotion, Plus, Close, Tools, ArrowDown, ChatDotRound } from '@element-plus/icons-vue'
import { chatApi } from '../api'

const STORAGE_KEY = 'tui-agent-sessions'

const WELCOME = '你好！我是 TUI Agent 智能客服助手 🤖\n我可以帮你查询股票行情、和平精英武器资料、搜索歌曲，还能查时间天气和做数学计算。试试下方的能力卡片，或直接输入问题 👇'

const capabilities = [
  { icon: '📈', name: '股票行情', desc: '查询 A 股实时行情', text: '贵州茅台现在股价多少？' },
  { icon: '🔫', name: '武器图鉴', desc: '和平精英武器资料', text: '98k 和 AWM 哪个伤害高？' },
  { icon: '🎵', name: '音乐搜索', desc: '搜索歌曲信息', text: '帮我搜一下周杰伦的晴天' },
  { icon: '🔢', name: '数学计算', desc: '快速计算表达式', text: '帮我算一下 128 * 64 等于多少' },
  { icon: '🎨', name: 'AI 生图', desc: '文字描述生成图片', text: '帮我画一只在月球上弹吉他的橘猫，赛博朋克风格' },
]

// 会话列表（持久化到 localStorage）
const sessions = ref(loadSessions())
const activeId = ref(sessions.value.length ? sessions.value[0].id : null)

// 当前会话消息
const currentMessages = computed(() => {
  const s = sessions.value.find((x) => x.id === activeId.value)
  return s ? s.messages : []
})

const isFresh = computed(() => currentMessages.value.length <= 1)

const input = ref('')
const loading = ref(false)
const messageBox = ref(null)
const openSteps = reactive({})

// 启动时若无会话，自动创建一个
if (!activeId.value) {
  createSession()
}

function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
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

function switchSession(id) {
  activeId.value = id
}

function deleteSession(id) {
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

function updateTitle(text) {
  const s = getActiveSession()
  if (s && s.title === '新会话') {
    s.title = text.slice(0, 20)
    saveSessions()
  }
}

function formatArgs(args) {
  try {
    return JSON.stringify(args)
  } catch {
    return ''
  }
}

// 把回复文本拆成「文字 + 图片」片段，图片 URL 渲染成可预览的图片
// 兼容：直接图片链接(.png/.jpg...) + 后端代理链接(/api/image/view、/api/image/file)
const IMAGE_URL_RE = /https?:\/\/[^\s"'）)】]*\/api\/image\/(?:view|file)\?[^\s"'）)】]+|https?:\/\/[^\s"'）)】]+\.(?:png|jpe?g|webp|gif)(\?[^\s"'）)】]*)?/gi

function parseContent(content) {
  const parts = []
  let last = 0
  for (const m of content.matchAll(IMAGE_URL_RE)) {
    if (m.index > last) parts.push({ type: 'text', value: content.slice(last, m.index) })
    parts.push({ type: 'image', value: m[0] })
    last = m.index + m[0].length
  }
  if (last < content.length) parts.push({ type: 'text', value: content.slice(last) })
  return parts
}

function toggleStep(msgIdx, stepIdx) {
  const key = activeId.value + '-' + msgIdx + '-' + stepIdx
  openSteps[key] = !openSteps[key]
}

function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    send()
  }
}

async function scrollToBottom() {
  await nextTick()
  if (messageBox.value) messageBox.value.scrollTop = messageBox.value.scrollHeight
}

async function send(presetText) {
  const text = (presetText ?? input.value).trim()
  if (!text || loading.value) return

  const session = getActiveSession()
  if (!session) return

  input.value = ''
  updateTitle(text)
  session.messages.push({ role: 'user', content: text })
  session.messages.push({ role: 'assistant', content: '', loading: true })
  loading.value = true
  scrollToBottom()

  const payload = session.messages
    .filter((m) => !m.local && !m.loading && !m.error && m.content)
    .map((m) => ({ role: m.role, content: m.content }))
    .slice(-20)

  try {
    const res = await chatApi.send(payload)
    const placeholder = session.messages[session.messages.length - 1]
    placeholder.loading = false
    placeholder.content = res.reply
    placeholder.steps = res.steps || []
    const msgIdx = session.messages.length - 1
    res.steps?.forEach((_, si) => {
      openSteps[activeId.value + '-' + msgIdx + '-' + si] = true
    })
  } catch (err) {
    const placeholder = session.messages[session.messages.length - 1]
    placeholder.loading = false
    placeholder.error = true
    placeholder.content = `请求失败：${err.message}`
    ElMessage.error(err.message)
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
  background: linear-gradient(135deg, #ecf5ff 0%, #e6f0ff 100%);
  border-color: #d4e6ff;
}

.session-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 20px;
  background: linear-gradient(180deg, #409eff, #337ecc);
  border-radius: 0 3px 3px 0;
}

.session-icon {
  flex-shrink: 0;
  font-size: 16px;
  color: #909399;
}

.session-item.active .session-icon {
  color: #409eff;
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
}

.avatar-user {
  background: linear-gradient(135deg, #409eff 0%, #337ecc 100%);
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.35);
}

.avatar-ai {
  background: linear-gradient(135deg, #7c5cff 0%, #5b3fd6 100%);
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
  white-space: pre-wrap;
}

.bubble-assistant {
  background: #fff;
  color: #303133;
  border: 1px solid #eef0f3;
  border-top-left-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.bubble-user {
  background: linear-gradient(135deg, #409eff 0%, #337ecc 100%);
  color: #fff;
  border-top-right-radius: 4px;
  box-shadow: 0 2px 10px rgba(64, 158, 255, 0.3);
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
  color: #5b3fd6;
  font-weight: 600;
  white-space: nowrap;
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
  background: #c0c4cc;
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
  background: linear-gradient(90deg, #409eff, #7c5cff);
  opacity: 0;
  transition: opacity 0.25s;
}

.cap-card:hover {
  border-color: #c7d8ff;
  box-shadow: 0 8px 24px rgba(64, 158, 255, 0.12);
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

.input-bar :deep(.el-textarea__inner) {
  /* padding: 6px 14px !important;
  font-size: 14px;
  line-height: 1.6;
  background: #f7f8fa;
  border: 1px solid #eef0f3;
  border-radius: 12px;
  transition: all 0.2s; */
}

/* Element Plus 用 .focus class 而非 :focus 伪类标识聚焦态 */
.input-bar :deep(.el-textarea__inner.focus) {
  background: #fff !important;
  border-color: #409eff !important;
  box-shadow: 0 0 0 1px #409eff inset, 0 0 0 4px rgba(64, 158, 255, 0.12) !important;
}

.send-btn {
  flex-shrink: 0;
  height: 44px !important;
  width: 44px !important;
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
</style>
