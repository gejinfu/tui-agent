<template>
  <div class="music-view">
    <el-input
      v-model="keyword"
      placeholder="输入歌名或歌手，如 晴天、周杰伦、七里香"
      clearable
      class="search-input"
      @keyup.enter="handleSearch"
    >
      <template #append>
        <el-button type="primary" :loading="loading" @click="handleSearch">搜索</el-button>
      </template>
    </el-input>

    <div class="quick-tags">
      <span class="quick-label">热门搜索：</span>
      <el-tag
        v-for="tag in quickTags"
        :key="tag"
        class="quick-tag"
        effect="plain"
        @click="searchTag(tag)"
      >
        {{ tag }}
      </el-tag>
    </div>

    <div v-if="searched" class="result-tip">
      共找到 <b>{{ total }}</b> 首相关歌曲，第 {{ currentPage }} / {{ totalPages }} 页
    </div>

    <el-table
      v-loading="loading"
      :data="songs"
      stripe
      class="music-table"
      empty-text="输入歌名或歌手开始搜索"
    >
      <el-table-column label="#" width="60" align="center">
        <template #default="{ $index }">{{ (currentPage - 1) * pageSize + $index + 1 }}</template>
      </el-table-column>
      <el-table-column prop="name" label="歌曲" min-width="200">
        <template #default="{ row }">
          <span class="song-name">《{{ row.name }}》</span>
        </template>
      </el-table-column>
      <el-table-column prop="artists" label="歌手" min-width="140" />
      <el-table-column prop="album" label="专辑" min-width="180" show-overflow-tooltip />
      <el-table-column label="时长" width="90" align="center">
        <template #default="{ row }">{{ formatDuration(row.duration) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="100" align="center">
        <template #default="{ row }">
          <el-link type="primary" :href="row.url" target="_blank" :underline="false">
            <el-icon><VideoPlay /></el-icon>
            播放
          </el-link>
        </template>
      </el-table-column>
    </el-table>

    <div v-if="total > 0" class="pagination-wrap">
      <el-pagination
        :current-page="currentPage"
        :page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next, jumper"
        background
        @current-change="handlePageChange"
        @size-change="handleSizeChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { VideoPlay } from '@element-plus/icons-vue'
import { musicApi } from '../api'

/** 歌曲信息 */
interface Song {
  id: number
  name: string
  artists: string
  album: string
  duration: number
  url: string
}

/** 搜索接口响应 */
interface MusicSearchResponse {
  total: number
  page: number
  pageSize: number
  songs: Song[]
}

const keyword = ref('')
const loading = ref(false)
const songs = ref<Song[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(10)
const searched = ref(false)
// 已提交搜索的关键词，翻页时复用（输入框内容变化不影响当前结果）
const activeKeyword = ref('')

const quickTags = ['晴天', '周杰伦', '七里香', '林俊杰']

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

function formatDuration(ms: number): string {
  if (!ms) return '-'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = String(totalSec % 60).padStart(2, '0')
  return `${min}:${sec}`
}

async function fetchSongs() {
  loading.value = true
  try {
    const res = (await musicApi.search(activeKeyword.value, currentPage.value, pageSize.value)) as MusicSearchResponse
    songs.value = res.songs
    total.value = res.total
    // 以后端回写的页码为准
    currentPage.value = res.page
    pageSize.value = res.pageSize
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  } finally {
    loading.value = false
  }
}

// 新搜索：关键词变化时重置到第一页
function handleSearch() {
  const kw = keyword.value.trim()
  if (!kw) {
    ElMessage.warning('请输入歌名或歌手')
    return
  }
  activeKeyword.value = kw
  searched.value = true
  currentPage.value = 1
  fetchSongs()
}

// 翻页（含分页器跳转页码、上一页/下一页）
function handlePageChange(page: number) {
  currentPage.value = page
  fetchSongs()
}

// 改变每页条数后回到第一页重新查询
function handleSizeChange(size: number) {
  pageSize.value = size
  currentPage.value = 1
  fetchSongs()
}

function searchTag(tag: string) {
  keyword.value = tag
  handleSearch()
}
</script>

<style scoped>
.music-view {
  animation: page-fade-in 0.3s ease;
}

.search-input {
  max-width: 560px;
}

.quick-tags {
  margin-top: 12px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.quick-label {
  font-size: 13px;
  color: var(--ink-3);
}

.quick-tag {
  cursor: pointer;
}

.result-tip {
  margin: 16px 0 10px;
  font-size: 13px;
  color: var(--ink-2);
}

.result-tip b {
  color: var(--brand-primary);
}

.music-table {
  width: 100%;
  box-shadow: var(--card-shadow);
  overflow-x: auto;
}

.song-name {
  font-weight: 500;
  color: var(--ink-1);
}

.pagination-wrap {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

/* ============ 响应式 ============ */
@media (max-width: 639px) {
  .search-input {
    max-width: 100%;
  }
  .pagination-wrap {
    justify-content: center;
  }
  /* 分页器小屏简化布局 */
  .pagination-wrap :deep(.el-pagination__jump),
  .pagination-wrap :deep(.el-pagination__sizes) {
    display: none;
  }
}
</style>
