'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { subscribePresence, type PresenceMember } from '@/lib/realtime/client';

interface UsePresenceOptions {
  channel: string;
  userId: string;
  userInfo?: Record<string, any>;
  enabled?: boolean;
}

interface UsePresenceResult {
  members: PresenceMember[];
  myPresence: PresenceMember | null;
  isJoined: boolean;
  leave: () => void;
}

/**
 * React hook for presence channels
 */
export function usePresence({
  channel,
  userId,
  userInfo,
  enabled = true,
}: UsePresenceOptions): UsePresenceResult {
  const [members, setMembers] = useState<PresenceMember[]>([]);
  const [isJoined, setIsJoined] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled || !channel || !userId) return;

    unsubscribeRef.current = subscribePresence({
      channel,
      userId,
      userInfo,
      onJoin: (member) => {
        setMembers((prev) => {
          if (prev.some((m) => m.id === member.id)) return prev;
          return [...prev, member];
        });
      },
      onLeave: (member) => {
        setMembers((prev) => prev.filter((m) => m.id !== member.id));
      },
      onUpdate: (newMembers) => {
        setMembers(newMembers);
        setIsJoined(true);
      },
    });

    return () => {
      unsubscribeRef.current?.();
      setIsJoined(false);
      setMembers([]);
    };
  }, [channel, userId, userInfo, enabled]);

  const leave = useCallback(() => {
    unsubscribeRef.current?.();
    setIsJoined(false);
    setMembers([]);
  }, []);

  const myPresence = members.find((m) => m.id === userId) || null;

  return {
    members,
    myPresence,
    isJoined,
    leave,
  };
}

export default usePresence;
