import Image from "next/image";

/** The Geotekshap logo: the round mark (borehole through the soil layers, the city above, the network of data).
 *  Used in the navigation bar and the footer only. Decorative next to the written name, so alt is empty. */
export function Logo({ size = 40, alt = "" }: { size?: number; alt?: string }) {
  const src = size > 64 ? "/brand/logo-256.png" : "/brand/logo-128.png";
  return <Image src={src} alt={alt} width={size} height={size} priority style={{ borderRadius: "50%", flex: "none", display: "block" }} />;
}
