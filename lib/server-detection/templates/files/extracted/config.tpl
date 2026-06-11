# Nginx configuration for ${projectName}
# Save to: /etc/nginx/sites-available/${domain}
# Enable: ln -s /etc/nginx/sites-available/${domain} /etc/nginx/sites-enabled/
# Test: nginx -t
# Reload: systemctl reload nginx

upstream ${upstream} {
    server 127.0.0.1:${port};
    keepalive 64;
}

