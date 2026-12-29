// The plans' cards on the home page (HomeMembership.astro), for who is looking: a guest joins or chooses a plan; a member sees
// which plan is theirs, and with a paid one the others lead to the membership page, where a plan is changed.
import { signIn } from "./membership-api.js";
import { member } from "./site/member.js";

const root = document.querySelector("[data-home-plans]");
const links = [...root.querySelectorAll("[data-choose]")].map((a) => [a, a.getAttribute("href")]);

function draw() {
  const tier = member.on ? member.membership?.tier ?? "free" : null;
  for (const card of root.querySelectorAll(".ms-plan")) {
    const mine = card.dataset.tier === tier;
    card.querySelector("[data-current]").hidden = !mine;
    card.querySelector("[data-choose], [data-join]").hidden = mine || (member.on && card.dataset.tier === "free");
  }
  for (const [a, pay] of links) a.href = member.membership ? root.dataset.homePlans : pay;
}
root.querySelector("[data-join]").addEventListener("click", signIn);
document.addEventListener("wizy:member", draw);
draw();
