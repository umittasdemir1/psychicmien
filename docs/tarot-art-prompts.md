# WizyClub tarot deck: image prompts for ChatGPT

Our own 22-card Major Arcana, made with ChatGPT image generation. Used by the hero cards and the free tarot reading
(`src/assets/tarot/`, `src/data/tarot.ts`). Each card is a new composition of our own: do not name any artist and do not
ask for a copy of an existing deck or card.

## How to use

1. Start a new ChatGPT chat. Paste the **style block** first, alone, and ask it to confirm the style.
2. Then send the cards one at a time: "Card: " + the card's prompt below. Keep the same chat for the whole deck so the
   style stays consistent.
3. If a card drifts (gradients, 3D look, text on the image, a border), say: "Redo it closer to the style block: flat
   shapes, our six colours, no text, no border."
4. Save each as PNG, portrait 2:3 (1024 × 1536), named by number and slug, as in the headings below
   (`04-emperor.png`, …). A file put in `src/assets/tarot/` is used by its number automatically
   (`tarotPicture()` in `src/data/tarot.ts`); a card without one shows its icon.

## Style block (paste first)

```
I am making a 22-card Major Arcana tarot deck for my brand. Please keep one consistent style for every card I send.

FORMAT
- Portrait 2:3 (1024 × 1536 px), full-bleed illustration, no card frame, no border, no rounded corners.
- No text, letters, numbers, roman numerals or card names anywhere in the image (I add them myself).
- Keep the main figure and the key symbol in the upper 70% of the image; the lowest 30% should be calm background
  (ground, water, plants, sky) because on my site it fades into paper.

STYLE
- Contemporary flat illustration with a folk-art feeling, like a hand-printed poster: bold simple shapes, clean edges,
  no outlines or only very thin dark-brown ones, no gradients, no 3D, no photorealism, no glossy light.
- A fine, even paper grain / risograph texture over the whole image, slightly visible.
- Figures are stylised and friendly: simple faces with small dot eyes, a calm or gentle expression, round rosy cheek
  spots, elongated graceful limbs, warm terracotta / brick-red / sand skin tones (vary them between cards).
- Decorative, symmetrical, poster-like compositions with plenty of pattern: wavy line clouds, simple four- and
  eight-point stars, small dots and sparkles, stylised leaves, flowers and grasses, gentle hills.
- Shapes are confident and graphic, with a little hand-made irregularity. Modest clothing on every figure.

COLOURS (use only these, plus white; each card leans on 3–4 of them)
- Brick red #C23A2C
- Deep wine #722F37
- Sand / cream #FEFAF4 and warm paper #F1E4D3
- Ochre gold #D9A441
- Dark cocoa brown #3A1D14 (shadows, hair, details)
- One cool accent per card, used sparingly: dusty teal #3E7C7B or night blue #243B5E

MOOD
- Warm, hopeful, a little mystical, never scary or gory. Even the darker cards (Death, The Devil, The Tower) are
  symbolic and calm.

Reply "Style noted" and wait for my first card.
```

## The deck

All 22 cards and the card back are done and in `src/assets/tarot/` (`00-fool.png` … `21-world.png`, `back.png`).
To redo a card, send the style block, then describe the new scene for that card the same way (figure, key symbols,
mood), and replace its file under the same name.
