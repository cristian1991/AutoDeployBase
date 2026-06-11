# Deploying {{PROJECT_NAME}} to Vercel

## Quick Deploy

The easiest way to deploy is using the Vercel button or CLI:

### Option 1: Vercel Dashboard

1. Push your code to GitHub/GitLab/Bitbucket
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import your repository
4. Configure environment variables
5. Click Deploy

### Option 2: Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy (will prompt for settings first time)
vercel

# Deploy to production
vercel --prod
```

## Environment Variables

Set these in your Vercel project settings:

| Variable          | Description                  | Required          |
| ----------------- | ---------------------------- | ----------------- |
| `DATABASE_URL`    | PostgreSQL connection string | Yes               |
| `JWT_SECRET`      | Secret for JWT tokens        | Yes               |
| `NEXTAUTH_SECRET` | NextAuth.js secret           | If using NextAuth |
| `NEXTAUTH_URL`    | Your production URL          | If using NextAuth |

### Setting Environment Variables

```bash
# Via CLI
vercel env add DATABASE_URL production
vercel env add JWT_SECRET production

# Or use the dashboard at:
# https://vercel.com/[your-team]/[project]/settings/environment-variables
```

## Database Setup

### Using Vercel Postgres

1. Go to your project dashboard
2. Click "Storage" tab
3. Click "Create Database" -> "Postgres"
4. Copy the `POSTGRES_URL` to `DATABASE_URL`

### Using External Database

For external PostgreSQL (Supabase, Railway, Neon, etc.):

1. Get your connection string from your database provider
2. Set it as `DATABASE_URL` in Vercel environment variables
3. Ensure your database allows connections from Vercel IPs

## Build Configuration

The `vercel.json` file is pre-configured for your framework:

- Build command: `npm run build`
- Install command: `npm install`
- Node.js runtime: 20.x (default)

## Custom Domains

```bash
# Add a custom domain
vercel domains add yourdomain.com

# Or via dashboard:
# Project Settings -> Domains -> Add
```

## Preview Deployments

Every push to a branch creates a preview deployment automatically.

- Preview URL format: `https://[project]-[hash]-[team].vercel.app`
- Each PR gets its own preview URL
- Useful for testing changes before merging

## Serverless Functions

API routes in `app/api/` or `pages/api/` are automatically deployed as serverless functions.

### Function Configuration

Add to `vercel.json` for custom function settings:

```json
{
  "functions": {
    "app/api/heavy-task/route.ts": {
      "memory": 1024,
      "maxDuration": 30
    }
  }
}
```

## Cron Jobs

For scheduled tasks, add to `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/daily",
      "schedule": "0 0 * * *"
    }
  ]
}
```

## Troubleshooting

### Build Failures

```bash
# Check build logs
vercel logs [deployment-url]

# Run build locally to debug
npm run build
```

### Environment Variable Issues

- Ensure variables are set for the correct environment (Production/Preview/Development)
- Restart deployment after adding/changing variables
- Check for typos in variable names

### Database Connection Issues

- Verify `DATABASE_URL` is correct
- Check database allows Vercel's IP ranges
- Ensure SSL is configured if required

## Resources

- [Vercel Documentation](https://vercel.com/docs)
- [Environment Variables](https://vercel.com/docs/environment-variables)
- [Serverless Functions](https://vercel.com/docs/functions)
- [Edge Functions](https://vercel.com/docs/functions/edge-functions)
