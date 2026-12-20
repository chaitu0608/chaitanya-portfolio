import type { ImgHTMLAttributes } from "react";
import { imageUrl } from "@/lib/imageUrl";

type Props = ImgHTMLAttributes<HTMLImageElement> & { pixels: number };

export function MediaImage({ src, pixels, onError, alt, ...props }: Props) {
  const optimized = imageUrl(src, pixels);
  return (
    <img {...props} alt={alt} src={optimized}
      onError={event => {
        const image = event.currentTarget;
        if (src !== optimized && image.getAttribute("src") === optimized) {
          image.src = src;
          return;
        }
        onError?.(event);
      }}
    />
  );
}
