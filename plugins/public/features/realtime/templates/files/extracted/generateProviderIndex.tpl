/**
 * Real-time Provider Registry
 */

import { PusherProvider } from './pusher';
import { AblyProvider } from './ably';
import { SocketIOProvider } from './socketio';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'reconnecting' | 'error';

export interface Channel {
  name: string;
  bind(event: string, callback: (data: any) => void): void;
  unbind(event?: string, callback?: (data: any) => void): void;
  trigger(event: string, data: any): void;
}

export interface PresenceChannel extends Channel {
  members: {
    count: number;
    each(callback: (member: any) => void): void;
    get(id: string): any;
    me: any;
  };
}

export interface RealtimeProvider {
  subscribe(options: {
    channel: string;
    event?: string;
    onMessage: (data: any) => void;
    onError?: (error: Error) => void;
  }): () => void;
  
  unsubscribe(channel: string): void;
  
  publish(channel: string, event: string, data: any): Promise<void>;
  
  subscribePresence(options: {
    channel: string;
    userId: string;
    userInfo?: Record<string, any>;
    onJoin?: (member: any) => void;
    onLeave?: (member: any) => void;
    onUpdate?: (members: any[]) => void;
  }): () => void;
  
  getConnectionState(): ConnectionState;
  
  disconnect(): void;
  
  reconnect(): void;
  
  onConnectionStateChange(callback: (state: ConnectionState) => void): () => void;
}

const providers: Record<string, () => RealtimeProvider> = {
  pusher: () => new PusherProvider(),
  ably: () => new AblyProvider(),
  socketio: () => new SocketIOProvider(),
};

let cachedProvider: RealtimeProvider | null = null;

export function getProvider(): RealtimeProvider {
  if (cachedProvider) return cachedProvider;
  
  const providerName = process.env.REALTIME_PROVIDER || 'pusher';
  const factory = providers[providerName];
  
  if (!factory) {
    throw new Error(`Unknown realtime provider: ${providerName}`);
  }
  
  cachedProvider = factory();
  return cachedProvider;
}

export function getAvailableProviders(): string[] {
  return Object.keys(providers);
}
