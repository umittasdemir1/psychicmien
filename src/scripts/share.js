// A reading's share button (ShareDialog.astro, #87). A tap opens the window with the link; on phones the phone's own share
// sheet opens over it, and the window waits behind it with the line about earning. A partner's link carries their name.
import { memberReady } from "./site/member.js";
import { ownPartner } from "./site/own-partner.js";
import { shareLink, shareTargets } from "./share-link.js";

const dialog = document.querySelector(".share-dialog");
const { url, name, image } = dialog.dataset;
const field = dialog.querySelector(".share-link");
const copy = dialog.querySelector("[data-share-copy]");
const more = dialog.querySelector("[data-share-more]");
const word = copy.textContent;
const phone = !!navigator.share && matchMedia("(pointer: coarse)").matches;
more.hidden = !navigator.share;

let partner = null;
function draw() {
  partner = ownPartner();
  field.value = shareLink(url, partner);
  const to = shareTargets(url, partner, name, image);
  dialog.querySelectorAll("[data-network]").forEach((a) => { a.href = to[a.dataset.network]; });
  dialog.querySelector("[data-share-earning]").hidden = !partner;
  dialog.querySelector("[data-share-earn]").hidden = !!partner;
}
/** A member's name comes with their account, a moment after the page; not waited for longer than the browser lets a tap count. */
const known = () => Promise.race([memberReady, new Promise((r) => { setTimeout(r, 2500); })]).then(draw);

async function native() {
  await known();
  try {
    await navigator.share({ title: name, text: name, url: shareLink(url, partner) });
    if (partner) dialog.close(); // shared: nothing more to say to a partner
  } catch { /* closed, or not allowed: the window stays, with the link */ }
}

document.querySelector("[data-share-open]").addEventListener("click", () => {
  draw();
  dialog.showModal();
  dialog.focus({ focusVisible: false });
  if (phone) native(); else known();
});
more.addEventListener("click", native);
copy.addEventListener("click", async () => {
  await known();
  try {
    await navigator.clipboard.writeText(field.value);
    copy.textContent = copy.dataset.copied;
    setTimeout(() => { copy.textContent = word; }, 2000);
  } catch {
    field.select(); // the browser refused: the link stands selected, to copy by hand
  }
});
dialog.querySelector("[data-share-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
});
