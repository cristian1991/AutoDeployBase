# Turso Database Configuration
# Get these values from your Turso dashboard or CLI

# Database URL
# Format: libsql://[database-name]-[org-name].turso.io
TURSO_DATABASE_URL="libsql://your-database-org.turso.io"

# Authentication Token
# Generate with: turso db tokens create [database-name]
TURSO_AUTH_TOKEN="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9..."

# Embedded Replica Sync URL (optional, for edge deployments)
# This enables local SQLite replicas that sync with the primary
# TURSO_SYNC_URL="libsql://your-database-org.turso.io"

# Local Development (optional)
# Use a local SQLite file for development
# TURSO_DATABASE_URL="file:local.db"

# Notes:
# - Turso uses libSQL, a fork of SQLite
# - Supports embedded replicas for ultra-low latency
# - Works great with edge runtimes (Vercel Edge, Cloudflare Workers)
# - Install CLI: curl -sSfL https://get.tur.so/install.sh | bash
