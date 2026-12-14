# Plinth World: plan

Branch `feat/plinth-world`, built on Codex's `feat/desktop-3d-space`.
Preview: `npm run dev -- --host 127.0.0.1 --port 4178 --strictPort`.

## The experience

A white gallery of obsidian plinths. The page is paper white. Each chapter of
Chaitanya's life is a miniature architectural tile: a charcoal plinth with a
chamfered satin edge, populated with props. As you scroll, each plinth turns a
little under a fixed isometric camera, and a swarm of black cursors builds the
props when the plinth first enters the viewport. That is the signature: a
travelling swarm of cursors that constructs a life as you scroll through it.

Contrast comes from three moves:

1. Paper white page against near-black plinths. Ink-black type, one emerald
   accent (the lanyard green, `#1f8f63`) and one warm amber practical light per
   plinth. No neon or glow on white.
2. Inversion moments. Entering the monitor dives to black, and the closing
   "workstation at night" flips the page dark, with the desk lamp as the only
   light.
3. Scale. Huge serif display type sits beside tiny, dense miniatures.

## Technology

- three.js r187, vanilla, matching the existing code. One fixed canvas renders
  every chapter plinth into the screen rect of its DOM anchor (scissor
  viewports, the `webgl_multiple_elements` pattern). Content keeps its normal
  layout and accessibility, and the 3D tracks scroll exactly.
- SVG and CSS for labels, leader lines, draw-ons and the quick-look page.
- Blender (MCP is available) for heavy assets such as the campus, the towers
  and the audience: Cycles-baked AO, glTF export, then Meshopt and KTX2 with
  glTF-Transform.
- Kept for later, only where they earn their weight: Rapier (lanyard, falling
  mangoes), three.quarks (stage sparks), Tone.js (keyboard ticks),
  three-mesh-bvh (raycasting heavy GLBs).

## Parts

1. **Foundation** (this part): an instant quick-look page while the studio
   loads, the light studio theme, the shared plinth world engine (scroll-linked
   orbit, swarm assembly, interaction and on-demand rendering), the workstation
   on a plinth, and two fully built interactive plinths: the fruit export yard
   and the RxGPT/projects lab. The towers, campus, CodeCell and friends plinths
   appear as architectural wireframe tiles.
2. **Projects and CodeCell**: the Verifyr phone stand with PASS chips, the
   ShieldEye radar sweep shader, and the CodeCell auditorium (instanced seats and
   crowd, stage spots, the projection photo, click to cue the lights).
3. **Campus and Jio towers**: Blender-modelled GLBs and a wireframe-to-solid
   reveal driven by scroll.
4. **Friends and the night workstation**: draggable polaroids, then the dark
   finale with the contact form on the monitor screen and Apple Music on the
   headphones.
5. **Polish**: move the hero desk into the shared canvas, mobile SVG fallbacks,
   a performance budget pass, accessibility audit, Lighthouse, merge to testing.
