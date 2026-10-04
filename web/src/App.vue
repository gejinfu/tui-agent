<template>
  <el-container class="app-container">
    <el-header class="app-header">
      <div class="app-header-inner">
        <div class="brand">
          <div class="logo">🤖 TUI Agent 工具面板</div>
          <div class="subtitle">基于百炼大模型 + 本地工具的数据查询演示</div>
        </div>
      </div>
    </el-header>

    <el-main class="app-main">
      <el-tabs v-model="activeTab" class="main-tabs">
        <el-tab-pane label="Agent 对话" name="chat">
          <ChatView v-if="activeTab === 'chat'" />
        </el-tab-pane>
        <el-tab-pane label="股票行情" name="stock">
          <StockView v-if="activeTab === 'stock'" />
        </el-tab-pane>
        <el-tab-pane label="和平精英武器图鉴" name="weapon">
          <WeaponView v-if="activeTab === 'weapon'" />
        </el-tab-pane>
        <el-tab-pane label="音乐搜索" name="music">
          <MusicView v-if="activeTab === 'music'" />
        </el-tab-pane>
      </el-tabs>
    </el-main>
  </el-container>
</template>

<script setup>
import { ref } from 'vue'
import ChatView from './views/ChatView.vue'
import StockView from './views/StockView.vue'
import WeaponView from './views/WeaponView.vue'
import MusicView from './views/MusicView.vue'

const activeTab = ref('chat')
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background-color: #f5f7fa;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* ============ 全局视觉规范 ============ */

/* 卡片大圆角：主面板、el-card、对话工具卡片 */
.main-tabs,
.el-card,
.step-card {
  border-radius: 12px;
}

/* 按钮统一为圆弧形胶囊（圆形图标按钮 / 文字按钮除外） */
.el-button:not(.is-circle):not(.is-text):not(.is-link) {
  border-radius: 999px;
  padding-left: 20px;
  padding-right: 20px;
}

/* 主按钮：清晰的蓝色渐变 + 常规小圆角（不使用胶囊形） */
.el-button--primary:not(.is-text):not(.is-link):not(.is-circle) {
  border-radius: var(--el-border-radius-base);
  padding-left: 18px;
  padding-right: 18px;
  background: linear-gradient(135deg, #409eff 0%, #2b6cb0 100%);
  border-color: #2b6cb0;
  box-shadow: 0 2px 6px rgba(64, 158, 255, 0.28);
}

.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):hover,
.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):focus {
  background: linear-gradient(135deg, #66b1ff 0%, #3a85c9 100%);
  border-color: #3a85c9;
}

.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):active {
  background: linear-gradient(135deg, #3a8ee6 0%, #235c96 100%);
  border-color: #235c96;
}

.el-button--primary.is-disabled:not(.is-text):not(.is-link):not(.is-circle),
.el-button--primary.is-disabled:not(.is-text):not(.is-link):not(.is-circle):hover {
  background: #a0cfff;
  border-color: #a0cfff;
  box-shadow: none;
}

/* 输入框右侧拼接的搜索按钮与输入框贴合（覆盖主按钮圆角） */
.el-input-group__append .el-button.el-button--primary {
  border-radius: 0;
  padding-left: 16px;
  padding-right: 16px;
  box-shadow: none;
}

/* 可点击的标签也胶囊化 */
.suggestion-tag,
.quick-tag {
  border-radius: 999px;
}

/* 表格：浅灰细线、表头底色、行高统一 */
.el-table {
  --el-table-border-color: #ebeef5;
  --el-table-header-bg-color: #fafbfc;
}

/* 表头与内容列宽对齐（padding 一致），表头浅灰底 */
.el-table .el-table__cell {
  padding: 11px 0;
}

.el-table th.el-table__cell {
  background: #fafbfc;
  font-weight: 600;
  color: #303133;
}

/* 每行下边框使用浅灰细线 */
.el-table .el-table__cell {
  border-bottom: 1px solid #ebeef5;
}

/* 隔行变色，方便阅读 */
.el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell {
  background: #fafbfc;
}
</style>

<style scoped>
.app-container {
  min-height: 100vh;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  height: 72px;
  padding: 0;
  background: linear-gradient(135deg, #409eff 0%, #337ecc 100%);
  color: #fff;
  box-shadow: 0 2px 10px rgba(51, 126, 204, 0.22);
}

/* 内容与主内容区共用 1120px 居中容器，保证左右对齐 */
.app-header-inner {
  max-width: 1120px;
  width: 100%;
  height: 100%;
  margin: 0 auto;
  padding: 0 24px;
  display: flex;
  align-items: center;
}

.brand {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}

.logo {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.subtitle {
  font-size: 13px;
  line-height: 1.3;
  opacity: 0.85;
}

.app-main {
  max-width: 1120px;
  width: 100%;
  margin: 0 auto;
  padding: 32px 24px;
}

.main-tabs {
  background: #fff;
  border-radius: 12px;
  padding: 8px 24px 24px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
</style>
