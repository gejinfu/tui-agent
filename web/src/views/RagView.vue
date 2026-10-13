<template>
  <div class="rag-layout">
    <!-- 左侧：文档管理 -->
    <div class="doc-panel">
      <div class="panel-title">
        <span class="title-icon"><el-icon><Collection /></el-icon></span>
        知识库文档
      </div>

      <el-upload
        class="doc-upload"
        drag
        :show-file-list="false"
        accept=".txt,.md,.markdown,.json,.csv,.log"
        :auto-upload="false"
        :on-change="handleFile"
      >
        <el-icon class="upload-icon"><UploadFilled /></el-icon>
        <div class="upload-text">拖拽文件到此处，或<em>点击上传</em></div>
        <div class="upload-tip">支持 .txt / .md / .json / .csv（纯文本，≤200KB）</div>
      </el-upload>

      <div v-loading="docsLoading" class="doc-list">
        <div v-for="doc in docs" :key="doc.id" class="doc-item">
          <el-icon class="doc-icon"><Document /></el-icon>
          <div class="doc-meta">
            <div class="doc-name" :title="doc.name">{{ doc.name }}</div>
            <div class="doc-sub">{{ doc.chunkCount }} 个片段 · {{ formatTime(doc.uploadedAt) }}</div>
          </div>
          <el-icon class="doc-del" @click="removeDoc(doc)"><Close /></el-icon>
        </div>
        <div v-if="!docs.length && !docsLoading" class="doc-empty">暂无文档，先上传一个试试</div>
      </div>
    </div>

    <!-- 右侧：问答区 -->
    <div class="qa-panel">
      <div ref="msgBox" class="qa-messages">
        <div
          v-for="(msg, i) in messages"
          :key="i"
          class="qa-row"
          :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
        >
          <div class="qa-avatar" :class="msg.role === 'user' ? 'avatar-user' : 'avatar-ai'">
            {{ msg.role === 'user' ? '我' : 'AI' }}
          </div>
          <div class="qa-bubble-wrap">
            <div v-if="msg.steps && msg.steps.length" class="qa-steps">
              <span v-for="(s, si) in msg.steps" :key="si" class="step-chip">
                <el-icon><Search /></el-icon>
                检索文档{{ s.args && s.args.docId ? '' : '（全库）' }}
              </span>
            </div>
            <div class="qa-bubble" :class="msg.role === 'user' ? 'bubble-user' : 'bubble-assistant'">
              <span v-if="msg.content" style="white-space: pre-wrap">{{ msg.content }}</span>
              <span v-else-if="msg.loading" class="typing"><i></i><i></i><i></i></span>
            </div>
          </div>
        </div>

        <div v-if="messages.length === 1" class="qa-tips">
          <div class="tips-title">基于你上传的文档提问，例如：</div>
          <div
            v-for="q in exampleQuestions"
            :key="q"
            class="tip-card"
            @click="ask(q)"
          >
            {{ q }}
          </div>
        </div>
      </div>

      <div class="qa-input-bar">
        <el-input
          v-model="input"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          placeholder="就知识库内容提问，Enter 发送"
          resize="none"
          :disabled="asking"
          @keydown="handleKeydown"
        />
        <el-button
          type="primary"
          :icon="Promotion"
          :loading="asking"
          circle
          @click="ask()"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Collection, UploadFilled, Document, Close, Promotion, Search,
} from '@element-plus/icons-vue'
import { ragApi, chatSendStream, type ChatMessage } from '../api'

interface RagDoc {
  id: string
  name: string
  uploadedAt: number
  chunkCount: number
}

interface AgentStep {
  name: string
  args: Record<string, unknown>
  result: string
}

interface QaMessage extends ChatMessage {
  loading?: boolean
  steps?: AgentStep[]
}

const WELCOME = '你好！我是文档问答助手 📚\n先在左侧上传文档（txt/md 等纯文本），然后就可以直接向我提问文档里的内容了。'

const docs = ref<RagDoc[]>([])
const docsLoading = ref(false)
const messages = ref<QaMessage[]>([{ role: 'assistant', content: WELCOME }])
const input = ref('')
const asking = ref(false)
const msgBox = ref<HTMLElement | null>(null)

const exampleQuestions = [
  '文档里主要讲了什么？帮我总结一下',
  '根据文档，这个项目怎么启动？',
  '文档中提到的关键配置有哪些？',
]

onMounted(loadDocs)

async function loadDocs() {
  docsLoading.value = true
  try {
    const res = (await ragApi.list()) as { data: RagDoc[] }
    docs.value = res.data || []
  } catch {
    docs.value = []
  } finally {
    docsLoading.value = false
  }
}

// 前端把文件读成纯文本后提交 JSON（后端无需解析 multipart）
function handleFile(file: { name: string; raw?: File }) {
  const raw = file.raw
  if (!raw) return
  if (raw.size > 200 * 1024) {
    ElMessage.warning('文件超过 200KB，请拆分后上传')
    return
  }
  const reader = new FileReader()
  reader.onload = async () => {
    try {
      await ragApi.upload(file.name, String(reader.result || ''))
      ElMessage.success(`「${file.name}」已入库`)
      loadDocs()
    } catch (err) {
      ElMessage.error(err instanceof Error ? err.message : '上传失败')
    }
  }
  reader.readAsText(raw)
}

function removeDoc(doc: RagDoc) {
  ElMessageBox.confirm(`确定删除「${doc.name}」吗？`, '提示', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(async () => {
      await ragApi.remove(doc.id)
      ElMessage.success('已删除')
      loadDocs()
    })
    .catch(() => {})
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    ask()
  }
}

async function scrollToBottom() {
  await nextTick()
  if (msgBox.value) msgBox.value.scrollTop = msgBox.value.scrollHeight
}

async function ask(preset?: string) {
  const text = (preset || input.value).trim()
  if (!text || asking.value) return
  if (!preset) input.value = ''
  asking.value = true

  messages.value.push({ role: 'user', content: text })
  const placeholder: QaMessage = { role: 'assistant', content: '', loading: true, steps: [] }
  messages.value.push(placeholder)
  scrollToBottom()

  const history = messages.value
    .filter((m) => m !== placeholder && !m.loading && m.content)
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content }))

  try {
    await chatSendStream(history, {
      onToken: (token) => {
        placeholder.content += token
        scrollToBottom()
      },
      onStep: (step) => {
        placeholder.steps = placeholder.steps || []
        placeholder.steps.push(step)
        scrollToBottom()
      },
      onDone: (reply) => {
        placeholder.loading = false
        placeholder.content = reply
      },
      onError: (errMsg) => {
        placeholder.loading = false
        placeholder.content = `出错了：${errMsg}`
      },
    })
  } catch (err) {
    placeholder.loading = false
    placeholder.content = err instanceof Error ? err.message : '请求失败'
  } finally {
    asking.value = false
    scrollToBottom()
  }
}
</script>

<style scoped>
.rag-layout {
  display: flex;
  gap: 20px;
  height: calc(100vh - 104px);
}

/* ============ 左侧文档面板 ============ */
.doc-panel {
  width: 320px;
  flex-shrink: 0;
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(30, 33, 48, 0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.title-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--brand-gradient);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35);
}

.doc-upload {
  margin-bottom: 16px;
}

.doc-upload :deep(.el-upload-dragger) {
  padding: 18px 10px;
  border-radius: 10px;
}

.upload-icon {
  font-size: 32px;
  color: var(--brand-primary);
  margin-bottom: 6px;
}

.upload-text {
  font-size: 13px;
  color: #606266;
}

.upload-tip {
  font-size: 11px;
  color: #a8abb2;
  margin-top: 4px;
}

.doc-list {
  flex: 1;
  overflow-y: auto;
}

.doc-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  margin-bottom: 8px;
  transition: all 0.2s;
}

.doc-item:hover {
  border-color: rgba(99, 102, 241, 0.35);
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.1);
}

.doc-icon {
  font-size: 20px;
  color: var(--brand-primary);
  flex-shrink: 0;
}

.doc-meta {
  flex: 1;
  min-width: 0;
}

.doc-name {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-sub {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}

.doc-del {
  font-size: 14px;
  color: #c0c4cc;
  cursor: pointer;
  flex-shrink: 0;
}

.doc-del:hover {
  color: #f56c6c;
}

.doc-empty {
  text-align: center;
  color: #909399;
  font-size: 13px;
  padding: 30px 0;
}

/* ============ 右侧问答区 ============ */
.qa-panel {
  flex: 1;
  min-width: 0;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(30, 33, 48, 0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.qa-messages {
  flex: 1;
  overflow-y: auto;
  padding: 24px 28px 16px;
}

.qa-row {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  animation: msg-in 0.3s ease both;
}

@keyframes msg-in {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

.qa-row.is-user {
  flex-direction: row-reverse;
}

.qa-avatar {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}

.avatar-user {
  background: linear-gradient(135deg, var(--brand-primary) 0%, var(--brand-primary-deep) 100%);
}

.avatar-ai {
  background: linear-gradient(135deg, #7c5cff 0%, var(--brand-primary-deep) 100%);
}

.qa-bubble-wrap {
  max-width: 78%;
  min-width: 0;
}

.qa-bubble {
  padding: 11px 16px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
}

.bubble-user {
  background: var(--brand-gradient);
  color: #fff;
  border-top-right-radius: 4px;
}

.bubble-assistant {
  background: #f4f5f9;
  color: #303133;
  border-top-left-radius: 4px;
}

.qa-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.step-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--brand-primary-deep);
  background: var(--brand-soft-bg);
  border: 1px solid rgba(99, 102, 241, 0.2);
  border-radius: 999px;
  padding: 4px 10px;
}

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

.typing i:nth-child(2) { animation-delay: 0.2s; }
.typing i:nth-child(3) { animation-delay: 0.4s; }

@keyframes blink {
  0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
  40% { opacity: 0.9; transform: translateY(-3px); }
}

.qa-tips {
  margin-top: 8px;
}

.tips-title {
  font-size: 13px;
  color: #909399;
  margin-bottom: 10px;
}

.tip-card {
  display: inline-block;
  font-size: 13px;
  color: #606266;
  background: #f4f4f5;
  border: 1px solid transparent;
  border-radius: 999px;
  padding: 8px 14px;
  margin: 0 8px 8px 0;
  cursor: pointer;
  transition: all 0.2s;
}

.tip-card:hover {
  background: var(--brand-soft-bg);
  color: var(--brand-primary-deep);
  border-color: rgba(99, 102, 241, 0.25);
}

.qa-input-bar {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #f0f2f5;
}

.qa-input-bar .el-input {
  flex: 1;
}

/* ============ 响应式 ============ */
@media (max-width: 900px) {
  .rag-layout {
    flex-direction: column;
    height: auto;
    min-height: calc(100vh - 104px);
  }
  .doc-panel {
    width: 100%;
    max-height: 300px;
  }
  .qa-panel {
    min-height: 420px;
  }
  .qa-bubble-wrap {
    max-width: 88%;
  }
}
</style>
