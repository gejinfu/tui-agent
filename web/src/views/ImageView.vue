<template>
  <div class="image-page">
    <!-- 左侧：创作区 -->
    <div class="create-panel">
      <div class="prompt-head">
        <div class="panel-title" style="margin-bottom: 0">
          <span class="title-icon"><el-icon><MagicStick /></el-icon></span>
          AI 生图
        </div>
        <el-button
          text
          type="primary"
          size="small"
          :loading="optimizing"
          :disabled="!prompt.trim() || generating"
          @click="optimizePrompt"
        >
          <el-icon v-if="!optimizing"><MagicStick /></el-icon>
          优化描述
        </el-button>
      </div>

      <el-input
        v-model="prompt"
        type="textarea"
        :rows="5"
        maxlength="500"
        show-word-limit
        resize="none"
        placeholder="描述你想要的画面，例如：一只在月球上弹吉他的橘猫，赛博朋克风格，霓虹灯光"
        class="prompt-input"
      />

      <div class="field-label">画面尺寸</div>
      <div class="size-options">
        <div
          v-for="opt in sizeOptions"
          :key="opt.value"
          class="size-option"
          :class="{ active: size === opt.value }"
          @click="size = opt.value"
        >
          <div class="size-shape" :style="opt.shape"></div>
          <div class="size-name">{{ opt.name }}</div>
        </div>
      </div>

      <div class="field-label">灵感参考</div>
      <div class="examples">
        <div
          v-for="ex in examples"
          :key="ex"
          class="example-tag"
          @click="prompt = ex"
        >
          {{ ex }}
        </div>
      </div>

      <el-button
        type="primary"
        size="large"
        class="generate-btn"
        :loading="generating"
        :disabled="!prompt.trim()"
        @click="generate"
      >
        <el-icon v-if="!generating"><Promotion /></el-icon>
        {{ generating ? '生成中，约 10-20 秒…' : '立即生成' }}
      </el-button>
    </div>

    <!-- 右侧：结果区 -->
    <div class="result-panel">
      <!-- 当前结果 -->
      <div class="current-result">
        <div v-if="generating" class="result-loading" v-loading="true" element-loading-text="AI 正在创作中，约 10-20 秒…">
          <div class="loading-icon-wrap">
            <el-icon><Picture /></el-icon>
          </div>
        </div>

        <div v-else-if="currentImage" class="result-image-wrap">
          <el-image
            :src="currentImage.url"
            fit="contain"
            class="result-image"
            :preview-src-list="[currentImage.url]"
            preview-teleported
          />
          <div class="result-meta">
            <span class="result-prompt" :title="currentImage.prompt">{{ currentImage.prompt }}</span>
            <div class="result-actions">
              <span v-if="currentImage.localPath" class="result-saved" :title="currentImage.localPath">
                <el-icon><FolderChecked /></el-icon>
                已存本地
              </span>
              <el-button
                v-else
                size="small"
                :loading="saving"
                @click="saveToLocal(currentImage)"
              >
                <el-icon><FolderAdd /></el-icon>
                保存到本地
              </el-button>
              <a class="result-download" :href="downloadUrl(currentImage)" target="_blank">
                <el-icon><Download /></el-icon>
                下载
              </a>
            </div>
          </div>
        </div>

        <div v-else class="result-empty">
          <div class="empty-icon-wrap">
            <el-icon><Picture /></el-icon>
          </div>
          <div class="empty-title">开始你的创作</div>
          <div class="empty-text">在左侧描述画面，点击「立即生成」，AI 为你绘制专属图片</div>
        </div>
      </div>

      <!-- 历史记录 -->
      <div v-if="history.length" class="history-section">
        <div class="history-header">
          <span>历史作品（{{ history.length }}）</span>
          <el-button text type="danger" size="small" @click="clearHistory">
            <el-icon><Delete /></el-icon>
            清空
          </el-button>
        </div>
        <div class="history-grid">
          <div
            v-for="(item, i) in history"
            :key="item.url + i"
            class="history-item"
            @click="currentImage = item"
          >
            <img :src="item.url" :alt="item.prompt" loading="lazy" />
            <div class="history-item-prompt">{{ item.prompt }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MagicStick, Picture, Promotion, Download, Delete, FolderChecked, FolderAdd } from '@element-plus/icons-vue'
import { imageApi } from '../api'

const HISTORY_KEY = 'tui-agent-image-history'

/** 历史作品项 */
interface ImageItem {
  /** 展示地址（代理或本地） */
  url: string
  /** 远程 OSS 原地址 */
  originUrl: string
  /** 已保存到本地时的本地路径 */
  localPath: string
  prompt: string
  size: string
  createdAt: number
}

/** 生图接口响应 */
interface GenerateResponse {
  url: string
  prompt: string
  size: string
  /** 自动落盘后的本地地址（后端已保存到 downloads/） */
  localUrl?: string
  localPath?: string
}

/** 保存接口响应 */
interface SaveResponse {
  localUrl: string
  localPath: string
}

const prompt = ref('')
const size = ref('1024*1024')
const generating = ref(false)
const saving = ref(false)
const optimizing = ref(false)
const currentImage = ref<ImageItem | null>(null)
const history = ref<ImageItem[]>(loadHistory())

const sizeOptions = [
  { value: '1024*1024', name: '方形 1:1', shape: { width: '28px', height: '28px' } },
  { value: '1280*720', name: '横版 16:9', shape: { width: '40px', height: '22px' } },
  { value: '720*1280', name: '竖版 9:16', shape: { width: '16px', height: '28px' } },
]

const examples = [
  '一只在月球上弹吉他的橘猫，赛博朋克风格',
  '江南水乡的清晨，薄雾笼罩，水墨画风格',
  '未来城市的夜景，霓虹灯，雨后街道倒影',
  '可爱的柴犬穿着宇航服，漂浮在星空中',
]

function loadHistory(): ImageItem[] {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]') as ImageItem[]
    // 只保留已落盘的记录：远程 OSS 链接 24h 过期，未落盘的必然裂图
    return list.filter((i) => i.localPath)
  } catch {
    return []
  }
}

function saveHistory() {
  // 最多保留 30 条，避免 localStorage 膨胀
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value.slice(0, 30)))
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

async function generate() {
  const text = prompt.value.trim()
  if (!text || generating.value) return

  generating.value = true
  try {
    const res = (await imageApi.generate(text, size.value)) as GenerateResponse
    const item: ImageItem = {
      // 后端已自动落盘，优先用本地地址（永不过期）；落盘失败才走远程代理
      url: res.localUrl
        ? `${API_BASE}${res.localUrl}`
        : `${API_BASE}/api/image/view?url=${encodeURIComponent(res.url)}`,
      originUrl: res.url,
      localPath: res.localPath || '',
      prompt: res.prompt,
      size: res.size,
      createdAt: Date.now(),
    }
    currentImage.value = item
    history.value.unshift(item)
    saveHistory()
    ElMessage.success('图片生成成功')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  } finally {
    generating.value = false
  }
}

// 调大模型把口语描述扩写成专业绘画 prompt
async function optimizePrompt() {
  const text = prompt.value.trim()
  if (!text || optimizing.value) return
  optimizing.value = true
  try {
    const res = (await imageApi.optimize(text)) as { prompt: string }
    prompt.value = res.prompt
    ElMessage.success('描述已优化，可直接生成')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  } finally {
    optimizing.value = false
  }
}

// 下载走后端代理，跨域 OSS 链接直接 download 无效
// 文件名只取前 30 字，避免超长提示词拼出巨型 URL（后端也会再截断）
function downloadUrl(item: ImageItem): string {
  const target = item.originUrl || item.url
  const name = (item.prompt || 'image').slice(0, 30)
  return `${API_BASE}/api/image/download?url=${encodeURIComponent(target)}&name=${encodeURIComponent(name)}`
}

// 手动保存到本地 downloads/
async function saveToLocal(item: ImageItem) {
  if (saving.value || item.localPath) return
  saving.value = true
  try {
    const res = (await imageApi.save(item.originUrl || item.url, item.prompt)) as SaveResponse
    item.localPath = res.localPath
    // 保存成功后切换为本地地址展示，并同步历史记录
    item.url = res.localUrl
    const h = history.value.find((x) => x.createdAt === item.createdAt)
    if (h) {
      h.localPath = res.localPath
      h.url = res.localUrl
    }
    saveHistory()
    ElMessage.success('已保存到本地 downloads/ 目录')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  } finally {
    saving.value = false
  }
}

function clearHistory() {
  ElMessageBox.confirm('确定清空所有历史作品吗？', '提示', {
    confirmButtonText: '清空',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => {
      history.value = []
      saveHistory()
      ElMessage.success('已清空')
    })
    .catch(() => {})
}
</script>

<style scoped>
.image-page {
  display: flex;
  gap: 20px;
  height: calc(100vh - 100px);
}

/* ============ 左侧创作区 ============ */
.create-panel {
  width: 340px;
  flex-shrink: 0;
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 18px;
}

/* 标题图标：品牌渐变圆角徽章 */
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

/* 标题行：左侧标题 + 右侧「优化描述」按钮 */
.prompt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.prompt-input :deep(.el-textarea__inner) {
  background: #f7f8fa;
  border: 1px solid #eef0f3;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 14px;
  line-height: 1.6;
  transition: all 0.2s;
}

.prompt-input :deep(.el-textarea.is-focus .el-textarea__inner),
.prompt-input :deep(.el-textarea:focus-within .el-textarea__inner) {
  background: #fff;
  border-color: var(--brand-primary);
  box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.12);
}

/* 分区小标题：左侧品牌渐变条 */
.field-label {
  font-size: 13px;
  font-weight: 600;
  color: #606266;
  margin: 18px 0 10px;
  display: flex;
  align-items: center;
  gap: 7px;
}

.field-label::before {
  content: '';
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: var(--brand-gradient);
}

/* 尺寸选择 */
.size-options {
  display: flex;
  gap: 10px;
}

.size-option {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 6px;
  border: 1.5px solid #e4e7ed;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s;
}

.size-option:hover {
  border-color: #c6d9f1;
  transform: translateY(-1px);
}

.size-option.active {
  border-color: var(--brand-primary);
  background: rgba(99, 102, 241, 0.07);
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.15);
}

.size-shape {
  border: 2px solid #909399;
  border-radius: 4px;
}

.size-option.active .size-shape {
  border-color: var(--brand-primary);
}

.size-name {
  font-size: 12px;
  color: #606266;
}

/* 灵感参考 */
.examples {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.example-tag {
  font-size: 12px;
  color: #606266;
  background: #f4f4f5;
  border-radius: 999px;
  padding: 6px 12px;
  cursor: pointer;
  transition: all 0.2s;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: 1px solid transparent;
}

.example-tag:hover {
  background: var(--brand-soft-bg);
  color: var(--brand-primary-deep);
  border-color: rgba(99, 102, 241, 0.25);
  transform: translateY(-1px);
}

.generate-btn {
  margin-top: 22px;
  width: 100%;
  height: 44px;
  font-size: 15px;
  border-radius: 12px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
}

/* ============ 右侧结果区 ============ */
.result-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
}

.current-result {
  flex: 1;
  min-height: 0;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.result-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 60px 0;
  width: 100%;
}

/* 加载中：品牌渐变圆环 + 呼吸动画 */
.loading-icon-wrap {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 38px;
  color: #fff;
  box-shadow: 0 8px 24px rgba(99, 102, 241, 0.35);
  animation: pulse-breathe 2s ease-in-out infinite;
}

@keyframes pulse-breathe {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.06); opacity: 0.88; }
}

.result-image-wrap {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* 图片弹性收缩，底部操作栏（保存/下载）始终可见 */
.result-image {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.result-image :deep(img) {
  object-fit: contain;
}

.result-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  border-top: 1px solid #f0f2f5;
}

.result-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.result-saved {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: #52a43a;
  background: #f0f9eb;
  border: 1px solid #d9ecc9;
  padding: 6px 12px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
}

/* 下载按钮：品牌渐变胶囊，与全站主按钮风格统一 */
.result-download {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 500;
  color: #fff;
  background: var(--brand-gradient);
  padding: 7px 14px;
  border-radius: 999px;
  text-decoration: none;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3);
  transition: all 0.2s ease;
}

.result-download:hover {
  background: var(--brand-gradient-hover);
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4);
  transform: translateY(-1px);
  text-decoration: none;
}

.result-download:active {
  transform: translateY(0);
}

/* 长提示词：flex 子项需 min-width:0 才能收缩，最多两行后省略 */
.result-prompt {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: #909399;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-all;
  line-height: 1.5;
}

.result-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 20px;
}

/* 空状态：柔和渐变圆底图标 */
.empty-icon-wrap {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: linear-gradient(135deg, #eef0fe 0%, #f3eefe 100%);
  border: 1px solid rgba(99, 102, 241, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 42px;
  color: var(--brand-primary);
  margin-bottom: 4px;
}

.empty-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.empty-text {
  font-size: 13px;
  color: #909399;
  text-align: center;
  line-height: 1.6;
}

/* 历史记录：限高 + 内部滚动，不再挤压结果区 */
.history-section {
  flex-shrink: 0;
  max-height: 220px;
  overflow-y: auto;
  background: #fff;
  border-radius: 16px;
  padding: 18px 20px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06);
}

.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 14px;
}

.history-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.history-item {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  aspect-ratio: 1;
  background: #f4f4f5;
  transition: all 0.25s ease;
}

.history-item:hover {
  box-shadow: 0 8px 20px rgba(99, 102, 241, 0.2);
  transform: translateY(-2px);
}

.history-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.history-item:hover img {
  transform: scale(1.05);
}

.history-item-prompt {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 16px 8px 6px;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.7));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ============ 响应式 ============ */

/* 中屏：创作区收窄 */
@media (min-width: 640px) and (max-width: 900px) {
  .create-panel {
    width: 280px;
    padding: 18px;
  }
}

/* 小屏：双栏改单栏上下堆叠 */
@media (max-width: 639px) {
  .image-page {
    flex-direction: column;
    height: auto;
    min-height: calc(100vh - 80px);
    gap: 14px;
  }
  .create-panel {
    width: 100%;
    flex-shrink: 0;
    padding: 16px;
  }
  .current-result {
    min-height: 320px;
  }
  .result-meta {
    flex-wrap: wrap;
  }
  .history-section {
    max-height: none;
  }
  .history-grid {
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    gap: 8px;
  }
}
</style>
