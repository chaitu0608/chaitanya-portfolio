// Choose a startup budget once, so rotating the phone never resets the card.
const hardware = navigator as Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

const slowNetwork =
  !!hardware.connection?.saveData ||
  ["slow-2g", "2g", "3g"].includes(hardware.connection?.effectiveType ?? "");

// The swarm is a handful of DOM nodes, not WebGL, so phones and small windows get it too.
export const swarmAllowed =
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  !slowNetwork &&
  (hardware.hardwareConcurrency || 8) >= 4 &&
  (hardware.deviceMemory ?? 8) >= 4;

export const lightGraphics =
  matchMedia("(max-width: 800px), (pointer: coarse), (prefers-reduced-motion: reduce)").matches ||
  (hardware.hardwareConcurrency || 8) <= 4 ||
  (hardware.deviceMemory ?? 8) <= 4 ||
  slowNetwork ||
  typeof WebGL2RenderingContext === "undefined";
