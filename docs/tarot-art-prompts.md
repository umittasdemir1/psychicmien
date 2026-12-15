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

## Cards still to make

Done and in `src/assets/tarot/`: 00 Fool, 01 Magician, 02 High Priestess, 03 Empress, 04 Emperor, 05 Hierophant,
06 Lovers, 07 Chariot, 08 Strength, 17 Star, 21 World and the card back (`back.png`). Each prompt below is one message to ChatGPT after the style block; delete it here once its card is
in.

**09 · The Hermit (`09-hermit.png`)**
```
Card: The Hermit. A hooded old figure in a long cloak stands alone on a snowy mountain peak at night, holding up a
lantern with a glowing six-point star inside and a tall walking staff. Deep night-blue sky with small stars.
Mood: reflection, solitude, inner light.
```

**10 · Wheel of Fortune (`10-wheel-of-fortune.png`)**
```
Card: Wheel of Fortune. A large decorated wheel with eight spokes and simple symbols floats among clouds; a small
sphinx sits on top, a snake winds down one side, a playful fox rises on the other. In the four corners, small winged
figures reading books. Mood: cycles, change, luck.
```

**11 · Justice (`11-justice.png`)**
```
Card: Justice. A calm figure sits between two pillars, an upright sword in one hand and balanced scales in the other,
a square crown, a wine-red curtain behind. Strict symmetry. Mood: fairness, truth, balance.
```

**12 · The Hanged Man (`12-hanged-man.png`)**
```
Card: The Hanged Man. A serene figure hangs upside down by one foot from a living T-shaped tree, the other leg bent
behind the knee, arms folded behind the back, a soft golden halo around the head. Calm expression. Leaves sprouting
from the tree. Mood: pause, surrender, new perspective (not painful).
```

**13 · Death (`13-death.png`)**
```
Card: Death. A cloaked rider on a pale horse carries a banner with a white five-petal rose; in front of them a sun
rises between two towers, new shoots and flowers grow from the ground. Symbolic, calm, not frightening, no skulls or
gore. Mood: ending and renewal, transformation.
```

**14 · Temperance (`14-temperance.png`)**
```
Card: Temperance. A winged angel figure stands with one foot on land and one in a pool, pouring water between two cups
in a graceful arc; irises bloom by the water, a path leads to a glowing crown over distant mountains.
Mood: harmony, balance, healing.
```

**15 · The Devil (`15-devil.png`)**
```
Card: The Devil. A large horned figure with bat-like wings sits on a dark pedestal, one hand raised, an inverted
torch in the other; two small figures stand below with loose chains around their necks that they could easily lift
off. Night-blue background. Symbolic and stylised, not frightening. Mood: attachment, temptation, the chance to break
free.
```

**16 · The Tower (`16-tower.png`)**
```
Card: The Tower. A tall stone tower on a rocky peak is struck by a bolt of lightning; its crown flies off, flames
leave the windows, two small figures fall toward the clouds, golden sparks fill the dark sky. Dramatic but graphic and
calm, no injury shown. Mood: sudden change, breakthrough.
```

**18 · The Moon (`18-moon.png`)**
```
Card: The Moon. A large crescent-in-full moon with a sleeping face shines over a winding path between two towers; a
dog and a wolf howl at it, a crayfish crawls out of a pool at the bottom, drops of light fall from the moon.
Mood: dreams, uncertainty, intuition.
```

**19 · The Sun (`19-sun.png`)**
```
Card: The Sun. A big smiling sun with wavy rays fills the top; below, a happy child with a flower crown rides a white
horse in front of a garden wall with tall sunflowers, holding a red banner. Mood: joy, success, warmth.
```

**20 · Judgement (`20-judgement.png`)**
```
Card: Judgement. A winged figure in the clouds blows a long golden trumpet with a small flag; below, figures rise
with open arms from simple boats on calm water, mountains behind. Mood: awakening, a calling, second chance.
```
