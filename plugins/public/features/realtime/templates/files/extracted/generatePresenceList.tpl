'use client';

import { usePresence, type PresenceMember } from '@/hooks/usePresence';

interface PresenceListProps {
  channel: string;
  userId: string;
  userInfo?: Record<string, any>;
  renderMember?: (member: PresenceMember, isMe: boolean) => React.ReactNode;
  showCount?: boolean;
  className?: string;
}

/**
 * Component that displays a list of users present in a channel
 */
export function PresenceList({
  channel,
  userId,
  userInfo,
  renderMember,
  showCount = true,
  className = '',
}: PresenceListProps) {
  const { members, myPresence, isJoined } = usePresence({
    channel,
    userId,
    userInfo,
  });

  if (!isJoined) {
    return (
      <div className={`text-muted-foreground ${className}`}>
        Connecting...
      </div>
    );
  }

  const defaultRenderMember = (member: PresenceMember, isMe: boolean) => (
    <div
      key={member.id}
      className={`flex items-center gap-2 p-2 rounded-lg ${
        isMe ? 'bg-primary/10' : 'bg-muted'
      }`}
    >
      <div className="w-2 h-2 bg-green-500 rounded-full" />
      <span className="text-sm font-medium">
        {member.info?.name || member.info?.email || member.id}
        {isMe && ' (you)'}
      </span>
    </div>
  );

  return (
    <div className={className}>
      {showCount && (
        <div className="text-sm text-muted-foreground mb-2">
          {members.length} {members.length === 1 ? 'person' : 'people'} online
        </div>
      )}
      <div className="space-y-2">
        {members.map((member) => (
          <div key={member.id}>
            {renderMember
              ? renderMember(member, member.id === userId)
              : defaultRenderMember(member, member.id === userId)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default PresenceList;
