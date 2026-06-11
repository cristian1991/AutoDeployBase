<h1 align="center">AutoDeployBase</h1>

<p align="center">
  <strong>Compose applications. Keep the map.</strong>
</p>

<p align="center">
  Modular application generation with a contract-driven plugin system: generate, regenerate,
  import, validate, license, and distribute application capabilities through one explicit
  control plane. By <a href="https://codenexus.cloud">CodeNexus</a>.
</p>

---

> **Status: beta.** The platform is live at [codenexus.cloud](https://codenexus.cloud).
> This public repository contains the source-available subset: the core engine and every
> free plugin. Premium plugins and the hosted platform live in the private tree and ship
> through the [marketplace](https://codenexus.cloud/plugins).

## What's here

| Path | What it is |
|---|---|
| `core/` | The engine: plugin catalog/contract enforcement, the import/bridge pipeline (audit → plan → apply → verify → cutover), entitlement resolution, the `adb-render-mode` contract |
| `lib/` | Generators: API, Prisma schema, client, auth, integrations |
| `plugins/public/` | Every free plugin — frameworks (Next.js, React+Vite, Bun Fullstack, Nuxt, SvelteKit, Remix, Astro, Hono, Fresh), databases, deployment/CI lanes, and feature plugins (caching, email, file storage, real-time, search) |
| `plugins/core/` | Core plugin infrastructure (admin dashboard contract components) |

## The ideas worth stealing (please don't, see LICENSE — but do read them)

- **Plugins attach through contracts, not hooks.** A plugin declares what it generates,
  what it's compatible with, and its render mode; the enforcer holds it to that.
- **`adb-render-mode`** — `ssr | csr | auto` as platform law, not framework opinion.
  `"use server"` pins a component server-side; the `framework-bun` lane honors it at the
  runtime level (`Bun.serve` + streaming SSR), no framework in the render path.
  See [`docs in the spec`](https://codenexus.cloud/#/adb).
- **Import is migration-assisted, not magic.** The bridge pipeline audits an existing
  app, writes staged plans and cutover artifacts, and never pretends every migration
  is turnkey.
- **Generated code is yours.** Explicitly carved out of the license: no entitlement
  checks, no kill switch, no phone-home in anything AutoDeployBase generates into
  your project.

## License

Source-available under the [Business Source License 1.1](LICENSE) — free for
individuals, non-profits, testing, evaluation, and contribution; commercial license
required for for-profit production use of the platform itself. Plain-language
boundary in [`COMMERCIAL.md`](COMMERCIAL.md). Converts to Apache-2.0 on the Change Date.

**We only sell innovation to those who use it in production.**

## Ecosystem

- **Platform & marketplace:** [codenexus.cloud](https://codenexus.cloud)
- **Pricing:** [codenexus.cloud/pricing](https://codenexus.cloud/pricing)
- **Sell your own plugins:** submit through the pre-publication validator — valuable,
  secure, non-duplicate plugins earn their authors money.
- **Sibling project:** [AIDOCS](https://github.com/cristian1991/AIDOCS) — the governance
  layer for the agents writing your code. *Build fast. Break nothing.*

## Special thanks

AutoDeployBase stands on excellent open source — see [`ACKNOWLEDGMENTS.md`](ACKNOWLEDGMENTS.md).
