import Image, { type ImageProps } from "next/image";

// Every image must say what it shows. `alt` is required by the type system;
// purely decorative images must opt in explicitly with decorative={true}.
// next/image compresses to AVIF/WebP, sizes per screen and lazy-loads.
type Props = Omit<ImageProps, "alt"> & ({ alt: string; decorative?: false } | { alt?: never; decorative: true });

export default function Img(props: Props) {
  const { decorative, alt, ...rest } = props as ImageProps & { decorative?: boolean };
  if (!decorative && (!alt || alt.trim().length < 3)) {
    throw new Error("Img: add meaningful alt text (or mark the image decorative).");
  }
  return <Image {...rest} alt={decorative ? "" : alt} aria-hidden={decorative ? true : undefined} />;
}
