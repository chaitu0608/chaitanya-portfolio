import {
  BoxGeometry,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Scene,
} from "three";
import { Bin, buildPlinth } from "../kit";
import type { Level } from "../types";

// Chapters still under construction render as architectural line drawings on
// their plinth: massing in hairline emerald over faint translucent volumes.
// They are the "architectural wireframes" stage of the level flow and are
// replaced by modelled plinths in later parts.

type Mass = { x: number; y?: number; z: number; w: number; h: number; d: number; cyl?: boolean; floors?: number };

const PLANS: Record<string, Mass[]> = {
  // Jio twin towers with a sky bridge and podium.
  towers: [
    { x: 0, z: 0.05, w: 1.5, h: 0.12, d: 0.9 },
    { x: -0.36, y: 0.12, z: -0.05, w: 0.42, h: 1.05, d: 0.42, floors: 18 },
    { x: 0.38, y: 0.12, z: 0.12, w: 0.42, h: 0.9, d: 0.42, floors: 15 },
    { x: 0.01, y: 0.74, z: 0.04, w: 0.36, h: 0.05, d: 0.12 },
  ],
  // KJSCE: a long arcade block, a tower and the quad.
  campus: [
    { x: -0.15, z: -0.3, w: 1.3, h: 0.36, d: 0.34, floors: 4 },
    { x: 0.52, z: 0.15, w: 0.34, h: 0.62, d: 0.34, floors: 7 },
    { x: -0.3, z: 0.38, w: 0.5, h: 0.02, d: 0.42 },
    { x: -0.3, y: 0.02, z: 0.38, w: 0.08, h: 0.24, d: 0.08, cyl: true },
  ],
  // CodeCell auditorium: shell, stage and raked rows.
  codecell: [
    { x: 0, z: 0, w: 1.6, h: 0.5, d: 1.4 },
    { x: 0.3, z: -0.4, w: 0.9, h: 0.06, d: 0.5 },
    ...Array.from({ length: 5 }, (_, i) => ({ x: -0.25, y: i * 0.03, z: 0.05 + i * 0.12, w: 0.9, h: 0.06, d: 0.08 })),
  ],
  // Friends: a long table, laptop and three photo stands.
  friends: [
    { x: 0, z: 0, w: 1.2, h: 0.04, d: 0.7 },
    { x: -0.25, y: 0.04, z: 0.05, w: 0.42, h: 0.02, d: 0.3 },
    { x: -0.25, y: 0.06, z: -0.1, w: 0.42, h: 0.28, d: 0.01 },
    ...[0.15, 0.32, 0.49].map((x, i) => ({ x, y: 0.04, z: -0.15 + i * 0.05, w: 0.12, h: 0.16, d: 0.01 })),
  ],
};

export function buildBlueprint(id: string): Level {
  const bin = new Bin();
  const scene = new Scene();
  const solids = new Group();
  scene.add(solids, buildPlinth(bin));
  // Mid emerald reads on both the white page and the obsidian tile.
  const ink = bin.add(new LineBasicMaterial({ color: 0x23a374 }));
  const faint = bin.add(new LineBasicMaterial({ color: 0x23a374, transparent: true, opacity: 0.35 }));
  const volume = bin.add(
    new MeshStandardMaterial({ color: 0xbfeedd, transparent: true, opacity: 0.14, roughness: 0.3, depthWrite: false }),
  );

  for (const m of PLANS[id] ?? []) {
    const geo = bin.add(m.cyl ? new CylinderGeometry(m.w / 2, m.w / 2, m.h, 20) : new BoxGeometry(m.w, m.h, m.d));
    geo.translate(m.x, (m.y ?? 0) + m.h / 2, m.z);
    const body = new Mesh(geo, volume);
    body.renderOrder = 1;
    solids.add(body);
    solids.add(new LineSegments(bin.add(new EdgesGeometry(geo, 20)), ink));
    if (m.floors) {
      // Floor plates as faint hairlines.
      const plates = new BoxGeometry(m.w, 0.0001, m.d);
      const pts = bin.add(new EdgesGeometry(plates));
      plates.dispose();
      for (let f = 1; f < m.floors; f++) {
        const line = new LineSegments(pts, faint);
        line.position.set(m.x, (m.y ?? 0) + (m.h * f) / m.floors, m.z);
        solids.add(line);
      }
    }
  }

  return {
    id,
    scene,
    solids,
    radius: id === "towers" ? 1.2 : 1.05,
    focusY: id === "towers" ? 0.42 : 0.18,
    pickables: [solids],
    hover: (hit) => (hit ? { cursor: "pointer", label: "Under construction · Part 2" } : null),
    dispose: () => bin.dispose(),
  };
}
