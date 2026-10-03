<template>
  <el-container class="app-container">
    <el-header class="app-header">
      <div class="logo">🤖 TUI Agent 工具面板</div>
      <div class="subtitle">基于百炼大模型 + 本地工具的数据查询演示</div>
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
</style>

<style scoped>
.app-container {
  min-height: 100vh;
}

.app-header {
  display: flex;
  align-items: baseline;
  gap: 16px;
  height: 64px;
  background: linear-gradient(135deg, #409eff 0%, #337ecc 100%);
  color: #fff;
  padding: 0 32px;
}

.logo {
  font-size: 20px;
  font-weight: 600;
}

.subtitle {
  font-size: 13px;
  opacity: 0.85;
}

.app-main {
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  padding: 20px 24px;
}

.main-tabs {
  background: #fff;
  border-radius: 8px;
  padding: 8px 24px 24px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
</style>
