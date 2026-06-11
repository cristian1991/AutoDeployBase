<template>
  <div :class="`stats-card ${onClick ? 'clickable' : ''}`" @click="onClick?.()">
    <template v-if="loading">
      <div class="stats-loading">
        <span class="loading-bar"></span><span class="loading-bar short"></span>
      </div>
    </template>

    <template v-else>
      <div class="stats-header">
        <span class="stats-title">{{ title }}</span>
        <template v-if="icon">
          <span :class="`stats-icon icon-${icon}`"></span>
        </template>
      </div>
      <div class="stats-value">{{ value }}</div>

      <template v-if="change !== undefined || changeLabel">
        <div :class="`stats-change ${getTrendClass()}`">
          <template v-if="change !== undefined">
            <span class="change-arrow"></span>
            <span class="change-value">{{ formatChange() }}</span>
          </template>

          <template v-if="changeLabel">
            <span class="change-label">{{ changeLabel }}</span>
          </template>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
const props = defineProps([
  "trend",
  "change",
  "onClick",
  "loading",
  "title",
  "icon",
  "value",
  "changeLabel",
]);

function getTrendClass() {
  if (!props.trend) {
    if (props.change === undefined) return "";
    return props.change >= 0 ? "trend-up" : "trend-down";
  }
  return `trend-${props.trend}`;
}
function formatChange() {
  if (props.change === undefined) return "";
  const prefix = props.change >= 0 ? "+" : "";
  return `${prefix}${props.change}%`;
}
</script>