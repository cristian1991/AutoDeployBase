'use client';

import { useEffect, useRef, useCallback } from 'react';
import { subscribe, unsubscribe } from '@/lib/realtime/client';

interface UseChannelOptions {
  channel: string;
  event?: string;
  onMessage: (data: any) => void;
  onError?: (error: Error) => void;
  enabled?: boolean;
}

/**
 * React hook for subscribing to a real-time channel
 */
export function useChannel({
  channel,
  event,
  onMessage,
  onError,
  enabled = true,
}: UseChannelOptions) {
  const onMessageRef = useRef(onMessage);
  const onErrorRef = useRef(onError);

  // Update refs on each render
  onMessageRef.current = onMessage;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!enabled || !channel) return;

    const unsubscribeFn = subscribe({
      channel,
      event,
      onMessage: (data) => onMessageRef.current(data),
      onError: (error) => onErrorRef.current?.(error),
    });

    return () => {
      unsubscribeFn();
    };
  }, [channel, event, enabled]);

  const leave = useCallback(() => {
    unsubscribe(channel);
  }, [channel]);

  return { leave };
}

export default useChannel;
