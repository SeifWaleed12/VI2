# Storefront rules

Adds to the root `AGENTS.md`.

- Reuse the existing Medusa services, providers and auth (HttpOnly cookie through the `/api/*` routes). No second API client or auth system.
- Every screen works in English and Arabic (RTL) and handles loading, empty and error states.
- Never show raw backend or provider errors to customers, and never swallow one silently.
- Client validation is for the user's convenience; the backend validates again.
- Design context is in `PRODUCT.md` and `DESIGN.md` here, when present.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
