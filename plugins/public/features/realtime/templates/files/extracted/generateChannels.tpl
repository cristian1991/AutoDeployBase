/**
 * Channel Utilities
 * Helpers for working with channels
 */

export type ChannelType = 'public' | 'private' | 'presence';

/**
 * Parse channel name and determine type
 */
export function parseChannel(channelName: string): { name: string; type: ChannelType } {
  if (channelName.startsWith('presence-')) {
    return { name: channelName.slice(9), type: 'presence' };
  }
  if (channelName.startsWith('private-')) {
    return { name: channelName.slice(8), type: 'private' };
  }
  return { name: channelName, type: 'public' };
}

/**
 * Create a channel name with type prefix
 */
export function createChannelName(name: string, type: ChannelType = 'public'): string {
  switch (type) {
    case 'presence':
      return `presence-${name}`;
    case 'private':
      return `private-${name}`;
    default:
      return name;
  }
}

/**
 * Check if channel requires authentication
 */
export function requiresAuth(channelName: string): boolean {
  return channelName.startsWith('private-') || channelName.startsWith('presence-');
}

/**
 * Create a user-specific channel name
 */
export function userChannel(userId: string, type: ChannelType = 'private'): string {
  return createChannelName(`user-${userId}`, type);
}

/**
 * Create a room channel name
 */
export function roomChannel(roomId: string, type: ChannelType = 'presence'): string {
  return createChannelName(`room-${roomId}`, type);
}

/**
 * Create a notification channel name
 */
export function notificationChannel(userId: string): string {
  return createChannelName(`notifications-${userId}`, 'private');
}
