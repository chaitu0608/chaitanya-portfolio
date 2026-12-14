// CodeCell at KJSCE: the amphitheatre, Room 112, and the people.
// Each stub shows `src` if given, else /studio/codecell/<slug>.jpg, and
// falls back to a labelled empty slot until that file exists.
// To add a photo: drop it at public/studio/codecell/<slug>.jpg (any size;
// ~1400px on the long side is plenty) and edit the caption here.

export type Stub = {
  slug: string;
  set: string;
  caption: string;
  note: string;
  src?: string;
};

export const CODECELL_STUBS: Stub[] = [
  {
    slug: "family",
    set: "opening act",
    caption: "CodeCell family",
    note: "mentors and friends · KJSCE",
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_1000,c_limit/v1780516954/WhatsApp_Image_2026-06-04_at_01.09.31_qpykn2.jpg",
  },
  { slug: "room-112", set: "home venue", caption: "Room 112", note: "where most of it happened" },
  { slug: "amphitheatre", set: "main stage", caption: "The amphitheatre", note: "events, talks, crowds" },
  { slug: "crew", set: "the crew", caption: "The people", note: "the reason it mattered" },
  { slug: "late-night", set: "after hours", caption: "Late nights in 112", note: "builds, chai, deadlines" },
  { slug: "friends", set: "encore", caption: "Friends", note: "still here after the event" },
];

export const SETLIST = ["the amphitheatre", "room 112", "the crew", "late nights", "encore: friends"];
