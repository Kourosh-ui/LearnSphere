# LearnSphere development

Use npm, Node 22+, Next.js App Router, TypeScript strict mode and Supabase SQL migrations. Keep route rendering separate from domain mutations. Validate user input before side effects and derive user identity and roles on the server. Use user-scoped clients for normal reads and writes. Keep privileged Stripe and Storage operations behind independently checked server entry points. Protect private data with RLS and keep answer keys separate from options.

Keep published course revisions immutable. An enrollment points to the version purchased. Use transactional SQL functions for transitions spanning several tables. Run npm run lint, npm run typecheck, npm test, npm run test:e2e and npm run build before release. Test Stripe in test mode and use disposable databases for tests.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
