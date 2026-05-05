import { STARTER_POOL, formatDisplayName } from "./game";
import type { Attack, EvolutionOption, PokemonProfile } from "../types/game";

const POKEAPI_BASE_URL = "https://pokeapi.co/api/v2";
const VERSION_PRIORITY = [
  "scarlet-violet",
  "sword-shield",
  "ultra-sun-ultra-moon",
  "sun-moon",
  "x-y",
];

const profileCache = new Map<string, Promise<PokemonProfile>>();

type PokeApiPokemonResponse = {
  id: number;
  name: string;
  sprites: {
    front_default: string | null;
    back_default: string | null;
    versions?: {
      "generation-v"?: {
        "black-white"?: {
          animated?: {
            front_default: string | null;
            back_default: string | null;
          };
        };
      };
    };
    other?: {
      home?: {
        front_default: string | null;
      };
      "official-artwork"?: {
        front_default: string | null;
      };
      showdown?: {
        front_default: string | null;
        back_default: string | null;
      };
    };
  };
  types: Array<{
    slot: number;
    type: {
      name: string;
    };
  }>;
  stats: Array<{
    base_stat: number;
    stat: {
      name: string;
    };
  }>;
  moves: Array<{
    move: {
      name: string;
      url: string;
    };
    version_group_details: Array<{
      level_learned_at: number;
      move_learn_method: {
        name: string;
      };
      version_group: {
        name: string;
      };
    }>;
  }>;
  species: {
    url: string;
  };
};

type PokeApiMoveResponse = {
  id: number;
  name: string;
  accuracy: number | null;
  power: number | null;
  pp: number | null;
  type: {
    name: string;
  };
  damage_class: {
    name: string;
  };
};

type PokeApiSpeciesResponse = {
  evolution_chain: {
    url: string;
  };
};

type PokeApiEvolutionChainLink = {
  species: {
    name: string;
    url: string;
  };
  evolution_details: Array<{
    min_level: number | null;
  }>;
  evolves_to: PokeApiEvolutionChainLink[];
};

type PokeApiEvolutionChainResponse = {
  chain: PokeApiEvolutionChainLink;
};

type MoveCandidate = {
  name: string;
  url: string;
  requiredLevel: number;
};

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`PokeAPI request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

function getVersionPriorityIndex(versionGroupName: string): number {
  const priorityIndex = VERSION_PRIORITY.indexOf(versionGroupName);
  return priorityIndex === -1 ? VERSION_PRIORITY.length : priorityIndex;
}

function getPreferredLevelUpEntry(
  versionEntries: PokeApiPokemonResponse["moves"][number]["version_group_details"],
) {
  return [...versionEntries]
    .filter((entry) => entry.move_learn_method.name === "level-up")
    .sort(
      (left, right) =>
        getVersionPriorityIndex(left.version_group.name) -
          getVersionPriorityIndex(right.version_group.name) ||
        left.level_learned_at - right.level_learned_at,
    )[0];
}

function officialArtworkUrl(speciesId: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${speciesId}.png`;
}

function extractIdFromResourceUrl(url: string): number {
  const matches = url.match(/\/(\d+)\/?$/);
  return matches ? Number(matches[1]) : 0;
}

function normalizeStats(stats: PokeApiPokemonResponse["stats"]) {
  const getStat = (name: string) =>
    stats.find((entry) => entry.stat.name === name)?.base_stat ?? 50;

  return {
    hp: getStat("hp"),
    attack: getStat("attack"),
    defense: getStat("defense"),
    specialAttack: getStat("special-attack"),
    specialDefense: getStat("special-defense"),
    speed: getStat("speed"),
  };
}

function findEvolutionNode(
  link: PokeApiEvolutionChainLink,
  speciesName: string,
): PokeApiEvolutionChainLink | null {
  if (link.species.name === speciesName) {
    return link;
  }

  for (const child of link.evolves_to) {
    const result = findEvolutionNode(child, speciesName);
    if (result) {
      return result;
    }
  }

  return null;
}

function mapEvolutionOptions(node: PokeApiEvolutionChainLink | null): EvolutionOption[] {
  if (!node) {
    return [];
  }

  return node.evolves_to.map((evolution) => {
    const speciesId = extractIdFromResourceUrl(evolution.species.url);

    return {
      speciesId,
      name: evolution.species.name,
      displayName: formatDisplayName(evolution.species.name),
      minLevel: evolution.evolution_details[0]?.min_level ?? null,
      sprite: officialArtworkUrl(speciesId),
    };
  });
}

async function loadPokemonProfile(nameOrId: string | number): Promise<PokemonProfile> {
  const pokemon = await fetchJson<PokeApiPokemonResponse>(
    `${POKEAPI_BASE_URL}/pokemon/${nameOrId}`,
  );
  const species = await fetchJson<PokeApiSpeciesResponse>(pokemon.species.url);
  const evolutionChain = await fetchJson<PokeApiEvolutionChainResponse>(
    species.evolution_chain.url,
  );

  const moveCandidates = pokemon.moves
    .map((entry) => {
      const preferredVersion = getPreferredLevelUpEntry(entry.version_group_details);

      if (!preferredVersion) {
        return null;
      }

      return {
        name: entry.move.name,
        url: entry.move.url,
        requiredLevel: preferredVersion.level_learned_at,
      } satisfies MoveCandidate;
    })
    .filter((entry): entry is MoveCandidate => entry !== null)
    .filter(
      (entry, index, currentEntries) =>
        currentEntries.findIndex((candidate) => candidate.name === entry.name) === index,
    )
    .sort((left, right) => left.requiredLevel - right.requiredLevel)
    .slice(0, 12);

  const moveDetails = await Promise.all(
    moveCandidates.map(async (candidate) => {
      const move = await fetchJson<PokeApiMoveResponse>(candidate.url);

      if (
        move.power === null ||
        move.accuracy === null ||
        move.damage_class.name === "status"
      ) {
        return null;
      }

      return {
        id: move.id,
        name: formatDisplayName(move.name),
        type: move.type.name,
        power: move.power,
        accuracy: move.accuracy,
        pp: move.pp ?? 20,
        damageClass: move.damage_class.name as Attack["damageClass"],
        requiredLevel: candidate.requiredLevel,
      } satisfies Attack;
    }),
  );

  const evolutionNode = findEvolutionNode(evolutionChain.chain, pokemon.name);
  const animatedSprites =
    pokemon.sprites.versions?.["generation-v"]?.["black-white"]?.animated;

  return {
    speciesId: pokemon.id,
    name: pokemon.name,
    displayName: formatDisplayName(pokemon.name),
    sprite: pokemon.sprites.front_default ?? officialArtworkUrl(pokemon.id),
    homeArtwork:
      pokemon.sprites.other?.home?.front_default ??
      pokemon.sprites.other?.["official-artwork"]?.front_default ??
      officialArtworkUrl(pokemon.id),
    battleSpriteFront: pokemon.sprites.front_default ?? officialArtworkUrl(pokemon.id),
    battleSpriteBack:
      pokemon.sprites.back_default ??
      pokemon.sprites.front_default ??
      officialArtworkUrl(pokemon.id),
    battleSpriteFrontAnimated: animatedSprites?.front_default ?? null,
    battleSpriteBackAnimated:
      animatedSprites?.back_default ?? animatedSprites?.front_default ?? null,
    battleSpriteFrontShowdown:
      pokemon.sprites.other?.showdown?.front_default ?? null,
    battleSpriteBackShowdown:
      pokemon.sprites.other?.showdown?.back_default ??
      pokemon.sprites.other?.showdown?.front_default ??
      null,
    artwork:
      pokemon.sprites.other?.["official-artwork"]?.front_default ??
      officialArtworkUrl(pokemon.id),
    types: pokemon.types
      .sort((left, right) => left.slot - right.slot)
      .map((entry) => entry.type.name),
    baseStats: normalizeStats(pokemon.stats),
    learnset: moveDetails.filter((move): move is Attack => move !== null),
    evolutionOptions: mapEvolutionOptions(evolutionNode),
  };
}

export async function fetchPokemonProfile(nameOrId: string | number): Promise<PokemonProfile> {
  const key = String(nameOrId).toLowerCase();

  if (!profileCache.has(key)) {
    profileCache.set(key, loadPokemonProfile(key));
  }

  return profileCache.get(key)!;
}

export async function fetchStarterProfiles(): Promise<PokemonProfile[]> {
  return Promise.all(STARTER_POOL.map((pokemonName) => fetchPokemonProfile(pokemonName)));
}
