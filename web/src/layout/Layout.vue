<template>
  <el-container class="layout">
    <!-- 左侧侧边栏 -->
    <el-aside width="220px" class="layout-aside">
      <div class="logo-area">
        <span class="logo-icon">🤖</span>
        <span class="logo-text">GUI Agent</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        :collapse="false"
        router
        class="side-menu"
      >
        <el-menu-item index="/chat">
          <el-icon><ChatDotRound /></el-icon>
          <span>AI 智能客服</span>
        </el-menu-item>
        <el-menu-item index="/image">
          <el-icon><Picture /></el-icon>
          <span>AI 生图</span>
        </el-menu-item>

        <el-sub-menu index="data">
          <template #title>
            <el-icon><DataAnalysis /></el-icon>
            <span>数据查询</span>
          </template>
          <el-menu-item index="/stock">
            <el-icon><TrendCharts /></el-icon>
            <span>股票行情</span>
          </el-menu-item>
          <el-menu-item index="/weapon">
            <el-icon><Aim /></el-icon>
            <span>武器图鉴</span>
          </el-menu-item>
          <el-menu-item index="/music">
            <el-icon><Headset /></el-icon>
            <span>音乐搜索</span>
          </el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>

    <el-container>
      <!-- 顶部 Header -->
      <el-header class="layout-header">
        <div class="header-title">{{ currentTitle }}</div>
      </el-header>

      <!-- 主内容区 -->
      <el-main class="layout-main">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChatDotRound, Picture, TrendCharts, Aim, Headset, DataAnalysis } from '@element-plus/icons-vue'

const route = useRoute()
const activeMenu = computed(() => route.path)
const currentTitle = computed(() => route.meta?.title || 'TUI Agent')
</script>

<style scoped>
.layout {
  height: 100vh;
}

/* 侧边栏：浅色风格 */
.layout-aside {
  background: #fff;
  border-right: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
}

.logo-area {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-bottom: 1px solid #ebeef5;
}

.logo-icon {
  font-size: 24px;
}

.logo-text {
  font-size: 17px;
  font-weight: 700;
  color: #303133;
  letter-spacing: 0.5px;
}

.side-menu {
  flex: 1;
  border-right: none;
}

.side-menu:not(.el-menu--collapse) {
  width: 100%;
}

/* 顶部 Header */
.layout-header {
  background: #fff;
  border-bottom: 1px solid #ebeef5;
  display: flex;
  align-items: center;
  padding: 0 24px;
  height: 60px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

/* 主内容区 */
.layout-main {
  background: #f5f7fa;
  padding: 20px;
  overflow-y: auto;
}

/* 页面切换淡入淡出 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
