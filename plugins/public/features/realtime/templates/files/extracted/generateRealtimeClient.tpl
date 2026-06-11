/**
 * Real-time Client
 * Unified interface for real-time operations
 */

import { getProvider } from './providers';
import type { RealtimeProvider, Channel, PresenceChannel, ConnectionState } from './providers';

export type { Channel, PresenceChannel, ConnectionState };

export interface SubscribeOptions {
  channel: string;
  event?: string;
  onMessage: (data: any) => void;
  onError?: (error: Error) => void;
}

export interface PresenceOptions {
  channel: string;
  userId: string;
  userInfo?: Record<string, any>;
  onJoin?: (member: PresenceMember) => void;
  onLeave?: (member: PresenceMember) => void;
  onUpdate?: (members: PresenceMember[]) => void;
}

export interface PresenceMember {
  id: string;
  info?: Record<string, any>;
}

let clientInstance: RealtimeProvider | null = null;

/**
 * Get the real-time client instance
 */
export function getRealtimeClient(): RealtimeProvider {
  if (!clientInstance) {
    clientInstance = getProvider();
  }
  return clientInstance;
}

/**
 * Subscribe to a channel
 */
export function subscribe(options: SubscribeOptions): () => void {
  const client = getRealtimeClient();
  return client.subscribe(options);
}

/**
 * Unsubscribe from a channel
 */
export function unsubscribe(channel: string): void {
  const client = getRealtimeClient();
  client.unsubscribe(channel);
}

/**
 * Publish a message to a channel (client-side, requires server auth for some providers)
 */
export async function publish(channel: string, event: string, data: any): Promise<void> {
  const client = getRealtimeClient();
  await client.publish(channel, event, data);
}

/**
 * Subscribe to presence channel
 */
export function subscribePresence(options: PresenceOptions): () => void {
  const client = getRealtimeClient();
  return client.subscribePresence(options);
}

/**
 * Get current connection state
 */
export function getConnectionState(): ConnectionState {
  const client = getRealtimeClient();
  return client.getConnectionState();
}

/**
 * Disconnect from real-time server
 */
export function disconnect(): void {
  const client = getRealtimeClient();
  client.disconnect();
  clientInstance = null;
}

/**
 * Reconnect to real-time server
 */
export function reconnect(): void {
  const client = getRealtimeClient();
  client.reconnect();
}

/**
 * Listen to connection state changes
 */
export function onConnectionStateChange(
  callback: (state: ConnectionState) => void
): () => void {
  const client = getRealtimeClient();
  return client.onConnectionStateChange(callback);
}
