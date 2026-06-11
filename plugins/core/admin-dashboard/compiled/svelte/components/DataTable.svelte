<script >










     export let idKey;
export let selectedIds;
export let data;
export let onSelect;
export let sortKey;
export let sortDirection;
export let onSort;
export let loading;
export let selectable;
export let columns;
export let emptyMessage;
export let onRowClick;
     function stringifyStyles(stylesObj) {
  let styles = '';
  for (let key in stylesObj) {
    const dashedKey = key.replace(/[A-Z]/g, function(match) {
      return '-' + match.toLowerCase();
    });
    styles += dashedKey + ":" + stylesObj[key] + ";";
  }
  return styles;
}


     function getIdKey() {
 return idKey || 'id';
}
function isSelected(row) {
 const id = row[getIdKey()];
 const selected = selectedIds || selectedIds;
 return selected.includes(id);
}
function isAllSelected() {
 if (!data || data.length === 0) return false;
 const selected = selectedIds || selectedIds;
 return data.every(row => selected.includes(row[getIdKey()]));
}
function toggleSelectAll() {
 const idKey = getIdKey();
 if (isAllSelected()) {
   selectedIds = [];
   onSelect?.([]);
 } else {
   const allIds = data.map(row => row[idKey]);
   selectedIds = allIds;
   onSelect?.(allIds);
 }
}
function toggleSelect(row) {
 const id = row[getIdKey()];
 const selected = selectedIds || selectedIds;
 if (selected.includes(id)) {
   const newSelected = selected.filter(s => s !== id);
   selectedIds = newSelected;
   onSelect?.(newSelected);
 } else {
   const newSelected = [...selected, id];
   selectedIds = newSelected;
   onSelect?.(newSelected);
 }
}
function handleSort(column) {
 if (!column.sortable) return;
 const newDirection = sortKey === column.key && sortDirection === 'asc' ? 'desc' : 'asc';
 onSort?.(column.key, newDirection);
}
function getCellValue(row, column) {
 return row[column.key];
}




     let selectedIds = [];









   </script>

   <div  class="data-table-container" >
{#if loading }
<div  class="table-loading" ><span  class="loading-spinner" ></span><span >Loading...</span></div>


{/if}<table  class="data-table" ><thead ><tr >
{#if selectable }
<th  class="checkbox-cell" ><input  type="checkbox"  class="table-checkbox"  checked={isAllSelected()}  on:change="{event => {toggleSelectAll()}}"  /></th>


{/if}
{#each columns as column (column.key)}
<th style={stringifyStyles(column.width ? {
 width: column.width
} : {})} class={`table-header ${column.sortable ? 'sortable' : ''} ${sortKey === column.key ? 'sorted' : ''}`}  on:click="{event => {handleSort(column)}}" ><span  class="header-content" >{column.label}
{#if column.sortable }
<span  class={`sort-icon ${sortKey === column.key ? sortDirection : ''}`} ></span>


{/if}</span></th>
{/each}
</tr></thead><tbody >
{#if data && data.length > 0 }

{#each data as row, index (row[getIdKey()] || index)}
<tr  class={`table-row ${isSelected(row) ? 'selected' : ''}`}  on:click="{event => {onRowClick?.(row)}}" >
{#if selectable }
<td  class="checkbox-cell" ><input  type="checkbox"  class="table-checkbox"  checked={isSelected(row)}  on:change="{event => {toggleSelect(row)}}"  on:click="{e => {e.stopPropagation()}}"  /></td>


{/if}
{#each columns as column (column.key)}
<td  class="table-cell" >{getCellValue(row, column)}</td>
{/each}
</tr>
{/each}



 {:else}
 <tr  class="empty-row" ><td  class="empty-cell"  colSpan={selectable ? columns.length + 1 : columns.length} >{emptyMessage || 'No data available'}</td></tr>

{/if}</tbody></table></div>