# Desktop 3D space

## 2026-12-14

Codex continued the uncommitted workstation prototype in the shared Vite project on feat/desktop-3d-space, based on testing. The changes cover the interactive Three.js desk, ID inspection, monitor entry, shared portfolio theme, and six content sections. Existing portfolio data and résumé files were preserved.

The studio illustrations are original Blender Cycles renders exported as WebP. Architecture is illustrative. The ID portrait and CodeCell projection use the portfolio's existing first and fourth photos. The full 3D scene runs in the browser only at the desk. The other chapters use compressed renders, SVG and HTML. Portfolio Fabric effects use their DOM fallbacks to avoid additional WebGL contexts.

Verification used npm run typecheck, npm run lint and npm run build. Playwright in Chrome at 1440×900 and 390×844 exercised Inspect ID, pointer drag, Close, Open computer, all six sections, the CodeCell role and Desk. Both motion-enabled runs observed a single WebGL canvas and no page or console errors. This was phone emulation. The contact API and physical mobile devices were not tested.
