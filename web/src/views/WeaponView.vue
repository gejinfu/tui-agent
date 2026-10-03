<template>
  <div class="weapon-view">
    <div class="toolbar">
      <el-radio-group v-model="category" @change="loadWeapons">
        <el-radio-button label="">全部</el-radio-button>
        <el-radio-button v-for="c in categories" :key="c" :label="c" />
      </el-radio-group>

      <el-input
        v-model="searchName"
        placeholder="按名称/别名查询，如 98k、狗杂、短剑、大菠萝"
        clearable
        class="search-input"
        @keyup.enter="handleSearch"
      >
        <template #append>
          <el-button type="primary" :loading="searching" @click="handleSearch">查详情</el-button>
        </template>
      </el-input>
    </div>

    <div v-loading="loading" class="weapon-grid">
      <el-card
        v-for="w in weapons"
        :key="w.name"
        class="weapon-card"
        shadow="hover"
        @click="showDetail(w.name)"
      >
        <div class="weapon-title">
          <span class="weapon-name">{{ w.name }}</span>
          <el-tag size="small" effect="plain">{{ w.category }}</el-tag>
        </div>
        <div class="weapon-meta">
          <span>伤害 <b>{{ w.damage }}</b></span>
          <span>射速 <b>{{ w.rpm === '-' ? '栓动' : w.rpm }}</b></span>
          <span>弹匣 <b>{{ w.mag }}</b></span>
        </div>
        <div class="weapon-ammo">弹药：{{ w.ammo }}</div>
      </el-card>
    </div>

    <el-empty v-if="!loading && weapons.length === 0" description="该分类暂无武器数据" />

    <!-- 武器详情抽屉 -->
    <el-drawer v-model="drawerVisible" :title="detail?.name || '武器详情'" size="420px">
      <template v-if="detail">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="分类">{{ detail.category }}</el-descriptions-item>
          <el-descriptions-item label="别名">
            <el-tag v-for="a in detail.aliases" :key="a" size="small" class="alias-tag">{{ a }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="弹药类型">{{ detail.ammo }}</el-descriptions-item>
          <el-descriptions-item label="单发基础伤害">
            <span class="damage-value">{{ detail.damage }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="射速">
            {{ detail.rpm === '-' ? '栓动/半自动（无连发射速）' : detail.rpm + ' 发/分钟' }}
          </el-descriptions-item>
          <el-descriptions-item label="弹匣容量">{{ detail.mag }}</el-descriptions-item>
          <el-descriptions-item label="开火模式">{{ detail.modes }}</el-descriptions-item>
          <el-descriptions-item label="获取方式">{{ detail.source }}</el-descriptions-item>
          <el-descriptions-item label="使用特点">{{ detail.features }}</el-descriptions-item>
        </el-descriptions>
        <el-alert
          title="数值为社区通用参考值，游戏版本更新可能调整，以游戏内为准"
          type="warning"
          :closable="false"
          show-icon
          class="tip"
        />
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { weaponApi } from '../api'

const categories = ['突击步枪', '冲锋枪', '狙击枪', '精确射手步枪', '轻机枪']

const category = ref('')
const weapons = ref([])
const loading = ref(false)
const searchName = ref('')
const searching = ref(false)

const drawerVisible = ref(false)
const detail = ref(null)

async function loadWeapons() {
  loading.value = true
  try {
    const res = await weaponApi.list(category.value)
    weapons.value = res.data
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

async function showDetail(name) {
  try {
    const res = await weaponApi.detail(name)
    detail.value = res.data
    drawerVisible.value = true
  } catch (err) {
    ElMessage.error(err.message)
  }
}

async function handleSearch() {
  const name = searchName.value.trim()
  if (!name) {
    ElMessage.warning('请输入武器名称或别名')
    return
  }
  searching.value = true
  try {
    await showDetail(name)
  } finally {
    searching.value = false
  }
}

onMounted(loadWeapons)
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.search-input {
  max-width: 380px;
}

.weapon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
  min-height: 200px;
}

.weapon-card {
  cursor: pointer;
  transition: transform 0.15s;
}

.weapon-card:hover {
  transform: translateY(-2px);
}

.weapon-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.weapon-name {
  font-size: 16px;
  font-weight: 600;
}

.weapon-meta {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #606266;
  margin-bottom: 8px;
}

.weapon-meta b {
  color: #303133;
}

.weapon-ammo {
  font-size: 12px;
  color: #909399;
}

.alias-tag {
  margin-right: 6px;
  margin-bottom: 4px;
}

.damage-value {
  font-size: 18px;
  font-weight: 700;
  color: #f56c6c;
}

.tip {
  margin-top: 16px;
}
</style>
