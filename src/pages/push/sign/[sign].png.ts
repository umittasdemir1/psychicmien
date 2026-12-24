// /push/sign/{sign}.png: the sign's own picture beside the words of its daily horoscope's notification (api/src/push.ts),
// the round illustration (src/assets/signs/) enlarged until it fills the square, as in the bell's list.
import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import { SIGN_SLUGS } from "../../../lib/zodiac";

export const getStaticPaths = (() => SIGN_SLUGS.map((sign) => ({ params: { sign } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const file = `src/assets/signs/sign-${params.sign}.webp`;
  const { width = 600 } = await sharp(file).metadata();
  const side = Math.round(width / 1.3), at = Math.round((width - side) / 2);
  const png = await sharp(file).extract({ left: at, top: at, width: side, height: side }).resize(256, 256).png({ palette: true }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
