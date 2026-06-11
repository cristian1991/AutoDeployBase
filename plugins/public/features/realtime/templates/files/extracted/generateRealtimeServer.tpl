/**
 * Real-time Server Utilities
 * Server-side functions for triggering events and managing presence
 */

import type { PresenceMember } from './client';

export interface TriggerOptions {
  channel: string;
  event: string;
  data: any;
  socketId?: string; // Exclude this socket from receiving the event
}

/**
 * Trigger an event on a channel (server-side)
 */
export async function triggerEvent(options: TriggerOptions): Promise<void> {
  const provider = process.env.REALTIME_PROVIDER || 'pusher';

  switch (provider) {
    case 'pusher':
      return triggerPusher(options);
    case 'ably':
      return triggerAbly(options);
    case 'socketio':
      return triggerSocketIO(options);
    default:
      throw new Error(`Unknown realtime provider: ${provider}`);
  }
}

/**
 * Get presence members for a channel (server-side)
 */
export async function getPresence(channel: string): Promise<PresenceMember[]> {
  const provider = process.env.REALTIME_PROVIDER || 'pusher';

  switch (provider) {
    case 'pusher':
      return getPresencePusher(channel);
    case 'ably':
      return getPresenceAbly(channel);
    case 'socketio':
      return getPresenceSocketIO(channel);
    default:
      throw new Error(`Unknown realtime provider: ${provider}`);
  }
}

/**
 * Authenticate a user for private/presence channels (server-side)
 */
export async function authenticateChannel(
  socketId: string,
  channel: string,
  userId?: string,
  userInfo?: Record<string, any>
): Promise<{ auth: string; channel_data?: string }> {
  const provider = process.env.REALTIME_PROVIDER || 'pusher';

  switch (provider) {
    case 'pusher':
      return authenticatePusher(socketId, channel, userId, userInfo);
    case 'ably':
      return authenticateAbly(socketId, channel, userId, userInfo);
    case 'socketio':
      return authenticateSocketIO(socketId, channel, userId, userInfo);
    default:
      throw new Error(`Unknown realtime provider: ${provider}`);
  }
}

// Pusher implementations
async function triggerPusher(options: TriggerOptions): Promise<void> {
  const Pusher = (await import('pusher')).default;
  const pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID!,
    key: process.env.PUSHER_KEY!,
    secret: process.env.PUSHER_SECRET!,
    cluster: process.env.PUSHER_CLUSTER || 'us2',
    useTLS: true,
  });

  await pusher.trigger(options.channel, options.event, options.data, {
    socket_id: options.socketId,
  });
}

async function getPresencePusher(channel: string): Promise<PresenceMember[]> {
  const Pusher = (await import('pusher')).default;
  const pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID!,
    key: process.env.PUSHER_KEY!,
    secret: process.env.PUSHER_SECRET!,
    cluster: process.env.PUSHER_CLUSTER || 'us2',
    useTLS: true,
  });

  const response = await pusher.get({ path: `/channels/${channel}/users` });
  if (response.status === 200) {
    const body = await response.json();
    return body.users.map((u: any) => ({ id: u.id, info: u.user_info }));
  }
  return [];
}

async function authenticatePusher(
  socketId: string,
  channel: string,
  userId?: string,
  userInfo?: Record<string, any>
): Promise<{ auth: string; channel_data?: string }> {
  const Pusher = (await import('pusher')).default;
  const pusher = new Pusher({
    appId: process.env.PUSHER_APP_ID!,
    key: process.env.PUSHER_KEY!,
    secret: process.env.PUSHER_SECRET!,
    cluster: process.env.PUSHER_CLUSTER || 'us2',
    useTLS: true,
  });

  if (channel.startsWith('presence-') && userId) {
    return pusher.authorizeChannel(socketId, channel, {
      user_id: userId,
      user_info: userInfo,
    });
  }

  return pusher.authorizeChannel(socketId, channel);
}

// Ably implementations
async function triggerAbly(options: TriggerOptions): Promise<void> {
  const Ably = (await import('ably')).default;
  const ably = new Ably.Rest(process.env.ABLY_API_KEY!);
  const channel = ably.channels.get(options.channel);
  await channel.publish(options.event, options.data);
}

async function getPresenceAbly(channelName: string): Promise<PresenceMember[]> {
  const Ably = (await import('ably')).default;
  const ably = new Ably.Rest(process.env.ABLY_API_KEY!);
  const channel = ably.channels.get(channelName);
  const presence = await channel.presence.get();
  return presence.map((m: any) => ({ id: m.clientId, info: m.data }));
}

async function authenticateAbly(
  socketId: string,
  channel: string,
  userId?: string,
  userInfo?: Record<string, any>
): Promise<{ auth: string; channel_data?: string }> {
  const Ably = (await import('ably')).default;
  const ably = new Ably.Rest(process.env.ABLY_API_KEY!);
  
  const tokenRequest = await ably.auth.createTokenRequest({
    clientId: userId || socketId,
  });
  
  return {
    auth: JSON.stringify(tokenRequest),
    channel_data: userInfo ? JSON.stringify({ user_id: userId, user_info: userInfo }) : undefined,
  };
}

// Socket.IO implementations (requires custom server)
async function triggerSocketIO(options: TriggerOptions): Promise<void> {
  // Socket.IO requires emitting from the server instance
  // This is typically done through your API routes
  const response = await fetch(`${process.env.SOCKETIO_URL}/emit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      channel: options.channel,
      event: options.event,
      data: options.data,
      excludeSocket: options.socketId,
    }),
  });

  if (!response.ok) {
    throw new Error('Failed to trigger Socket.IO event');
  }
}

async function getPresenceSocketIO(channel: string): Promise<PresenceMember[]> {
  const response = await fetch(`${process.env.SOCKETIO_URL}/presence/${channel}`);
  if (response.ok) {
    return response.json();
  }
  return [];
}

async function authenticateSocketIO(
  socketId: string,
  channel: string,
  userId?: string,
  userInfo?: Record<string, any>
): Promise<{ auth: string; channel_data?: string }> {
  // Socket.IO auth is typically handled differently
  // Return a signed token for the client
  const crypto = await import('crypto');
  const secret = process.env.SOCKETIO_SECRET || 'your-secret';
  const payload = JSON.stringify({ socketId, channel, userId, userInfo });
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  
  return {
    auth: signature,
    channel_data: payload,
  };
}
