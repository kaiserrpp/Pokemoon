import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const currentDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(currentDir, "..");
const framesDir = join(projectRoot, "public", "assets", "trainer", "frames");
const directions = ["front", "back", "left", "right"];
const targetFrameCount = 4;
const expectedWidth = 360;
const expectedHeight = 444;

function readPngSize(filePath) {
  const buffer = readFileSync(filePath);
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (!isPng) {
    throw new Error(`${filePath} is not a PNG file`);
  }

  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

const files = readdirSync(framesDir)
  .filter((fileName) => fileName.endsWith(".png"))
  .sort();

console.log("Trainer frame audit");
console.log(`Frames folder: ${framesDir}`);
console.log("");

for (const fileName of files) {
  const size = readPngSize(join(framesDir, fileName));
  const sizeStatus =
    size.width === expectedWidth && size.height === expectedHeight ? "OK" : "MISMATCH";

  console.log(`${fileName.padEnd(32)} ${size.width}x${size.height} ${sizeStatus}`);
}

console.log("");
console.log("Walk-cycle readiness");

let hasFullWalkCycle = true;

for (const direction of directions) {
  const missingFrames = [];

  for (let frameIndex = 1; frameIndex <= targetFrameCount; frameIndex += 1) {
    const fileName = `trainer_walk_${direction}_${frameIndex}.png`;

    if (!existsSync(join(framesDir, fileName))) {
      missingFrames.push(fileName);
    }
  }

  if (missingFrames.length > 0) {
    hasFullWalkCycle = false;
    console.log(`${direction.padEnd(5)} missing ${missingFrames.length}: ${missingFrames.join(", ")}`);
  } else {
    console.log(`${direction.padEnd(5)} complete`);
  }
}

console.log("");
console.log(
  hasFullWalkCycle
    ? "READY_FOR_4_FRAME_WALK=true"
    : "READY_FOR_4_FRAME_WALK=false - current app keeps safe fallback sequences until new frames exist.",
);
