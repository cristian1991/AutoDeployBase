# Special Thanks

AutoDeployBase is original work: the generator, the plugin contract system, the
import/bridge pipeline, the `adb-render-mode` contract, the pre-publication
validator, and the entitlement layer are AutoDeployBase's own design and code.

For standard, well-solved jobs it stands on mature open source. This page
credits each project and thanks their authors. Each tool is the property of its
authors and is used under its own license; this list is attribution, not a
claim of ownership.

> If your project is listed here and you'd like the attribution corrected or a
> link added, please open an issue — we'll fix it gladly.

## Runtime & framework

| Project | License | Used for |
|---|---|---|
| **Bun** | MIT | The runtime and package manager the platform builds and runs on; the `framework-bun` lane's runtime-level SSR |
| **Next.js** | MIT | The application framework behind the console and marketplace |
| **React** + **React-DOM** | MIT | Every surface of the UI |
| **TypeScript** | Apache-2.0 | Typed source across the platform |
| **Hono** | MIT | The `framework-hono` lane |

## Data & payments

| Project | License | Used for |
|---|---|---|
| **Prisma** | Apache-2.0 | Typed database access and migrations |
| **PostgreSQL** | PostgreSQL License | The system of record |
| **Stripe** (`stripe`, `@stripe/stripe-js`) | MIT | Checkout, licensing payments, webhooks |
| **NextAuth.js** | ISC | Authentication and sessions |
| **Zod** | MIT | Runtime validation at the API boundary |

## Build & operations

| Project | License | Used for |
|---|---|---|
| **esbuild** | MIT | Static-site build step |
| **Tailwind CSS** + **PostCSS** | MIT | Styling pipeline |
| **Caddy** | Apache-2.0 | TLS and reverse proxy in production |
| **PM2** | AGPL-3.0 | Process supervision on the server |
| **lucide-react** | ISC | Icon set |
| **bcryptjs** | MIT | Password hashing |

Thank you to the authors of every tool above for the time they save the rest of us.
