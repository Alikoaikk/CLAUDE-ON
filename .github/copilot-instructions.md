# Copilot instructions

## Commands

- `npm install` — install dependencies.
- `npm run dev` — start the Vite dev server.
- `npm run build` — type-check (`tsc -b`) and create a production build.
- `npm run lint` — run ESLint across the repo.
- `npm run preview` — serve the production build locally.
- `npm run sync` — refresh `src/data/generated.json` from Notion (`NOTION_TOKEN` required, or put it in `.env.local`).

There is no separate test runner or single-test command configured in this repo; use `npm run lint` and `npm run build` to verify changes.

## High-level architecture

- This is a Vite + React 19 + TypeScript single-page app with client-side routing via `react-router-dom`.
- The home page is a composition of fixed sections: `Nav`, `Hero`, `ProductsOverview`, `UseCaseMatrix`, `EcosystemMap`, `KnowledgeGallery`, `References`, `IdeasToDo`, and `Footer`.
- Sub-pages use a shared shell (`SubpageLayout`) and render synced Notion content through `NotionBlocks`.
- Content is mirrored from Notion into `src/data/generated.json` by `scripts/sync-notion.mjs`; `src/data/content.ts` and `src/data/subpages.ts` adapt that snapshot into typed UI data.
- `App.tsx` owns routing and scroll restoration behavior, including special handling for parent/child route transitions.
- Motion/scroll behavior is built from Lenis, GSAP `ScrollTrigger`, Motion, and `split-type`; respect the existing reduced-motion guards and effect cleanup patterns.

## Key conventions

- Treat `src/data/generated.json` as synced output, not hand-authored content. Update content through Notion and `npm run sync`.
- Keep route/slug mappings in `src/data/content.ts` and `src/data/subpages.ts` in sync with Notion names; those files normalize names to avoid broken links when labels change.
- Use `Section` for home-page sections and `SubpageLayout` for sub-pages so spacing, headers, and chrome stay consistent.
- Use `NotionBlocks`/`InlineMd` for synced content. `InlineMd` only supports the light markdown produced by the sync script: `**bold**` and ``code``.
- Preserve the existing animation style: motion components, GSAP timelines, and Lenis scrolling are already wired together; prefer extending those patterns over introducing a second scrolling/animation system.
- Keep Tailwind class-based styling consistent with the current design tokens and utility-driven layout.
