export type DamageClass = "physical" | "special";
export type BattleVisualMode = "cinematic" | "rigged";
export type AttackVisualStyle =
  | "slash"
  | "beam"
  | "bolt"
  | "wave"
  | "leaf"
  | "burst"
  | "rush"
  | "tail";
export type BattleMotion =
  | "idle"
  | "train"
  | "feed"
  | "attack"
  | "hit"
  | "faint"
  | "encounter"
  | "evolve";

export type CaptureCinematicPhase =
  | "throw"
  | "shake-1"
  | "shake-2"
  | "shake-3"
  | "success"
  | "fail";

export type EvolutionCinematicPhase = "charge" | "flash" | "complete";

export type BattleCinematic =
  | {
      kind: "none";
    }
  | {
      kind: "faint";
      target: "ally" | "enemy";
      pokemonName: string;
    }
  | {
      kind: "capture";
      phase: CaptureCinematicPhase;
      pokemonName: string;
    }
  | {
      kind: "evolution";
      phase: EvolutionCinematicPhase;
      fromName: string;
      toName: string;
    };

export type TrainerPosition = {
  x: number;
  y: number;
};

export type WorldPokemonMood = "curious" | "aggressive" | "guarding";
export type WorldTheme = "lunar" | "grove" | "shore" | "glacier" | "islands";

export type WorldSpawnDefinition = {
  id: string;
  levelOffset: number;
  mood: WorldPokemonMood;
  species: string;
  x: number;
  y: number;
};

export type WorldBoatRoute = {
  id: string;
  label: string;
  from: TrainerPosition;
  to: TrainerPosition;
  radius: number;
};

export type WorldRectTerrainZone = {
  height: number;
  id: string;
  kind: "rect";
  width: number;
  x: number;
  y: number;
};

export type WorldEllipseTerrainZone = {
  height: number;
  id: string;
  kind: "ellipse";
  width: number;
  x: number;
  y: number;
};

export type WorldPolygonTerrainZone = {
  id: string;
  kind: "polygon";
  points: TrainerPosition[];
};

export type WorldTerrainZone =
  | WorldEllipseTerrainZone
  | WorldPolygonTerrainZone
  | WorldRectTerrainZone;

export type WorldObjectKind =
  | "broad-tree"
  | "bush"
  | "fallen-log"
  | "log-bridge"
  | "moss-rock"
  | "pine-tree"
  | "ruin"
  | "stump";

export type WorldMapObject = {
  blocksMovement?: boolean;
  collisionZone?: WorldTerrainZone;
  depthOffset?: number;
  height: number;
  id: string;
  kind: WorldObjectKind;
  width: number;
  x: number;
  y: number;
};

export type WorldBridge = {
  deckZone: WorldTerrainZone;
  id: string;
  label: string;
  visual: {
    height: number;
    rotation?: number;
    segments?: number;
    width: number;
    x: number;
    y: number;
  };
};

export type WorldScenario = {
  id: string;
  title: string;
  description: string;
  theme: WorldTheme;
  playerStart: TrainerPosition;
  proximityRadius: number;
  spawns: WorldSpawnDefinition[];
  allowedZones?: WorldTerrainZone[];
  boatRoutes?: WorldBoatRoute[];
  bridges?: WorldTerrainZone[];
  blockedZones?: WorldTerrainZone[];
  objects?: WorldMapObject[];
  worldBridges?: WorldBridge[];
};

export type WorldProgress = {
  currentScenarioId: string;
  resolvedSpawnIdsByScenario: Record<string, string[]>;
};

export type BattleStats = {
  hp: number;
  attack: number;
  defense: number;
  specialAttack: number;
  specialDefense: number;
  speed: number;
};

export type Attack = {
  id: number;
  name: string;
  type: string;
  power: number;
  accuracy: number;
  pp: number;
  damageClass: DamageClass;
  requiredLevel: number;
};

export type EvolutionOption = {
  speciesId: number;
  name: string;
  displayName: string;
  minLevel: number | null;
  sprite: string;
};

export type PokemonProfile = {
  speciesId: number;
  name: string;
  displayName: string;
  sprite: string;
  homeArtwork: string;
  battleSpriteFront: string;
  battleSpriteBack: string;
  battleSpriteFrontAnimated: string | null;
  battleSpriteBackAnimated: string | null;
  battleSpriteFrontShowdown: string | null;
  battleSpriteBackShowdown: string | null;
  artwork: string;
  types: string[];
  baseStats: BattleStats;
  learnset: Attack[];
  evolutionOptions: EvolutionOption[];
};

export type OwnedPokemon = {
  id: string;
  profile: PokemonProfile;
  nickname: string;
  level: number;
  currentHp: number;
  xp: number;
  hunger: number;
  affection: number;
  capturedAt: string;
};

export type WildEncounter = {
  profile: PokemonProfile;
  level: number;
  currentHp: number;
  sourceScenarioId?: string;
  sourceSpawnId?: string;
};

export type BattleTone = "system" | "player" | "enemy";

export type BattleLogEntry = {
  id: string;
  text: string;
  tone: BattleTone;
};

export type GameState = {
  trainerName: string;
  roster: OwnedPokemon[];
  activePokemonId: string | null;
  activeEncounter: WildEncounter | null;
  battleLog: BattleLogEntry[];
  worldProgress: WorldProgress;
};
