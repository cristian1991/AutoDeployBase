// @ts-nocheck
import { writable } from 'svelte/store';
import { publish, subscribe } from '../lib/realtime/client';

interface UseEventOptions {
  channel: string;
  event: string;
  handler?: (data: any) => void;
  enabled?: boolean;
}

export function useEvent({ channel, event, handler, enabled = true }: UseEventOptions) {
  const lastEvent = writable<any>(null);
  const history = writable<any[]>([]);

  let unsubscribeFn: (() => void) | null = null;
  if (enabled && channel && event) {
    unsubscribeFn = subscribe({
      channel,
      event,
      onMessage: (data: any) => {
        lastEvent.set(data);
        history.update((entries) => entries.concat([data]));
        handler?.(data);
      }
    });
  }

  async function send(data: any) {
    await publish(channel, event, data);
  }

  function clearHistory() {
    history.set([]);
    lastEvent.set(null);
  }

  function destroy() {
    if (unsubscribeFn) unsubscribeFn();
  }

  return { lastEvent, history, send, clearHistory, destroy };
}

export default useEvent;
