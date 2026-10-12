<template>
  <router-view />
</template>

<script setup lang="ts">
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* ============ 品牌设计规范 ============ */
:root {
  /* 品牌主色：靛蓝 → 紫罗兰 */
  --brand-primary: #6366f1;
  --brand-primary-deep: #4f46e5;
  --brand-violet: #8b5cf6;
  --brand-gradient: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
  --brand-gradient-hover: linear-gradient(135deg, #818cf8 0%, #a78bfa 100%);
  --brand-gradient-active: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  --brand-soft-bg: #eef0fe;

  /* 中性色 */
  --ink-1: #1f2430;
  --ink-2: #4b5563;
  --ink-3: #9ca3af;
  --line-1: #eef0f4;
  --page-bg: #f4f6fb;

  /* 卡片 */
  --card-radius: 14px;
  --card-shadow: 0 2px 12px rgba(31, 36, 48, 0.05);
  --card-shadow-hover: 0 10px 30px rgba(99, 102, 241, 0.14);

  /* Element Plus 主色覆盖为品牌色 */
  --el-color-primary: #6366f1;
  --el-color-primary-light-3: #8b8cf4;
  --el-color-primary-light-5: #a9aaf7;
  --el-color-primary-light-7: #c8c9fa;
  --el-color-primary-light-8: #d9d9fb;
  --el-color-primary-light-9: #e9e9fd;
  --el-color-primary-dark-2: #4f46e5;
}

body {
  background-color: var(--page-bg);
  color: var(--ink-1);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* ============ 全局滚动条 ============ */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-thumb {
  background: #d3d6e0;
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: #b6bac8;
}
::-webkit-scrollbar-track {
  background: transparent;
}

/* ============ Element Plus 组件统一 ============ */

.el-card,
.step-card {
  border-radius: var(--card-radius);
  border: 1px solid var(--line-1);
  box-shadow: var(--card-shadow);
}

.el-button:not(.is-circle):not(.is-text):not(.is-link) {
  border-radius: 999px;
  padding-left: 20px;
  padding-right: 20px;
}

.el-button--primary:not(.is-text):not(.is-link):not(.is-circle) {
  border-radius: var(--el-border-radius-base);
  padding-left: 18px;
  padding-right: 18px;
  background: var(--brand-gradient);
  border: none;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.32);
  transition: all 0.25s ease;
}

.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):hover,
.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):focus {
  background: var(--brand-gradient-hover);
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4);
  transform: translateY(-1px);
}

.el-button--primary:not(.is-text):not(.is-link):not(.is-circle):active {
  background: var(--brand-gradient-active);
  transform: translateY(0);
}

.el-button--primary.is-disabled:not(.is-text):not(.is-link):not(.is-circle),
.el-button--primary.is-disabled:not(.is-text):not(.is-link):not(.is-circle):hover {
  background: #c8c9fa;
  box-shadow: none;
  transform: none;
}

.el-input-group__append .el-button.el-button--primary {
  border-radius: 0;
  padding-left: 16px;
  padding-right: 16px;
  box-shadow: none;
  transform: none;
}

.suggestion-tag,
.quick-tag {
  border-radius: 999px;
  transition: all 0.2s ease;
}

.quick-tag:hover {
  color: var(--brand-primary);
  border-color: var(--el-color-primary-light-5);
  background: var(--brand-soft-bg);
  transform: translateY(-1px);
}

.el-table {
  --el-table-border-color: var(--line-1);
  --el-table-header-bg-color: #fafbfd;
  --el-table-row-hover-bg-color: var(--brand-soft-bg);
  border-radius: var(--card-radius);
}

.el-table .el-table__cell {
  padding: 11px 0;
  border-bottom: 1px solid var(--line-1);
}

.el-table th.el-table__cell {
  background: #fafbfd;
  font-weight: 600;
  color: var(--ink-1);
}

.el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell {
  background: #fafbfd;
}

/* 分页器主色跟随品牌 */
.el-pagination.is-background .el-pager li.is-active {
  background: var(--brand-gradient);
}

/* 页面内容淡入 */
@keyframes page-fade-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
