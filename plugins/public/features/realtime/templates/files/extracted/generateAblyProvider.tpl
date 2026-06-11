/**
 * Ably Real-time Provider
 */

import type { RealtimeProvider, ConnectionState } from './index';

export class AblyProvider implements RealtimeProvider {
  private client: any;
  private channels: Map<string, any> = new Map();
  private stateCallbacks: Set<(state: ConnectionState) => void> = new Set();

  constructor() {
    if (typeof window === 'undefined') return;
    
    if (!process.env.NEXT_PUBLIC_ABLY_KEY) {
      console.warn('Ably key not configured');
    }
  }

  private async getClient() {
    if (!this.client && typeof window !== 'undefined') {
      const Ably = (await import('ably')).default;
      this.client = new Ably.Realtime({
        key: process.env.NEXT_PUBLIC_ABLY_KEY,
        authUrl: '/api/ably/auth',
      });

      this.client.connection.on('connected', () => {
        this.stateCallbacks.forEach(cb => cb('connected'));
      });

      this.client.connection.on('disconnected', () => {
        this.stateCallbacks.forEach(cb => cb('disconnected'));
      });

      this.client.connection.on('connecting', () => {
        this.stateCallbacks.forEach(cb => cb('connecting'));
      });

      this.client.connection.on('failed', () => {
        this.stateCallbacks.forEach(cb => cb('error'));
      });
    }
    return this.client;
  }

  private mapState(ablyState: string): ConnectionState {
    const stateMap: Record<string, ConnectionState> = {
      initialized: 'connecting',
      connecting: 'connecting',
      connected: 'connected',
      disconnected: 'disconnected',
      suspended: 'reconnecting',
      closing: 'disconnected',
      closed: 'disconnected',
      failed: 'error',
    };
    return stateMap[ablyState] || 'disconnected';
  }

  subscribe(options: {
    channel: string;
    event?: string;
    onMessage: (data: any) => void;
    onError?: (error: Error) => void;
  }): () => void {
    this.getClient().then(client => {
      if (!client) return;

      let channel = this.channels.get(options.channel);
      if (!channel) {
        channel = client.channels.get(options.channel);
        this.channels.set(options.channel, channel);
      }

      const listener = (message: any) => {
        options.onMessage(message.data);
      };

      if (options.event) {
        channel.subscribe(options.event, listener);
      } else {
        channel.subscribe(listener);
      }

      channel.on('failed', (stateChange: any) => {
        options.onError?.(new Error(stateChange.reason?.message || 'Channel failed'));
      });
    });

    return () => {
      const channel = this.channels.get(options.channel);
      if (channel) {
        if (options.event) {
          channel.unsubscribe(options.event);
        } else {
          channel.unsubscribe();
        }
      }
    };
  }

  unsubscribe(channelName: string): void {
    const channel = this.channels.get(channelName);
    if (channel) {
      channel.detach();
      this.channels.delete(channelName);
    }
  }

  async publish(channel: string, event: string, data: any): Promise<void> {
    const client = await this.getClient();
    if (!client) return;

    const ch = this.channels.get(channel) || client.channels.get(channel);
    await ch.publish(event, data);
  }

  subscribePresence(options: {
    channel: string;
    userId: string;
    userInfo?: Record<string, any>;
    onJoin?: (member: any) => void;
    onLeave?: (member: any) => void;
    onUpdate?: (members: any[]) => void;
  }): () => void {
    this.getClient().then(async client => {
      if (!client) return;

      const channel = client.channels.get(options.channel);
      this.channels.set(options.channel, channel);

      // Enter presence
      await channel.presence.enter(options.userInfo);

      // Subscribe to presence events
      channel.presence.subscribe('enter', (member: any) => {
        options.onJoin?.({ id: member.clientId, info: member.data });
      });

      channel.presence.subscribe('leave', (member: any) => {
        options.onLeave?.({ id: member.clientId, info: member.data });
      });

      // Get initial members
      const members = await channel.presence.get();
      options.onUpdate?.(members.map((m: any) => ({ id: m.clientId, info: m.data })));
    });

    return () => {
      const channel = this.channels.get(options.channel);
      if (channel) {
        channel.presence.leave();
        channel.detach();
        this.channels.delete(options.channel);
      }
    };
  }

  getConnectionState(): ConnectionState {
    if (!this.client) return 'disconnected';
    return this.mapState(this.client.connection.state);
  }

  disconnect(): void {
    if (this.client) {
      this.client.close();
    }
  }

  reconnect(): void {
    if (this.client) {
      this.client.connect();
    }
  }

  onConnectionStateChange(callback: (state: ConnectionState) => void): () => void {
    this.stateCallbacks.add(callback);
    return () => this.stateCallbacks.delete(callback);
  }
}
