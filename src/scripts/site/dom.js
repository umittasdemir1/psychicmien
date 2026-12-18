// A small element builder for the lists the scripts draw: el("span", { class: "x" }, child, "text", null).
export const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [a, v] of Object.entries(attrs)) n.setAttribute(a, v);
  n.append(...kids.filter(Boolean));
  return n;
};

export const menu = document.querySelector("details.site-menu");
export const root = document.documentElement;
