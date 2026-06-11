'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { subscribe, publish } from '@/lib/realtime/client';

interface UseEventOptions<T = any> {
  channel: string;
  event: string;
  onEvent?: (data: T) => void;
  enabled?: boolean;
}

interface UseEventResult<T = any> {
  lastEvent: T | null;
  send: (data: T) => Promise<void>;
  history: T[];
  clearHistory: () => void;
}

/**
 * React hook for subscribing to a specific event on a channel
 */
export function useEvent<T = any>({
  channel,
  event,
  onEvent,
  enabled = true,
}: UseEventOptions<T>): UseEventResult<T> {
  const [lastEvent, setLastEvent] = useState<T | null>(null);
  const [history, setHistory] = useState<T[]>([]);
  const onEventRef = useRef(onEvent);

  // Update ref on each render
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled || !channel || !event) return;

    const unsubscribe = subscribe({
      channel,
      event,
      onMessage: (data: T) => {
        setLastEvent(data);
        setHistory((prev) => [...prev, data]);
        onEventRef.current?.(data);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [channel, event, enabled]);

  const send = useCallback(
    async (data: T) => {
      await publish(channel, event, data);
    },
    [channel, event]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    setLastEvent(null);
  }, []);

  return {
    lastEvent,
    send,
    history,
    clearHistory,
  };
}

export default useEvent;
