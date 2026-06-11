/**
 * Socket.IO Real-time Provider
 */

import type { RealtimeProvider, ConnectionState } from './index';

export class SocketIOProvider implements RealtimeProvider {
  private socket: any;
  private rooms: Set<string> = new Set();
  private stateCallbacks: Set<(state: ConnectionState) => void> = new Set();
  private eventHandlers: Map<string, Map<string, Set<(data: any) => void>>> = new Map();

  constructor() {
    if (typeof window === 'undefined') return;
    
    if (!process.env.NEXT_PUBLIC_SOCKETIO_URL) {
      console.warn('Socket.IO URL not configured');
    }
  }

  private async getSocket() {
    if (!this.socket && typeof window !== 'undefined') {
      const { io } = await import('socket.io-client');
      this.socket = io(process.env.NEXT_PUBLIC_SOCKETIO_URL || 'http://localhost:3001', {
        autoConnect: true,
        withCredentials: true,
      });

      this.socket.on('connect', () => {
        this.stateCallbacks.forEach(cb => cb('connected'));
        // Rejoin rooms on reconnect
        this.rooms.forEach(room => this.socket.emit('join', room));
      });

      this.socket.on('disconnect', () => {
        this.stateCallbacks.forEach(cb => cb('disconnected'));
      });

      this.socket.on('connect_error', () => {
        this.stateCallbacks.forEach(cb => cb('error'));
      });

      this.socket.on('reconnecting', () => {
        this.stateCallbacks.forEach(cb => cb('reconnecting'));
      });
    }
    return this.socket;
  }

  subscribe(options: {
    channel: string;
    event?: string;
    onMessage: (data: any) => void;
    onError?: (error: Error) => void;
  }): () => void {
    this.getSocket().then(socket => {
      if (!socket) return;

      // Join room
      socket.emit('join', options.channel);
      this.rooms.add(options.channel);

      // Setup event handler
      const eventName = options.event || 'message';
      const channelEvent = `${options.channel}:${eventName}`;

      if (!this.eventHandlers.has(options.channel)) {
        this.eventHandlers.set(options.channel, new Map());
      }

      const channelHandlers = this.eventHandlers.get(options.channel)!;
      if (!channelHandlers.has(eventName)) {
        channelHandlers.set(eventName, new Set());
        
        socket.on(channelEvent, (data: any) => {
          channelHandlers.get(eventName)?.forEach(handler => handler(data));
        });
      }

      channelHandlers.get(eventName)!.add(options.onMessage);

      // Handle errors
      socket.on(`${options.channel}:error`, (error: any) => {
        options.onError?.(new Error(error.message || 'Channel error'));
      });
    });

    return () => {
      const channelHandlers = this.eventHandlers.get(options.channel);
      const eventName = options.event || 'message';
      
      if (channelHandlers) {
        channelHandlers.get(eventName)?.delete(options.onMessage);
      }
    };
  }

  unsubscribe(channelName: string): void {
    this.getSocket().then(socket => {
      if (!socket) return;
      socket.emit('leave', channelName);
      this.rooms.delete(channelName);
      this.eventHandlers.delete(channelName);
    });
  }

  async publish(channel: string, event: string, data: any): Promise<void> {
    const socket = await this.getSocket();
    if (!socket) return;

    socket.emit('message', { channel, event, data });
  }

  subscribePresence(options: {
    channel: string;
    userId: string;
    userInfo?: Record<string, any>;
    onJoin?: (member: any) => void;
    onLeave?: (member: any) => void;
    onUpdate?: (members: any[]) => void;
  }): () => void {
    this.getSocket().then(socket => {
      if (!socket) return;

      // Join presence room with user info
      socket.emit('presence:join', {
        channel: options.channel,
        userId: options.userId,
        userInfo: options.userInfo,
      });

      this.rooms.add(options.channel);

      // Listen for presence events
      socket.on(`${options.channel}:presence:join`, (member: any) => {
        options.onJoin?.(member);
      });

      socket.on(`${options.channel}:presence:leave`, (member: any) => {
        options.onLeave?.(member);
      });

      socket.on(`${options.channel}:presence:sync`, (members: any[]) => {
        options.onUpdate?.(members);
      });
    });

    return () => {
      this.getSocket().then(socket => {
        if (!socket) return;
        socket.emit('presence:leave', { channel: options.channel });
        this.unsubscribe(options.channel);
      });
    };
  }

  getConnectionState(): ConnectionState {
    if (!this.socket) return 'disconnected';
    if (this.socket.connected) return 'connected';
    return 'disconnected';
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
    }
  }

  reconnect(): void {
    if (this.socket) {
      this.socket.connect();
    }
  }

  onConnectionStateChange(callback: (state: ConnectionState) => void): () => void {
    this.stateCallbacks.add(callback);
    return () => this.stateCallbacks.delete(callback);
  }
}
