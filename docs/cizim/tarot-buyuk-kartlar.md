# WizyClub tarot deck: image prompts for ChatGPT

Our own 22-card Major Arcana, made with ChatGPT image generation. Used by the hero cards and the free tarot reading
(`src/assets/tarot/`, `src/data/tarot.ts`). Each card is a new composition of our own: do not name any artist and do not
ask for a copy of an existing deck or card.

The deck is done (22 cards and the back). To redo a card, send the style block, then its prompt, and replace its file under
the same name; a file in `src/assets/tarot/` is used by its number (`tarotPicture()` in `src/data/tarot.ts`).

## How to use

1. Start a new ChatGPT chat. Paste the **style block** first, alone, and ask it to confirm the style.
2. Then send the cards one at a time: "Card: " + the card's prompt below. Keep the same chat for the whole deck so the
   style stays consistent.
3. If a card drifts (gradients, 3D look, text on the image, a border), say: "Redo it closer to the style block: flat
   shapes, our six colours, no text, no border."
4. Save each as PNG, portrait 2:3 (1024 × 1536), named by number and slug: `00-fool.png`, `01-magician.png`, …
   `21-world.png`. Put them in `src/assets/tarot/` and tell Claude; it wires them in.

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

## The 22 cards

Each line is one message to ChatGPT after the style block.

**00 · The Fool (`00-fool.png`)**
```
Card: The Fool. A young traveller in a wide sun hat steps happily toward the edge of a low cliff, a small bundle on a
stick over one shoulder and a white flower in the other hand. A small sand-coloured dog leaps beside them. Big sun with
a calm face in the sky, wavy clouds, distant hills. Mood: carefree new beginning.
```

**01 · The Magician (`01-magician.png`)**
```
Card: The Magician. A figure in a long wine-red robe stands behind a simple table, one hand raising a wand to the sky,
the other pointing to the ground. On the table: a cup, a coin with a star, a short sword and a wand. A floating
infinity loop above the head, roses and lilies growing in front of the table. Mood: focused, confident.
```

**02 · The High Priestess (`02-high-priestess.png`)**
```
Card: The High Priestess. A calm seated woman in night-blue and cream robes between two pillars (one dark cocoa, one
cream), a half-open scroll on her lap, a crescent moon at her feet. Behind her a curtain patterned with pomegranates.
Mood: quiet, intuitive, mysterious.
```

**03 · The Empress (`03-empress.png`)**
```
Card: The Empress. A warm, smiling woman reclines on soft cushions in a golden wheat field, a crown of twelve small
stars, a heart-shaped shield beside her, a gentle stream and tall trees behind. Ripe fruit and flowers everywhere.
Mood: abundance, care, comfort.
```

**04 · The Emperor (`04-emperor.png`)**
```
Card: The Emperor. A steady figure with a short beard sits upright on a square stone throne decorated with ram heads,
holding an orb and a sceptre. Red robe over dark armour. Bare ochre mountains behind. Mood: stable, protective, strong.
```

**05 · The Hierophant (`05-hierophant.png`)**
```
Card: The Hierophant. A kind teacher in a tall layered crown and wine-red robe raises two fingers in blessing; two
crossed keys lie at their feet and two small students kneel before them. Symmetrical arch behind. Mood: guidance,
tradition, trust.
```

**06 · The Lovers (`06-lovers.png`)**
```
Card: The Lovers. Two figures stand facing each other in a garden, hands almost touching. Above them a large radiant
sun and a gentle winged figure with open arms. A tree with small flames on one side, a fruit tree on the other, a
mountain between. Mood: love, connection, an important choice.
```

**07 · The Chariot (`07-chariot.png`)**
```
Card: The Chariot. A determined rider in a star-patterned canopy chariot moves forward, holding no reins; two sphinxes
pull it, one cream, one cocoa brown. A walled city behind, a river in front. Mood: willpower, forward motion.
```

**08 · Strength (`08-strength.png`)**
```
Card: Strength. A gentle woman in a flower crown softly holds the jaws of a calm golden lion; an infinity loop above
her head. Flower garland around her waist, green hills behind. Mood: quiet courage, patience, kindness.
```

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

**17 · The Star (`17-star.png`)**
```
Card: The Star. A kneeling figure by a pool at night pours water from two jugs, one into the pool and one onto the
land; one large eight-point star and seven small stars shine above, a small bird sits in a tree. Mood: hope, healing,
calm.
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

**21 · The World (`21-world.png`)**
```
Card: The World. A dancing figure wrapped in a long flowing sash holds a small wand in each hand, inside a large oval
wreath tied with red ribbons; in the four corners, a lion, a bull, an eagle and an angel head among clouds.
Mood: completion, wholeness, celebration.
```

## Card backs (optional)

```
Card back for the same deck: symmetrical design, brick red #C23A2C background with fine paper grain, a thin cream
inner frame, a crescent moon and a small sun in the centre surrounded by tiny stars and dots in cream and ochre.
No text. Portrait 2:3.
```
