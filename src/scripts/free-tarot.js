// States: no deck → (kind chosen) the deck opens, shuffle and deal → picking three → their room opens, they fly in and turn → done.
// Choosing a kind again after a reading gathers the deck and deals anew; before the first pick it only renames the
// places. Presses wait while cards move.
(() => {
  const table = document.querySelector(".tarot-table");
  const kinds = [...table.querySelectorAll(".tarot-kind")];
  const step = table.querySelector(".tarot-step");
  const deck = table.querySelector(".tarot-deck");
  const slotsBox = table.querySelector(".tarot-slots");
  const slots = [...slotsBox.querySelectorAll(".tarot-slot")];
  const verdict = table.querySelector(".tarot-verdict");
  const stepRoom = table.querySelector(".step-room");
  const [slotsRoom, afterRoom] = table.querySelectorAll(".tarot-open:not(.step-room)");
  const { cards: texts, texts: textsUrl, spreads, words } = JSON.parse(document.getElementById("tarot-data").textContent);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  // What the cards say, fetched when the first kind is chosen (the shuffle leaves it time to arrive).
  let says = null;
  const load = () => (says ??= fetch(textsUrl).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => { says = null; return null; }));
  let cards = [...deck.querySelectorAll(".tc")];
  let positions = null, places = null, kind = null, picked = [], busy = false, dealt = false, done = false, shown = false;

  // The line changes softly: the old words fade out, the new fade in (a newer line cancels one still changing).
  let saying = 0;
  const say = (text) => {
    const n = ++saying;
    if (still || !step.textContent) { step.textContent = text; return; }
    step.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).finished.then((a) => {
      if (n !== saying) return;
      step.textContent = text;
      step.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
      a.cancel();
    });
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clamp = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
  // Card widths, by the screen's width and height (the reading's start fits one screen): larger in the pile, smaller
  // once spread out (set here, so the layout knows them before they grow).
  const pileW = () => clamp(72, Math.min(innerWidth * 0.13, innerHeight * 0.2), 140);
  const spreadW = () => clamp(50, Math.min(innerWidth * 0.07, innerHeight * 0.13), 100);
  // A room (the places for the cards, the closing text) opens smoothly to its height, and closes the same way.
  const openRoom = async (room) => { room.classList.add("is-open"); await wait(650); room.classList.add("opened"); };
  const closeRoom = (room) => room.classList.remove("is-open", "opened");
  const setW = (w) => { deck.style.setProperty("--tc-w", `${w}px`); return w; };

  // The deck's room is the same height in the pile and spread out: it opens once to the taller of the two, so dealing
  // the cards out never pushes what is under it. Until a kind is chosen it takes no room.
  const pileH = () => pileW() * 1.6 + 28;
  const spreadH = () => {
    const h = spreadW() * 1.6, rows = deck.clientWidth < 640 ? 2 : 1;
    return rows * h * (rows > 1 ? 0.62 : 1) + h * 0.45 + 24;
  };
  const room = () => Math.max(pileH(), spreadH());
  const fit = () => { deck.style.blockSize = shown ? `${room()}px` : "0px"; };

  // One pile in the middle: each card a hair above the one under it, a little askew.
  const pile = () => {
    const W = deck.clientWidth, w = setW(pileW()), top = (room() - pileH()) / 2;
    fit();
    cards.forEach((c, i) => {
      c.style.setProperty("--x", `${(W - w) / 2}px`);
      c.style.setProperty("--y", `${top + 20 - i * 0.6}px`);
      c.style.setProperty("--r", `${(((i * 37) % 7) - 3) * 0.5}deg`);
      c.style.zIndex = String(i);
    });
  };

  // Lay the cards out from left to right on a shallow arc; two rows on narrow screens.
  const spread = () => {
    const W = deck.clientWidth, w = setW(spreadW()), h = w * 1.6;
    const rows = W < 640 ? 2 : 1, per = Math.ceil(cards.length / rows), top = (room() - spreadH()) / 2;
    fit();
    cards.forEach((c, i) => {
      const row = Math.floor(i / per), col = i % per, count = Math.min(per, cards.length - row * per);
      const mid = (count - 1) / 2, rel = (col - mid) / (mid || 1);
      const stepX = count > 1 ? (W - w) / (count - 1) : 0;
      c.style.setProperty("--x", `${col * stepX}px`);
      c.style.setProperty("--y", `${top + row * h * 0.62 + rel * rel * 18 + 22}px`);
      c.style.setProperty("--r", `${rel * 9}deg`);
      c.style.zIndex = String(row * 100 + col);
    });
  };
  const layout = () => (dealt ? spread() : pile());

  // Shuffle in the pile (the cards slip out to either side and back), then deal them out one after another.
  const shuffleAndDeal = async () => {
    shuffle(cards).forEach((c) => deck.append(c));
    pile();
    if (!still) {
      await Promise.all(cards.map((c, i) => c.animate(
        [{ translate: "0 0" }, { translate: `${i % 2 ? 58 : -58}% -4%` }, { translate: "0 0" }],
        { duration: 520, delay: i * 18, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
      ).finished));
    }
    cards.forEach((c, i) => { c.style.transitionDelay = still ? "0ms" : `${i * 35}ms`; });
    dealt = true;
    deck.classList.add("dealt");
    spread();
    await wait(cards.length * 35 + 650);
    cards.forEach((c) => { c.style.transitionDelay = ""; c.disabled = false; });
  };

  const isReversed = (card) => card.classList.contains("reversed");
  // The common rule (docs/icerik/tarot-evet-hayir.md): a reversed card is a no.
  const answerOf = (card) => (isReversed(card) ? "no" : texts[card.dataset.n].answer);

  // A picked card's name and keywords take one or two lines each; give every caption the height of the tallest, so
  // the names start at the same height (a reversed card's stands at the top of the card, so it needs none of this).
  const evenCaptions = () => {
    const caps = picked.filter((c) => !isReversed(c)).map((c) => c.querySelector(".tc-caption"));
    caps.forEach((k) => { k.style.minBlockSize = ""; });
    const most = Math.max(0, ...caps.map((k) => k.offsetHeight));
    caps.forEach((k) => { k.style.minBlockSize = `${most}px`; });
  };

  // Move a card into a slot, animating from where it was (FLIP).
  const fly = (card, slot) => {
    const from = card.getBoundingClientRect();
    slot.querySelector(".slot-card").append(card);
    card.classList.replace("chosen", "in-slot");
    slot.classList.add("filled");
    const to = card.getBoundingClientRect();
    if (still) return Promise.resolve();
    return card.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`, transformOrigin: "0 0" },
      { transform: "none", transformOrigin: "0 0" },
    ], { duration: 650, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }).finished;
  };

  // The meanings are written in before the room opens, still veiled, so it opens at its full height at once.
  const fill = (said) => {
    const yesno = kind === "yesno";
    picked.forEach((card, i) => {
      card.classList.toggle("reversed", Math.random() < 1 / 3); // still face down: about one in three comes reversed
      const c = texts[card.dataset.n], own = said?.[card.dataset.n], box = slots[i].querySelector(".slot-text");
      slots[i].querySelector(".slot-label").textContent = positions[i];
      box.dataset.place = positions[i];
      box.querySelector(".slot-name").textContent = isReversed(card) ? `${c.name} (${words.reversed})` : c.name;
      box.querySelector(".slot-answer").textContent = yesno ? words[answerOf(card)] : "";
      box.querySelector(".slot-meaning").textContent = own?.[isReversed(card) ? "rev" : "up"][places[i]] ?? "";
      const more = box.querySelector(".slot-more");
      more.hidden = !own;
      if (own) more.href = own.url;
    });
    if (!yesno) return;
    const count = (a) => picked.filter((card) => answerOf(card) === a).length;
    const most = ["yes", "no"].find((a) => count(a) >= 2);
    verdict.textContent = most ? words.verdict.replace("{answer}", words[most]) : words.unclear;
  };

  // The three are picked: the room for the reading opens under the deck, they fly in, then turn over in turn.
  const read = async () => {
    cards.forEach((c) => { c.disabled = true; });
    say("");
    fill(await load());
    // Both rooms open in one growth; the closing text stays veiled until the reading is done.
    openRoom(afterRoom);
    await openRoom(slotsRoom);
    // The room opens downwards (what is above stays put); then the page glides down to the three places if they are
    // not in view.
    const r = slotsBox.getBoundingClientRect();
    if (r.bottom > innerHeight || r.top < 0) {
      slotsBox.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
      await wait(600);
    }
    for (const [i, card] of picked.entries()) {
      const flying = fly(card, slots[i]);
      evenCaptions();
      await (i < 2 ? wait(180) : flying);
    }
    // The three have left the deck: the rest fades back as one (card by card, each showed the ones under it).
    deck.classList.add("spent");
    for (const [i, card] of picked.entries()) {
      await wait(i ? 450 : 250);
      card.classList.add("open");
      await wait(500);
      slots[i].querySelector(".slot-text").classList.remove("veiled");
    }
    await wait(300);
    afterRoom.querySelector(".tarot-after").classList.remove("veiled");
  };

  // Back to the start: the picked cards return face down, the room for the reading closes, the deck gathers.
  const reset = async () => {
    picked.forEach((card) => {
      card.classList.remove("open", "in-slot", "chosen");
      card.querySelector(".tc-caption").style.minBlockSize = "";
      deck.append(card);
    });
    picked = [];
    done = false;
    dealt = false;
    slots.forEach((s) => {
      s.classList.remove("filled");
      s.querySelector(".slot-text").classList.add("veiled");
      s.querySelectorAll(".slot-label, .slot-name, .slot-answer, .slot-meaning").forEach((p) => { p.textContent = ""; });
    });
    closeRoom(slotsRoom);
    closeRoom(afterRoom);
    afterRoom.querySelector(".tarot-after").classList.add("veiled");
    verdict.textContent = "";
    deck.classList.remove("spent", "dealt");
    cards.forEach((c) => { c.disabled = true; });
    pile();
    await wait(650);
  };

  const choose = async (button) => {
    if (busy || (picked.length && !done)) return;
    kind = button.dataset.spread;
    ({ positions, places } = spreads[kind]);
    load();
    kinds.forEach((k) => k.setAttribute("aria-pressed", String(k === button)));
    if (dealt && !done) { say(words.draw.replace("{pos}", positions[0])); return; }
    busy = true;
    kinds.forEach((k) => { k.disabled = true; });
    if (done) await reset();
    say(words.draw.replace("{pos}", positions[0]));
    if (!shown) {
      openRoom(stepRoom);
      // The first choice: the deck's room opens under the kinds and the pile appears in it, then it is shuffled.
      shown = true;
      deck.classList.add("shown");
      pile();
      await wait(550);
    }
    await shuffleAndDeal();
    kinds.forEach((k) => { k.disabled = false; });
    busy = false;
  };

  kinds.forEach((k) => k.addEventListener("click", () => choose(k)));

  deck.addEventListener("click", async (e) => {
    const card = e.target.closest(".tc");
    if (!card || busy || !dealt || done || picked.length >= 3 || picked.includes(card)) return;
    picked.push(card);
    card.classList.add("chosen");
    kinds.forEach((k) => { k.disabled = true; });
    if (picked.length < 3) { say(words.draw.replace("{pos}", positions[picked.length])); return; }
    busy = true;
    await wait(450);
    await read();
    done = true;
    busy = false;
    kinds.forEach((k) => { k.disabled = false; });
    say(words.again);
  });

  let lastW = 0;
  addEventListener("resize", () => {
    if (deck.clientWidth === lastW) return;
    lastW = deck.clientWidth;
    layout();
    if (picked.length) evenCaptions();
  });
  lastW = deck.clientWidth;
  shuffle(cards).forEach((c) => deck.append(c));
  pile();
})();
