# Trainer Walk-Cycle Pose Sheet Prompt

Use this as the production prompt for an AI-generated first draft pose sheet.

```text
Use case: stylized-concept
Asset type: 2D game character walk-cycle pose sheet
Primary request: Create a clean 4-direction walk-cycle pose sheet for the PokeMoon trainer character, inspired by the existing green-haired cat-eared trainer design, but kept as an original game character. The character has mint green hair, cat ears, red eyes, green leaf-like outfit, green boots, long pale tail, anime adventure style.
Scene/backdrop: perfectly flat solid #00ff00 chroma-key background for easy removal.
Subject: one consistent full-body trainer character repeated in 16 poses.
Style/medium: modern polished anime game art, clean line art, soft cel shading, high readability at small mobile size.
Composition/framing: 4 rows by 4 columns. Row 1 walking front, row 2 walking back, row 3 walking left, row 4 walking right. Columns are frames 1 to 4 of a natural walk cycle: contact, passing, opposite contact, recovery. Keep equal spacing and generous padding.
Lighting/mood: neutral soft game-art lighting, no cast shadows.
Constraints: same character identity in every pose; same scale in every frame; feet aligned to the same baseline; torso/head stable; legs and arms visibly change between frames; no ghost limbs; no blur; no text; no watermark.
Avoid: pixel art, chibi proportions, cropped body, inconsistent outfit, changing hair length, changing tail shape drastically, duplicate legs, facing flips within a row.
```

After generation:

1. Save the source sheet next to this file with a versioned name.
2. Remove chroma key or use transparent output.
3. Slice into `360x444` frame PNGs.
4. Put final frames in `public/assets/trainer/frames`.
5. Run `npm run validate:trainer`.
6. Update `src/data/trainerAnimation.ts` to use the new frame counts.
