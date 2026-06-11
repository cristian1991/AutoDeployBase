import { onBeforeUnmount } from 'vue';
import { subscribe } from '@/lib/realtime/client';

interface UseEventOptions {
  channel: string;
  event: string;
  handler: (data: any) => void;
  enabled?: boolean;
}

export function useEvent({ channel, event, handler, enabled = true }: UseEventOptions) {
  let unsubscribeFn: (() => void) | null = null;

  if (enabled && channel && event) {
    unsubscribeFn = subscribe({
      channel,
      event,
      onMessage: handler
    });
  }

  onBeforeUnmount(() => {
    if (unsubscribeFn) unsubscribeFn();
  });
}

export default useEvent;
