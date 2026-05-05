import type {
  Attack,
  AttackVisualStyle,
  BattleLogEntry,
  BattleTone,
  EvolutionOption,
  OwnedPokemon,
  PokemonProfile,
  WildEncounter,
} from "../types/game";

export const STARTER_POOL = ["bulbasaur", "charmander", "squirtle", "pikachu"];

export const WILD_ENCOUNTER_POOL = [
  "pidgey",
  "rattata",
  "oddish",
  "psyduck",
  "sandshrew",
  "mankey",
  "bellsprout",
  "zubat",
  "caterpie",
  "eevee",
];

export const DEFAULT_ATTACK: Attack = {
  id: -1,
  name: "Placaje",
  type: "normal",
  power: 40,
  accuracy: 100,
  pp: 35,
  damageClass: "physical",
  requiredLevel: 1,
};

const SLASH_KEYWORDS = [
  "scratch",
  "slash",
  "cut",
  "claw",
  "fury cutter",
  "air slash",
  "bite",
  "peck",
];

const TAIL_KEYWORDS = [
  "iron tail",
  "aqua tail",
  "dragon tail",
  "tail",
];

const RUSH_KEYWORDS = [
  "tackle",
  "quick attack",
  "headbutt",
  "slam",
  "stomp",
  "kick",
  "punch",
  "attack",
  "ram",
  "charge",
  "double kick",
];

const BOLT_KEYWORDS = [
  "thunder",
  "shock",
  "bolt",
  "zap",
  "spark",
  "volt",
  "electro",
  "nuzzle",
];

const WAVE_KEYWORDS = [
  "water",
  "bubble",
  "aqua",
  "hydro",
  "wave",
  "pulse",
  "surf",
  "whirlpool",
  "gun",
  "ice",
  "frost",
];

const LEAF_KEYWORDS = [
  "leaf",
  "vine",
  "seed",
  "petal",
  "spore",
  "needle",
  "powder",
  "razor leaf",
];

const BURST_KEYWORDS = [
  "shadow",
  "psy",
  "confusion",
  "dream",
  "hex",
  "night",
  "ball",
  "orb",
  "sphere",
  "swift",
  "beam",
];

const BEAM_KEYWORDS = [
  "ember",
  "flame",
  "fire",
  "blast",
  "cannon",
  "breath",
  "dragon",
  "laser",
];

const MAX_BATTLE_LOG_ITEMS = 12;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function formatDisplayName(value: string): string {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function xpToNextLevel(level: number): number {
  return 40 + level * 18;
}

export function getScaledStats(profile: PokemonProfile, level: number) {
  const hp = Math.floor(((2 * profile.baseStats.hp + 31) * level) / 100) + level + 10;
  const attack = Math.floor(((2 * profile.baseStats.attack + 31) * level) / 100) + 5;
  const defense =
    Math.floor(((2 * profile.baseStats.defense + 31) * level) / 100) + 5;
  const specialAttack =
    Math.floor(((2 * profile.baseStats.specialAttack + 31) * level) / 100) + 5;
  const specialDefense =
    Math.floor(((2 * profile.baseStats.specialDefense + 31) * level) / 100) + 5;
  const speed = Math.floor(((2 * profile.baseStats.speed + 31) * level) / 100) + 5;

  return {
    hp,
    attack,
    defense,
    specialAttack,
    specialDefense,
    speed,
  };
}

export function getMaxHp(profile: PokemonProfile, level: number): number {
  return getScaledStats(profile, level).hp;
}

export function getAvailableAttacks(profile: PokemonProfile, level: number): Attack[] {
  const availableAttacks = [...profile.learnset]
    .filter((attack) => attack.requiredLevel <= level)
    .sort((left, right) => left.requiredLevel - right.requiredLevel || right.power - left.power)
    .slice(0, 4);

  if (availableAttacks.length > 0) {
    return availableAttacks;
  }

  return profile.learnset.length > 0 ? profile.learnset.slice(0, 4) : [DEFAULT_ATTACK];
}

export function resolveAttackVisualStyle(
  attack: Pick<Attack, "name" | "type" | "damageClass">,
): AttackVisualStyle {
  const normalizedName = attack.name.toLowerCase();
  const containsKeyword = (keywords: string[]) =>
    keywords.some((keyword) => normalizedName.includes(keyword));

  if (containsKeyword(TAIL_KEYWORDS)) {
    return "tail";
  }

  if (containsKeyword(BOLT_KEYWORDS) || attack.type === "electric") {
    return "bolt";
  }

  if (containsKeyword(LEAF_KEYWORDS) || attack.type === "grass" || attack.type === "bug") {
    return "leaf";
  }

  if (
    containsKeyword(WAVE_KEYWORDS) ||
    attack.type === "water" ||
    attack.type === "ice" ||
    attack.type === "flying"
  ) {
    return "wave";
  }

  if (
    containsKeyword(BEAM_KEYWORDS) ||
    attack.type === "fire" ||
    attack.type === "dragon"
  ) {
    return "beam";
  }

  if (
    containsKeyword(BURST_KEYWORDS) ||
    attack.type === "psychic" ||
    attack.type === "ghost" ||
    attack.type === "dark" ||
    attack.type === "fairy" ||
    (attack.damageClass === "special" && attack.type === "normal")
  ) {
    return "burst";
  }

  if (containsKeyword(SLASH_KEYWORDS)) {
    return "slash";
  }

  if (
    containsKeyword(RUSH_KEYWORDS) ||
    attack.type === "fighting" ||
    attack.type === "ground" ||
    attack.type === "rock" ||
    attack.type === "steel"
  ) {
    return "rush";
  }

  return attack.damageClass === "physical" ? "slash" : "beam";
}

export function createOwnedPokemon(profile: PokemonProfile, level = 5): OwnedPokemon {
  return {
    id: crypto.randomUUID(),
    profile,
    nickname: profile.displayName,
    level,
    currentHp: getMaxHp(profile, level),
    xp: 0,
    hunger: 68,
    affection: 45,
    capturedAt: new Date().toISOString(),
  };
}

export function replaceRosterPokemon(
  roster: OwnedPokemon[],
  updatedPokemon: OwnedPokemon,
): OwnedPokemon[] {
  return roster.map((pokemon) =>
    pokemon.id === updatedPokemon.id ? updatedPokemon : pokemon,
  );
}

export function applyExperience(pokemon: OwnedPokemon, gainedXp: number) {
  const updatedPokemon = { ...pokemon, xp: pokemon.xp + gainedXp };
  const events: string[] = [];

  while (updatedPokemon.xp >= xpToNextLevel(updatedPokemon.level)) {
    updatedPokemon.xp -= xpToNextLevel(updatedPokemon.level);
    const previousMaxHp = getMaxHp(updatedPokemon.profile, updatedPokemon.level);
    updatedPokemon.level += 1;
    const nextMaxHp = getMaxHp(updatedPokemon.profile, updatedPokemon.level);
    updatedPokemon.currentHp = Math.min(
      nextMaxHp,
      updatedPokemon.currentHp + (nextMaxHp - previousMaxHp) + 8,
    );
    events.push(`${updatedPokemon.nickname} sube al nivel ${updatedPokemon.level}.`);
  }

  return { pokemon: updatedPokemon, events };
}

export function trainPokemon(pokemon: OwnedPokemon) {
  const maxHp = getMaxHp(pokemon.profile, pokemon.level);
  const conditionedPokemon: OwnedPokemon = {
    ...pokemon,
    currentHp: Math.max(1, pokemon.currentHp - Math.ceil(maxHp * 0.08)),
    hunger: clamp(pokemon.hunger - 12, 0, 100),
    affection: clamp(pokemon.affection + 2, 0, 100),
  };

  const result = applyExperience(conditionedPokemon, 34);

  return {
    pokemon: result.pokemon,
    events: [
      `${pokemon.nickname} entrena bajo la luna y gana experiencia.`,
      ...result.events,
    ],
  };
}

export function feedPokemon(pokemon: OwnedPokemon) {
  const maxHp = getMaxHp(pokemon.profile, pokemon.level);

  return {
    ...pokemon,
    currentHp: Math.min(maxHp, pokemon.currentHp + Math.ceil(maxHp * 0.35)),
    hunger: clamp(pokemon.hunger + 20, 0, 100),
    affection: clamp(pokemon.affection + 4, 0, 100),
  };
}

type Combatant = {
  level: number;
  profile: PokemonProfile;
};

export function calculateDamage(
  attacker: Combatant,
  defender: Combatant,
  attack: Attack,
): number {
  const attackerStats = getScaledStats(attacker.profile, attacker.level);
  const defenderStats = getScaledStats(defender.profile, defender.level);
  const attackingStat =
    attack.damageClass === "special"
      ? attackerStats.specialAttack
      : attackerStats.attack;
  const defendingStat =
    attack.damageClass === "special"
      ? defenderStats.specialDefense
      : defenderStats.defense;

  const baseDamage =
    ((((2 * attacker.level) / 5 + 2) * attack.power * attackingStat) /
      Math.max(1, defendingStat)) /
      50 +
    2;
  const stabBonus = attacker.profile.types.includes(attack.type) ? 1.2 : 1;
  const variance = 0.85 + Math.random() * 0.15;

  return Math.max(1, Math.floor(baseDamage * stabBonus * variance));
}

export function calculateCaptureChance(
  encounter: WildEncounter,
  activePokemon: OwnedPokemon,
): number {
  const encounterMaxHp = getMaxHp(encounter.profile, encounter.level);
  const missingHpRatio = 1 - encounter.currentHp / encounterMaxHp;
  const levelAdvantage = clamp((activePokemon.level - encounter.level) * 0.025, -0.1, 0.2);

  return clamp(0.18 + missingHpRatio * 0.55 + levelAdvantage, 0.1, 0.88);
}

export function pickRandomWildPokemon(): string {
  return WILD_ENCOUNTER_POOL[Math.floor(Math.random() * WILD_ENCOUNTER_POOL.length)]!;
}

export function rollWildLevel(activeLevel: number): number {
  const minLevel = Math.max(2, activeLevel - 2);
  const maxLevel = Math.max(minLevel, activeLevel + 1);

  return minLevel + Math.floor(Math.random() * (maxLevel - minLevel + 1));
}

export function getEligibleEvolution(pokemon: OwnedPokemon): EvolutionOption | null {
  return (
    pokemon.profile.evolutionOptions.find(
      (option) => option.minLevel !== null && pokemon.level >= option.minLevel,
    ) ?? null
  );
}

export function createBattleLog(
  text: string,
  tone: BattleTone = "system",
): BattleLogEntry {
  return {
    id: crypto.randomUUID(),
    text,
    tone,
  };
}

export function appendBattleLog(
  currentLog: BattleLogEntry[],
  nextMessages: Array<{ text: string; tone?: BattleTone }>,
): BattleLogEntry[] {
  return [
    ...currentLog,
    ...nextMessages.map((message) => createBattleLog(message.text, message.tone ?? "system")),
  ].slice(-MAX_BATTLE_LOG_ITEMS);
}
