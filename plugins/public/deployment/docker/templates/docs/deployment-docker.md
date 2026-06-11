# Docker Deployment Guide for {{PROJECT_NAME}}

## Prerequisites

- Docker 20.10+ installed
- Docker Compose v2+ installed

## Quick Start

### Development

```bash
# Start development environment with hot reload
docker compose up

# Or run in background
docker compose up -d

# View logs
docker compose logs -f app

# Stop
docker compose down
```

### Production

```bash
# Build and start production containers
docker compose -f docker-compose.prod.yml up -d --build

# View logs
docker compose -f docker-compose.prod.yml logs -f

# Stop
docker compose -f docker-compose.prod.yml down
```

## Environment Variables

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
# Edit .env with your values
```

Required variables:

- `DATABASE_URL` - Database connection string
- `JWT_SECRET` - Secret for JWT tokens (use a strong random string in production)

## Building Images

### Build for Local Use

```bash
# Build production image
docker build -t {{PROJECT_NAME_LOWER}}:latest .

# Build development image
docker build -f Dockerfile.dev -t {{PROJECT_NAME_LOWER}}:dev .
```

### Push to Registry

```bash
# Tag for your registry
docker tag {{PROJECT_NAME_LOWER}}:latest your-registry.com/{{PROJECT_NAME_LOWER}}:latest

# Push
docker push your-registry.com/{{PROJECT_NAME_LOWER}}:latest
```

## Database Migrations

### With Docker Compose

```bash
# Run migrations in development
docker compose exec app npx prisma migrate dev

# Run migrations in production
docker compose -f docker-compose.prod.yml exec app npx prisma migrate deploy
```

### Standalone

```bash
docker run --rm --network host \
  -e DATABASE_URL="your-database-url" \
  {{PROJECT_NAME_LOWER}}:latest \
  npx prisma migrate deploy
```

## Multi-Architecture Builds

Build for multiple architectures (useful for deploying to different server types):

```bash
# Create builder
docker buildx create --use

# Build and push for multiple architectures
docker buildx build --platform linux/amd64,linux/arm64 \
  -t your-registry.com/{{PROJECT_NAME_LOWER}}:latest \
  --push .
```

## Health Checks

The production container includes a health check endpoint at `/api/health`.

Check container health:

```bash
docker inspect --format='{{.State.Health.Status}}' {{PROJECT_NAME_LOWER}}-app
```

## Troubleshooting

### Container won't start

```bash
# Check logs
docker compose logs app

# Check if port is already in use
lsof -i :3000
```

### Database connection issues

```bash
# Verify database is running
docker compose ps

# Check database logs
docker compose logs db

# Test connection from app container
docker compose exec app nc -zv db 5432
```

### Out of memory

Add memory limits to docker-compose.yml:

```yaml
services:
  app:
    deploy:
      resources:
        limits:
          memory: 512M
```

## Deployment Platforms

### Railway

```bash
# Railway auto-detects Dockerfile
railway up
```

### Fly.io

```bash
# Initialize (first time)
fly launch

# Deploy
fly deploy
```

### DigitalOcean App Platform

1. Connect your repository
2. Select "Dockerfile" as the build method
3. Configure environment variables
4. Deploy

### AWS ECS / Fargate

1. Push image to ECR
2. Create task definition with your image
3. Create ECS service
4. Configure load balancer

## Security Best Practices

1. **Never commit `.env` files** - Use environment variables or secrets management
2. **Use non-root user** - The Dockerfile already runs as non-root
3. **Scan images** - Use `docker scout` or similar tools
4. **Keep base images updated** - Regularly rebuild with latest base images
5. **Use specific image tags** - Avoid `:latest` in production

```bash
# Scan for vulnerabilities
docker scout cves {{PROJECT_NAME_LOWER}}:latest
```
