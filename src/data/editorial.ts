import { PHOTOS } from "./photos";

export const headings = {
  about: ["a little about", "me"],
  experience: ["where i’ve", "worked"],
  projects: ["things i", "made"],
  skills: ["tools", "i reach for"],
  beyond: ["life beyond", "code"],
  contact: ["let’s", "talk"],
  activity: ["GitHub", "activity"],
} as const;

export type Photo = { src?: string; caption: string; type?: "image" | "video" };
export type Metric = { value: string; label: string; source: string };
export type Story = {
  title: string;
  notes: string[];
  metrics?: Metric[];
  photos?: Photo[];
  insights?: Photo[];
};

export function albumPhoto(id: number): Photo {
  const photo = PHOTOS.find(item => item.id === id);
  return { src: photo?.src, caption: photo?.description ?? "", type: photo?.type };
}

export const stories: Record<string, Story> = {
  OviGuide: {
    title: "Building OviGuide",
    notes: [
      "I’m working with the founding team on the first version of the product.",
      "On the go-to-market side, I’m interested in how people find OviGuide and what brings them back.",
    ],
    // Add a verified value, label and evidence URL before publishing a metric.
    metrics: [],
    insights: [{ caption: "Distribution analytics" }],
  },
  RxGPT: { title: "Engineering details", notes: [] },
  "Jio Platforms Limited": {
    title: "Technical contributions",
    notes: [],
    photos: [{ caption: "At Jio Platforms" }],
  },
  "KJSCE CodeCell": {
    title: "Organising events",
    notes: ["My work included community outreach, sponsorship and organising events."],
    photos: [
      albumPhoto(2),
      { caption: "Speaking at CodeCell" },
      { caption: "HackX" },
      { caption: "Hack 8" },
      { caption: "DEVOPIA" },
    ],
  },
};
