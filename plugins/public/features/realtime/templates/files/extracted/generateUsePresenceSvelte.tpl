// @ts-nocheck
import { derived, writable } from 'svelte/store';
import { subscribe, unsubscribe } from '../lib/realtime/client';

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
  const members = writable<PresenceMember[]>([]);
  const isJoined = writable(false);

  const unsubscribeFn = subscribe({
    channel,
    event: 'presence:update',
    onMessage: (data: any) => {
      if (Array.isArray(data?.members)) {
        members.set(data.members);
      }
    },
    onError: () => {
      isJoined.set(false);
    }
  });

  isJoined.set(true);

  const myPresence = derived(members, ($members) => $members.find((member) => member.id === userId) || null);

  const leave = () => {
    unsubscribeFn();
    unsubscribe(channel);
    isJoined.set(false);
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
