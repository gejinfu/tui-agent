<template>
  <div class="stock-view">
    <el-input
      v-model="keyword"
      placeholder="输入股票代码或名称，如 600519、茅台、平安银行"
      clearable
      class="search-input"
      @keyup.enter="handleSearch"
    >
      <template #append>
        <el-button type="primary" :loading="loading" @click="handleSearch">查询行情</el-button>
      </template>
    </el-input>

    <div class="quick-tags">
      <span class="quick-label">快捷查询：</span>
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

    <el-card v-if="quote" class="quote-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div>
            <span class="stock-name">{{ quote.name }}</span>
            <el-tag size="small" type="info" effect="plain" class="stock-code">
              {{ quote.code }}.{{ quote.market }}
            </el-tag>
          </div>
          <span class="data-time" v-if="quote.dataTime">{{ quote.dataTime }}</span>
        </div>
      </template>

      <div class="price-row">
        <span class="price" :class="priceType">{{ quote.price }}</span>
        <span class="change" :class="priceType">
          {{ quote.change }}（{{ quote.pct }}%）
        </span>
        <el-tag :type="priceType === 'up' ? 'danger' : priceType === 'down' ? 'success' : 'info'" size="small">
          {{ priceType === 'up' ? '上涨' : priceType === 'down' ? '下跌' : '平盘' }}
        </el-tag>
      </div>

      <el-descriptions :column="3" border class="quote-desc">
        <el-descriptions-item label="今开">{{ quote.open }}</el-descriptions-item>
        <el-descriptions-item label="最高">{{ quote.high }}</el-descriptions-item>
        <el-descriptions-item label="最低">{{ quote.low }}</el-descriptions-item>
        <el-descriptions-item label="昨收">{{ quote.prevClose }}</el-descriptions-item>
        <el-descriptions-item label="成交量">{{ wanShou }} 万手</el-descriptions-item>
        <el-descriptions-item label="成交额">{{ yiAmount }} 亿元</el-descriptions-item>
        <el-descriptions-item label="换手率">{{ quote.turnoverRate || '-' }}%</el-descriptions-item>
        <el-descriptions-item label="市盈率">{{ quote.pe || '-' }}</el-descriptions-item>
        <el-descriptions-item label="市净率">{{ quote.pb || '-' }}</el-descriptions-item>
        <el-descriptions-item label="总市值" :span="3">{{ quote.totalMv || '-' }} 亿元</el-descriptions-item>
      </el-descriptions>

      <el-alert
        title="非交易时段展示的是最近一个交易日的收盘数据，数据来自公开行情接口，仅供学习参考"
        type="info"
        :closable="false"
        show-icon
        class="tip"
      />
    </el-card>

    <el-empty v-else-if="!loading" description="输入股票代码或名称开始查询" />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { stockApi } from '../api'

const keyword = ref('')
const loading = ref(false)
const quote = ref(null)

const quickTags = ['贵州茅台', '平安银行', '600519', '000001']

// A 股习惯：红涨绿跌
const priceType = computed(() => {
  const pct = Number(quote.value?.pct)
  if (!pct) return 'flat'
  return pct > 0 ? 'up' : 'down'
})

const wanShou = computed(() => {
  if (!quote.value?.volumeHands) return '-'
  return (quote.value.volumeHands / 10000).toFixed(2)
})

const yiAmount = computed(() => {
  if (!quote.value?.amountWan) return '-'
  return (quote.value.amountWan / 10000).toFixed(2)
})

async function handleSearch() {
  const kw = keyword.value.trim()
  if (!kw) {
    ElMessage.warning('请输入股票代码或名称')
    return
  }
  loading.value = true
  quote.value = null
  try {
    const res = await stockApi.query(kw)
    quote.value = res.data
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

.quote-card {
  margin-top: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stock-name {
  font-size: 18px;
  font-weight: 600;
  margin-right: 8px;
}

.stock-code {
  margin-right: 8px;
}

.data-time {
  font-size: 12px;
  color: #909399;
}

.price-row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 20px;
}

.price {
  font-size: 36px;
  font-weight: 700;
}

.change {
  font-size: 16px;
  font-weight: 600;
}

.up {
  color: #f56c6c;
}

.down {
  color: #67c23a;
}

.flat {
  color: #909399;
}

.quote-desc {
  margin-bottom: 16px;
}

.tip {
  margin-top: 4px;
}
</style>
