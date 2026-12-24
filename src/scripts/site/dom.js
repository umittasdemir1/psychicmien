// A small element builder for the lists the scripts draw: el("span", { class: "x" }, child, "text", null).
export const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v);
  n.append(...kids.filter(Boolean));
  return n;
};

export const menu = document.querySelector("details.site-menu");
/** A side panel opened from the menu slides in over it; the menu closes once it is covered, so nothing flashes between. */
export const closeMenuUnder = (button) => { if (menu?.contains(button)) setTimeout(() => { menu.open = false; }, 440); };
export const root = document.documentElement;
