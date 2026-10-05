<template>
  <router-view />
</template>

<script setup>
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

.el-card,
.step-card {
  border-radius: 12px;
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

.el-input-group__append .el-button.el-button--primary {
  border-radius: 0;
  padding-left: 16px;
  padding-right: 16px;
  box-shadow: none;
}

.suggestion-tag,
.quick-tag {
  border-radius: 999px;
}

.el-table {
  --el-table-border-color: #ebeef5;
  --el-table-header-bg-color: #fafbfc;
}

.el-table .el-table__cell {
  padding: 11px 0;
}

.el-table th.el-table__cell {
  background: #fafbfc;
  font-weight: 600;
  color: #303133;
}

.el-table .el-table__cell {
  border-bottom: 1px solid #ebeef5;
}

.el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell {
  background: #fafbfc;
}
</style>
