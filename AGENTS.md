<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI SDK

UI components are built on UI SDK (`@ui-sdk/react` + `@ui-sdk/core`), headless behaviors styled with Tailwind and the shadcn theme tokens in `app/globals.css`. Before using it, read `node_modules/@ui-sdk/react/docs/llms.txt` and the page of each component you use (`node_modules/@ui-sdk/react/docs/components/<name>.md`). Our styled wrappers live in `components/ui/`.
