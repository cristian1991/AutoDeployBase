'use client';

import { useState, useEffect } from 'react';
import { getConnectionState, onConnectionStateChange, type ConnectionState } from '@/lib/realtime/client';

interface ConnectionStatusProps {
  showLabel?: boolean;
  className?: string;
  onStateChange?: (state: ConnectionState) => void;
}

const stateConfig: Record<
  ConnectionState,
  { color: string; label: string; pulse?: boolean }
> = {
  connected: { color: 'bg-green-500', label: 'Connected' },
  connecting: { color: 'bg-yellow-500', label: 'Connecting', pulse: true },
  reconnecting: { color: 'bg-yellow-500', label: 'Reconnecting', pulse: true },
  disconnected: { color: 'bg-gray-400', label: 'Disconnected' },
  error: { color: 'bg-red-500', label: 'Error' },
};

/**
 * Component that displays the current real-time connection status
 */
export function ConnectionStatus({
  showLabel = true,
  className = '',
  onStateChange,
}: ConnectionStatusProps) {
  const [state, setState] = useState<ConnectionState>('disconnected');

  useEffect(() => {
    // Get initial state
    setState(getConnectionState());

    // Subscribe to state changes
    const unsubscribe = onConnectionStateChange((newState) => {
      setState(newState);
      onStateChange?.(newState);
    });

    return () => {
      unsubscribe();
    };
  }, [onStateChange]);

  const config = stateConfig[state];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative">
        <div
          className={`w-2.5 h-2.5 rounded-full ${config.color}`}
        />
        {config.pulse && (
          <div
            className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${config.color} animate-ping`}
          />
        )}
      </div>
      {showLabel && (
        <span className="text-sm text-muted-foreground">{config.label}</span>
      )}
    </div>
  );
}

export default ConnectionStatus;
