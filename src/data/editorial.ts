import { PHOTOS } from "./photos";

export const headings = {
  about: ["a little about", "me"],
  experience: ["where i’ve", "worked"],
  projects: ["things i", "made"],
  skills: ["tools &", "technologies"],
  beyond: ["Along the", "Way"],
  contact: ["let’s", "talk"],
  activity: ["GitHub", "activity"],
} as const;

export type Photo = { src?: string; miniature?: string; landscape?: boolean; ratio?: number; caption: string; position?: string; type?: "image" | "video" };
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
    title: "How OviGuide works",
    notes: [
      "Students enter their rank, category and home state. OviGuide compares those details with past JoSAA cutoffs to show which college and branch combinations were within reach in each round.",
      "Once a student gets a seat, the dashboard helps them weigh three choices. They can accept it, aim for a preferred branch at the same college or keep higher preferences open across colleges.",
    ],
  },
  "RxGPT – HireX": { title: "What I built at HireX", notes: [] },
  "Jio Platforms Limited": {
    title: "Technical contributions",
    notes: [],
  },
  "Fresh@Home": { title: "From wholesale to delivery", notes: [] },
  "K.J. Somaiya College of Engineering": {
    title: "Beyond the classroom",
    notes: [
      "At KJSCE I’ve spent time on both sides of a hackathon. I built ENSure with my team at ETHGlobal Mumbai and helped organise DEVOPIA and HACK 8 through CodeCell.",
    ],
  },
  "KJSCE CodeCell": {
    title: "Organising events",
    notes: ["My work included community outreach, sponsorship and organising events."],
    photos: [
      { src: "/journal/codecell.jpg", caption: "KJSCE CodeCell" },
      { src: "/journal/classmates.jpg", caption: "CodeCell family" },
      { caption: "Speaking at CodeCell" },
      { caption: "HackX" },
      { caption: "Hack 8" },
      { caption: "DEVOPIA" },
    ],
  },
};

export const personal = {
  intro: "Mostly powered by weekend football, long swims, and any decent excuse to leave the city for the hills. Everything else comes second to a slow evening with friends and family.",
  fruit: {
    title: "Mangoes and strawberries",
    url: "https://chaitanya-fruit-next.vercel.app/",
    note: "I’ve spent time on the commercial side of the F&V industry, handling B2B wholesale operations alongside perishable imports and exports.",
    photos: [
      { src: "/journal/strawberries.jpg", caption: "Fresh off the plant" },
      { src: "/journal/market.jpg", caption: "At the market" },
      { ...albumPhoto(5), caption: "Mango season" },
    ],
  },
  experiment: {
    title: "WhyNot Technologies",
    url: "https://whynot-technologies-mu.vercel.app/",
    note: "Two KJSCE engineers building useful digital products — and caring about every detail that makes them work.",
  },
  journal: {
    title: "From my camera roll",
    photos: [
      { src: "/journal/devfest-mumbai.jpg", ratio: 1280 / 823, miniature: "/studio/mini-devfest.webp", caption: "DevFest Mumbai · 2024" },
      { src: "/journal/delhi.jpg", ratio: 16 / 9, miniature: "/studio/mini-delhi.webp", caption: "ETHGlobal New Delhi · 2025" },
      { src: "/journal/ethglobal.jpg", miniature: "/studio/mini-eth.webp", caption: "ETHGlobal Mumbai · 2026" },
      { src: "/journal/stage.jpg", ratio: 600 / 293, miniature: "/studio/mini-stage.webp", caption: "Coffee with CodeCell · ’24 & ’25" },
      { src: "/journal/classmates.jpg", miniature: "/studio/mini-campus.webp", caption: "CodeCell family · KJSCE" },
      { src: "/journal/workbench.jpg", landscape: true, miniature: "/studio/mini-bench.webp", caption: "At the workbench · 2025" },
      { src: "/journal/new-delhi.jpg", ratio: 3 / 4, miniature: "/studio/mini-badge.webp", caption: "ETHGlobal New Delhi · 2025" },
    ],
  },
};
export const moments: Photo[] = [
  { src: "/journal/mountain.jpg", ratio: 3 / 4, miniature: "/studio/mini-mountain.webp", caption: "mountain love", position: "center 54%" },
  { src: "/journal/lunch.jpg", miniature: "/studio/mini-cafe.webp", caption: "my fav" },
  { src: "/journal/dinner.jpg", ratio: 3 / 4, miniature: "/studio/mini-dinner.webp", caption: "the h gang" },
];
