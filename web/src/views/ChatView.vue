<template>
  <div class="chat-view">
    <div ref="messageBox" class="message-box">
      <div
        v-for="(msg, i) in messages"
        :key="i"
        class="msg-row"
        :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
      >
        <div class="avatar">{{ msg.role === 'user' ? '🧑' : '🤖' }}</div>

        <div class="bubble-wrap">
          <!-- 工具调用轨迹：折叠面板，默认展开 -->
          <div v-if="msg.steps && msg.steps.length" class="steps">
            <div v-for="(step, si) in msg.steps" :key="si" class="step-card">
              <div class="step-head" @click="toggleStep(i, si)">
                <span class="step-title">
                  <el-icon><Tools /></el-icon>
                  调用工具：{{ step.name }}
                </span>
                <span class="step-args">{{ formatArgs(step.args) }}</span>
                <el-icon class="step-arrow" :class="{ open: openSteps[i + '-' + si] }">
                  <ArrowDown />
                </el-icon>
              </div>
              <pre v-show="openSteps[i + '-' + si]" class="step-result">{{ step.result }}</pre>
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
            <span v-if="msg.content">{{ msg.content }}</span>
            <span v-else-if="msg.loading" class="typing">
              <i></i><i></i><i></i>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 建议问题：仅初始状态展示 -->
    <div v-if="isFresh" class="suggestions">
      <el-tag
        v-for="s in suggestions"
        :key="s"
        class="suggestion-tag"
        type="info"
        effect="plain"
        @click="send(s)"
      >
        {{ s }}
      </el-tag>
    </div>

    <div class="input-bar">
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
      <el-button :icon="Delete" circle class="clear-btn" title="清空对话" @click="clearChat" />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Promotion, Delete, Tools, ArrowDown } from '@element-plus/icons-vue'
import { chatApi } from '../api'

const WELCOME = '你好！我是接入了本地工具的 Agent，可以帮你查股票行情、和平精英武器资料、搜索歌曲、查时间天气和算数。试试下面的问题，或直接输入 👇'

const input = ref('')
const loading = ref(false)
const messageBox = ref(null)
// 各工具卡片的展开状态，key 为「消息下标-步骤下标」
const openSteps = reactive({})

const suggestions = [
  '贵州茅台现在股价多少？',
  '98k 和 AWM 哪个伤害高？',
  '帮我搜一下周杰伦的晴天',
  '现在几点了？',
]

const messages = ref([
  { role: 'assistant', content: WELCOME, local: true },
])

const isFresh = computed(() => messages.value.length === 1)

function formatArgs(args) {
  try {
    return JSON.stringify(args)
  } catch {
    return ''
  }
}

function toggleStep(msgIdx, stepIdx) {
  const key = msgIdx + '-' + stepIdx
  openSteps[key] = !openSteps[key]
}

function handleKeydown(e) {
  // Enter 发送，Shift+Enter 换行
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

  input.value = ''
  messages.value.push({ role: 'user', content: text })
  messages.value.push({ role: 'assistant', content: '', loading: true })
  loading.value = true
  scrollToBottom()

  // 只把真实的 user/assistant 文本对话发给后端（排除欢迎语、错误占位）
  const payload = messages.value
    .filter((m) => !m.local && !m.loading && !m.error && m.content)
    .map((m) => ({ role: m.role, content: m.content }))
    .slice(-20)

  try {
    const res = await chatApi.send(payload)
    const placeholder = messages.value[messages.value.length - 1]
    placeholder.loading = false
    placeholder.content = res.reply
    placeholder.steps = res.steps || []
    // 工具卡片默认展开
    res.steps?.forEach((_, si) => {
      openSteps[(messages.value.length - 1) + '-' + si] = true
    })
  } catch (err) {
    const placeholder = messages.value[messages.value.length - 1]
    placeholder.loading = false
    placeholder.error = true
    placeholder.content = `请求失败：${err.message}`
    ElMessage.error(err.message)
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

function clearChat() {
  messages.value = [{ role: 'assistant', content: WELCOME, local: true }]
  Object.keys(openSteps).forEach((k) => delete openSteps[k])
}
</script>

<style scoped>
.chat-view {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 202px);
  min-height: 420px;
}

.message-box {
  flex: 1;
  overflow-y: auto;
  padding: 8px 4px 16px;
}

.msg-row {
  display: flex;
  gap: 10px;
  margin-bottom: 18px;
}

.msg-row.is-user {
  flex-direction: row-reverse;
}

.avatar {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #ecf0f5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
}

.is-user .avatar {
  background: #e1f0ff;
}

.bubble-wrap {
  max-width: 78%;
  display: flex;
  flex-direction: column;
}

.is-user .bubble-wrap {
  align-items: flex-end;
}

.bubble {
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
  white-space: pre-wrap;
}

.bubble-assistant {
  background: #f4f6f9;
  color: #303133;
  border-top-left-radius: 2px;
}

.bubble-user {
  background: #409eff;
  color: #fff;
  border-top-right-radius: 2px;
}

.bubble-error {
  background: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fde2e2;
}

/* 工具调用轨迹卡片 */
.steps {
  width: 100%;
  margin-bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.step-card {
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  background: #fbfcfe;
  overflow: hidden;
}

.step-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  cursor: pointer;
  font-size: 13px;
}

.step-title {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #409eff;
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
  padding: 8px 10px;
  border-top: 1px dashed #e4e7ed;
  font-size: 12px;
  line-height: 1.6;
  color: #606266;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 220px;
  overflow-y: auto;
  font-family: Consolas, Monaco, monospace;
}

/* 打字中动画 */
.typing {
  display: inline-flex;
  gap: 4px;
  padding: 4px 0;
}

.typing i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #a8abb2;
  animation: blink 1.2s infinite ease-in-out;
}

.typing i:nth-child(2) {
  animation-delay: 0.2s;
}

.typing i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%, 80%, 100% { opacity: 0.3; }
  40% { opacity: 1; }
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.suggestion-tag {
  cursor: pointer;
  font-size: 13px;
  padding: 6px 0;
}

.input-bar {
  display: flex;
  gap: 10px;
  align-items: flex-end;
  padding-top: 12px;
  border-top: 1px solid #ebeef5;
}

.send-btn,
.clear-btn {
  flex-shrink: 0;
}
</style>
