# Netlify Deployment Guide

This project is configured for deployment on [Netlify](https://netlify.com).

## Quick Deploy

### Option 1: Git Integration (Recommended)

1. Push your code to GitHub, GitLab, or Bitbucket
2. Go to [app.netlify.com](https://app.netlify.com)
3. Click "Add new site" > "Import an existing project"
4. Connect your repository
5. Netlify will auto-detect the framework and configure build settings
6. Click "Deploy"

### Option 2: Netlify CLI

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login to Netlify
netlify login

# Initialize project (first time)
netlify init

# Deploy to production
netlify deploy --prod

# Deploy preview
netlify deploy
```

### Option 3: Drag & Drop

1. Build your project: `npm run build`
2. Go to [app.netlify.com/drop](https://app.netlify.com/drop)
3. Drag your build folder to deploy

## Environment Variables

Set environment variables in the Netlify dashboard:

1. Go to Site settings > Environment variables
2. Add your variables (e.g., `DATABASE_URL`, `API_KEY`)
3. Redeploy to apply changes

## Configuration

The `netlify.toml` file controls build and deployment settings:

- **Build command**: `npm run build`
- **Publish directory**: Framework-specific
- **Node version**: 20
- **Functions**: `netlify/functions`
- **Edge Functions**: `netlify/edge-functions`

## Features

### Edge Functions

Edge functions run on Netlify's global CDN:

```typescript
// netlify/edge-functions/hello.ts
export default async (request: Request) => {
  return new Response("Hello from the edge!");
};

export const config = { path: "/api/hello" };
```

### Serverless Functions

Standard serverless functions:

```typescript
// netlify/functions/api.ts
export async function handler(event, context) {
  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Hello!" }),
  };
}
```

### Form Handling

Add `data-netlify="true"` to any form:

```html
<form name="contact" method="POST" data-netlify="true">
  <input type="text" name="name" />
  <button type="submit">Send</button>
</form>
```

### Split Testing

A/B testing with branch deploys in `netlify.toml`:

```toml
[context.branch-deploy]
  command = "npm run build:experiment"
```

## Deploy Previews

Every pull request automatically gets a deploy preview URL.
Configure in Site settings > Build & deploy > Deploy previews.

## Custom Domains

1. Go to Site settings > Domain management
2. Click "Add custom domain"
3. Follow DNS configuration instructions
4. SSL is automatically provisioned

## Troubleshooting

### Build Failures

- Check build logs in the Netlify dashboard
- Ensure all dependencies are in `package.json`
- Verify Node version compatibility

### Function Timeouts

- Default timeout is 10 seconds
- Increase in `netlify.toml`:
  ```toml
  [functions]
    external_node_modules = ["package-name"]
    timeout = 30
  ```

### Large Files

- Use Netlify Large Media for Git LFS
- Or external storage (S3, Cloudinary)

## Resources

- [Netlify Docs](https://docs.netlify.com)
- [Framework Guides](https://docs.netlify.com/frameworks/)
- [CLI Reference](https://cli.netlify.com)
- [Community Forums](https://answers.netlify.com)
