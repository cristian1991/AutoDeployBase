import { useStore } from '@builder.io/mitosis';

export interface Column {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  render?: (value: any, row: any) => any;
}

export interface DataTableProps {
  columns: Column[];
  data: any[];
  loading?: boolean;
  emptyMessage?: string;
  selectable?: boolean;
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  selectedIds?: string[];
  idKey?: string;
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  onSelect?: (ids: string[]) => void;
  onRowClick?: (row: any) => void;
}

export default function DataTable(props: DataTableProps) {
  const state = useStore({
    selectedIds: [] as string[]
  });

  function getIdKey() {
    return props.idKey || 'id';
  }

  function isSelected(row: any) {
    const id = row[getIdKey()];
    const selected = props.selectedIds || state.selectedIds;
    return selected.includes(id);
  }

  function isAllSelected() {
    if (!props.data || props.data.length === 0) return false;
    const selected = props.selectedIds || state.selectedIds;
    return props.data.every((row: any) => selected.includes(row[getIdKey()]));
  }

  function toggleSelectAll() {
    const idKey = getIdKey();
    if (isAllSelected()) {
      state.selectedIds = [];
      props.onSelect?.([]);
    } else {
      const allIds = props.data.map((row: any) => row[idKey]);
      state.selectedIds = allIds;
      props.onSelect?.(allIds);
    }
  }

  function toggleSelect(row: any) {
    const id = row[getIdKey()];
    const selected = props.selectedIds || state.selectedIds;

    if (selected.includes(id)) {
      const newSelected = selected.filter((s: string) => s !== id);
      state.selectedIds = newSelected;
      props.onSelect?.(newSelected);
    } else {
      const newSelected = [...selected, id];
      state.selectedIds = newSelected;
      props.onSelect?.(newSelected);
    }
  }

  function handleSort(column: Column) {
    if (!column.sortable) return;

    const newDirection =
      props.sortKey === column.key && props.sortDirection === 'asc' ? 'desc' : 'asc';
    props.onSort?.(column.key, newDirection);
  }

  function getCellValue(row: any, column: Column) {
    return row[column.key];
  }

  return (
    <div class="data-table-container">
      {props.loading && (
        <div class="table-loading">
          <span class="loading-spinner" />
          <span>Loading...</span>
        </div>
      )}

      <table class="data-table">
        <thead>
          <tr>
            {props.selectable && (
              <th class="checkbox-cell">
                <input
                  type="checkbox"
                  checked={isAllSelected()}
                  onChange={() => toggleSelectAll()}
                  class="table-checkbox"
                />
              </th>
            )}
            {props.columns.map((column: Column) => (
              <th
                key={column.key}
                class={`table-header ${column.sortable ? 'sortable' : ''} ${props.sortKey === column.key ? 'sorted' : ''}`}
                style={column.width ? { width: column.width } : {}}
                onClick={() => handleSort(column)}
              >
                <span class="header-content">
                  {column.label}
                  {column.sortable && (
                    <span
                      class={`sort-icon ${props.sortKey === column.key ? props.sortDirection : ''}`}
                    />
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.data && props.data.length > 0 ? (
            props.data.map((row: any, index: number) => (
              <tr
                key={row[getIdKey()] || index}
                class={`table-row ${isSelected(row) ? 'selected' : ''}`}
                onClick={() => props.onRowClick?.(row)}
              >
                {props.selectable && (
                  <td class="checkbox-cell">
                    <input
                      type="checkbox"
                      checked={isSelected(row)}
                      onChange={() => toggleSelect(row)}
                      onClick={(e: any) => e.stopPropagation()}
                      class="table-checkbox"
                    />
                  </td>
                )}
                {props.columns.map((column: Column) => (
                  <td key={column.key} class="table-cell">
                    {getCellValue(row, column)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr class="empty-row">
              <td
                colSpan={props.selectable ? props.columns.length + 1 : props.columns.length}
                class="empty-cell"
              >
                {props.emptyMessage || 'No data available'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
