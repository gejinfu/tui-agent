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

    <div v-if="total > 0" class="result-tip">
      共找到 <b>{{ total }}</b> 首相关歌曲，展示前 {{ songs.length }} 首
    </div>

    <el-table
      v-loading="loading"
      :data="songs"
      stripe
      class="music-table"
      empty-text="输入歌名或歌手开始搜索"
    >
      <el-table-column type="index" label="#" width="50" align="center" />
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
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { VideoPlay } from '@element-plus/icons-vue'
import { musicApi } from '../api'

const keyword = ref('')
const loading = ref(false)
const songs = ref([])
const total = ref(0)

const quickTags = ['晴天', '周杰伦', '七里香', '林俊杰']

function formatDuration(ms) {
  if (!ms) return '-'
  const totalSec = Math.floor(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = String(totalSec % 60).padStart(2, '0')
  return `${min}:${sec}`
}

async function handleSearch() {
  const kw = keyword.value.trim()
  if (!kw) {
    ElMessage.warning('请输入歌名或歌手')
    return
  }
  loading.value = true
  try {
    const res = await musicApi.search(kw)
    songs.value = res.songs
    total.value = res.total
    if (res.songs.length === 0) ElMessage.info('没有找到相关歌曲')
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

function searchTag(tag) {
  keyword.value = tag
  handleSearch()
}
</script>

<style scoped>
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
  color: #909399;
}

.quick-tag {
  cursor: pointer;
}

.result-tip {
  margin: 16px 0 10px;
  font-size: 13px;
  color: #606266;
}

.result-tip b {
  color: #409eff;
}

.music-table {
  width: 100%;
}

.song-name {
  font-weight: 500;
  color: #303133;
}
</style>
