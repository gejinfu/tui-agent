<template>
  <div class="image-page">
    <!-- 左侧：创作区 -->
    <div class="create-panel">
      <div class="panel-title">
        <el-icon><MagicStick /></el-icon>
        AI 生图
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
        <div v-if="generating" class="result-loading" v-loading="true" element-loading-text="AI 正在创作中…">
          <el-icon class="loading-icon"><Picture /></el-icon>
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
          <el-icon class="empty-icon"><Picture /></el-icon>
          <div class="empty-text">在左侧描述画面，点击「立即生成」开始创作</div>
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

<script setup>
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MagicStick, Picture, Promotion, Download, Delete, FolderChecked, FolderAdd } from '@element-plus/icons-vue'
import { imageApi } from '../api'

const HISTORY_KEY = 'tui-agent-image-history'

const prompt = ref('')
const size = ref('1024*1024')
const generating = ref(false)
const saving = ref(false)
const currentImage = ref(null)
const history = ref(loadHistory())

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

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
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
    const res = await imageApi.generate(text, size.value)
    const item = {
      // 展示走后端代理（远程 OSS 链接浏览器无法直连）
      url: `${API_BASE}/api/image/view?url=${encodeURIComponent(res.url)}`,
      originUrl: res.url,
      localPath: '',
      prompt: res.prompt,
      size: res.size,
      createdAt: Date.now(),
    }
    currentImage.value = item
    history.value.unshift(item)
    saveHistory()
    ElMessage.success('图片生成成功')
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    generating.value = false
  }
}

// 下载走后端代理，跨域 OSS 链接直接 download 无效
function downloadUrl(item) {
  const target = item.originUrl || item.url
  return `${API_BASE}/api/image/download?url=${encodeURIComponent(target)}&name=${encodeURIComponent(item.prompt || 'image')}`
}

// 手动保存到本地 downloads/
async function saveToLocal(item) {
  if (saving.value || item.localPath) return
  saving.value = true
  try {
    const res = await imageApi.save(item.originUrl || item.url, item.prompt)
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
    ElMessage.error(err.message)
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
  gap: 8px;
  margin-bottom: 18px;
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
  border-color: #409eff;
  box-shadow: 0 0 0 4px rgba(64, 158, 255, 0.12);
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  color: #606266;
  margin: 18px 0 10px;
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
}

.size-option.active {
  border-color: #409eff;
  background: rgba(64, 158, 255, 0.06);
}

.size-shape {
  border: 2px solid #909399;
  border-radius: 4px;
}

.size-option.active .size-shape {
  border-color: #409eff;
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
}

.example-tag:hover {
  background: #ecf5ff;
  color: #409eff;
}

.generate-btn {
  margin-top: 22px;
  width: 100%;
  height: 44px;
  font-size: 15px;
  border-radius: 12px !important;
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

.loading-icon {
  font-size: 48px;
  color: #c0c4cc;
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
}

.result-saved {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #67c23a;
}

.result-prompt {
  font-size: 13px;
  color: #909399;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-download {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #409eff;
  text-decoration: none;
}

.result-download:hover {
  text-decoration: underline;
}

.result-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 60px 20px;
}

.empty-icon {
  font-size: 56px;
  color: #dcdfe6;
}

.empty-text {
  font-size: 14px;
  color: #909399;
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
</style>
