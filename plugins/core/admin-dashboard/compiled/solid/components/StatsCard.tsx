import { Show, createSignal, createMemo } from "solid-js";

function StatsCard(props) {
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

  return (
    <>
      <div
        class={`stats-card ${props.onClick ? "clickable" : ""}`}
        onClick={(event) => props.onClick?.()}
      >
        <Show
          fallback={
            <>
              <div class="stats-header">
                <span class="stats-title">{props.title}</span>
                <Show when={props.icon}>
                  <span class={`stats-icon icon-${props.icon}`}></span>
                </Show>
              </div>
              <div class="stats-value">{props.value}</div>
              <Show when={props.change !== undefined || props.changeLabel}>
                <div class={`stats-change ${getTrendClass()}`}>
                  <Show when={props.change !== undefined}>
                    <>
                      <span class="change-arrow"></span>
                      <span class="change-value">{formatChange()}</span>
                    </>
                  </Show>
                  <Show when={props.changeLabel}>
                    <span class="change-label">{props.changeLabel}</span>
                  </Show>
                </div>
              </Show>
            </>
          }
          when={props.loading}
        >
          <div class="stats-loading">
            <span class="loading-bar"></span>
            <span class="loading-bar short"></span>
          </div>
        </Show>
      </div>
    </>
  );
}

export default StatsCard;
