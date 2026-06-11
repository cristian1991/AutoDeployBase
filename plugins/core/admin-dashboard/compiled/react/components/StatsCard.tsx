"use client";
import * as React from "react";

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
    <div
      className={`stats-card ${props.onClick ? "clickable" : ""}`}
      onClick={(event) => props.onClick?.()}
    >
      {props.loading ? (
        <div className="stats-loading">
          <span className="loading-bar" />
          <span className="loading-bar short" />
        </div>
      ) : (
        <>
          <>
            <div className="stats-header">
              <span className="stats-title">{props.title}</span>
              {props.icon ? (
                <span className={`stats-icon icon-${props.icon}`} />
              ) : null}
            </div>
            <div className="stats-value">{props.value}</div>
            {props.change !== undefined || props.changeLabel ? (
              <div className={`stats-change ${getTrendClass()}`}>
                {props.change !== undefined ? (
                  <>
                    <span className="change-arrow" />
                    <span className="change-value">{formatChange()}</span>
                  </>
                ) : null}
                {props.changeLabel ? (
                  <span className="change-label">{props.changeLabel}</span>
                ) : null}
              </div>
            ) : null}
          </>
        </>
      )}
    </div>
  );
}

export default StatsCard;
