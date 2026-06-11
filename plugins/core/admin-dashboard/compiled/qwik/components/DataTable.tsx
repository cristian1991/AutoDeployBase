import { $, Fragment, component$, h, useStore } from "@builder.io/qwik";

export const getIdKey = function getIdKey(props, state) {
  return props.idKey || "id";
};
export const isSelected = function isSelected(props, state, row) {
  const id = row[state.getIdKey()];
  const selected = props.selectedIds || state.selectedIds;
  return selected.includes(id);
};
export const isAllSelected = function isAllSelected(props, state) {
  if (!props.data || props.data.length === 0) return false;
  const selected = props.selectedIds || state.selectedIds;
  return props.data.every((row) => selected.includes(row[state.getIdKey()]));
};
export const toggleSelectAll = function toggleSelectAll(props, state) {
  const idKey = state.getIdKey();
  if (state.isAllSelected()) {
    state.selectedIds = [];
    props.onSelect?.([]);
  } else {
    const allIds = props.data.map((row) => row[idKey]);
    state.selectedIds = allIds;
    props.onSelect?.(allIds);
  }
};
export const toggleSelect = function toggleSelect(props, state, row) {
  const id = row[state.getIdKey()];
  const selected = props.selectedIds || state.selectedIds;
  if (selected.includes(id)) {
    const newSelected = selected.filter((s) => s !== id);
    state.selectedIds = newSelected;
    props.onSelect?.(newSelected);
  } else {
    const newSelected = [...selected, id];
    state.selectedIds = newSelected;
    props.onSelect?.(newSelected);
  }
};
export const handleSort = function handleSort(props, state, column) {
  if (!column.sortable) return;
  const newDirection =
    props.sortKey === column.key && props.sortDirection === "asc"
      ? "desc"
      : "asc";
  props.onSort?.(column.key, newDirection);
};
export const getCellValue = function getCellValue(props, state, row, column) {
  return row[column.key];
};
export const DataTable = component$((props) => {
  const state = useStore({ selectedIds: [] });

  return (
    <div class="data-table-container">
      {props.loading ? (
        <div class="table-loading">
          <span class="loading-spinner"></span>
          <span>Loading...</span>
        </div>
      ) : null}
      <table class="data-table">
        <thead>
          <tr>
            {props.selectable ? (
              <th class="checkbox-cell">
                <input
                  type="checkbox"
                  class="table-checkbox"
                  checked={state.isAllSelected()}
                  onChange$={$((event) => state.toggleSelectAll())}
                />
              </th>
            ) : null}
            {(props.columns || []).map((column) => {
              return (
                <th
                  key={column.key}
                  class={`table-header ${column.sortable ? "sortable" : ""} ${
                    props.sortKey === column.key ? "sorted" : ""
                  }`}
                  style={
                    column.width
                      ? {
                          width: column.width,
                        }
                      : {}
                  }
                  onClick$={$((event) => state.handleSort(column))}
                >
                  <span class="header-content">
                    {column.label}
                    {column.sortable ? (
                      <span
                        class={`sort-icon ${
                          props.sortKey === column.key
                            ? props.sortDirection
                            : ""
                        }`}
                      ></span>
                    ) : null}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {props.data && props.data.length > 0 ? (
            (props.data || []).map((row, index) => {
              return (
                <tr
                  key={row[state.getIdKey()] || index}
                  class={`table-row ${state.isSelected(row) ? "selected" : ""}`}
                  onClick$={$((event) => props.onRowClick?.(row))}
                >
                  {props.selectable ? (
                    <td class="checkbox-cell">
                      <input
                        type="checkbox"
                        class="table-checkbox"
                        checked={state.isSelected(row)}
                        onChange$={$((event) => state.toggleSelect(row))}
                        onClick$={$((event) => e.stopPropagation())}
                      />
                    </td>
                  ) : null}
                  {(props.columns || []).map((column) => {
                    return (
                      <td class="table-cell" key={column.key}>
                        {state.getCellValue(row, column)}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          ) : (
            <tr class="empty-row">
              <td
                class="empty-cell"
                colSpan={
                  props.selectable
                    ? props.columns.length + 1
                    : props.columns.length
                }
              >
                {props.emptyMessage || "No data available"}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
});

export default DataTable;
