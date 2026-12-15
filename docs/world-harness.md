# The night room: concept and harness

The plan for the world (what's in the room, which stop holds which chapter) is
in `night-room-plan.md`. This file is the logic behind it and the checks every
change must pass. Work is done against these checks, not by eye alone.

## What the four references teach

| Site | What it does | The logic we take |
|---|---|---|
| bruno-simon.com | The site is a world you move through. One three.js scene, baked Blender look, one ticker driving every system, a camera that follows with frame-rate-independent damping, subtle bloom, KTX2 textures. | The world is the interface. Motion is always damped, never snapped. Light is baked once in Blender, so the browser only draws. |
| vivekjain.tech | Each project is a big card with a proof figure ("45/45 tests passing") beside a pixel visual. | Every object holds proof, not adjectives. A number, a result, a link. |
| virajbhartiya.com | Terminal minimalism: monospace, a blinking cursor, a 3D scene loading beside plain type. | The engineer's own tools are the identity. Our desk's terminal is live and types who you are. |
| aditisingh.tech | One full-bleed illustrated scene is the home; navigation is a small dock. | One scene, full screen, and the UI stays small and out of its way. |

## The concept

**Chaitanya's room at 2 a.m.** You walk through it by scrolling. Each chapter
is a physical place in the room you stand in front of while you read it:

| Stop | Place | Chapter | Proof it holds |
|---|---|---|---|
| 0 | Desk | Hero | The live terminal, the ID badge |
| 1 | Pinboard | Experience | One card per role, pinned and strung |
| 2 | Laptop bench | Projects | Three laptops, each a running project |
| 3 | Shelf | Skills | The tools as objects |
| 4 | Window | Beyond | Mumbai at night |
| 5 | Door | Contact | The way out is the way to reach you |

### Rules

1. **One canvas, one scene, one loop.** Never a second WebGL context in world mode.
2. **Light is baked.** Static light and shadow come from Cycles atlases. Live lights only touch live objects (screens, the torch).
3. **Scroll is walking.** A chapter is read from its own stop: the camera holds while the chapter is on screen and walks only in the last screen-height before the next one.
4. **Always damped.** Every moving value eases with `damp(a, b, k, dt)` (frame-rate independent). Nothing jumps.
5. **The torch is the signature.** The cursor is a dot and ring; in the room it is a warm beam that lights what it points at.
6. **Proof on objects.** Each stop's object carries real results from `src/data`, never invented ones.
7. **Lights on is always one click away.** The flat page is the default on phones, narrow screens and reduced motion.

## Budgets (checked by the harness)

| Check | Budget | Why |
|---|---|---|
| Draw calls per stop | ≤ 120 | Baked atlases keep the room to a few meshes |
| Triangles per stop | ≤ 400k | Integrated GPUs on student laptops |
| Frame time p95 at rest | ≤ 20 ms | Holds 60 fps with headroom |
| Camera at each chapter | within 0.05 of its stop | Rule 3 |
| Screen hidden by opaque panels | ≤ 45% | The room is the page; copy sits beside the stop, not over it |
| Console errors | none | |
| Room assets | all load | |
| Desk | baked into the room atlas | Rule 2 |

Run with the dev server up:

```bash
node scripts/room-check.mjs room-check
```

It walks all six stops in real Chrome, prints one line per stop, writes
`room-check/report.json` and a screenshot per stop, and exits non-zero on any
miss. Every change to the world runs it before commit, and the screenshots
are reviewed against the stop's acceptance notes below.

## Acceptance per stop (reviewed on the screenshots)

- **Desk:** the desk, chair and monitor read clearly beside the hero copy. The terminal is legible. Warm lamp and pendant pools, no flat grey areas.
- **Pinboard:** cards readable at 1440 wide; string and pins visible; the active role is lit.
- **Bench:** three laptops, lids open, the active screen glowing in its project colour.
- **Shelf:** objects distinct, not a dark block.
- **Window:** skyline visible through clear glass; moonlight on the sill.
- **Door:** door and contact copy read together.

A stop that fails its acceptance note is fixed before work moves on to the next one.
