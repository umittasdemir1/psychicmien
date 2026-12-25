// The line under a reading's price (MemberPrice.astro): a member with a running membership sees their own price.
import { known } from "./membership-api.js";
import { money, payPrice } from "./site/currency.js";
import { member } from "./site/member.js";

const line = document.querySelector(".product-member");
const [guest, mine] = ["guest", "member"].map((k) => line.querySelector(`[data-for="${k}"]`));
function draw() {
  const m = member.on ? member.membership : null;
  if (m?.discount) {
    const price = mine.querySelector("[data-price]");
    const list = JSON.parse(line.dataset.now).map((n) => Math.round(n * (100 - m.discount)) / 100);
    price.dataset.price = JSON.stringify(list);
    price.textContent = money(payPrice(list));
  }
  // a member whose payment did not go through has no price of their own now, and needs no offer either
  guest.inert = !!m;
  mine.inert = !m?.discount;
}
known.then(draw);
document.addEventListener("wizy:member", draw);
