# Traefik configuration for ${projectName}
# Add these labels to your docker-compose.yml service

version: '3.8'

services:
  ${projectName}:
    # ... your existing service configuration ...
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.${projectName}.rule=Host(`${domain}`)"
      - "traefik.http.routers.${projectName}.entrypoints=websecure"
      - "traefik.http.routers.${projectName}.tls.certresolver=letsencrypt"
      - "traefik.http.services.${projectName}.loadbalancer.server.port=${port}"
      # WebSocket support
      - "traefik.http.middlewares.${projectName}-headers.headers.customrequestheaders.X-Forwarded-Proto=https"
    networks:
      - traefik-public

networks:
  traefik-public:
    external: true
