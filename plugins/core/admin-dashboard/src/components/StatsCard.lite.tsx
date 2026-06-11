export interface StatsCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon?: string;
  trend?: 'up' | 'down' | 'neutral';
  loading?: boolean;
  onClick?: () => void;
}

export default function StatsCard(props: StatsCardProps) {
  function getTrendClass() {
    if (!props.trend) {
      if (props.change === undefined) return '';
      return props.change >= 0 ? 'trend-up' : 'trend-down';
    }
    return `trend-${props.trend}`;
  }

  function formatChange() {
    if (props.change === undefined) return '';
    const prefix = props.change >= 0 ? '+' : '';
    return `${prefix}${props.change}%`;
  }

  return (
    <div class={`stats-card ${props.onClick ? 'clickable' : ''}`} onClick={() => props.onClick?.()}>
      {props.loading ? (
        <div class="stats-loading">
          <span class="loading-bar" />
          <span class="loading-bar short" />
        </div>
      ) : (
        <>
          <div class="stats-header">
            <span class="stats-title">{props.title}</span>
            {props.icon && <span class={`stats-icon icon-${props.icon}`} />}
          </div>
          <div class="stats-value">{props.value}</div>
          {(props.change !== undefined || props.changeLabel) && (
            <div class={`stats-change ${getTrendClass()}`}>
              {props.change !== undefined && (
                <>
                  <span class="change-arrow" />
                  <span class="change-value">{formatChange()}</span>
                </>
              )}
              {props.changeLabel && <span class="change-label">{props.changeLabel}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
