<template>
  <el-container class="layout">
    <!-- 左侧侧边栏（≥640px 显示，640-900px 收起为图标栏） -->
    <el-aside :width="asideWidth" class="layout-aside">
      <div class="logo-area">
        <div class="logo-icon">🤖</div>
        <div class="logo-text-wrap">
          <span class="logo-text">TUI Agent</span>
          <span class="logo-sub">AI 工具面板</span>
        </div>
      </div>
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapsed"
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
        <el-menu-item index="/rag">
          <el-icon><Collection /></el-icon>
          <span>文档问答</span>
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

      <div class="aside-footer">
        <span class="aside-footer-dot"></span>
        服务运行中
      </div>
    </el-aside>

    <!-- 移动端抽屉菜单（<640px 使用） -->
    <el-drawer
      v-model="drawerVisible"
      direction="ltr"
      size="232px"
      :with-header="false"
      class="mobile-drawer"
    >
      <div class="drawer-logo-area">
        <div class="logo-icon">🤖</div>
        <div class="logo-text-wrap">
          <span class="logo-text">TUI Agent</span>
          <span class="logo-sub">AI 工具面板</span>
        </div>
      </div>
      <el-menu :default-active="activeMenu" router class="side-menu" @select="drawerVisible = false">
        <el-menu-item index="/chat">
          <el-icon><ChatDotRound /></el-icon>
          <span>AI 智能客服</span>
        </el-menu-item>
        <el-menu-item index="/image">
          <el-icon><Picture /></el-icon>
          <span>AI 生图</span>
        </el-menu-item>
        <el-menu-item index="/rag">
          <el-icon><Collection /></el-icon>
          <span>文档问答</span>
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
    </el-drawer>

    <el-container>
      <!-- 顶部 Header -->
      <el-header class="layout-header">
        <el-icon class="menu-toggle" @click="drawerVisible = true"><Expand /></el-icon>
        <div class="header-title-wrap">
          <div class="header-title">{{ currentTitle }}</div>
          <div class="header-sub">{{ currentSub }}</div>
        </div>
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

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ChatDotRound, Picture, TrendCharts, Aim, Headset, DataAnalysis, Expand, Collection } from '@element-plus/icons-vue'

const route = useRoute()
const activeMenu = computed(() => route.path)
const currentTitle = computed(() => route.meta?.title || 'TUI Agent')

// 每个页面的副标题说明
const SUB_TITLE: Record<string, string> = {
  '/chat': '与 Agent 多轮对话，自动调用工具完成任务',
  '/image': '输入文字描述，AI 生成图片',
  '/rag': '上传文档，基于内容智能问答',
  '/stock': 'A 股实时行情查询',
  '/weapon': '和平精英武器资料库',
  '/music': '网易云音乐搜索',
}
const currentSub = computed(() => SUB_TITLE[route.path] || '')

// 响应式：监听窗口宽度，切换侧边栏形态
const winWidth = ref(window.innerWidth)
const onResize = () => { winWidth.value = window.innerWidth }
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const isMobile = computed(() => winWidth.value < 640)
const isCollapsed = computed(() => winWidth.value >= 640 && winWidth.value <= 900)
const asideWidth = computed(() => (isCollapsed.value ? '64px' : '224px'))
const drawerVisible = ref(false)
</script>

<style scoped>
.layout {
  height: 100vh;
}

/* ============ 深色侧边栏 ============ */
.layout-aside {
  background: linear-gradient(180deg, #1c1f33 0%, #171a2b 100%);
  display: flex;
  flex-direction: column;
  position: relative;
}

/* 顶部氛围光晕 */
.layout-aside::before {
  content: '';
  position: absolute;
  top: -80px;
  left: -60px;
  width: 240px;
  height: 240px;
  background: radial-gradient(circle, rgba(99, 102, 241, 0.28), transparent 70%);
  pointer-events: none;
}

.logo-area {
  height: 64px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  position: relative;
}

.logo-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 19px;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.45);
}

.logo-text-wrap {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.logo-text {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0.4px;
}

.logo-sub {
  font-size: 11px;
  color: #8a8fa8;
}

/* 深色菜单 */
.side-menu {
  flex: 1;
  border-right: none;
  background: transparent;
  padding: 12px 10px;
}

.side-menu:not(.el-menu--collapse) {
  width: 100%;
}

.side-menu :deep(.el-menu) {
  background: transparent;
}

.side-menu :deep(.el-menu-item),
.side-menu :deep(.el-sub-menu__title) {
  color: #a3a8c2;
  border-radius: 10px;
  margin-bottom: 4px;
  height: 44px;
  line-height: 44px;
}

.side-menu :deep(.el-menu-item:hover),
.side-menu :deep(.el-sub-menu__title:hover) {
  background: rgba(255, 255, 255, 0.06);
  color: #e2e4f0;
}

.side-menu :deep(.el-menu-item.is-active) {
  background: var(--brand-gradient);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
}

/* 子菜单缩进项 */
.side-menu :deep(.el-sub-menu .el-menu-item) {
  min-width: 0;
  padding-left: 46px !important;
}

/* 底部状态 */
.aside-footer {
  padding: 14px 20px;
  font-size: 12px;
  color: #8a8fa8;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  align-items: center;
  gap: 8px;
}

.aside-footer-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 6px rgba(52, 211, 153, 0.8);
}

/* ============ 顶部 Header ============ */
.layout-header {
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--line-1);
  display: flex;
  align-items: center;
  padding: 0 28px;
  height: 64px;
}

/* 移动端菜单按钮（默认隐藏） */
.menu-toggle {
  display: none;
  font-size: 20px;
  color: var(--ink-2);
  cursor: pointer;
  margin-right: 14px;
  padding: 6px;
  border-radius: 8px;
  transition: background 0.2s;
}

.menu-toggle:hover {
  background: var(--brand-soft-bg);
  color: var(--brand-primary);
}

.header-title-wrap {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.header-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--ink-1);
  line-height: 1.35;
}

.header-sub {
  font-size: 12px;
  color: var(--ink-3);
}

/* ============ 主内容区 ============ */
.layout-main {
  background: var(--page-bg);
  padding: 20px;
  overflow-y: auto;
}

/* ============ 响应式断点 ============ */

/* 中屏（≤900px）：侧边栏收起为图标栏 */
@media (max-width: 900px) {
  .layout-aside {
    width: 64px !important;
  }
  .logo-area {
    padding: 0;
    justify-content: center;
  }
  .logo-text-wrap {
    display: none;
  }
  .aside-footer {
    justify-content: center;
    padding: 14px 0;
    font-size: 0;
    gap: 0;
  }
  .side-menu {
    padding: 12px 4px;
  }
}

/* 小屏（<640px）：隐藏侧边栏，显示抽屉菜单按钮 */
@media (max-width: 639px) {
  .layout-aside {
    display: none;
  }
  .menu-toggle {
    display: inline-flex;
  }
  .layout-header {
    padding: 0 16px;
    height: 56px;
  }
  .header-sub {
    display: none;
  }
  .layout-main {
    padding: 12px;
  }
}

/* 抽屉内菜单复用深色主题 */
.mobile-drawer :deep(.el-drawer__body) {
  padding: 0;
  background: linear-gradient(180deg, #1c1f33 0%, #171a2b 100%);
}

.drawer-logo-area {
  height: 64px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

/* 页面切换淡入淡出 + 轻微上浮 */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.fade-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.fade-leave-to {
  opacity: 0;
}
</style>
