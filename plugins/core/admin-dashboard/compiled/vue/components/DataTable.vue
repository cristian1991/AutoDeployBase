<template>
  <div class="data-table-container">
    <template v-if="loading">
      <div class="table-loading">
        <span class="loading-spinner"></span><span>Loading...</span>
      </div>
    </template>

    <table class="data-table">
      <thead>
        <tr>
          <template v-if="selectable">
            <th class="checkbox-cell">
              <input
                type="checkbox"
                class="table-checkbox"
                :checked="isAllSelected()"
                @change="toggleSelectAll()"
              />
            </th>
          </template>

          <template :key="column.key" v-for="(column, index) in columns">
            <th
              :class="`table-header ${column.sortable ? 'sortable' : ''} ${
                sortKey === column.key ? 'sorted' : ''
              }`"
              :style="
                column.width
                  ? {
                      width: column.width,
                    }
                  : {}
              "
              @click="handleSort(column)"
            >
              <span class="header-content"
                >{{ column.label }}
                <template v-if="column.sortable">
                  <span
                    :class="`sort-icon ${
                      sortKey === column.key ? sortDirection : ''
                    }`"
                  ></span>
                </template>
              </span>
            </th>
          </template>
        </tr>
      </thead>
      <tbody>
        <template v-if="data && data.length > 0">
          <template
            :key="row[getIdKey()] || index"
            v-for="(row, index) in data"
          >
            <tr
              :class="`table-row ${isSelected(row) ? 'selected' : ''}`"
              @click="onRowClick?.(row)"
            >
              <template v-if="selectable">
                <td class="checkbox-cell">
                  <input
                    type="checkbox"
                    class="table-checkbox"
                    :checked="isSelected(row)"
                    @change="toggleSelect(row)"
                    @click="$event.stopPropagation()"
                  />
                </td>
              </template>

              <template :key="column.key" v-for="(column, index) in columns">
                <td class="table-cell">{{ getCellValue(row, column) }}</td>
              </template>
            </tr>
          </template>
        </template>

        <template v-else>
          <tr class="empty-row">
            <td
              class="empty-cell"
              :colSpan="selectable ? columns.length + 1 : columns.length"
            >
              {{ emptyMessage || "No data available" }}
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref } from "vue";

const props = defineProps([
  "idKey",
  "selectedIds",
  "data",
  "onSelect",
  "sortKey",
  "sortDirection",
  "onSort",
  "loading",
  "selectable",
  "columns",
  "emptyMessage",
  "onRowClick",
]);
const selectedIds = ref([]);

function getIdKey() {
  return props.idKey || "id";
}
function isSelected(row) {
  const id = row[getIdKey()];
  const selected = props.selectedIds || selectedIds.value;
  return selected.includes(id);
}
function isAllSelected() {
  if (!props.data || props.data.length === 0) return false;
  const selected = props.selectedIds || selectedIds.value;
  return props.data.every((row) => selected.includes(row[getIdKey()]));
}
function toggleSelectAll() {
  const idKey = getIdKey();
  if (isAllSelected()) {
    selectedIds.value = [];
    props.onSelect?.([]);
  } else {
    const allIds = props.data.map((row) => row[idKey]);
    selectedIds.value = allIds;
    props.onSelect?.(allIds);
  }
}
function toggleSelect(row) {
  const id = row[getIdKey()];
  const selected = props.selectedIds || selectedIds.value;
  if (selected.includes(id)) {
    const newSelected = selected.filter((s) => s !== id);
    selectedIds.value = newSelected;
    props.onSelect?.(newSelected);
  } else {
    const newSelected = [...selected, id];
    selectedIds.value = newSelected;
    props.onSelect?.(newSelected);
  }
}
function handleSort(column) {
  if (!column.sortable) return;
  const newDirection =
    props.sortKey === column.key && props.sortDirection === "asc"
      ? "desc"
      : "asc";
  props.onSort?.(column.key, newDirection);
}
function getCellValue(row, column) {
  return row[column.key];
}
</script>