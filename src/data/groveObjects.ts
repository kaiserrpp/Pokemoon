import type { WorldMapObject, WorldTerrainZone } from "../types/game";

function ellipseZone(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
): WorldTerrainZone {
  return { height, id, kind: "ellipse", width, x, y };
}

function rectZone(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
): WorldTerrainZone {
  return { height, id, kind: "rect", width, x, y };
}

function tree(
  id: string,
  x: number,
  y: number,
  width = 6.4,
  height = 14,
  kind: WorldMapObject["kind"] = "broad-tree",
): WorldMapObject {
  return {
    collisionZone: ellipseZone(`${id}-base`, x, y - 0.8, width * 0.32, 2.6),
    height,
    id,
    kind,
    width,
    x,
    y,
  };
}

function rock(
  id: string,
  x: number,
  y: number,
  width = 5.2,
  height = 4.8,
): WorldMapObject {
  return {
    collisionZone: ellipseZone(`${id}-base`, x, y - 0.45, width * 0.64, height * 0.46),
    height,
    id,
    kind: "moss-rock",
    width,
    x,
    y,
  };
}

function bush(
  id: string,
  x: number,
  y: number,
  width = 5.4,
  height = 5.2,
): WorldMapObject {
  return {
    collisionZone: ellipseZone(`${id}-base`, x, y - 0.35, width * 0.54, height * 0.34),
    depthOffset: -0.4,
    height,
    id,
    kind: "bush",
    width,
    x,
    y,
  };
}

function log(
  id: string,
  x: number,
  y: number,
  width = 8,
  height = 3.8,
): WorldMapObject {
  return {
    collisionZone: rectZone(`${id}-base`, x - width * 0.18, y - height * 0.62, width * 0.36, height * 0.24),
    height,
    id,
    kind: "fallen-log",
    width,
    x,
    y,
  };
}

export const GROVE_WORLD_OBJECTS: WorldMapObject[] = [
  tree("grove-tree-west-01", 8, 27, 7.2, 16),
  tree("grove-tree-west-02", 13, 42, 7.8, 17),
  tree("grove-tree-west-03", 9, 63, 7.4, 16),
  tree("grove-tree-south-01", 28, 87, 8.2, 18),
  tree("grove-tree-south-02", 43, 83, 7.4, 16),
  tree("grove-tree-south-03", 56, 86, 7.8, 17),
  tree("grove-tree-north-01", 21, 18, 7.8, 17),
  tree("grove-tree-north-02", 36, 16, 8.4, 18),
  tree("grove-tree-north-03", 59, 18, 7.6, 16, "pine-tree"),
  tree("grove-tree-east-01", 84, 27, 7.2, 16),
  tree("grove-tree-east-02", 91, 48, 7.8, 17),
  tree("grove-tree-east-03", 86, 72, 8.2, 18),
  tree("grove-tree-bridge-01", 60, 42, 5.8, 13),
  tree("grove-tree-bridge-02", 83, 44, 5.8, 13),
  tree("grove-pine-ridge-01", 46, 24, 6.2, 15, "pine-tree"),
  tree("grove-pine-ridge-02", 53, 27, 6.2, 15, "pine-tree"),
  rock("grove-rock-ridge-01", 42, 29, 6.8, 5.8),
  rock("grove-rock-ridge-02", 50, 30, 7.2, 6.2),
  rock("grove-rock-stream-01", 68, 32, 5.8, 5.2),
  rock("grove-rock-stream-02", 84, 61, 5.8, 5.2),
  rock("grove-rock-path-01", 33, 62, 4.8, 4.2),
  rock("grove-rock-path-02", 23, 71, 4.4, 3.8),
  bush("grove-bush-left-01", 20, 56),
  bush("grove-bush-left-02", 28, 45, 5.8, 5.4),
  bush("grove-bush-center-01", 44, 55, 6.2, 5.6),
  bush("grove-bush-center-02", 54, 65, 5.6, 5.2),
  bush("grove-bush-stream-01", 70, 68, 6.6, 5.8),
  bush("grove-bush-east-01", 81, 63, 6.2, 5.6),
  log("grove-log-west-01", 20, 39, 9.2, 3.8),
  log("grove-log-south-01", 46, 75, 10.4, 4),
  {
    collisionZone: ellipseZone("grove-stump-old-base", 18, 78, 3.8, 2.8),
    height: 4.8,
    id: "grove-stump-old",
    kind: "stump",
    width: 4.2,
    x: 18,
    y: 78,
  },
];
