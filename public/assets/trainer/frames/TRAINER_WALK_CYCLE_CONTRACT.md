# Trainer Walk-Cycle Contract

Goal: make the trainer walk naturally without visual jumps, mirrored-face flicker, cropped legs, or scale changes.

## Required Frames

Each direction should have 4 full-body PNG frames:

- `trainer_walk_front_1.png` through `trainer_walk_front_4.png`
- `trainer_walk_back_1.png` through `trainer_walk_back_4.png`
- `trainer_walk_left_1.png` through `trainer_walk_left_4.png`
- `trainer_walk_right_1.png` through `trainer_walk_right_4.png`

Frame order:

1. Contact pose: front foot planted, back foot about to lift.
2. Passing pose: moving foot passes under the body.
3. Opposite contact pose.
4. Recovery pose: body returns to neutral before looping.

## Hard Requirements

- Canvas: exactly `360x444`.
- Background: transparent PNG.
- Full body visible in every frame.
- Feet anchor: soles should stay near the same bottom baseline in every frame.
- Head and torso should stay visually stable; legs and arms carry most movement.
- Same character design, clothing, colors, hair, ears and tail in every frame.
- No motion blur baked into the character.
- No duplicate/ghost limbs.
- No perspective flip inside a direction.

## Current Safe Fallback

The app currently uses stable fallback sequences:

- `front`: 2 existing frames.
- `back`: 2 existing frames.
- `left`: 1 stable frame.
- `right`: 1 stable frame.

When validated 4-frame assets exist, update `src/data/trainerAnimation.ts` to include frames `1..4` for each direction.

## Validation

Run:

```bash
npm run validate:trainer
```

This checks frame dimensions and reports which target frames are still missing.
