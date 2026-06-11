/**
 * Pusher Real-time Provider
 */

import type { RealtimeProvider, ConnectionState } from './index';

export class PusherProvider implements RealtimeProvider {
  private client: any;
  private channels: Map<string, any> = new Map();
  private stateCallbacks: Set<(state: ConnectionState) => void> = new Set();

  constructor() {
    if (typeof window === 'undefined') return;
    
    if (!process.env.NEXT_PUBLIC_PUSHER_KEY) {
      console.warn('Pusher key not configured');
      return;
    }
  }

  private async getClient() {
    if (!this.client && typeof window !== 'undefined') {
      const Pusher = (await import('pusher-js')).default;
      this.client = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
        cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'us2',
        authEndpoint: '/api/pusher/auth',
      });

      this.client.connection.bind('state_change', (states: any) => {
        const state = this.mapState(states.current);
        this.stateCallbacks.forEach(cb => cb(state));
      });
    }
    return this.client;
  }

  private mapState(pusherState: string): ConnectionState {
    const stateMap: Record<string, ConnectionState> = {
      initialized: 'connecting',
      connecting: 'connecting',
      connected: 'connected',
      unavailable: 'error',
      failed: 'error',
      disconnected: 'disconnected',
    };
    return stateMap[pusherState] || 'disconnected';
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
        channel = client.subscribe(options.channel);
        this.channels.set(options.channel, channel);

        channel.bind('pusher:subscription_error', (error: any) => {
          options.onError?.(new Error(error.message || 'Subscription failed'));
        });
      }

      if (options.event) {
        channel.bind(options.event, options.onMessage);
      } else {
        channel.bind_global(options.onMessage);
      }
    });

    return () => {
      const channel = this.channels.get(options.channel);
      if (channel) {
        if (options.event) {
          channel.unbind(options.event, options.onMessage);
        } else {
          channel.unbind_global(options.onMessage);
        }
      }
    };
  }

  unsubscribe(channelName: string): void {
    this.getClient().then(client => {
      if (!client) return;
      client.unsubscribe(channelName);
      this.channels.delete(channelName);
    });
  }

  async publish(channel: string, event: string, data: any): Promise<void> {
    // Client-side triggering requires a private/presence channel
    // and must be enabled in your Pusher dashboard
    const ch = this.channels.get(channel);
    if (ch && (channel.startsWith('private-') || channel.startsWith('presence-'))) {
      ch.trigger(`client-${event}`, data);
    } else {
      // Fallback to server-side trigger via API
      await fetch('/api/pusher/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, event, data }),
      });
    }
  }

  subscribePresence(options: {
    channel: string;
    userId: string;
    userInfo?: Record<string, any>;
    onJoin?: (member: any) => void;
    onLeave?: (member: any) => void;
    onUpdate?: (members: any[]) => void;
  }): () => void {
    const channelName = options.channel.startsWith('presence-')
      ? options.channel
      : `presence-${options.channel}`;

    this.getClient().then(client => {
      if (!client) return;

      const channel = client.subscribe(channelName);
      this.channels.set(channelName, channel);

      channel.bind('pusher:subscription_succeeded', (members: any) => {
        const memberList: any[] = [];
        members.each((member: any) => memberList.push({ id: member.id, info: member.info }));
        options.onUpdate?.(memberList);
      });

      channel.bind('pusher:member_added', (member: any) => {
        options.onJoin?.({ id: member.id, info: member.info });
      });

      channel.bind('pusher:member_removed', (member: any) => {
        options.onLeave?.({ id: member.id, info: member.info });
      });
    });

    return () => this.unsubscribe(channelName);
  }

  getConnectionState(): ConnectionState {
    if (!this.client) return 'disconnected';
    return this.mapState(this.client.connection.state);
  }

  disconnect(): void {
    if (this.client) {
      this.client.disconnect();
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
