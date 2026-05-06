import type { WorldScenario } from "../types/game";
import { GROVE_WORLD_OBJECTS } from "./groveObjects";

const GROVE_ONLY_PLAYTEST = true;
const GROVE_SCENARIO_ID = "verdant-grove";

const ALL_WORLD_SCENARIOS: WorldScenario[] = [
  {
    id: "moon-path",
    title: "Camino Lunar",
    description: "Una senda azulada con claros, ruinas y el primer bosque al fondo.",
    theme: "lunar",
    playerStart: { x: 48, y: 72 },
    proximityRadius: 8,
    blockedZones: [
      { id: "moon-lake", kind: "ellipse", x: 78, y: 44, width: 24, height: 18 },
      { id: "moon-north-mountains", kind: "rect", x: 69, y: 9, width: 26, height: 18 },
      { id: "moon-ruins", kind: "ellipse", x: 14, y: 54, width: 16, height: 20 },
    ],
    spawns: [
      { id: "moon-pidgey", species: "pidgey", x: 18, y: 28, levelOffset: -1, mood: "curious" },
      { id: "moon-oddish", species: "oddish", x: 33, y: 64, levelOffset: 0, mood: "guarding" },
      { id: "moon-psyduck", species: "psyduck", x: 63, y: 32, levelOffset: 1, mood: "curious" },
      { id: "moon-sandshrew", species: "sandshrew", x: 79, y: 70, levelOffset: 0, mood: "aggressive" },
      { id: "moon-mankey", species: "mankey", x: 48, y: 42, levelOffset: 1, mood: "aggressive" },
      { id: "moon-eevee", species: "eevee", x: 86, y: 24, levelOffset: 0, mood: "curious" },
    ],
  },
  {
    id: "verdant-grove",
    title: "Arboleda Verde",
    description: "Bosque cerrado con arbustos, rocas cubiertas de musgo y senderos estrechos.",
    theme: "grove",
    playerStart: { x: 16, y: 76 },
    proximityRadius: 8,
    blockedZones: [
      {
        id: "grove-main-stream",
        kind: "polygon",
        points: [
          { x: 86, y: 0 },
          { x: 80, y: 10 },
          { x: 74, y: 23 },
          { x: 66, y: 38 },
          { x: 58, y: 50 },
          { x: 60, y: 61 },
          { x: 66, y: 74 },
          { x: 72, y: 88 },
          { x: 76, y: 100 },
          { x: 94, y: 100 },
          { x: 90, y: 85 },
          { x: 84, y: 70 },
          { x: 77, y: 58 },
          { x: 72, y: 49 },
          { x: 77, y: 36 },
          { x: 85, y: 20 },
          { x: 94, y: 8 },
          { x: 100, y: 0 },
        ],
      },
    ],
    objects: GROVE_WORLD_OBJECTS,
    worldBridges: [
      {
        id: "grove-log-bridge",
        label: "Puente de troncos",
        deckZone: { id: "grove-log-bridge-deck", kind: "rect", x: 36, y: 48.8, width: 63, height: 3.8 },
        visual: { x: 68, y: 51, width: 62, height: 11, rotation: -2 },
      },
    ],
    spawns: [
      { id: "grove-caterpie", species: "caterpie", x: 19, y: 30, levelOffset: -1, mood: "curious" },
      { id: "grove-bellsprout", species: "bellsprout", x: 38, y: 56, levelOffset: 0, mood: "guarding" },
      { id: "grove-nidoranf", species: "nidoran-f", x: 54, y: 26, levelOffset: 0, mood: "curious" },
      { id: "grove-venonat", species: "venonat", x: 71, y: 62, levelOffset: 1, mood: "aggressive" },
      { id: "grove-paras", species: "paras", x: 84, y: 37, levelOffset: 0, mood: "guarding" },
    ],
  },
  {
    id: "mist-shore",
    title: "Orilla Brumosa",
    description: "Costa con rios, piedras humedas y montanas bajas al otro lado del agua.",
    theme: "shore",
    playerStart: { x: 52, y: 76 },
    proximityRadius: 8,
    blockedZones: [
      { id: "shore-open-water", kind: "rect", x: 0, y: 0, width: 100, height: 42 },
      { id: "shore-river-mouth", kind: "rect", x: 35, y: 55, width: 31, height: 12 },
      { id: "shore-rocks", kind: "ellipse", x: 76, y: 61, width: 16, height: 12 },
    ],
    bridges: [
      { id: "shore-wood-bridge", kind: "rect", x: 47, y: 51, width: 11, height: 21 },
    ],
    spawns: [
      { id: "shore-tentacool", species: "tentacool", x: 18, y: 58, levelOffset: 0, mood: "guarding" },
      { id: "shore-slowpoke", species: "slowpoke", x: 36, y: 34, levelOffset: 1, mood: "curious" },
      { id: "shore-magnemite", species: "magnemite", x: 61, y: 48, levelOffset: 1, mood: "aggressive" },
      { id: "shore-horsea", species: "horsea", x: 78, y: 26, levelOffset: 0, mood: "curious" },
      { id: "shore-krabby", species: "krabby", x: 84, y: 70, levelOffset: 1, mood: "aggressive" },
    ],
  },
  {
    id: "frost-pass",
    title: "Paso Glaciar",
    description: "Nieve azul, hielo brillante y caminos marcados entre rocas heladas.",
    theme: "glacier",
    playerStart: { x: 22, y: 72 },
    proximityRadius: 8,
    blockedZones: [
      { id: "frost-north-range", kind: "rect", x: 0, y: 0, width: 100, height: 28 },
      { id: "frost-ice-lake-west", kind: "ellipse", x: 22, y: 49, width: 28, height: 16 },
      { id: "frost-ice-lake-east", kind: "ellipse", x: 78, y: 67, width: 27, height: 18 },
    ],
    bridges: [
      { id: "frost-ice-bridge", kind: "rect", x: 46, y: 58, width: 18, height: 9 },
    ],
    spawns: [
      { id: "frost-seel", species: "seel", x: 20, y: 34, levelOffset: 0, mood: "curious" },
      { id: "frost-swinub", species: "swinub", x: 38, y: 62, levelOffset: 1, mood: "guarding" },
      { id: "frost-snorunt", species: "snorunt", x: 58, y: 24, levelOffset: 1, mood: "aggressive" },
      { id: "frost-spheal", species: "spheal", x: 76, y: 56, levelOffset: 0, mood: "curious" },
      { id: "frost-sneasel", species: "sneasel", x: 86, y: 30, levelOffset: 2, mood: "aggressive" },
    ],
  },
  {
    id: "isle-chain",
    title: "Archipielago Bruma",
    description: "Islas pequenas conectadas por barcas, arena clara y agua profunda.",
    theme: "islands",
    playerStart: { x: 24, y: 68 },
    proximityRadius: 8,
    allowedZones: [
      { id: "isle-west", kind: "ellipse", x: 22, y: 71, width: 34, height: 26 },
      { id: "isle-north-east", kind: "ellipse", x: 73, y: 40, width: 36, height: 27 },
      { id: "isle-south", kind: "ellipse", x: 48, y: 82, width: 24, height: 16 },
    ],
    boatRoutes: [
      {
        id: "isle-west-ferry",
        label: "Barca oeste",
        from: { x: 28, y: 70 },
        to: { x: 73, y: 38 },
        radius: 8,
      },
      {
        id: "isle-south-ferry",
        label: "Barca sur",
        from: { x: 70, y: 42 },
        to: { x: 48, y: 76 },
        radius: 8,
      },
    ],
    spawns: [
      { id: "isle-magikarp", species: "magikarp", x: 22, y: 66, levelOffset: -1, mood: "curious" },
      { id: "isle-poliwag", species: "poliwag", x: 34, y: 76, levelOffset: 0, mood: "guarding" },
      { id: "isle-wingull", species: "wingull", x: 68, y: 34, levelOffset: 1, mood: "curious" },
      { id: "isle-staryu", species: "staryu", x: 78, y: 46, levelOffset: 1, mood: "aggressive" },
      { id: "isle-lapras", species: "lapras", x: 48, y: 82, levelOffset: 2, mood: "guarding" },
    ],
  },
];

export const WORLD_SCENARIOS: WorldScenario[] = GROVE_ONLY_PLAYTEST
  ? ALL_WORLD_SCENARIOS.filter((scenario) => scenario.id === GROVE_SCENARIO_ID)
  : ALL_WORLD_SCENARIOS;

export const DEFAULT_WORLD_SCENARIO_ID = WORLD_SCENARIOS[0]!.id;

export function getWorldScenarioById(scenarioId: string): WorldScenario {
  return (
    WORLD_SCENARIOS.find((scenario) => scenario.id === scenarioId) ??
    WORLD_SCENARIOS[0]!
  );
}

export function getNextWorldScenarioId(scenarioId: string): string {
  const currentIndex = WORLD_SCENARIOS.findIndex((scenario) => scenario.id === scenarioId);
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % WORLD_SCENARIOS.length;

  return WORLD_SCENARIOS[nextIndex]!.id;
}
