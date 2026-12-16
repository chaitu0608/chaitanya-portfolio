/**
 * The places of the Mumbai miniature, in world units (1 unit ≈ 100 m).
 * x grows east, z grows south. geo() turns real coordinates into the map.
 */
export type PlaceId = "sealink" | "city" | "kjsce" | "jio" | "apmc" | "home";

export type Vec3 = [number, number, number];

export interface Place {
  id: PlaceId;
  name: string;
  /** Where the place sits on the map. */
  at: Vec3;
  /** Miniature camera pose when you arrive, before the photo view fades in. */
  eye: Vec3;
  look: Vec3;
  /** Cycles render shown once the camera has arrived; none for the overview. */
  plate?: {
    src: string;
    depth: string;
    /** Screen height (0 bottom..1 top) of the water line: below it reflections shimmer. */
    water?: number;
  };
}

const LON0 = 72.9;
const LAT0 = 19.07;
/** Real longitude/latitude to map x/z. */
export function geo(lon: number, lat: number): [number, number] {
  return [(lon - LON0) * 1050, -(lat - LAT0) * 1110];
}

const p = (lon: number, lat: number, y = 0): Vec3 => {
  const [x, z] = geo(lon, lat);
  return [x, y, z];
};

export const PLACES: Record<PlaceId, Place> = {
  sealink: {
    id: "sealink",
    name: "Bandra–Worli Sea Link",
    at: p(72.8125, 19.031),
    eye: [-118, 3.2, 66],
    look: [-86, 4.5, 40],
    plate: { src: "/world/sealink.webp", depth: "/world/sealink-depth.webp", water: 0.42 },
  },
  city: {
    id: "city",
    name: "Mumbai",
    at: [0, 0, 0],
    eye: [-60, 42, 120],
    look: [10, 0, 10],
  },
  kjsce: {
    id: "kjsce",
    name: "KJSCE · Room 112",
    at: p(72.9, 19.073),
    eye: [-6, 4.5, 6],
    look: [0, 0.6, -3],
    plate: { src: "/world/room112.webp", depth: "/world/room112-depth.webp" },
  },
  jio: {
    id: "jio",
    name: "Reliance Corporate Park",
    at: p(73.003, 19.124),
    eye: [99, 3.5, -50],
    look: [108, 1, -60],
    plate: { src: "/world/jio.webp", depth: "/world/jio-depth.webp" },
  },
  apmc: {
    id: "apmc",
    name: "APMC Vashi",
    at: p(73.0105, 19.0785),
    eye: [107, 3, 0],
    look: [116, 0.6, -10],
    plate: { src: "/world/apmc.webp", depth: "/world/apmc-depth.webp" },
  },
  home: {
    id: "home",
    name: "Home",
    at: p(72.915, 19.085),
    eye: [10, 6, -8],
    look: [16, 3, -17],
    plate: { src: "/world/home.webp", depth: "/world/home-depth.webp" },
  },
};

/** Map an Experience entry to its place. */
export const COMPANY_PLACE: Record<string, PlaceId> = {
  RxGPT: "city",
  "Jio Platforms Limited": "jio",
  "KJSCE CodeCell": "kjsce",
  "Fresh@Home": "apmc",
};
