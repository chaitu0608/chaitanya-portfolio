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

export type Photo = { src?: string; caption: string; position?: string; type?: "image" | "video" };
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

export const personal = {
  intro: "I love playing football, swimming, hiking, and spending time with friends and family.",
  fruit: {
    title: "Mangoes and strawberries",
    url: "https://chaitanya-fruit-next.vercel.app/",
    note: "I’ve spent time trading fruit with my family, from buying strawberries wholesale to getting mangoes to people’s doors.",
    photos: [albumPhoto(6), albumPhoto(5), { caption: "At the market" }],
  },
  experiment: {
    title: "Why Not Technologies",
    url: "https://whynot-technologies-mu.vercel.app/",
    note: "A small experiment I made for fun.",
  },
  journal: {
    title: "Friends & late-night builds",
    note: "I got over my stage fright in 2024. Grateful for the friends behind the late-night builds and the hackathons, especially ETHGlobal New Delhi.",
    community: "On the core team at KJSCE CodeCell I’ve mentored 200+ students in competitive programming, development and Web3, and co-led DEVOPIA and HACK 8, two national hackathons with 500+ participants and 10K+ reach.",
    photos: [
      { ...albumPhoto(4), position: "right center" },
      albumPhoto(2),
      { ...albumPhoto(3), caption: "At the workbench · 2025" },
      { ...albumPhoto(1), caption: "ETHGlobal New Delhi" },
    ],
  },
};
export const moments: Photo[] = [
  { caption: "Turf" }, { caption: "Swimming" }, { caption: "Friends" }, { caption: "Hiking" },
];
