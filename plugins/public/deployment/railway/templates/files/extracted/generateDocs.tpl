# Railway Deployment Guide

This project is configured for deployment on [Railway](https://railway.app).

## Quick Deploy

### Option 1: One-Click Deploy

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template)

### Option 2: Git Integration (Recommended)

1. Push your code to GitHub
2. Go to [railway.app](https://railway.app)
3. Click "New Project"
4. Select "Deploy from GitHub repo"
5. Choose your repository
6. Railway auto-detects the framework and deploys

### Option 3: Railway CLI

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login to Railway
railway login

# Initialize project (first time)
railway init

# Link to existing project
railway link

# Deploy
railway up

# Deploy with environment
railway up --environment production
```

## Project Structure

```
your-project/
├── railway.json       # Railway configuration
├── Procfile           # Process definitions
├── nixpacks.toml      # Build configuration
└── ...
```

## Environment Variables

### Setting Variables

**Dashboard:**
1. Go to your project on Railway
2. Click on your service
3. Go to "Variables" tab
4. Add variables

**CLI:**
```bash
# Set a single variable
railway variables set DATABASE_URL="postgres://..."

# Set from .env file
railway variables set < .env
```

### Using Variables

Variables are automatically injected at runtime:
```javascript
const dbUrl = process.env.DATABASE_URL;
```

## Adding a Database

Railway makes it easy to add databases:

### PostgreSQL

1. In your project, click "New"
2. Select "Database" > "PostgreSQL"
3. Use the provided `DATABASE_URL`

### MySQL

1. In your project, click "New"
2. Select "Database" > "MySQL"
3. Use the provided `MYSQL_URL`

### Redis

1. In your project, click "New"
2. Select "Database" > "Redis"
3. Use the provided `REDIS_URL`

## Custom Domains

1. Go to your service settings
2. Click "Custom Domain"
3. Add your domain
4. Configure DNS:
   - For apex domains: A record pointing to Railway's IP
   - For subdomains: CNAME to your Railway domain

## Monorepo Support

For monorepos, specify the root directory:

```json
// railway.json
{
  "build": {
    "rootDirectory": "apps/web"
  }
}
```

## Cron Jobs

Add scheduled tasks:

```json
// railway.json
{
  "deploy": {
    "cronSchedule": "0 0 * * *"
  }
}
```

Common cron expressions:
- `0 * * * *` - Every hour
- `0 0 * * *` - Daily at midnight
- `0 0 * * 0` - Weekly on Sunday
- `0 0 1 * *` - Monthly on the 1st

## Private Networking

Services in the same project can communicate via private networking:

```javascript
// Access another service internally
const apiUrl = process.env.INTERNAL_API_URL || 'http://api.railway.internal';
```

## Health Checks

Railway performs health checks on your service:

```javascript
// app/api/health/route.ts (Next.js)
export function GET() {
  return Response.json({ status: 'ok' });
}
```

Configure in `railway.json`:
```json
{
  "deploy": {
    "healthcheckPath": "/api/health",
    "healthcheckTimeout": 100
  }
}
```

## Scaling

Railway automatically scales based on usage. For manual control:

1. Go to service settings
2. Adjust "Replicas" for horizontal scaling
3. Adjust "Memory" and "CPU" for vertical scaling

## Preview Deployments

Every PR gets a preview environment:

1. Enable in project settings
2. Push a PR to your repository
3. Railway creates a preview with unique URL

## Troubleshooting

### Build Failures

```bash
# View build logs
railway logs --build

# Rebuild
railway up --force
```

### Runtime Errors

```bash
# View runtime logs
railway logs

# Follow logs
railway logs --follow
```

### Common Issues

1. **Port binding**: Use `process.env.PORT`
2. **Memory issues**: Increase memory in settings
3. **Timeout**: Increase healthcheck timeout

## Cost Optimization

- Use the "Sleep" feature for dev environments
- Set up auto-sleep after inactivity
- Monitor usage in the dashboard

## Resources

- [Railway Docs](https://docs.railway.app)
- [Nixpacks](https://nixpacks.com)
- [Railway CLI Reference](https://docs.railway.app/develop/cli)
- [Community Discord](https://discord.gg/railway)
