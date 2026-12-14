import type { Group, Intersection, Object3D, Scene } from "three";

export type PickResult = { cursor?: "pointer" | "grab"; label?: string } | null;

/** One chapter plinth: its own scene, built once and kept while the page lives. */
export type Level = {
  id: string;
  scene: Scene;
  /** Everything the cursor swarm assembles. */
  solids: Group;
  /** Radius that must stay in frame, in plinth units. */
  radius: number;
  /** Camera look-at height above the plinth top. */
  focusY: number;
  /** Objects tested by the raycaster. */
  pickables: Object3D[];
  /** Hover feedback for a hit (or null when the pointer is over nothing). */
  hover?: (hit: Intersection | null) => PickResult;
  /** Click on a hit. */
  click?: (hit: Intersection) => void;
  /** Advance animation. Return true while something is still moving. */
  update?: (time: number, dt: number) => boolean;
  /** The engine hands over a callback that restarts its frame loop, for work
   *  that finishes asynchronously (physics loading, network). */
  wake?: (request: () => void) => void;
  dispose: () => void;
};

export type LevelFactory = () => Level | Promise<Level>;
