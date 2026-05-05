import type { TrainerDirection } from "../components/TrainerAvatar";

export type TrainerAnimationSequence = {
  frameDurationMs: number;
  frames: string[];
};

export const TRAINER_IDLE_FRAME = "trainer_walk_front_1.png";
export const TRAINER_ALERT_FRAME = "trainer_walk_front_4.png";
export const TRAINER_FRAME_BASE_PATH = "/assets/trainer/frames";
export const TRAINER_TARGET_WALK_FRAMES = 4;

export const TRAINER_WALK_SEQUENCES: Record<
  TrainerDirection,
  TrainerAnimationSequence
> = {
  back: {
    frameDurationMs: 140,
    frames: [
      "trainer_walk_back_1.png",
      "trainer_walk_back_2.png",
      "trainer_walk_back_3.png",
      "trainer_walk_back_4.png",
    ],
  },
  front: {
    frameDurationMs: 140,
    frames: [
      "trainer_walk_front_1.png",
      "trainer_walk_front_2.png",
      "trainer_walk_front_3.png",
      "trainer_walk_front_4.png",
    ],
  },
  left: {
    frameDurationMs: 140,
    frames: [
      "trainer_walk_left_1.png",
      "trainer_walk_left_2.png",
      "trainer_walk_left_3.png",
      "trainer_walk_left_4.png",
    ],
  },
  right: {
    frameDurationMs: 140,
    frames: [
      "trainer_walk_right_1.png",
      "trainer_walk_right_2.png",
      "trainer_walk_right_3.png",
      "trainer_walk_right_4.png",
    ],
  },
};

export function getTrainerWalkSequence(direction: TrainerDirection) {
  return TRAINER_WALK_SEQUENCES[direction];
}
