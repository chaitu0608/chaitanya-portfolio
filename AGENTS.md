# Portfolio workspace

Open the repository root named `chaitu-portfolio` in Codex, Claude Code or Antigravity.
Use `git status -sb` and `git remote -v` before editing. The shared working branch
is `testing`, tracking `origin/testing` at `chaitu0608/chaitanya-portfolio`.

- Make portfolio changes on `testing` unless Chaitanya requests a separate branch.
- Preserve edits from other tools. Coordinate before editing a file another agent is changing.
- Use `archive/swarm-original` and `archive/redesign` for reference.
- Keep `main` for production. Push, merge or deploy only when explicitly requested.

This is a React, Vite and TypeScript site. Start at `src/pages/Index.tsx`.
Sections live in `src/components/sections`, content in `src/data`, styles in
`src/index.css`, and Fabric Kit components in `src/components/fabricui`.

Run the local preview with `npm run dev -- --host 127.0.0.1 --port 4177 --strictPort`.
For code changes run `npm run typecheck`, `npm run lint` and `npm run build`
sequentially. Vite alone does not serve the production contact API.
