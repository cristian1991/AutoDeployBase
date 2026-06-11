# Caddy configuration for ${projectName}
# Add to Caddyfile or /etc/caddy/Caddyfile

${domain} {
    # Automatic HTTPS is enabled by default

    # Reverse proxy to application
    reverse_proxy localhost:${port} {
        header_up Host {host}
        header_up X-Real-IP {remote_host}
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Proto {scheme}
    }

    # Logging
    log {
        output file /var/log/caddy/${projectName}.log
    }

    # Security headers
    header {
        X-Frame-Options "SAMEORIGIN"
        X-XSS-Protection "1; mode=block"
        X-Content-Type-Options "nosniff"
        -Server
    }

    # Static file caching
    @static {
        path /_next/static/*
    }
    header @static Cache-Control "public, max-age=31536000, immutable"

    # Compression
    encode gzip zstd
}
