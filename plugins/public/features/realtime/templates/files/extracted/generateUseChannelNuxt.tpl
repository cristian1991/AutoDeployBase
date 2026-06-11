import { onBeforeUnmount, ref } from 'vue';
import { subscribe, unsubscribe } from '@/lib/realtime/client';

interface UseChannelOptions {
  channel: string;
  event?: string;
  onMessage: (data: any) => void;
  onError?: (error: Error) => void;
  enabled?: boolean;
}

export function useChannel({ channel, event, onMessage, onError, enabled = true }: UseChannelOptions) {
  const joined = ref(false);
  let leaveSubscription: (() => void) | null = null;

  if (enabled && channel) {
    leaveSubscription = subscribe({
      channel,
      event,
      onMessage,
      onError
    });
    joined.value = true;
  }

  const leave = () => {
    if (leaveSubscription) {
      leaveSubscription();
      leaveSubscription = null;
    }
    unsubscribe(channel);
    joined.value = false;
  };

  onBeforeUnmount(() => {
    leave();
  });

  return { leave, joined };
}

export default useChannel;
