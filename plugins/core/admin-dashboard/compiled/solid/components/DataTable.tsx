import { Show, For, createSignal, createMemo } from "solid-js";

function DataTable(props) {
  const [selectedIds, setSelectedIds] = createSignal([]);

  function getIdKey() {
    return props.idKey || "id";
  }

  function isSelected(row) {
    const id = row[getIdKey()];
    const selected = props.selectedIds || selectedIds();
    return selected.includes(id);
  }

  function isAllSelected() {
    if (!props.data || props.data.length === 0) return false;
    const selected = props.selectedIds || selectedIds();
    return props.data.every((row) => selected.includes(row[getIdKey()]));
  }

  function toggleSelectAll() {
    const idKey = getIdKey();
    if (isAllSelected()) {
      setSelectedIds([]);
      props.onSelect?.([]);
    } else {
      const allIds = props.data.map((row) => row[idKey]);
      setSelectedIds(allIds);
      props.onSelect?.(allIds);
    }
  }

  function toggleSelect(row) {
    const id = row[getIdKey()];
    const selected = props.selectedIds || selectedIds();
    if (selected.includes(id)) {
      const newSelected = selected.filter((s) => s !== id);
      setSelectedIds(newSelected);
      props.onSelect?.(newSelected);
    } else {
      const newSelected = [...selected, id];
      setSelectedIds(newSelected);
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

  return (
    <>
      <div class="data-table-container">
        <Show when={props.loading}>
          <div class="table-loading">
            <span class="loading-spinner"></span>
            <span>Loading...</span>
          </div>
        </Show>
        <table class="data-table">
          <thead>
            <tr>
              <Show when={props.selectable}>
                <th class="checkbox-cell">
                  <input
                    class="table-checkbox"
                    type="checkbox"
                    checked={isAllSelected()}
                    onInput={(event) => toggleSelectAll()}
                  />
                </th>
              </Show>
              <For each={props.columns}>
                {(column, _index) => {
                  const index = _index();
                  return (
                    <th
                      class={`table-header ${
                        column.sortable ? "sortable" : ""
                      } ${props.sortKey === column.key ? "sorted" : ""}`}
                      key={column.key}
                      style={
                        column.width
                          ? {
                              width: column.width,
                            }
                          : {}
                      }
                      onClick={(event) => handleSort(column)}
                    >
                      <span class="header-content">
                        {column.label}
                        <Show when={column.sortable}>
                          <span
                            class={`sort-icon ${
                              props.sortKey === column.key
                                ? props.sortDirection
                                : ""
                            }`}
                          ></span>
                        </Show>
                      </span>
                    </th>
                  );
                }}
              </For>
            </tr>
          </thead>
          <tbody>
            <Show
              fallback={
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
              }
              when={props.data && props.data.length > 0}
            >
              <For each={props.data}>
                {(row, _index) => {
                  const index = _index();
                  return (
                    <tr
                      class={`table-row ${isSelected(row) ? "selected" : ""}`}
                      key={row[getIdKey()] || index}
                      onClick={(event) => props.onRowClick?.(row)}
                    >
                      <Show when={props.selectable}>
                        <td class="checkbox-cell">
                          <input
                            class="table-checkbox"
                            type="checkbox"
                            checked={isSelected(row)}
                            onInput={(event) => toggleSelect(row)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </td>
                      </Show>
                      <For each={props.columns}>
                        {(column, _index) => {
                          const index = _index();
                          return (
                            <td class="table-cell" key={column.key}>
                              {getCellValue(row, column)}
                            </td>
                          );
                        }}
                      </For>
                    </tr>
                  );
                }}
              </For>
            </Show>
          </tbody>
        </table>
      </div>
    </>
  );
}

export default DataTable;
