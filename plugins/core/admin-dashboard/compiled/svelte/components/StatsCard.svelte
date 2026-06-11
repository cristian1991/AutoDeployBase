<script>
  export let trend;
  export let change;
  export let onClick;
  export let loading;
  export let title;
  export let icon;
  export let value;
  export let changeLabel;

  function getTrendClass() {
    if (!trend) {
      if (change === undefined) return "";
      return change >= 0 ? "trend-up" : "trend-down";
    }
    return `trend-${trend}`;
  }
  function formatChange() {
    if (change === undefined) return "";
    const prefix = change >= 0 ? "+" : "";
    return `${prefix}${change}%`;
  }

</script>

<div
  class={`stats-card ${onClick ? "clickable" : ""}`}
  on:click={(event) => {
    onClick?.();
  }}
>
  {#if loading}
    <div class="stats-loading">
      <span class="loading-bar" /><span class="loading-bar short" />
    </div>
  {:else}
    <div class="stats-header">
      <span class="stats-title">{title}</span>
      {#if icon}
        <span class={`stats-icon icon-${icon}`} />
      {/if}
    </div>
    <div class="stats-value">{value}</div>

    {#if change !== undefined || changeLabel}
      <div class={`stats-change ${getTrendClass()}`}>
        {#if change !== undefined}
          <span class="change-arrow" />
          <span class="change-value">{formatChange()}</span>
        {/if}
        {#if changeLabel}
          <span class="change-label">{changeLabel}</span>
        {/if}
      </div>
    {/if}
  {/if}
</div>