import { useEffect, useState } from "react";
import {
  getTrainerWalkSequence,
  TRAINER_ALERT_FRAME,
  TRAINER_FRAME_BASE_PATH,
  TRAINER_IDLE_FRAME,
} from "../data/trainerAnimation";

export type TrainerDirection = "front" | "back" | "left" | "right";

type TrainerAvatarProps = {
  direction: TrainerDirection;
  isAlert: boolean;
  isWalking: boolean;
};

function resolveTrainerFrame(
  direction: TrainerDirection,
  isAlert: boolean,
  isWalking: boolean,
  walkFrame: number,
) {
  if (isAlert && !isWalking) {
    return TRAINER_ALERT_FRAME;
  }

  if (direction === "front" && !isWalking) {
    return TRAINER_IDLE_FRAME;
  }

  const sequence = getTrainerWalkSequence(direction);
  const frameIndex = isWalking ? walkFrame % sequence.frames.length : 0;

  return sequence.frames[frameIndex] ?? sequence.frames[0]!;
}

export function TrainerAvatar({
  direction,
  isAlert,
  isWalking,
}: TrainerAvatarProps) {
  const [walkFrame, setWalkFrame] = useState(0);
  const walkSequence = getTrainerWalkSequence(direction);
  const walkFrameCount = walkSequence.frames.length;
  const frameName = resolveTrainerFrame(direction, isAlert, isWalking, walkFrame);
  const frameSrc = `${TRAINER_FRAME_BASE_PATH}/${frameName}`;

  useEffect(() => {
    if (!isWalking || walkFrameCount <= 1) {
      setWalkFrame(0);
      return () => undefined;
    }

    const intervalId = window.setInterval(() => {
      setWalkFrame((currentFrame) => (currentFrame + 1) % walkFrameCount);
    }, walkSequence.frameDurationMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isWalking, walkFrameCount, walkSequence.frameDurationMs]);

  return (
    <div
      className={`trainer-avatar trainer-avatar--${direction} ${
        isWalking ? "trainer-avatar--walking" : ""
      }`}
    >
      <img
        alt="Entrenadora de PokeMoon"
        className="trainer-avatar__image"
        draggable={false}
        src={frameSrc}
      />
    </div>
  );
}
