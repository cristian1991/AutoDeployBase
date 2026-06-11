name = "${name}"
main = "src/index.ts"
compatibility_date = "2024-01-01"
compatibility_flags = ["nodejs_compat"]

# Development settings
[dev]
port = 8787
local_protocol = "http"

# Environment variables (use wrangler secret for production)
[vars]
NODE_ENV = "development"

# D1 Database (uncomment to use)
# [[d1_databases]]
# binding = "DB"
# database_name = "${name}-db"
# database_id = "your-database-id"

# KV Namespace (uncomment to use)
# [[kv_namespaces]]
# binding = "KV"
# id = "your-kv-id"

# R2 Bucket (uncomment to use)
# [[r2_buckets]]
# binding = "BUCKET"
# bucket_name = "${name}-bucket"

# Production environment
[env.production]
vars = { NODE_ENV = "production" }
