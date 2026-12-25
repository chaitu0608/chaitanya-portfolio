import uploaded from "@/data/cloudinary.json";

const images: Record<string, { url: string }> = uploaded;
const base = "https://res.cloudinary.com/dlejfav7z/image/upload/";

export function imageUrl(src: string, width: number) {
  const url = images[src]?.url ?? src;
  // The small project vectors are sharper and smaller than raster conversions.
  if (src?.startsWith("/projects/") && src.endsWith(".svg")) return url;
  // Keep curated transformations, GitHub previews and video posters intact.
  if (!url?.startsWith(base) || !/^v\d+\//.test(url.slice(base.length))) return url;
  // Photos and screenshots go soft at the standard quality. Icons don't.
  return base + "f_auto,q_auto:" + (width > 400 ? "best" : "good") + ",c_limit,w_" + width + "/" + url.slice(base.length);
}
