import { useEffect, useState, type CSSProperties } from "react";
import { getAvailableAttacks, getMaxHp, resolveAttackVisualStyle } from "../lib/game";
import type {
  Attack,
  BattleCinematic,
  BattleMotion,
  BattleTone,
  BattleVisualMode,
  OwnedPokemon,
  WildEncounter,
} from "../types/game";

type BattleSceneProps = {
  trainerName: string;
  activePokemon: OwnedPokemon | null;
  activeEncounter: WildEncounter | null;
  battleCinematic: BattleCinematic;
  playerMotion: BattleMotion;
  enemyMotion: BattleMotion;
  playerAttack: Attack | null;
  enemyAttack: Attack | null;
  pendingAction: string | null;
  sceneMessage: string;
  sceneTone: BattleTone;
  visualMode: BattleVisualMode;
  captureOdds: number | null;
  onSearchEncounter: () => void;
  onAttack: (attackId: number) => void;
  onCapture: () => void;
  onRetreat: () => void;
};

type BattleHudProps = {
  label: string;
  name: string;
  level: number;
  currentHp: number;
  maxHp: number;
  align: "left" | "right";
};

type AttackEffectProps = {
  attack: Attack;
  phase: "cast" | "impact";
  side: "ally" | "enemy";
};

type BattleArtworkProps = {
  imageUrl: string;
  mirrored?: boolean;
};

type PosePokemonProps = {
  attack: Attack | null;
  mirrored?: boolean;
  motion: BattleMotion;
};

type PikachuPose =
  | "idle"
  | "ready"
  | "crouch"
  | "jump"
  | "charge-electric"
  | "release-electric"
  | "dash"
  | "iron-tail-windup"
  | "iron-tail-swing"
  | "hit";

type PoseStep = {
  at: number;
  pose: PikachuPose;
};

const PIKACHU_POSE_BASE_PATH = "/assets/pokemon/pikachu/poses";

function resolveRestingPikachuPose(motion: BattleMotion): PikachuPose {
  switch (motion) {
    case "attack":
      return "ready";
    case "encounter":
    case "train":
      return "jump";
    case "evolve":
      return "charge-electric";
    case "hit":
    case "faint":
      return "hit";
    case "feed":
    case "idle":
    default:
      return "idle";
  }
}

function resolvePikachuPoseSequence(attack: Attack | null): PoseStep[] {
  if (!attack) {
    return [{ at: 0, pose: "ready" }];
  }

  switch (resolveAttackVisualStyle(attack)) {
    case "bolt":
      return [
        { at: 0, pose: "ready" },
        { at: 360, pose: "charge-electric" },
        { at: 820, pose: "jump" },
        { at: 1160, pose: "release-electric" },
        { at: 1580, pose: "ready" },
        { at: 1840, pose: "idle" },
      ];
    case "rush":
    case "slash":
      return [
        { at: 0, pose: "ready" },
        { at: 280, pose: "crouch" },
        { at: 700, pose: "dash" },
        { at: 1260, pose: "jump" },
        { at: 1580, pose: "ready" },
        { at: 1840, pose: "idle" },
      ];
    case "tail":
      return [
        { at: 0, pose: "ready" },
        { at: 420, pose: "iron-tail-windup" },
        { at: 1050, pose: "iron-tail-swing" },
        { at: 1540, pose: "ready" },
        { at: 1840, pose: "idle" },
      ];
    case "beam":
    case "burst":
      return [
        { at: 0, pose: "ready" },
        { at: 380, pose: "charge-electric" },
        { at: 1020, pose: "release-electric" },
        { at: 1540, pose: "jump" },
        { at: 1840, pose: "idle" },
      ];
    case "wave":
    case "leaf":
      return [
        { at: 0, pose: "ready" },
        { at: 300, pose: "crouch" },
        { at: 760, pose: "jump" },
        { at: 1180, pose: "release-electric" },
        { at: 1580, pose: "ready" },
        { at: 1840, pose: "idle" },
      ];
  }
}

function PosePokemon({ attack, mirrored = false, motion }: PosePokemonProps) {
  const [pose, setPose] = useState<PikachuPose>(() => resolveRestingPikachuPose(motion));
  const attackStyle = attack ? resolveAttackVisualStyle(attack) : null;

  useEffect(() => {
    const timeoutIds: number[] = [];

    if (motion !== "attack") {
      setPose(resolveRestingPikachuPose(motion));
      return () => undefined;
    }

    const sequence = resolvePikachuPoseSequence(attack);
    setPose(sequence[0]?.pose ?? "ready");

    sequence.slice(1).forEach((step) => {
      timeoutIds.push(
        window.setTimeout(() => {
          setPose(step.pose);
        }, step.at),
      );
    });

    return () => {
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, [attack, motion]);

  const className = [
    "pose-pokemon",
    "pose-pokemon--pikachu",
    `pose-pokemon--${pose}`,
    mirrored ? "pose-pokemon--ally" : "",
    attackStyle ? `pose-pokemon--attack-${attackStyle}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      <img
        alt={`Pikachu ${pose}`}
        className="pose-pokemon__image"
        src={`${PIKACHU_POSE_BASE_PATH}/${pose}.png`}
      />
    </div>
  );
}

function resolveAttackActorClass(attack: Attack | null): string {
  if (!attack) {
    return "";
  }

  return `battle-actor--attack-${resolveAttackVisualStyle(attack)}`;
}

function resolveFighterAdvanceClass(attack: Attack | null): string {
  if (!attack) {
    return "";
  }

  return `battle-scene__fighter--advance-${resolveAttackVisualStyle(attack)}`;
}

function resolveBattleSprite(
  profile: OwnedPokemon["profile"] | WildEncounter["profile"],
  view: "front" | "back",
): string {
  const animatedSprite =
    view === "front"
      ? profile.battleSpriteFrontAnimated
      : profile.battleSpriteBackAnimated;
  const battleSprite =
    view === "front" ? profile.battleSpriteFront : profile.battleSpriteBack;

  return animatedSprite ?? battleSprite ?? profile.sprite ?? profile.artwork;
}

function resolveHeroArtwork(
  profile: OwnedPokemon["profile"] | WildEncounter["profile"],
  view: "front" | "back",
): string {
  if (profile.homeArtwork) {
    return profile.homeArtwork;
  }

  if (profile.artwork) {
    return profile.artwork;
  }

  return resolveBattleSprite(profile, view);
}

function BattleHud({
  label,
  name,
  level,
  currentHp,
  maxHp,
  align,
}: BattleHudProps) {
  const hpRatio = Math.max(0, Math.min(100, (currentHp / maxHp) * 100));

  return (
    <div className={`battle-hud battle-hud--${align}`}>
      <div className="battle-hud__topline">
        <span className="battle-hud__label">{label}</span>
        <span className="battle-hud__level">Nv. {level}</span>
      </div>
      <strong className="battle-hud__name">{name}</strong>
      <div className="battle-hud__hp">
        <span>PS</span>
        <div className="battle-hud__hp-bar">
          <span className="battle-hud__hp-fill" style={{ width: `${hpRatio}%` }} />
        </div>
        <strong>
          {currentHp}/{maxHp}
        </strong>
      </div>
    </div>
  );
}

function BattleArtwork({ imageUrl, mirrored = false }: BattleArtworkProps) {
  const sliceStyle = {
    backgroundImage: `url("${imageUrl}")`,
  } satisfies CSSProperties;

  return (
    <div className={`battle-actor__art-shell ${mirrored ? "battle-actor__art-shell--ally" : ""}`}>
      <span className="battle-actor__slice battle-actor__slice--top" style={sliceStyle} />
      <span className="battle-actor__slice battle-actor__slice--mid" style={sliceStyle} />
      <span className="battle-actor__slice battle-actor__slice--bottom" style={sliceStyle} />
    </div>
  );
}

function AttackEffect({ attack, phase, side }: AttackEffectProps) {
  const visualStyle = resolveAttackVisualStyle(attack);
  const className = [
    "battle-scene__effect",
    `battle-scene__effect--${phase}`,
    `battle-scene__effect--${side}`,
    `battle-scene__effect--${visualStyle}`,
    `battle-scene__effect--${attack.type}`,
  ]
    .filter(Boolean)
    .join(" ");

  return <span className={className} />;
}

export function BattleScene({
  trainerName,
  activePokemon,
  activeEncounter,
  battleCinematic,
  playerMotion,
  enemyMotion,
  playerAttack,
  enemyAttack,
  pendingAction,
  sceneMessage,
  sceneTone,
  visualMode,
  captureOdds,
  onSearchEncounter,
  onAttack,
  onCapture,
  onRetreat,
}: BattleSceneProps) {
  if (!activePokemon) {
    return null;
  }

  const availableAttacks = getAvailableAttacks(
    activePokemon.profile,
    activePokemon.level,
  );
  const playerMaxHp = getMaxHp(activePokemon.profile, activePokemon.level);
  const enemyMaxHp = activeEncounter
    ? getMaxHp(activeEncounter.profile, activeEncounter.level)
    : null;
  const allyHeroArtwork = resolveHeroArtwork(activePokemon.profile, "back");
  const enemyHeroArtwork = activeEncounter
    ? resolveHeroArtwork(activeEncounter.profile, "front")
    : null;
  const canUseAllyPose =
    visualMode === "rigged" && activePokemon.profile.name === "pikachu";
  const canUseEnemyPose =
    visualMode === "rigged" && activeEncounter?.profile.name === "pikachu";
  const allyFighterClassName = [
    "battle-scene__ally",
    playerMotion === "attack" ? resolveFighterAdvanceClass(playerAttack) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const enemyFighterClassName = [
    "battle-scene__enemy",
    enemyMotion === "attack" ? resolveFighterAdvanceClass(enemyAttack) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const allyActorClassName = [
    "battle-actor",
    "battle-actor--ally",
    `battle-actor--${playerMotion}`,
    playerMotion === "attack" ? resolveAttackActorClass(playerAttack) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const enemyActorClassName = [
    "battle-actor",
    "battle-actor--enemy",
    `battle-actor--${enemyMotion}`,
    enemyMotion === "attack" ? resolveAttackActorClass(enemyAttack) : "",
  ]
    .filter(Boolean)
    .join(" ");
  const controlsDisabled = pendingAction !== null;
  const stageClassName = [
    "battle-scene__stage",
    battleCinematic.kind !== "none" ? `battle-scene__stage--${battleCinematic.kind}` : "",
    battleCinematic.kind === "faint"
      ? `battle-scene__stage--faint-${battleCinematic.target}`
      : "",
    battleCinematic.kind === "capture"
      ? `battle-scene__stage--capture-${battleCinematic.phase}`
      : "",
    battleCinematic.kind === "evolution"
      ? `battle-scene__stage--evolution-${battleCinematic.phase}`
      : "",
    playerMotion === "attack" ? "battle-scene__stage--camera-player-attack" : "",
    enemyMotion === "attack" ? "battle-scene__stage--camera-enemy-attack" : "",
    playerMotion === "hit" || enemyMotion === "hit"
      ? "battle-scene__stage--camera-impact"
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <section className="battle-scene">
      <div className={stageClassName}>
        <div className="battle-scene__sky">
          <span className="battle-scene__aurora battle-scene__aurora--left" />
          <span className="battle-scene__aurora battle-scene__aurora--right" />
          <span className="battle-scene__moon" />
          <span className="battle-scene__nebula battle-scene__nebula--left" />
          <span className="battle-scene__nebula battle-scene__nebula--right" />
          <span className="battle-scene__stars" />
          <div className="battle-scene__drift">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="battle-scene__mist battle-scene__mist--far" />
        <div className="battle-scene__mist battle-scene__mist--near" />
        <div className="battle-scene__floor-glow" />

        <div className="battle-scene__ground battle-scene__ground--enemy" />
        <div className="battle-scene__ground battle-scene__ground--ally" />

        {activeEncounter && enemyMaxHp ? (
          <>
            <BattleHud
              align="left"
              currentHp={activeEncounter.currentHp}
              label="Rival"
              level={activeEncounter.level}
              maxHp={enemyMaxHp}
              name={activeEncounter.profile.displayName}
            />
            <div className={enemyFighterClassName}>
              <div className={enemyActorClassName}>
                <span className="battle-actor__glow" />
                <span className="battle-actor__ring" />
                {canUseEnemyPose ? (
                  <PosePokemon
                    attack={enemyMotion === "attack" ? enemyAttack : null}
                    motion={enemyMotion}
                  />
                ) : (
                  <BattleArtwork imageUrl={enemyHeroArtwork ?? ""} />
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="battle-scene__enemy battle-scene__enemy--waiting">
            <div className="battle-scene__wild-grass">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}

        <BattleHud
          align="right"
          currentHp={activePokemon.currentHp}
          label={trainerName}
          level={activePokemon.level}
          maxHp={playerMaxHp}
          name={activePokemon.nickname}
        />

        <div className={allyFighterClassName}>
          <div className={allyActorClassName}>
            <span className="battle-actor__glow" />
            <span className="battle-actor__ring" />
            {canUseAllyPose ? (
              <PosePokemon
                attack={playerMotion === "attack" ? playerAttack : null}
                mirrored
                motion={playerMotion}
              />
            ) : (
              <BattleArtwork imageUrl={allyHeroArtwork} mirrored />
            )}
          </div>
        </div>

        {playerMotion === "attack" && playerAttack ? (
          <AttackEffect attack={playerAttack} phase="cast" side="ally" />
        ) : null}
        {enemyMotion === "hit" && playerAttack ? (
          <AttackEffect attack={playerAttack} phase="impact" side="enemy" />
        ) : null}
        {enemyMotion === "attack" && enemyAttack ? (
          <AttackEffect attack={enemyAttack} phase="cast" side="enemy" />
        ) : null}
        {playerMotion === "hit" && enemyAttack ? (
          <AttackEffect attack={enemyAttack} phase="impact" side="ally" />
        ) : null}
        {enemyMotion === "encounter" ? (
          <span className="battle-scene__effect battle-scene__effect--spawn" />
        ) : null}
        {playerMotion === "evolve" ? (
          <span className="battle-scene__effect battle-scene__effect--evolve" />
        ) : null}

        {battleCinematic.kind === "capture" ? (
          <div className="battle-cinematic battle-cinematic--capture">
            <div className={`capture-ball capture-ball--${battleCinematic.phase}`}>
              <span className="capture-ball__top" />
              <span className="capture-ball__center" />
              <span className="capture-ball__button" />
            </div>
          </div>
        ) : null}

        {battleCinematic.kind === "evolution" ? (
          <div className="battle-cinematic battle-cinematic--evolution">
            <span className="evolution-ring evolution-ring--outer" />
            <span className="evolution-ring evolution-ring--inner" />
            <span className="evolution-beam evolution-beam--left" />
            <span className="evolution-beam evolution-beam--center" />
            <span className="evolution-beam evolution-beam--right" />
          </div>
        ) : null}
      </div>

      <div className={`battle-dialogue battle-dialogue--${sceneTone}`}>
        <p>{sceneMessage}</p>
      </div>

      {activeEncounter ? (
        <div className="battle-commands">
          <div className="battle-commands__attacks">
            {availableAttacks.map((attack) => (
              <button
                className="battle-command"
                disabled={controlsDisabled}
                key={`${attack.id}-${attack.requiredLevel}`}
                onClick={() => onAttack(attack.id)}
                type="button"
              >
                <strong>{attack.name}</strong>
                <span>{attack.type}</span>
                <small>Potencia {attack.power}</small>
              </button>
            ))}
          </div>

          <div className="battle-commands__utility">
            <button
              className="button button--primary"
              disabled={controlsDisabled}
              onClick={onCapture}
              type="button"
            >
              Capturar {captureOdds ? `(${captureOdds}%)` : ""}
            </button>
            <button
              className="button button--ghost"
              disabled={controlsDisabled}
              onClick={onRetreat}
              type="button"
            >
              Retirarse
            </button>
          </div>
        </div>
      ) : (
        <div className="battle-commands battle-commands--scout">
          <p>
            {activePokemon.nickname} espera tu siguiente orden. Sal a explorar para
            disparar el loop de combate.
          </p>
          <button
            className="button button--primary"
            disabled={pendingAction !== null || activePokemon.currentHp <= 0}
            onClick={onSearchEncounter}
            type="button"
          >
            {pendingAction === "encounter" ? "Buscando..." : "Buscar Pokemon salvaje"}
          </button>
        </div>
      )}
    </section>
  );
}
