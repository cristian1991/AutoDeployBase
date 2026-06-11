import { $, Fragment, component$, h } from "@builder.io/qwik";

export const getTrendClass = function getTrendClass(props, state) {
  if (!props.trend) {
    if (props.change === undefined) return "";
    return props.change >= 0 ? "trend-up" : "trend-down";
  }
  return `trend-${props.trend}`;
};
export const formatChange = function formatChange(props, state) {
  if (props.change === undefined) return "";
  const prefix = props.change >= 0 ? "+" : "";
  return `${prefix}${props.change}%`;
};
export const StatsCard = component$((props) => {
  const state = {};

  return (
    <div
      class={`stats-card ${props.onClick ? "clickable" : ""}`}
      onClick$={$((event) => props.onClick?.())}
    >
      {props.loading ? (
        <div class="stats-loading">
          <span class="loading-bar"></span>
          <span class="loading-bar short"></span>
        </div>
      ) : (
        <Fragment>
          <div class="stats-header">
            <span class="stats-title">{props.title}</span>
            {props.icon ? (
              <span class={`stats-icon icon-${props.icon}`}></span>
            ) : null}
          </div>
          <div class="stats-value">{props.value}</div>
          {props.change !== undefined || props.changeLabel ? (
            <div class={`stats-change ${state.getTrendClass()}`}>
              {props.change !== undefined ? (
                <Fragment>
                  <span class="change-arrow"></span>
                  <span class="change-value">{state.formatChange()}</span>
                </Fragment>
              ) : null}
              {props.changeLabel ? (
                <span class="change-label">{props.changeLabel}</span>
              ) : null}
            </div>
          ) : null}
        </Fragment>
      )}
    </div>
  );
});

export default StatsCard;
