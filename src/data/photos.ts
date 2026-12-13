export interface PortfolioPhoto {
  id: number;
  /** Cloudinary (or any HTTPS) URL — paste yours in `src` below */
  src: string;
  title: string;
  description: string;
}

export const PHOTOS: PortfolioPhoto[] = [
  {
    id: 1,
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_600,c_limit/v1780516051/WhatsApp_Image_2026-06-04_at_01.09.30_ambcsl.jpg",
    title: "this is me",
    description: "Chaitanya Dhamdhere",
  },
  {
    id: 2,
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_600,c_limit/v1780516954/WhatsApp_Image_2026-06-04_at_01.09.31_qpykn2.jpg",
    title: "CodeCell family",
    description: "codecell family · KJSCE",
  },
  {
    id: 3,
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_600,c_limit/v1780516247/IMG_9848_sej1ee.heic",
    title: "Coding",
    description: "Coding · 2025",
  },
  {
    id: 4,
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_600,c_limit/v1780515968/WhatsApp_Image_2026-06-04_at_01.09.30_z75m6c.jpg",
    title: "Stage moment",
    description: "Overcame my stage fright · 2024",
  },

  {
    id: 6,
    src: "https://res.cloudinary.com/dlejfav7z/image/upload/f_auto,q_auto,w_600,c_limit/v1780516042/WhatsApp_Image_2026-06-04_at_01.09.31_soalhy.jpg",
    title: "Strawberry wholesale",
    description: "strawberry wholesale trading · 2026",
  },
];

// TODO: Confirm photo captions.
