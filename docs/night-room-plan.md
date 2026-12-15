# Night room: the portfolio as one world

Chosen with Chaitanya on 2026-12-15. It replaces the page-of-sections layout
with a single 3D room at night that the camera travels through as you scroll.

## Decisions

| Question | Choice |
|---|---|
| World | Your room at night: one shared scene, and every chapter is a stop in it |
| Signature | The cursor is a warm torch that lights the dark room and reveals hidden notes. Clicks switch lamps on |
| Buttons | Physical objects as UI, with handwritten labels and no rectangles |
| Recruiters | A "lights on" switch flattens the world into a clean one-page résumé view. It is also the phone and slow-device fallback |

## The route (scroll = camera rail)

| # | Stop | What's there | Chapter |
|---|---|---|---|
| 0 | Desk | Today's desk with lamp, monitor (live terminal), sketch, ID badge | Hero: name, line, start |
| 1 | Pinboard wall | Polaroids and index cards pinned and joined by red string; each card is a role | Experience |
| 2 | Laptop bench | 3 pro-style laptops on a long bench; the camera glides along and each lid opens to its project. The ID badge on the bench flips to the photo on hover, and the lid skins show the photo on hover | Projects |
| 3 | Shelf | Objects for skills: books by language, a router, a Raspberry Pi, trophies | Skills |
| 4 | Window | Mumbai skyline at night under a moon; the sill holds small personal objects (no fruit market) | Beyond |
| 5 | Door | A phone on the hook and a sticky note: contact | Contact |

Between stops the camera moves on a spline. The room lights stay low. The
torch (a spot light on the cursor ray) and each stop's practical lamp do the
lighting work.

## UI as objects

- Résumé: a sheet pulled from a desk tray. Clicking it opens the PDF.
- Contact: a sticky note. Clicking it starts the mail and form flow.
- Navigation: labelled key tags on a ring (one per stop). Pressing one flies the camera there.
- "Lights on": a wall switch, always top right. Toggling it fades the room to the flat résumé view.
- Fabric Kit components stay for the flat view and for overlays: ID card, folder, dialog, toast and command menu.

## Performance budget (the lag is the first constraint)

- One WebGL renderer and canvas for the whole site. It replaces today's desk, plinth-world and laptop canvases.
- Render on demand: on scroll, pointer, tween or idle animation. Never a free-running loop.
- Baked lighting and occlusion from Blender for static parts. The torch, lamps and monitor are the only live lights, and only the torch casts a shadow.
- Stops stream in: the GLB for the next stop loads when the camera is one stop away. Each stop is under 1.5 MB and under 40 draw calls.
- Pixel ratio adapts between 1 and 1.75 from measured frame time.
- Native scroll: Lenis wheel smoothing stays off. The camera eases toward the scroll position itself.
- Phones and `prefers-reduced-motion` get the flat view, with the world as an opt-in.

## Assets

- Modelled in Blender by script, as with the desk, laptop and towers (see BLENDER_MASTER.md).
- Free, licensed props where modelling adds nothing: Poly Haven (CC0) for plants, books, crates and lamps; Kenney furniture kits (CC0); Poly Pizza (CC0/CC-BY, credited); Sketchfab CC-BY only with credit.
- No paid AI generation.

## Phases

1. **Shell:** room geometry, one renderer, camera rail with scroll mapping, torch cursor, lights-on switch with the flat view. The desk moves in as stop 0.
2. **Laptop bench:** 3 laptops (refined pro model), ID badge flip and lid skins with the photo, project overlays.
3. **Pinboard:** experience cards, polaroids, string; scroll pins each role.
4. **Shelf, window and door:** skills, beyond (towers, fruit, CodeCell), contact.
5. **Polish:** sound (optional, muted by default), transitions, captions, Open Graph video for Twitter, accessibility pass.

## Needed from Chaitanya

- The photo for the ID badge and lid skins.
- Final project details (title, problem, what you built, stack, links, numbers, screenshots).
- Experience entries (role, org, dates, 2–3 outcomes each), including the upcoming startup.
