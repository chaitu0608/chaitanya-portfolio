# Plinth World: plan (v2, dark pixel studio)

Branch `feat/plinth-world`. Preview: `npm run dev -- --host 127.0.0.1 --port 4178 --strictPort`.
3D asset work follows `BLENDER_MASTER.md`.

## Direction

- Dark site, pixel details (Silkscreen labels, crisp-edged sprites), one emerald
  signal colour (`#4dfba9`) and one amber for the fruit trade (`#e9b561`).
- The Swarm intro plays only at the entrance. Nothing else assembles from
  pixels; models crossfade in from their Cycles stills.
- Entrance line: "AI for the problem first, the code second." Name small,
  beside the CD/0608 chip.
- Order: Home, About, Experience, Projects (long scroll), Skills, Beyond
  (friends, CodeCell, the fruit trade with real photos), Contact.
- A pen line draws itself down the page as you scroll (fruit-site effect).
- Fabric Kit first: Folder, Tabs, Accordion, Scrubber, SecretReveal, Tooltip,
  CardStack, Dialog, Command, Toast. Small developer touches everywhere.
- Smooth: one Lenis instance, on-demand WebGL frames only, adaptive DPR,
  below-the-fold work deferred until it nears the viewport.

## Phases

Each phase ends with typecheck, lint, build, a browser check and a local commit.

0. **Smoothness foundation**: defer below-fold work, `content-visibility` for
   far chapters, pause WebGL offscreen, frame budget checks.
1. **Home**: desk realism and interactions, bottom dock with tooltips,
   keyboard shortcuts sheet (`?`), live status line, photo slot.
2. **About**: folder-tab story (work / off-hours), GitHub activity graph with
   keyboard navigation, facts with Tooltips.
3. **Experience**: timeline with computed durations, Accordion details,
   Scrubber jump bar.
4. **Projects**: long scroll, one Folder per project with its files, stack
   chips, live/repo links.
5. **Skills and Beyond**: interactive skill tiles, CodeCell and friends,
   fruit ledger with season calendar, SecretReveal and photos.
6. **Blender pass 3**: chair fabric and weave detail, monitor and cable
   detail, Cycles reference renders from several angles.
7. **Sweep**: responsive layouts, accessibility, performance numbers.

## Done so far

- Blender desk (`assets/blender/scripts/build_desk.py`, `bake_desk.py`):
  22.7k triangles, 55 draw calls, 570 KB GLB with baked contact occlusion and
  roughness and normal detail.
- Dark theme, pixel entrance builders, scroll pen, fruit ledger photo slots.

## Phase 3 (15 Dec 2026): colour, cartridges, the gig, towers, speed

Done, each committed locally:
- Coloured Blender desk (walnut, powder-coat, felt mat, two-tone keycaps,
  cobalt chair, mug, plant, books). The chair, ID card and diorama can be
  dragged; double-click resets. 38 draw calls (88 before folding parts).
- Palette: coral #ff5b3a, butter #ffc94d, cobalt #7d8dff on ink #0b0b0d.
  Mint retired.
- Monitor: a shell session with window bar, prompt, whoami / motto / ls and a
  status line. It redraws per keystroke, not per frame.
- Projects: cartridge shelf (pinned, scroll-driven). Each type has its own
  shell colour and label art, and the art is the placeholder for missing
  screenshots.
- Beyond: CodeCell / Room 112 gig poster with ticket stubs. Photos go in
  public/studio/codecell/<slug>.jpg (see src/data/codecell.ts).
- Jio: Blender twin towers (assets/blender/scripts/build_towers.py) render to
  towers-v2.webp. This is a generic pair until the exact building is confirmed.
- Speed: off-screen skeleton glint (12.5 ms/frame → 0.25 ms); the ambient
  glow moved off a fixed background; the intro plays once per session.
  Scripted full-page scroll: no long tasks; desk tick ≈2.8 ms, others <0.4 ms.

Next:
- Towers as a live GLB (bake the window emission to a texture first), then
  match the real building's massing once it is identified.
- Real photos for the gig stubs; more fruit-ledger detail.
- Desk mood lighting (warm lamp, monitor glow) and pointer parallax.
