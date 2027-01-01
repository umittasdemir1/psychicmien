// Sends the day's horoscope carousels (make-horoscope-carousel.mjs) to Buffer, which publishes them at once (#80).
//   BUFFER_API_KEY=… node scripts/post-carousel.mjs 2027-01-01 1 [instagram,tiktok,pinterest]
// On TikTok it is a reminder on the phone: the user picks the music there and publishes it by hand (Buffer cannot add any).
// What went out is kept in social/carousel/<day>/sent.json, so that nothing goes out twice.
import { readFile, readdir, writeFile } from "node:fs/promises";

const KEY = process.env.BUFFER_API_KEY, ORG = "6b362cef4ab17f9fdecf5b9d", BOARD = "1065875505500051956"; // Zodiac Signs
if (!KEY) throw new Error("BUFFER_API_KEY is not set");
const CHANNELS = { instagram: "6b37de9eff36e1dda27493a7", tiktok: "6b37e2d6ff36e1dda274d9a8", pinterest: "6b37dd8dff36e1dda274794d" };
const [day, number, only = "instagram,tiktok,pinterest"] = process.argv.slice(2);
const root = `social/carousel/${day}`, folder = (await readdir(root)).find((f) => f.startsWith(`${number}-`));
if (!folder) throw new Error(`no carousel ${number} for ${day}`);
const sent = JSON.parse(await readFile(`${root}/sent.json`, "utf8").catch(() => "{}"));
const wait = (s) => new Promise((done) => setTimeout(done, s * 1000));
const b64 = (s) => Buffer.from(s).toString("base64");

async function ask(query, variables) {
  const answer = await (await fetch("https://api.buffer.com", { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) })).json();
  if (answer.errors) throw new Error(JSON.stringify(answer.errors));
  return answer.data;
}
async function upload(name) {
  const file = await readFile(`${root}/${folder}/${name}`);
  const reply = await fetch("https://uploads.buffer.com/uploads", { method: "POST", body: file, headers: { Authorization: `Bearer ${KEY}`, "Tus-Resumable": "1.0.0",
    "Content-Type": "application/offset+octet-stream", "Upload-Length": String(file.length), "Upload-Metadata": `filename ${b64(name)},organizationId ${b64(ORG)}` } });
  const text = await reply.text();
  if (!reply.ok) throw new Error(`upload ${name}: ${reply.status} ${text}`);
  return JSON.parse(text).id;
}

const signs = folder.split("-").slice(1), names = signs.map((s) => s[0].toUpperCase() + s.slice(1)).join(", ");
const date = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const title = `${names}: horoscope for ${date}`;
const lead = `${names}: your horoscope for ${date}.\n\nSwipe to read yours, then send it to someone who needs to hear theirs.\n\nThe full reading for every sign is free on our site, wizyclub.com`;
const text = `${lead}\n\n#dailyhoroscope #zodiacsigns ${signs.map((s) => `#${s}`).join(" ")}`; // five tags: Instagram and TikTok take no more
const METADATA = {
  instagram: { instagram: { type: "post", shouldShareToFeed: true } },
  tiktok: { tiktok: { title, isBrandOrganic: true } }, // our own brand, said openly as TikTok asks
  pinterest: { pinterest: { boardServiceId: BOARD, title, url: "https://wizyclub.com/en/horoscope/?utm_source=pinterest&utm_medium=carousel&utm_campaign=horoscope" } },
};

const services = only.split(",").filter((s) => !sent[`${number}-${s}`]);
const ids = services.length ? await Promise.all((await readdir(`${root}/${folder}`)).sort().map(upload)) : [];
console.log(`${folder}: ${ids.length} pictures uploaded`);
const posts = [];
for (const service of services) {
  const { createPost: r } = await ask("mutation($i:CreatePostInput!){createPost(input:$i){__typename ... on PostActionSuccess{post{id}} ... on MutationError{message}}}", { i: {
    channelId: CHANNELS[service], text, assets: ids.map((id) => ({ image: { id } })), mode: "shareNow", schedulingType: service === "tiktok" ? "notification" : "automatic", needsApproval: false, metadata: METADATA[service] } });
  if (!r.post) { console.log(`${service}: REFUSED ${r.__typename} ${r.message}`); continue; }
  sent[`${number}-${service}`] = { id: r.post.id };
  await writeFile(`${root}/sent.json`, JSON.stringify(sent, null, 1));
  posts.push([service, r.post.id]);
}
if (process.env.NO_WAIT) posts.length = 0; // sent, but not waited for
await Promise.all(posts.map(async ([service, id]) => {
  let post;
  for (let i = 0; i < 18; i++) {
    await wait(5);
    ({ post } = await ask("query($i:PostInput!){post(input:$i){status notificationStatus externalLink error{message}}}", { i: { id } }));
    if (["sent", "error"].includes(post.status)) break;
  }
  Object.assign(sent[`${number}-${service}`], { status: post.status, link: post.externalLink });
  console.log(`${service}: ${post.status} ${post.notificationStatus ?? ""} ${post.externalLink ?? ""} ${post.error?.message ?? ""}`);
}));
await writeFile(`${root}/sent.json`, JSON.stringify(sent, null, 1));
