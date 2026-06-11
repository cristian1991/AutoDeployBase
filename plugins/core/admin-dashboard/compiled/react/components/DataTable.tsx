"use client";
import * as React from "react";
import { useState } from "react";

function DataTable(props) {
  const [selectedIds, setSelectedIds] = useState(() => []);

  function getIdKey() {
    return props.idKey || "id";
  }

  function isSelected(row) {
    const id = row[getIdKey()];
    const selected = props.selectedIds || selectedIds;
    return selected.includes(id);
  }

  function isAllSelected() {
    if (!props.data || props.data.length === 0) return false;
    const selected = props.selectedIds || selectedIds;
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
    const selected = props.selectedIds || selectedIds;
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
    <div className="data-table-container">
      {props.loading ? (
        <div className="table-loading">
          <span className="loading-spinner" />
          <span>Loading...</span>
        </div>
      ) : null}
      <table className="data-table">
        <thead>
          <tr>
            {props.selectable ? (
              <th className="checkbox-cell">
                <input
                  type="checkbox"
                  className="table-checkbox"
                  checked={isAllSelected()}
                  onChange={(event) => toggleSelectAll()}
                />
              </th>
            ) : null}
            {props.columns?.map((column) => (
              <th
                key={column.key}
                className={`table-header ${column.sortable ? "sortable" : ""} ${
                  props.sortKey === column.key ? "sorted" : ""
                }`}
                style={
                  column.width
                    ? {
                        width: column.width,
                      }
                    : {}
                }
                onClick={(event) => handleSort(column)}
              >
                <span className="header-content">
                  {column.label}
                  {column.sortable ? (
                    <span
                      className={`sort-icon ${
                        props.sortKey === column.key ? props.sortDirection : ""
                      }`}
                    />
                  ) : null}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {props.data && props.data.length > 0 ? (
            <>
              {props.data?.map((row, index) => (
                <tr
                  key={row[getIdKey()] || index}
                  className={`table-row ${isSelected(row) ? "selected" : ""}`}
                  onClick={(event) => props.onRowClick?.(row)}
                >
                  {props.selectable ? (
                    <td className="checkbox-cell">
                      <input
                        type="checkbox"
                        className="table-checkbox"
                        checked={isSelected(row)}
                        onChange={(event) => toggleSelect(row)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </td>
                  ) : null}
                  {props.columns?.map((column) => (
                    <td className="table-cell" key={column.key}>
                      {getCellValue(row, column)}
                    </td>
                  ))}
                </tr>
              ))}
            </>
          ) : (
            <tr className="empty-row">
              <td
                className="empty-cell"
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
}

export default DataTable;
