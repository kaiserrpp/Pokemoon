import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { BattleScene } from "./components/BattleScene";
import {
  OverworldScene,
  type TrainerDirection,
  type WorldPokemon,
} from "./components/OverworldScene";
import { StarterSelection } from "./components/StarterSelection";
import {
  DEFAULT_WORLD_SCENARIO_ID,
  getNextWorldScenarioId,
  getWorldScenarioById,
} from "./data/worldScenarios";
import { usePersistentState } from "./hooks/usePersistentState";
import { playAttackSound, playHitSound, playPokemonVoice } from "./lib/audio";
import {
  appendBattleLog,
  applyExperience,
  calculateCaptureChance,
  calculateDamage,
  createOwnedPokemon,
  feedPokemon,
  getAvailableAttacks,
  getEligibleEvolution,
  getMaxHp,
  pickRandomWildPokemon,
  replaceRosterPokemon,
  rollWildLevel,
  trainPokemon,
  xpToNextLevel,
} from "./lib/game";
import { fetchPokemonProfile, fetchStarterProfiles } from "./lib/pokeapi";
import type {
  Attack,
  BattleCinematic,
  BattleMotion,
  BattleTone,
  BattleVisualMode,
  GameState,
  OwnedPokemon,
  PokemonProfile,
  TrainerPosition,
  WorldScenario,
  WorldTerrainZone,
  WorldBoatRoute,
  WorldMapObject,
  WorldProgress,
} from "./types/game";

const STORAGE_KEY = "pokemoon.save.v1";
const VISUAL_MODE_STORAGE_KEY = "pokemoon.visual-mode.v1";
const WORLD_PLAYER_STORAGE_KEY = "pokemoon.world-player.v1";
const TRAINER_DIRECTION_STORAGE_KEY = "pokemoon.trainer-direction.v1";
const ATTACK_ANTICIPATION_MS = 780;
const ATTACK_MOTION_MS = 1900;
const HIT_REACTION_DELAY_MS = 1260;
const HIT_REACTION_MS = 920;
const BETWEEN_TURNS_MS = 920;
const WORLD_STEP = 2;
const WORLD_MIN_X = 4;
const WORLD_MAX_X = 96;
const WORLD_MIN_Y = 7;
const WORLD_MAX_Y = 93;
const DEFAULT_TRAINER_POSITION: TrainerPosition =
  getWorldScenarioById(DEFAULT_WORLD_SCENARIO_ID).playerStart;
const INITIAL_WORLD_PROGRESS: WorldProgress = {
  currentScenarioId: DEFAULT_WORLD_SCENARIO_ID,
  resolvedSpawnIdsByScenario: {},
};

const INITIAL_GAME_STATE: GameState = {
  trainerName: "Entrenador Lunar",
  roster: [],
  activePokemonId: null,
  activeEncounter: null,
  battleLog: [],
  worldProgress: INITIAL_WORLD_PROGRESS,
};

type GameScreenMode = "exploration" | "encounter" | "battle";

function isPositionInsideZone(position: TrainerPosition, zone: WorldTerrainZone) {
  if (zone.kind === "rect") {
    return (
      position.x >= zone.x &&
      position.x <= zone.x + zone.width &&
      position.y >= zone.y &&
      position.y <= zone.y + zone.height
    );
  }

  if (zone.kind === "polygon") {
    let isInside = false;

    for (
      let currentIndex = 0, previousIndex = zone.points.length - 1;
      currentIndex < zone.points.length;
      previousIndex = currentIndex, currentIndex += 1
    ) {
      const currentPoint = zone.points[currentIndex]!;
      const previousPoint = zone.points[previousIndex]!;
      const intersects =
        currentPoint.y > position.y !== previousPoint.y > position.y &&
        position.x <
          ((previousPoint.x - currentPoint.x) * (position.y - currentPoint.y)) /
            (previousPoint.y - currentPoint.y) +
            currentPoint.x;

      if (intersects) {
        isInside = !isInside;
      }
    }

    return isInside;
  }

  const radiusX = zone.width / 2;
  const radiusY = zone.height / 2;
  const centerX = zone.x;
  const centerY = zone.y;
  const normalizedX = (position.x - centerX) / radiusX;
  const normalizedY = (position.y - centerY) / radiusY;

  return normalizedX * normalizedX + normalizedY * normalizedY <= 1;
}

function isPositionBlockedByWorldObject(
  position: TrainerPosition,
  object: WorldMapObject,
) {
  if (object.blocksMovement === false || !object.collisionZone) {
    return false;
  }

  return isPositionInsideZone(position, object.collisionZone);
}

function canStandAtPosition(position: TrainerPosition, scenario: WorldScenario) {
  const legacyBridgeZones = scenario.bridges ?? [];
  const worldBridgeZones = (scenario.worldBridges ?? []).map((bridge) => bridge.deckZone);
  const isOnBridge = [...legacyBridgeZones, ...worldBridgeZones].some((zone) =>
    isPositionInsideZone(position, zone),
  );

  if (
    scenario.allowedZones &&
    !scenario.allowedZones.some((zone) => isPositionInsideZone(position, zone))
  ) {
    return false;
  }

  if (
    !isOnBridge &&
    (scenario.blockedZones ?? []).some((zone) => isPositionInsideZone(position, zone))
  ) {
    return false;
  }

  return !(scenario.objects ?? []).some((object) =>
    isPositionBlockedByWorldObject(position, object),
  );
}

function canMoveBetweenPositions(
  from: TrainerPosition,
  to: TrainerPosition,
  scenario: WorldScenario,
) {
  const samples = 4;

  for (let sample = 1; sample <= samples; sample += 1) {
    const progress = sample / samples;
    const sampledPosition = {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress,
    };

    if (!canStandAtPosition(sampledPosition, scenario)) {
      return false;
    }
  }

  return true;
}

function getCinematicPresentation(cinematic: BattleCinematic): {
  tone: BattleTone;
  message: string;
} | null {
  if (cinematic.kind === "capture") {
    switch (cinematic.phase) {
      case "throw":
        return {
          tone: "player",
          message: `Lanzas una Luna Ball hacia ${cinematic.pokemonName}.`,
        };
      case "shake-1":
        return {
          tone: "system",
          message: "La esfera se mueve. Uno...",
        };
      case "shake-2":
        return {
          tone: "system",
          message: "Sigue cerrada. Dos...",
        };
      case "shake-3":
        return {
          tone: "system",
          message: "Ultimo balanceo. Tres...",
        };
      case "success":
        return {
          tone: "player",
          message: `Click. ${cinematic.pokemonName} ha sido capturado.`,
        };
      case "fail":
        return {
          tone: "enemy",
          message: `${cinematic.pokemonName} rompe la captura y vuelve a la lucha.`,
        };
    }
  }

  if (cinematic.kind === "faint") {
    return {
      tone: cinematic.target === "enemy" ? "player" : "system",
      message:
        cinematic.target === "enemy"
          ? `${cinematic.pokemonName} cae derrotado.`
          : `${cinematic.pokemonName} se queda sin fuerzas.`,
    };
  }

  if (cinematic.kind === "evolution") {
    switch (cinematic.phase) {
      case "charge":
        return {
          tone: "player",
          message: `${cinematic.fromName} esta reaccionando. La evolucion ha comenzado.`,
        };
      case "flash":
        return {
          tone: "system",
          message: "Una luz intensa lo envuelve por completo...",
        };
      case "complete":
        return {
          tone: "player",
          message: `${cinematic.fromName} ha evolucionado a ${cinematic.toName}.`,
        };
    }
  }

  return null;
}

function App() {
  const [game, setGame] = usePersistentState<GameState>(STORAGE_KEY, INITIAL_GAME_STATE);
  const [starterOptions, setStarterOptions] = useState<PokemonProfile[]>([]);
  const [loadingStarters, setLoadingStarters] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);
  const [storedBattleVisualMode, setStoredBattleVisualMode] = usePersistentState<
    BattleVisualMode | "real-frames"
  >(
    VISUAL_MODE_STORAGE_KEY,
    "rigged",
  );
  const [battleCinematic, setBattleCinematic] = useState<BattleCinematic>({
    kind: "none",
  });
  const [playerMotion, setPlayerMotion] = useState<BattleMotion>("idle");
  const [enemyMotion, setEnemyMotion] = useState<BattleMotion>("idle");
  const [playerAttack, setPlayerAttack] = useState<Attack | null>(null);
  const [enemyAttack, setEnemyAttack] = useState<Attack | null>(null);
  const [dismissedWorldPokemonId, setDismissedWorldPokemonId] = useState<string | null>(null);
  const [playerPosition, setPlayerPosition] = usePersistentState<TrainerPosition>(
    WORLD_PLAYER_STORAGE_KEY,
    DEFAULT_TRAINER_POSITION,
  );
  const [trainerDirection, setTrainerDirection] = usePersistentState<TrainerDirection>(
    TRAINER_DIRECTION_STORAGE_KEY,
    "front",
  );
  const [worldPokemon, setWorldPokemon] = useState<WorldPokemon[]>([]);
  const [isTeamTrayOpen, setIsTeamTrayOpen] = useState(false);
  const playerMotionTimeoutRef = useRef<number | null>(null);
  const enemyMotionTimeoutRef = useRef<number | null>(null);
  const queuedAnimationTimeoutsRef = useRef<number[]>([]);
  const autoEncounterTimeoutRef = useRef<number | null>(null);
  const previousScenarioIdRef = useRef(DEFAULT_WORLD_SCENARIO_ID);
  const previousNearbyPokemonIdRef = useRef<string | null>(null);

  const activePokemon =
    game.roster.find((pokemon) => pokemon.id === game.activePokemonId) ??
    game.roster[0] ??
    null;
  const activeEncounter = game.activeEncounter;
  const activePokemonXpGoal = activePokemon ? xpToNextLevel(activePokemon.level) : null;
  const eligibleEvolution = activePokemon ? getEligibleEvolution(activePokemon) : null;
  const captureOdds =
    activePokemon && activeEncounter
      ? Math.round(calculateCaptureChance(activeEncounter, activePokemon) * 100)
      : null;
  const latestBattleEntry = game.battleLog[game.battleLog.length - 1];
  const cinematicPresentation = getCinematicPresentation(battleCinematic);
  const sceneTone: BattleTone = cinematicPresentation?.tone ?? latestBattleEntry?.tone ?? "system";
  const sceneMessage =
    cinematicPresentation?.message ??
    (activeEncounter
      ? latestBattleEntry?.text ??
        `${activeEncounter.profile.displayName} salvaje te corta el paso.`
        : activePokemon
          ? `${activePokemon.nickname} descansa a la espera del siguiente encuentro.`
          : "Todavia no tienes un Pokemon activo.");
  const battleVisualMode: BattleVisualMode =
    storedBattleVisualMode === "cinematic" ? "cinematic" : "rigged";
  const worldProgress = game.worldProgress ?? INITIAL_WORLD_PROGRESS;
  const activeScenario = getWorldScenarioById(worldProgress.currentScenarioId);
  const resolvedSpawnIds = new Set(
    worldProgress.resolvedSpawnIdsByScenario[activeScenario.id] ?? [],
  );
  const visibleWorldPokemon = worldPokemon.filter(
    (pokemon) => !resolvedSpawnIds.has(pokemon.id),
  );
  const worldProgressLabel = `${resolvedSpawnIds.size}/${activeScenario.spawns.length} encuentros resueltos`;
  const nearbyWorldPokemon =
    visibleWorldPokemon
      .map((pokemon) => ({
        pokemon,
        distance: Math.hypot(pokemon.x - playerPosition.x, pokemon.y - playerPosition.y),
      }))
      .filter((entry) => entry.distance <= activeScenario.proximityRadius)
      .sort((left, right) => left.distance - right.distance)[0]?.pokemon ?? null;
  const encounterPromptPokemon =
    nearbyWorldPokemon?.id === dismissedWorldPokemonId ? null : nearbyWorldPokemon;
  const nearbyBoatRoute =
    (activeScenario.boatRoutes ?? [])
      .map((route) => ({
        route,
        distance: Math.min(
          Math.hypot(route.from.x - playerPosition.x, route.from.y - playerPosition.y),
          Math.hypot(route.to.x - playerPosition.x, route.to.y - playerPosition.y),
        ),
      }))
      .filter((entry) => entry.distance <= entry.route.radius)
      .sort((left, right) => left.distance - right.distance)[0]?.route ?? null;
  const screenMode: GameScreenMode = activeEncounter
    ? "battle"
    : encounterPromptPokemon
      ? "encounter"
      : "exploration";

  useEffect(() => {
    return () => {
      if (playerMotionTimeoutRef.current !== null) {
        window.clearTimeout(playerMotionTimeoutRef.current);
      }

      if (enemyMotionTimeoutRef.current !== null) {
        window.clearTimeout(enemyMotionTimeoutRef.current);
      }

      queuedAnimationTimeoutsRef.current.forEach((timeoutId) => {
        window.clearTimeout(timeoutId);
      });

      if (autoEncounterTimeoutRef.current !== null) {
        window.clearTimeout(autoEncounterTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (game.worldProgress) {
      return;
    }

    setGame((current) => ({
      ...current,
      worldProgress: INITIAL_WORLD_PROGRESS,
    }));
  }, [game.worldProgress, setGame]);

  useEffect(() => {
    if (worldProgress.currentScenarioId === activeScenario.id) {
      return;
    }

    previousScenarioIdRef.current = activeScenario.id;
    previousNearbyPokemonIdRef.current = null;
    setDismissedWorldPokemonId(null);
    setWorldPokemon([]);
    setPlayerPosition(activeScenario.playerStart);
    setGame((current) => ({
      ...current,
      worldProgress: {
        ...(current.worldProgress ?? INITIAL_WORLD_PROGRESS),
        currentScenarioId: activeScenario.id,
      },
    }));
  }, [
    activeScenario.id,
    activeScenario.playerStart,
    setGame,
    setPlayerPosition,
    worldProgress.currentScenarioId,
  ]);

  useEffect(() => {
    if (previousScenarioIdRef.current === activeScenario.id) {
      return;
    }

    previousScenarioIdRef.current = activeScenario.id;
    previousNearbyPokemonIdRef.current = null;
    setDismissedWorldPokemonId(null);
    setWorldPokemon([]);
    setPlayerPosition(activeScenario.playerStart);
  }, [activeScenario, setPlayerPosition]);

  useEffect(() => {
    if (game.roster.length === 0) {
      setWorldPokemon([]);
      setPlayerPosition(DEFAULT_TRAINER_POSITION);
      return;
    }

    if (
      worldPokemon.length > 0 &&
      activeScenario.spawns.some((spawn) => spawn.id === worldPokemon[0]?.id)
    ) {
      return;
    }

    let cancelled = false;

    async function loadWorldPokemon() {
      try {
        const profiles = await Promise.all(
          activeScenario.spawns.map((spawn) => fetchPokemonProfile(spawn.species)),
        );

        if (cancelled) {
          return;
        }

        const activeLevel = activePokemon?.level ?? 5;
        setWorldPokemon(
          activeScenario.spawns.map((spawn, index) => ({
            id: spawn.id,
            level: Math.max(2, activeLevel + spawn.levelOffset),
            mood: spawn.mood,
            profile: profiles[index]!,
            x: spawn.x,
            y: spawn.y,
          })),
        );
      } catch {
        setUiError("No he podido cargar el mundo salvaje desde PokeAPI.");
      }
    }

    void loadWorldPokemon();

    return () => {
      cancelled = true;
    };
  }, [
    activePokemon?.level,
    activeScenario,
    game.roster.length,
    setPlayerPosition,
    worldPokemon,
  ]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === "arrowup" || key === "w") {
        event.preventDefault();
        handleMoveTrainer(0, -1);
      }

      if (key === "arrowdown" || key === "s") {
        event.preventDefault();
        handleMoveTrainer(0, 1);
      }

      if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        handleMoveTrainer(-1, 0);
      }

      if (key === "arrowright" || key === "d") {
        event.preventDefault();
        handleMoveTrainer(1, 0);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (autoEncounterTimeoutRef.current !== null) {
      window.clearTimeout(autoEncounterTimeoutRef.current);
      autoEncounterTimeoutRef.current = null;
    }

    if (!nearbyWorldPokemon) {
      previousNearbyPokemonIdRef.current = null;
      setDismissedWorldPokemonId(null);
      return;
    }

    if (previousNearbyPokemonIdRef.current !== nearbyWorldPokemon.id) {
      previousNearbyPokemonIdRef.current = nearbyWorldPokemon.id;
      setDismissedWorldPokemonId(null);
      void playPokemonVoice(nearbyWorldPokemon.profile);
    }

    return () => {
      if (autoEncounterTimeoutRef.current !== null) {
        window.clearTimeout(autoEncounterTimeoutRef.current);
        autoEncounterTimeoutRef.current = null;
      }
    };
  }, [nearbyWorldPokemon?.id]);

  useEffect(() => {
    if (game.roster.length > 0 && !game.activePokemonId) {
      setGame((current) => ({
        ...current,
        activePokemonId: current.roster[0]?.id ?? null,
      }));
    }
  }, [game.activePokemonId, game.roster.length, setGame]);

  useEffect(() => {
    if (game.roster.length === 0 && starterOptions.length === 0 && !loadingStarters) {
      void loadStarterOptions();
    }
  }, [game.roster.length, starterOptions.length, loadingStarters]);

  useEffect(() => {
    if (!activeEncounter) {
      setEnemyMotion("idle");
      setPlayerAttack(null);
      setEnemyAttack(null);
    }
  }, [activeEncounter]);

  function clearMotionTimeout(target: "player" | "enemy") {
    const timeoutRef =
      target === "player" ? playerMotionTimeoutRef : enemyMotionTimeoutRef;

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function setTimedMotion(
    target: "player" | "enemy",
    motion: BattleMotion,
    duration = 560,
  ) {
    const setMotion = target === "player" ? setPlayerMotion : setEnemyMotion;
    const timeoutRef =
      target === "player" ? playerMotionTimeoutRef : enemyMotionTimeoutRef;

    clearMotionTimeout(target);
    setMotion(motion);
    timeoutRef.current = window.setTimeout(() => {
      setMotion("idle");
      timeoutRef.current = null;
    }, duration);
  }

  function queueMotion(callback: () => void, delay: number) {
    const timeoutId = window.setTimeout(() => {
      queuedAnimationTimeoutsRef.current = queuedAnimationTimeoutsRef.current.filter(
        (currentId) => currentId !== timeoutId,
      );
      callback();
    }, delay);

    queuedAnimationTimeoutsRef.current.push(timeoutId);
  }

  function waitForSequence(delay: number): Promise<void> {
    return new Promise((resolve) => {
      const timeoutId = window.setTimeout(() => {
        queuedAnimationTimeoutsRef.current = queuedAnimationTimeoutsRef.current.filter(
          (currentId) => currentId !== timeoutId,
        );
        resolve();
      }, delay);

      queuedAnimationTimeoutsRef.current.push(timeoutId);
    });
  }

  function playPlayerAttackMotion() {
    setTimedMotion("player", "attack", ATTACK_MOTION_MS);
    queueMotion(() => {
      setTimedMotion("enemy", "hit", HIT_REACTION_MS);
    }, HIT_REACTION_DELAY_MS);
  }

  function playEnemyAttackMotion() {
    setTimedMotion("enemy", "attack", ATTACK_MOTION_MS);
    queueMotion(() => {
      setTimedMotion("player", "hit", HIT_REACTION_MS);
    }, HIT_REACTION_DELAY_MS);
  }

  function resolveWorldSpawnProgress(
    progress: WorldProgress,
    scenarioId?: string,
    spawnId?: string,
  ): {
    completedScenarioTitle: string | null;
    nextScenarioTitle: string | null;
    progress: WorldProgress;
  } {
    if (!scenarioId || !spawnId) {
      return {
        completedScenarioTitle: null,
        nextScenarioTitle: null,
        progress,
      };
    }

    const scenario = getWorldScenarioById(scenarioId);
    const nextResolvedSpawnIds = new Set(
      progress.resolvedSpawnIdsByScenario[scenarioId] ?? [],
    );
    nextResolvedSpawnIds.add(spawnId);

    const scenarioCompleted = scenario.spawns.every((spawn) =>
      nextResolvedSpawnIds.has(spawn.id),
    );
    const nextScenarioId = scenarioCompleted
      ? getNextWorldScenarioId(scenarioId)
      : progress.currentScenarioId;
    const resolvedSpawnIdsByScenario = {
      ...progress.resolvedSpawnIdsByScenario,
      [scenarioId]: [...nextResolvedSpawnIds],
    };

    if (scenarioCompleted) {
      const nextScenario = getWorldScenarioById(nextScenarioId);
      const nextScenarioResolved = new Set(
        resolvedSpawnIdsByScenario[nextScenarioId] ?? [],
      );
      const nextScenarioAlreadyCompleted = nextScenario.spawns.every((spawn) =>
        nextScenarioResolved.has(spawn.id),
      );

      if (nextScenarioAlreadyCompleted) {
        resolvedSpawnIdsByScenario[nextScenarioId] = [];
      }
    }

    return {
      completedScenarioTitle: scenarioCompleted ? scenario.title : null,
      nextScenarioTitle: scenarioCompleted
        ? getWorldScenarioById(nextScenarioId).title
        : null,
      progress: {
        currentScenarioId: nextScenarioId,
        resolvedSpawnIdsByScenario,
      },
    };
  }

  function handleMoveTrainer(deltaX: number, deltaY: number) {
    if (deltaX < 0) {
      setTrainerDirection("left");
    } else if (deltaX > 0) {
      setTrainerDirection("right");
    } else if (deltaY < 0) {
      setTrainerDirection("back");
    } else if (deltaY > 0) {
      setTrainerDirection("front");
    }

    setPlayerPosition((currentPosition) => {
      const nextPosition = {
        x: Math.min(
          WORLD_MAX_X,
          Math.max(WORLD_MIN_X, currentPosition.x + deltaX * WORLD_STEP),
        ),
        y: Math.min(
          WORLD_MAX_Y,
          Math.max(WORLD_MIN_Y, currentPosition.y + deltaY * WORLD_STEP),
        ),
      };

      if (!canMoveBetweenPositions(currentPosition, nextPosition, activeScenario)) {
        setUiError(null);
        return currentPosition;
      }

      setUiError(null);
      return nextPosition;
    });
  }

  function handleSelectActivePokemon(pokemonId: string) {
    if (pendingAction) {
      return;
    }

    const selectedPokemon = game.roster.find((pokemon) => pokemon.id === pokemonId);

    if (!selectedPokemon || selectedPokemon.id === game.activePokemonId) {
      setIsTeamTrayOpen(false);
      return;
    }

    if (activeEncounter && selectedPokemon.currentHp <= 0) {
      setUiError("Ese Pokemon esta agotado. Puedes elegirlo fuera del combate y darle de comer.");
      return;
    }

    setGame((current) => ({
      ...current,
      activePokemonId: pokemonId,
      battleLog: appendBattleLog(current.battleLog, [
        {
          text: `${selectedPokemon.nickname} pasa a ser tu companero activo.`,
          tone: "player",
        },
      ]),
    }));
    setUiError(null);
    setIsTeamTrayOpen(false);
  }

  function handleBoardBoat(route: WorldBoatRoute) {
    const distanceToFrom = Math.hypot(
      route.from.x - playerPosition.x,
      route.from.y - playerPosition.y,
    );
    const distanceToTo = Math.hypot(
      route.to.x - playerPosition.x,
      route.to.y - playerPosition.y,
    );
    const distanceToBoat = Math.min(distanceToFrom, distanceToTo);

    if (distanceToBoat > route.radius) {
      setUiError("Acercate un poco mas a la barca para subir.");
      return;
    }

    const destination = distanceToFrom <= distanceToTo ? route.to : route.from;

    setPlayerPosition(destination);
    setTrainerDirection(destination.x >= playerPosition.x ? "right" : "left");
    setDismissedWorldPokemonId(null);
    setUiError(null);
    setGame((current) => ({
      ...current,
      battleLog: appendBattleLog(current.battleLog, [
        {
          text: `${game.trainerName} sube a ${route.label} y cruza el agua.`,
          tone: "system",
        },
      ]),
    }));
  }

  function handleListenWorldPokemon(pokemon: WorldPokemon) {
    void playPokemonVoice(pokemon.profile);
  }

  function handleAvoidWorldPokemon(pokemon: WorldPokemon) {
    setDismissedWorldPokemonId(pokemon.id);
    setGame((current) => ({
      ...current,
      battleLog: appendBattleLog(current.battleLog, [
        {
          text: `Te apartas de ${pokemon.profile.displayName} sin iniciar combate.`,
          tone: "system",
        },
      ]),
    }));
  }

  function handleEnterWorldBattle(pokemon: WorldPokemon) {
    if (!activePokemon || activePokemon.currentHp <= 0 || pendingAction || activeEncounter) {
      if (activePokemon?.currentHp === 0) {
        setUiError("Tu Pokemon activo esta agotado. Dale de comer antes de combatir.");
      }

      return;
    }

    setGame((current) => ({
      ...current,
      activeEncounter: {
        profile: pokemon.profile,
        level: pokemon.level,
        currentHp: getMaxHp(pokemon.profile, pokemon.level),
        sourceScenarioId: activeScenario.id,
        sourceSpawnId: pokemon.id,
      },
      battleLog: appendBattleLog(current.battleLog, [
        {
          text:
            pokemon.mood === "aggressive"
              ? `${pokemon.profile.displayName} salta desde la hierba y ataca.`
              : `${pokemon.profile.displayName} salvaje se acerca al camino.`,
          tone: "enemy",
        },
      ]),
    }));
    setDismissedWorldPokemonId(null);
    setTimedMotion("enemy", "encounter", 980);
    void playPokemonVoice(pokemon.profile);
  }

  async function loadStarterOptions() {
    try {
      setLoadingStarters(true);
      setUiError(null);
      const starters = await fetchStarterProfiles();
      setStarterOptions(starters);
    } catch {
      setUiError(
        "No he podido cargar los starters desde PokeAPI. Revisa la conexion e intenta de nuevo.",
      );
    } finally {
      setLoadingStarters(false);
    }
  }

  function handleTrainerNameChange(event: ChangeEvent<HTMLInputElement>) {
    const nextName = event.target.value.slice(0, 24);

    setGame((current) => ({
      ...current,
      trainerName: nextName || "Entrenador Lunar",
    }));
  }

  function handleChooseStarter(profile: PokemonProfile) {
    const starterPokemon = createOwnedPokemon(profile, 5);

    setGame((current) => ({
      ...current,
      roster: [starterPokemon],
      activePokemonId: starterPokemon.id,
      activeEncounter: null,
      worldProgress: INITIAL_WORLD_PROGRESS,
      battleLog: appendBattleLog(current.battleLog, [
        {
          text: `${starterPokemon.nickname} se une a tu equipo. Empieza la aventura de PokeMoon.`,
          tone: "player",
        },
      ]),
    }));
  }

  function handleTrainActivePokemon() {
    setTimedMotion("player", "train", 760);

    setGame((current) => {
      const currentPokemon = current.roster.find(
        (pokemon) => pokemon.id === current.activePokemonId,
      );

      if (!currentPokemon || currentPokemon.currentHp <= 0) {
        return {
          ...current,
          battleLog: appendBattleLog(current.battleLog, [
            {
              text: "Tu Pokemon activo necesita descansar o comer antes de seguir entrenando.",
              tone: "system",
            },
          ]),
        };
      }

      const trainingResult = trainPokemon(currentPokemon);

      return {
        ...current,
        roster: replaceRosterPokemon(current.roster, trainingResult.pokemon),
        battleLog: appendBattleLog(
          current.battleLog,
          trainingResult.events.map((message) => ({ text: message, tone: "player" as const })),
        ),
      };
    });
  }

  function handleFeedActivePokemon() {
    setTimedMotion("player", "feed", 760);

    setGame((current) => {
      const currentPokemon = current.roster.find(
        (pokemon) => pokemon.id === current.activePokemonId,
      );

      if (!currentPokemon) {
        return current;
      }

      const updatedPokemon = feedPokemon(currentPokemon);

      return {
        ...current,
        roster: replaceRosterPokemon(current.roster, updatedPokemon),
        battleLog: appendBattleLog(current.battleLog, [
          {
            text: `${updatedPokemon.nickname} come tranquilo y recupera energia.`,
            tone: "player",
          },
        ]),
      };
    });
  }

  async function handleSearchEncounter() {
    if (!activePokemon) {
      return;
    }

    if (activePokemon.currentHp <= 0) {
      setUiError("Tu Pokemon activo esta agotado. Dale de comer antes de salir a explorar.");
      return;
    }

    if (activeEncounter) {
      return;
    }

    const encounterSpecies = pickRandomWildPokemon();
    const encounterLevel = rollWildLevel(activePokemon.level);

    try {
      setPendingAction("encounter");
      setUiError(null);
      const encounterProfile = await fetchPokemonProfile(encounterSpecies);

      setGame((current) => ({
        ...current,
        activeEncounter: {
          profile: encounterProfile,
          level: encounterLevel,
          currentHp: getMaxHp(encounterProfile, encounterLevel),
        },
        battleLog: appendBattleLog(current.battleLog, [
          {
            text: `Ha aparecido ${encounterProfile.displayName} salvaje al nivel ${encounterLevel}.`,
            tone: "enemy",
          },
        ]),
      }));
      setTimedMotion("enemy", "encounter", 980);
    } catch {
      setUiError("El encuentro salvaje ha fallado al cargar. Intentalo de nuevo en unos segundos.");
    } finally {
      setPendingAction(null);
    }
  }

  function handlePlayerAttack(attackId: number) {
    void runPlayerAttackTurn(attackId);
  }

  async function runPlayerAttackTurn(attackId: number) {
    if (!activePokemon || !activeEncounter || activePokemon.currentHp <= 0 || pendingAction) {
      return;
    }

    const availableAttacks = getAvailableAttacks(activePokemon.profile, activePokemon.level);
    const selectedAttack =
      availableAttacks.find((attack) => attack.id === attackId) ?? availableAttacks[0];

    if (!selectedAttack) {
      return;
    }

    setPendingAction("attack");
    setPlayerAttack(selectedAttack);
    void playPokemonVoice(activePokemon.profile);
    await waitForSequence(ATTACK_ANTICIPATION_MS);
    void playAttackSound(selectedAttack);
    playPlayerAttackMotion();

    const playerDamage = calculateDamage(
      { profile: activePokemon.profile, level: activePokemon.level },
      { profile: activeEncounter.profile, level: activeEncounter.level },
      selectedAttack,
    );
    const remainingEncounterHp = Math.max(0, activeEncounter.currentHp - playerDamage);

    setGame((current) => {
      const encounter = current.activeEncounter;

      if (!encounter) {
        return current;
      }

      return {
        ...current,
        activeEncounter: {
          ...encounter,
          currentHp: remainingEncounterHp,
        },
        battleLog: appendBattleLog(current.battleLog, [
          {
            text: `${activePokemon.nickname} usa ${selectedAttack.name} y quita ${playerDamage} PS.`,
            tone: "player",
          },
        ]),
      };
    });

    await waitForSequence(HIT_REACTION_DELAY_MS);
    void playHitSound(selectedAttack);
    await waitForSequence(BETWEEN_TURNS_MS);

    if (remainingEncounterHp <= 0) {
      const experienceReward = 26 + activeEncounter.level * 12;

      setBattleCinematic({
        kind: "faint",
        target: "enemy",
        pokemonName: activeEncounter.profile.displayName,
      });
      setTimedMotion("enemy", "faint", 920);
      await waitForSequence(820);

      setGame((current) => {
        const currentPokemon = current.roster.find(
          (pokemon) => pokemon.id === activePokemon.id,
        );

        if (!currentPokemon) {
          return current;
        }

        const refreshedExperienceResult = applyExperience(
          currentPokemon,
          experienceReward,
        );
        const worldResolution = resolveWorldSpawnProgress(
          current.worldProgress ?? INITIAL_WORLD_PROGRESS,
          current.activeEncounter?.sourceScenarioId,
          current.activeEncounter?.sourceSpawnId,
        );
        const worldMessages =
          worldResolution.completedScenarioTitle && worldResolution.nextScenarioTitle
            ? [
                {
                  text: `${worldResolution.completedScenarioTitle} queda despejado. Avanzas hacia ${worldResolution.nextScenarioTitle}.`,
                  tone: "system" as const,
                },
              ]
            : [];

        return {
          ...current,
          roster: replaceRosterPokemon(current.roster, refreshedExperienceResult.pokemon),
          activeEncounter: null,
          worldProgress: worldResolution.progress,
          battleLog: appendBattleLog(current.battleLog, [
            {
              text: `${activeEncounter.profile.displayName} ha sido derrotado.`,
              tone: "enemy",
            },
            {
              text: `${refreshedExperienceResult.pokemon.nickname} gana ${experienceReward} XP.`,
              tone: "player",
            },
            ...refreshedExperienceResult.events.map((message) => ({
              text: message,
              tone: "player" as const,
            })),
            ...worldMessages,
          ]),
        };
      });

      setBattleCinematic({ kind: "none" });
      setPendingAction(null);
      return;
    }

    const enemyAttacks = getAvailableAttacks(
      activeEncounter.profile,
      activeEncounter.level,
    );
    const enemyAttack =
      enemyAttacks[Math.floor(Math.random() * enemyAttacks.length)] ?? enemyAttacks[0];

    setEnemyAttack(enemyAttack);
    void playPokemonVoice(activeEncounter.profile);
    await waitForSequence(ATTACK_ANTICIPATION_MS);
    void playAttackSound(enemyAttack);
    playEnemyAttackMotion();

    const enemyDamage = calculateDamage(
      { profile: activeEncounter.profile, level: activeEncounter.level },
      { profile: activePokemon.profile, level: activePokemon.level },
      enemyAttack,
    );
    const remainingPlayerHp = Math.max(0, activePokemon.currentHp - enemyDamage);

    await waitForSequence(HIT_REACTION_DELAY_MS);
    void playHitSound(enemyAttack);
    await waitForSequence(BETWEEN_TURNS_MS);

    if (remainingPlayerHp <= 0) {
      setBattleCinematic({
        kind: "faint",
        target: "ally",
        pokemonName: activePokemon.nickname,
      });
      setTimedMotion("player", "faint", 920);
      await waitForSequence(780);

      setGame((current) => {
        const currentPokemon = current.roster.find(
          (pokemon) => pokemon.id === activePokemon.id,
        );

        if (!currentPokemon) {
          return current;
        }

        return {
          ...current,
          roster: replaceRosterPokemon(current.roster, {
            ...currentPokemon,
            currentHp: 0,
          }),
          activeEncounter: null,
          battleLog: appendBattleLog(current.battleLog, [
            {
              text: `${activeEncounter.profile.displayName} responde con ${enemyAttack.name} y quita ${enemyDamage} PS.`,
              tone: "enemy",
            },
            {
              text: `${activePokemon.nickname} se ha quedado sin fuerzas. El Pokemon salvaje escapa.`,
              tone: "system",
            },
          ]),
        };
      });

      setBattleCinematic({ kind: "none" });
      setPendingAction(null);
      return;
    }

    setGame((current) => {
      const currentPokemon = current.roster.find(
        (pokemon) => pokemon.id === activePokemon.id,
      );

      if (!currentPokemon) {
        return current;
      }

      return {
        ...current,
        roster: replaceRosterPokemon(current.roster, {
          ...currentPokemon,
          currentHp: remainingPlayerHp,
        }),
        battleLog: appendBattleLog(current.battleLog, [
          {
            text: `${activeEncounter.profile.displayName} responde con ${enemyAttack.name} y quita ${enemyDamage} PS.`,
            tone: "enemy",
          },
        ]),
      };
    });

    setPendingAction(null);
  }

  async function handleCaptureEncounter() {
    if (!activePokemon || !activeEncounter || activePokemon.currentHp <= 0 || pendingAction) {
      return;
    }

    setPendingAction("capture");
    setUiError(null);
    setTimedMotion("player", "attack", 320);
    setBattleCinematic({
      kind: "capture",
      phase: "throw",
      pokemonName: activeEncounter.profile.displayName,
    });

    const catchProbability = calculateCaptureChance(activeEncounter, activePokemon);
    const captureSucceeded = Math.random() <= catchProbability;

    await waitForSequence(360);
    setBattleCinematic({
      kind: "capture",
      phase: "shake-1",
      pokemonName: activeEncounter.profile.displayName,
    });
    await waitForSequence(260);
    setBattleCinematic({
      kind: "capture",
      phase: "shake-2",
      pokemonName: activeEncounter.profile.displayName,
    });
    await waitForSequence(260);
    setBattleCinematic({
      kind: "capture",
      phase: "shake-3",
      pokemonName: activeEncounter.profile.displayName,
    });
    await waitForSequence(280);

    if (captureSucceeded) {
      setBattleCinematic({
        kind: "capture",
        phase: "success",
        pokemonName: activeEncounter.profile.displayName,
      });
      await waitForSequence(480);

      setGame((current) => {
        const encounter = current.activeEncounter;

        if (!encounter) {
          return current;
        }

        const capturedPokemon = createOwnedPokemon(encounter.profile, encounter.level);
        capturedPokemon.currentHp = Math.max(
          1,
          Math.ceil(getMaxHp(capturedPokemon.profile, capturedPokemon.level) * 0.65),
        );
        const worldResolution = resolveWorldSpawnProgress(
          current.worldProgress ?? INITIAL_WORLD_PROGRESS,
          encounter.sourceScenarioId,
          encounter.sourceSpawnId,
        );
        const worldMessages =
          worldResolution.completedScenarioTitle && worldResolution.nextScenarioTitle
            ? [
                {
                  text: `${worldResolution.completedScenarioTitle} queda despejado. Avanzas hacia ${worldResolution.nextScenarioTitle}.`,
                  tone: "system" as const,
                },
              ]
            : [];

        return {
          ...current,
          roster: [...current.roster, capturedPokemon],
          activeEncounter: null,
          worldProgress: worldResolution.progress,
          battleLog: appendBattleLog(current.battleLog, [
            {
              text: `Captura completada: ${capturedPokemon.nickname} ya forma parte de tu equipo.`,
              tone: "player",
            },
            ...worldMessages,
          ]),
        };
      });

      setBattleCinematic({ kind: "none" });
      setPendingAction(null);
      return;
    }

    setBattleCinematic({
      kind: "capture",
      phase: "fail",
      pokemonName: activeEncounter.profile.displayName,
    });
    setTimedMotion("enemy", "encounter", 520);
    await waitForSequence(360);

    const enemyAttacks = getAvailableAttacks(activeEncounter.profile, activeEncounter.level);
    const enemyAttack =
      enemyAttacks[Math.floor(Math.random() * enemyAttacks.length)] ?? enemyAttacks[0];
    const enemyDamage = calculateDamage(
      { profile: activeEncounter.profile, level: activeEncounter.level },
      { profile: activePokemon.profile, level: activePokemon.level },
      enemyAttack,
    );

    setEnemyAttack(enemyAttack);
    void playPokemonVoice(activeEncounter.profile);
    await waitForSequence(ATTACK_ANTICIPATION_MS);
    void playAttackSound(enemyAttack);
    playEnemyAttackMotion();
    await waitForSequence(HIT_REACTION_DELAY_MS);
    void playHitSound(enemyAttack);

    setGame((current) => {
      const playerPokemon = current.roster.find(
        (pokemon) => pokemon.id === current.activePokemonId,
      );
      const encounter = current.activeEncounter;

      if (!playerPokemon || !encounter) {
        return current;
      }

      const remainingPlayerHp = Math.max(0, playerPokemon.currentHp - enemyDamage);
      const updatedPlayerPokemon = { ...playerPokemon, currentHp: remainingPlayerHp };
      const battleMessages: Array<{ text: string; tone?: "player" | "enemy" | "system" }> = [
        {
          text: `La captura falla. ${encounter.profile.displayName} logra escapar de la esfera.`,
          tone: "system",
        },
        {
          text: `${encounter.profile.displayName} contraataca con ${enemyAttack.name} y quita ${enemyDamage} PS.`,
          tone: "enemy",
        },
      ];

      if (remainingPlayerHp <= 0) {
        battleMessages.push({
          text: `${updatedPlayerPokemon.nickname} cae agotado y el encuentro termina.`,
          tone: "system",
        });
      }

      return {
        ...current,
        roster: replaceRosterPokemon(current.roster, updatedPlayerPokemon),
        activeEncounter: remainingPlayerHp > 0 ? encounter : null,
        battleLog: appendBattleLog(current.battleLog, battleMessages),
      };
    });

    await waitForSequence(BETWEEN_TURNS_MS);
    setBattleCinematic({ kind: "none" });
    setPendingAction(null);
  }

  function handleRetreat() {
    setGame((current) => ({
      ...current,
      activeEncounter: null,
      battleLog: appendBattleLog(current.battleLog, [
        {
          text: "Te retiras del encuentro para reorganizar el equipo.",
          tone: "system",
        },
      ]),
    }));
  }

  async function handleEvolveActivePokemon() {
    if (!activePokemon || !eligibleEvolution || pendingAction) {
      return;
    }

    try {
      setPendingAction("evolve");
      setUiError(null);
      setBattleCinematic({
        kind: "evolution",
        phase: "charge",
        fromName: activePokemon.nickname,
        toName: eligibleEvolution.displayName,
      });
      setTimedMotion("player", "evolve", 2200);
      const evolvedProfilePromise = fetchPokemonProfile(eligibleEvolution.name);
      await waitForSequence(520);
      setBattleCinematic({
        kind: "evolution",
        phase: "flash",
        fromName: activePokemon.nickname,
        toName: eligibleEvolution.displayName,
      });
      await waitForSequence(920);
      const evolvedProfile = await evolvedProfilePromise;

      setGame((current) => {
        const currentPokemon = current.roster.find(
          (pokemon) => pokemon.id === activePokemon.id,
        );

        if (!currentPokemon) {
          return current;
        }

        const previousMaxHp = getMaxHp(currentPokemon.profile, currentPokemon.level);
        const nextMaxHp = getMaxHp(evolvedProfile, currentPokemon.level);
        const shouldRename =
          currentPokemon.nickname === currentPokemon.profile.displayName;

        const evolvedPokemon: OwnedPokemon = {
          ...currentPokemon,
          profile: evolvedProfile,
          nickname: shouldRename ? evolvedProfile.displayName : currentPokemon.nickname,
          currentHp: Math.min(
            nextMaxHp,
            currentPokemon.currentHp + (nextMaxHp - previousMaxHp),
          ),
        };

        return {
          ...current,
          roster: replaceRosterPokemon(current.roster, evolvedPokemon),
          battleLog: appendBattleLog(current.battleLog, [
            {
              text: `${currentPokemon.nickname} evoluciona a ${evolvedProfile.displayName}.`,
              tone: "player",
            },
          ]),
        };
      });
      setBattleCinematic({
        kind: "evolution",
        phase: "complete",
        fromName: activePokemon.nickname,
        toName: evolvedProfile.displayName,
      });
      await waitForSequence(780);
    } catch {
      setUiError("La evolucion no ha podido cargarse desde PokeAPI. Prueba otra vez.");
    } finally {
      setBattleCinematic({ kind: "none" });
      setPendingAction(null);
    }
  }

  function handleResetProgress() {
    setGame(INITIAL_GAME_STATE);
    setStarterOptions([]);
    setPlayerPosition(DEFAULT_TRAINER_POSITION);
    setTrainerDirection("front");
    setWorldPokemon([]);
    setDismissedWorldPokemonId(null);
    setUiError(null);
    void loadStarterOptions();
  }

  return (
    <main className={`app-shell ${game.roster.length > 0 ? "app-shell--immersive" : ""}`}>
      {game.roster.length === 0 ? (
        <>
          <section className="hero-panel">
            <div className="hero-panel__copy">
              <p className="section-label">PokeMoon</p>
              <h1>Elige tu primer companero para entrar al mundo</h1>
              <p>
                Prototipo mobile-first: explora una ruta cercana, decide si combatir
                y entra en batallas por turnos cuando el encuentro merezca la pena.
              </p>
            </div>

            <div className="hero-panel__actions">
              <label className="field">
                <span className="section-label">Nombre del entrenador</span>
                <input
                  maxLength={24}
                  onChange={handleTrainerNameChange}
                  type="text"
                  value={game.trainerName}
                />
              </label>
            </div>
          </section>

          {uiError ? <div className="message-banner message-banner--error">{uiError}</div> : null}

          <StarterSelection
            error={uiError}
            loading={loadingStarters}
            onSelect={handleChooseStarter}
            options={starterOptions}
          />
        </>
      ) : (
        <section className={`game-screen game-screen--${screenMode}`}>
          <header className="game-screen__hud">
            <div>
              <span className="section-label">{screenMode === "battle" ? "Combate" : activeScenario.title}</span>
              <strong>
                {screenMode === "battle"
                  ? activeEncounter?.profile.displayName ?? "Encuentro"
                  : game.trainerName}
              </strong>
            </div>

            {activePokemon ? (
              <div className="game-screen__partner">
                <img alt={activePokemon.nickname} src={activePokemon.profile.sprite} />
                <div>
                  <strong>{activePokemon.nickname}</strong>
                  <span>
                    Nv. {activePokemon.level} · PS {activePokemon.currentHp}/
                    {getMaxHp(activePokemon.profile, activePokemon.level)}
                  </span>
                </div>
              </div>
            ) : null}

            <button
              className="game-screen__team-button"
              onClick={() => setIsTeamTrayOpen((isOpen) => !isOpen)}
              type="button"
            >
              Equipo
            </button>

            <button className="game-screen__reset" onClick={handleResetProgress} type="button">
              Reset
            </button>
          </header>

          {uiError ? <div className="message-banner message-banner--error">{uiError}</div> : null}

          {isTeamTrayOpen ? (
            <div className="team-tray" role="dialog" aria-label="Elegir Pokemon activo">
              <div className="team-tray__panel">
                <div className="team-tray__header">
                  <div>
                    <span className="section-label">Equipo</span>
                    <h2>Elige companero</h2>
                  </div>
                  <button onClick={() => setIsTeamTrayOpen(false)} type="button">
                    Cerrar
                  </button>
                </div>

                <div className="team-tray__list">
                  {game.roster.map((pokemon) => {
                    const isActive = pokemon.id === activePokemon?.id;
                    const isUnavailable = activeEncounter !== null && pokemon.currentHp <= 0;

                    return (
                      <button
                        className={`team-tray__pokemon ${
                          isActive ? "team-tray__pokemon--active" : ""
                        } ${isUnavailable ? "team-tray__pokemon--disabled" : ""}`}
                        disabled={pendingAction !== null || isUnavailable}
                        key={pokemon.id}
                        onClick={() => handleSelectActivePokemon(pokemon.id)}
                        type="button"
                      >
                        <img alt="" src={pokemon.profile.sprite} />
                        <div>
                          <strong>{pokemon.nickname}</strong>
                          <span>
                            Nv. {pokemon.level} - PS {pokemon.currentHp}/
                            {getMaxHp(pokemon.profile, pokemon.level)}
                          </span>
                        </div>
                        {isActive ? <small>Activo</small> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {screenMode === "battle" ? (
            <div className="game-battle">
              <div className="game-battle__topbar">
                <div className="battle-visual-toggle" role="tablist" aria-label="Visual del combate">
                  <button
                    aria-pressed={battleVisualMode === "cinematic"}
                    className={`battle-visual-toggle__button ${
                      battleVisualMode === "cinematic" ? "battle-visual-toggle__button--active" : ""
                    }`}
                    onClick={() => setStoredBattleVisualMode("cinematic")}
                    type="button"
                  >
                    Cinematico
                  </button>
                  <button
                    aria-pressed={battleVisualMode === "rigged"}
                    className={`battle-visual-toggle__button ${
                      battleVisualMode === "rigged" ? "battle-visual-toggle__button--active" : ""
                    }`}
                    onClick={() => setStoredBattleVisualMode("rigged")}
                    type="button"
                  >
                    Moderno
                  </button>
                </div>
              </div>

              <BattleScene
                activeEncounter={activeEncounter}
                activePokemon={activePokemon}
                battleCinematic={battleCinematic}
                captureOdds={captureOdds}
                enemyAttack={enemyAttack}
                enemyMotion={enemyMotion}
                onAttack={handlePlayerAttack}
                onCapture={handleCaptureEncounter}
                onRetreat={handleRetreat}
                onSearchEncounter={handleSearchEncounter}
                pendingAction={pendingAction}
                playerAttack={playerAttack}
                playerMotion={playerMotion}
                sceneMessage={sceneMessage}
                sceneTone={sceneTone}
                trainerName={game.trainerName}
                visualMode={battleVisualMode}
              />
            </div>
          ) : (
            <>
              <OverworldScene
                activePokemon={activePokemon}
                allowedZones={activeScenario.allowedZones ?? []}
                boatRoutes={activeScenario.boatRoutes ?? []}
                blockedZones={activeScenario.blockedZones ?? []}
                bridges={activeScenario.bridges ?? []}
                nearbyBoatRoute={nearbyBoatRoute}
                nearbyPokemon={encounterPromptPokemon}
                onAvoid={handleAvoidWorldPokemon}
                onBoardBoat={handleBoardBoat}
                onEnterBattle={handleEnterWorldBattle}
                onListen={handleListenWorldPokemon}
                onMove={handleMoveTrainer}
                playerPosition={playerPosition}
                scenarioDescription={activeScenario.description}
                scenarioTheme={activeScenario.theme}
                scenarioTitle={activeScenario.title}
                trainerDirection={trainerDirection}
                worldObjects={activeScenario.objects ?? []}
                worldBridges={activeScenario.worldBridges ?? []}
                worldPokemon={visibleWorldPokemon}
                worldProgressLabel={worldProgressLabel}
              />

              {activePokemon ? (
                <div className="game-care-panel">
                  <div>
                    <span>XP {activePokemon.xp}/{activePokemonXpGoal}</span>
                    <span>Hambre {activePokemon.hunger}%</span>
                    <span>Afecto {activePokemon.affection}%</span>
                  </div>
                  <div>
                    <button disabled={pendingAction !== null} onClick={handleTrainActivePokemon} type="button">
                      Entrenar
                    </button>
                    <button disabled={pendingAction !== null} onClick={handleFeedActivePokemon} type="button">
                      Comer
                    </button>
                    <button
                      disabled={pendingAction !== null || eligibleEvolution === null}
                      onClick={handleEvolveActivePokemon}
                      type="button"
                    >
                      Evolucionar
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      )}
    </main>
  );
}

export default App;
