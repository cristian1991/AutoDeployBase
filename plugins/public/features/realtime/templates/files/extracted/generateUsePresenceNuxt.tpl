import { computed, ref } from 'vue';
import { subscribe, unsubscribe } from '@/lib/realtime/client';

export interface PresenceMember {
  id: string;
  info?: Record<string, any>;
}

interface UsePresenceOptions {
  channel: string;
  userId: string;
  userInfo?: Record<string, any>;
}

export function usePresence({ channel, userId, userInfo }: UsePresenceOptions) {
  const members = ref<PresenceMember[]>([]);
  const isJoined = ref(false);

  const myPresence = computed(() => members.value.find((member) => member.id === userId) || null);

  const unsubscribeFn = subscribe({
    channel,
    event: 'presence:update',
    onMessage: (data: any) => {
      if (Array.isArray(data?.members)) {
        members.value = data.members;
      }
    },
    onError: () => {
      isJoined.value = false;
    }
  });

  isJoined.value = true;

  const leave = () => {
    unsubscribeFn();
    unsubscribe(channel);
    isJoined.value = false;
  };

  return {
    members,
    myPresence,
    isJoined,
    leave,
    userInfo
  };
}

export default usePresence;
