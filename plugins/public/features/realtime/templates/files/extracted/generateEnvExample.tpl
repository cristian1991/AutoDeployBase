# Real-time Configuration
# Choose one provider: pusher, ably, socketio
REALTIME_PROVIDER=pusher

# Pusher (if using Pusher)
PUSHER_APP_ID=your-app-id
PUSHER_KEY=your-key
PUSHER_SECRET=your-secret
PUSHER_CLUSTER=us2
# Client-side (exposed to browser)
NEXT_PUBLIC_PUSHER_KEY=your-key
NEXT_PUBLIC_PUSHER_CLUSTER=us2

# Ably (if using Ably)
ABLY_API_KEY=your-api-key
# Client-side (exposed to browser) - use auth endpoint instead
NEXT_PUBLIC_ABLY_KEY=your-public-key

# Socket.IO (if using Socket.IO)
SOCKETIO_URL=http://localhost:3001
SOCKETIO_SECRET=your-secret-for-signing
# Client-side (exposed to browser)
NEXT_PUBLIC_SOCKETIO_URL=http://localhost:3001
