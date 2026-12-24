// /push/off/{name}.png: the large picture of a sale's or coupon's notification (api/src/push.ts, offPicture): what it
// takes off, written as in the menu's "My coupons" (menu.css, .coupon-off): p20 "20%", p20-tr "%20", d5 "$5".
// With -s at the end, the small square one that stands beside the words in place of the logo.
import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import glyphs from "../../../data/off-glyphs.json";

const upTo100 = Array.from({ length: 100 }, (_, i) => String(i + 1));
export const getStaticPaths = (() => upTo100.flatMap((n) => [
  { params: { name: `p${n}` }, props: { text: `${n}%` } },
  { params: { name: `p${n}-tr` }, props: { text: `%${n}` } },
  { params: { name: `d${n}` }, props: { text: `$${n}` } },
].flatMap(({ params, props }) => [
  { params, props: { ...props, small: false } },
  { params: { name: `${params.name}-s` }, props: { ...props, small: true } },
]))) satisfies GetStaticPaths;

// Android shows a notification's picture two to one; the sizes keep the coupon's 1.9 to 1.15
const NUM = 400, SIGN = (NUM * 1.15) / 1.9, TIGHT = -0.03;

export const GET: APIRoute = async ({ props }) => {
  const [W, H] = props.small ? [256, 256] : [1024, 512];
  let x = 0;
  const parts = [...(props.text as string)].map((c) => {
    const size = /\d/.test(c) ? NUM : SIGN;
    const g = glyphs[c as keyof typeof glyphs];
    const path = `<path transform="translate(${x} 0) scale(${size / 1000} ${-size / 1000})" d="${g.d}"/>`;
    x += (g.w + TIGHT) * size;
    return path;
  });
  // small: the same height for "$2" and "25%" (only "100%" has to be a little smaller)
  const k = props.small ? Math.min(0.34, (W * 0.9) / x) : 1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>
    <g fill="#c92519" transform="translate(${(W - x * k) / 2} ${H / 2 + NUM * 0.35 * k}) scale(${k})">${parts.join("")}</g></svg>`;
  const png = await sharp(Buffer.from(svg)).png({ palette: true, colours: 32 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
