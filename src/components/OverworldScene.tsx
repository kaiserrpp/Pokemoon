import { useEffect, useRef, useState, type CSSProperties } from "react";
import type {
  OwnedPokemon,
  PokemonProfile,
  TrainerPosition,
  WorldBoatRoute,
  WorldBridge,
  WorldMapObject,
  WorldPokemonMood,
  WorldTerrainZone,
  WorldTheme,
} from "../types/game";
import { TrainerAvatar, type TrainerDirection } from "./TrainerAvatar";

export type { TrainerDirection, TrainerPosition, WorldPokemonMood };

export type WorldPokemon = {
  id: string;
  level: number;
  mood: WorldPokemonMood;
  profile: PokemonProfile;
  x: number;
  y: number;
};

type OverworldSceneProps = {
  activePokemon: OwnedPokemon | null;
  allowedZones: WorldTerrainZone[];
  boatRoutes: WorldBoatRoute[];
  blockedZones: WorldTerrainZone[];
  nearbyBoatRoute: WorldBoatRoute | null;
  nearbyPokemon: WorldPokemon | null;
  onAvoid: (pokemon: WorldPokemon) => void;
  onBoardBoat: (route: WorldBoatRoute) => void;
  onEnterBattle: (pokemon: WorldPokemon) => void;
  onListen: (pokemon: WorldPokemon) => void;
  onMove: (deltaX: number, deltaY: number) => void;
  playerPosition: TrainerPosition;
  scenarioDescription: string;
  scenarioTheme: WorldTheme;
  scenarioTitle: string;
  trainerDirection: TrainerDirection;
  bridges: WorldTerrainZone[];
  worldObjects: WorldMapObject[];
  worldBridges: WorldBridge[];
  worldPokemon: WorldPokemon[];
  worldProgressLabel: string;
};

const DEFAULT_WORLD_VIEW_SIZE = {
  height: 1500,
  width: 2200,
};

const WORLD_VIEW_SIZES: Partial<Record<WorldTheme, typeof DEFAULT_WORLD_VIEW_SIZE>> = {
  grove: {
    height: 2000,
    width: 3000,
  },
};

function getWorldViewSize(theme: WorldTheme) {
  return WORLD_VIEW_SIZES[theme] ?? DEFAULT_WORLD_VIEW_SIZE;
}

function getDepthZIndex(y: number, layerOffset = 0) {
  return 100 + Math.round(y * 10) + layerOffset;
}

function getTerrainZoneStyle(zone: WorldTerrainZone): CSSProperties {
  if (zone.kind === "polygon") {
    const minX = Math.min(...zone.points.map((point) => point.x));
    const maxX = Math.max(...zone.points.map((point) => point.x));
    const minY = Math.min(...zone.points.map((point) => point.y));
    const maxY = Math.max(...zone.points.map((point) => point.y));
    const width = maxX - minX;
    const height = maxY - minY;
    const polygonPoints = zone.points
      .map((point) => {
        const x = width === 0 ? 0 : ((point.x - minX) / width) * 100;
        const y = height === 0 ? 0 : ((point.y - minY) / height) * 100;

        return `${x}% ${y}%`;
      })
      .join(", ");

    return {
      clipPath: `polygon(${polygonPoints})`,
      height: `${height}%`,
      left: `${minX}%`,
      top: `${minY}%`,
      width: `${width}%`,
    };
  }

  if (zone.kind === "ellipse") {
    return {
      height: `${zone.height}%`,
      left: `${zone.x}%`,
      top: `${zone.y}%`,
      width: `${zone.width}%`,
    };
  }

  return {
    height: `${zone.height}%`,
    left: `${zone.x}%`,
    top: `${zone.y}%`,
    width: `${zone.width}%`,
  };
}

function getBridgeVisualStyle(bridge: WorldTerrainZone): CSSProperties {
  if (bridge.kind === "polygon") {
    return getTerrainZoneStyle(bridge);
  }

  return {
    height: `${bridge.height}%`,
    left: `${bridge.x + bridge.width / 2}%`,
    top: `${bridge.y + bridge.height / 2}%`,
    width: `${bridge.width}%`,
  };
}

function getWorldBridgeVisualStyle(bridge: WorldBridge): CSSProperties {
  return {
    height: `${bridge.visual.height}%`,
    left: `${bridge.visual.x}%`,
    top: `${bridge.visual.y}%`,
    transform: `translate(-50%, -50%) rotate(${bridge.visual.rotation ?? 0}deg)`,
    width: `${bridge.visual.width}%`,
    zIndex: getDepthZIndex(bridge.visual.y, 1),
  };
}

function getMoodLabel(mood: WorldPokemonMood) {
  switch (mood) {
    case "aggressive":
      return "Te reta";
    case "guarding":
      return "Vigila la zona";
    case "curious":
    default:
      return "Tiene curiosidad";
  }
}

export function OverworldScene({
  activePokemon,
  allowedZones,
  boatRoutes,
  blockedZones,
  nearbyBoatRoute,
  nearbyPokemon,
  onAvoid,
  onBoardBoat,
  onEnterBattle,
  onListen,
  onMove,
  playerPosition,
  scenarioDescription,
  scenarioTheme,
  scenarioTitle,
  trainerDirection,
  bridges,
  worldObjects,
  worldBridges,
  worldPokemon,
  worldProgressLabel,
}: OverworldSceneProps) {
  const [isWalking, setIsWalking] = useState(false);
  const [showCollisionDebug, setShowCollisionDebug] = useState(false);
  const previousPositionRef = useRef(playerPosition);
  const walkTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      previousPositionRef.current.x === playerPosition.x &&
      previousPositionRef.current.y === playerPosition.y
    ) {
      return () => undefined;
    }

    previousPositionRef.current = playerPosition;

    if (walkTimeoutRef.current !== null) {
      window.clearTimeout(walkTimeoutRef.current);
    }

    setIsWalking(true);
    walkTimeoutRef.current = window.setTimeout(() => {
      setIsWalking(false);
      walkTimeoutRef.current = null;
    }, 560);

    return () => {
      if (walkTimeoutRef.current !== null) {
        window.clearTimeout(walkTimeoutRef.current);
      }
    };
  }, [playerPosition.x, playerPosition.y]);

  const worldViewSize = getWorldViewSize(scenarioTheme);
  const worldStyle = {
    height: worldViewSize.height,
    left: `calc(50% - ${(playerPosition.x * worldViewSize.width) / 100}px)`,
    top: `calc(57% - ${(playerPosition.y * worldViewSize.height) / 100}px)`,
    width: worldViewSize.width,
  } satisfies CSSProperties;
  const trainerDepth = getDepthZIndex(playerPosition.y, 18);

  return (
    <section className={`overworld-panel overworld-panel--${scenarioTheme}`}>
      <div className="overworld-panel__header">
        <div>
          <p className="section-label">Exploracion</p>
          <h2>{scenarioTitle}</h2>
        </div>
        <p>{scenarioDescription}</p>
        <span className="overworld-panel__progress">{worldProgressLabel}</span>
      </div>

      <div className="overworld-map" aria-label="Mapa explorable de PokeMoon">
        <button
          aria-pressed={showCollisionDebug}
          className={`world-debug-toggle ${
            showCollisionDebug ? "world-debug-toggle--active" : ""
          }`}
          onClick={() => setShowCollisionDebug((isEnabled) => !isEnabled)}
          type="button"
        >
          Debug
        </button>

        {showCollisionDebug ? (
          <div className="world-debug-legend" aria-hidden="true">
            <span className="world-debug-legend__item world-debug-legend__item--blocked">
              Agua / bloqueado
            </span>
            <span className="world-debug-legend__item world-debug-legend__item--bridge">
              Puente
            </span>
            <span className="world-debug-legend__item world-debug-legend__item--object">
              Objeto
            </span>
          </div>
        ) : null}

        <div className="overworld-world" style={worldStyle}>
          {showCollisionDebug
            ? allowedZones.map((zone) => (
                <span
                  aria-hidden="true"
                  className={`world-debug-zone world-debug-zone--allowed world-debug-zone--${zone.kind}`}
                  key={`allowed-${zone.id}`}
                  style={getTerrainZoneStyle(zone)}
                />
              ))
            : null}

          {showCollisionDebug
            ? blockedZones.map((zone) => (
                <span
                  aria-hidden="true"
                  className={`world-debug-zone world-debug-zone--blocked world-debug-zone--${zone.kind}`}
                  key={`blocked-${zone.id}`}
                  style={getTerrainZoneStyle(zone)}
                />
              ))
            : null}

          {showCollisionDebug
            ? worldBridges.map((bridge) => (
                <span
                  aria-hidden="true"
                  className={`world-debug-zone world-debug-zone--bridge world-debug-zone--${bridge.deckZone.kind}`}
                  key={`bridge-${bridge.id}`}
                  style={getTerrainZoneStyle(bridge.deckZone)}
                />
              ))
            : null}

          {showCollisionDebug
            ? worldObjects.flatMap((object) =>
                object.collisionZone
                  ? [
                      <span
                        aria-hidden="true"
                        className={`world-debug-zone world-debug-zone--object world-debug-zone--${object.collisionZone.kind}`}
                        key={`object-${object.id}`}
                        style={getTerrainZoneStyle(object.collisionZone)}
                      />,
                    ]
                  : [],
              )
            : null}

          {bridges.map((bridge) => (
            <span
              className={`world-bridge world-bridge--${bridge.kind}`}
              key={bridge.id}
              style={getBridgeVisualStyle(bridge)}
            />
          ))}

          {worldBridges.map((bridge) => (
            <span
              aria-hidden="true"
              className="world-bridge-v2"
              key={bridge.id}
              style={getWorldBridgeVisualStyle(bridge)}
            />
          ))}

          {worldObjects.map((object) => (
            <span
              aria-hidden="true"
              className={`world-object world-object--${object.kind}`}
              key={object.id}
              style={{
                height: `${object.height}%`,
                left: `${object.x}%`,
                top: `${object.y}%`,
                width: `${object.width}%`,
                zIndex: getDepthZIndex(object.y + (object.depthOffset ?? 0)),
              }}
            />
          ))}

          {boatRoutes.flatMap((route) => [
            <button
              aria-label={`Subir a ${route.label}`}
              className="world-boat"
              key={`${route.id}-from`}
              onClick={() => onBoardBoat(route)}
              style={{
                left: `${route.from.x}%`,
                top: `${route.from.y}%`,
                zIndex: getDepthZIndex(route.from.y, 2),
              }}
              type="button"
            >
              <span>Barca</span>
            </button>,
            <button
              aria-label={`Subir a ${route.label}`}
              className="world-boat"
              key={`${route.id}-to`}
              onClick={() => onBoardBoat(route)}
              style={{
                left: `${route.to.x}%`,
                top: `${route.to.y}%`,
                zIndex: getDepthZIndex(route.to.y, 2),
              }}
              type="button"
            >
              <span>Barca</span>
            </button>,
          ])}

          {worldPokemon.map((pokemon) => {
            const isNearby = nearbyPokemon?.id === pokemon.id;
            const distance = Math.hypot(
              pokemon.x - playerPosition.x,
              pokemon.y - playerPosition.y,
            );
            const isHidden = !isNearby && distance > 16;
            const isScouted = !isNearby && distance <= 16;

            return (
              <button
                aria-label={`${pokemon.profile.displayName} salvaje`}
                className={`world-pokemon ${isNearby ? "world-pokemon--nearby" : ""} ${
                  isHidden ? "world-pokemon--hidden" : ""
                } ${isScouted ? "world-pokemon--scouted" : ""}`}
                key={pokemon.id}
                onClick={() => onListen(pokemon)}
                style={{
                  left: `${pokemon.x}%`,
                  top: `${pokemon.y}%`,
                  zIndex: getDepthZIndex(pokemon.y, 12),
                }}
                type="button"
              >
                <img alt="" src={pokemon.profile.sprite} />
                <span>{pokemon.profile.displayName}</span>
              </button>
            );
          })}

          {activePokemon ? (
            <div
              className={`world-companion world-companion--${trainerDirection} ${
                isWalking ? "world-companion--walking" : ""
              }`}
              style={{
                left: `${playerPosition.x}%`,
                top: `${playerPosition.y}%`,
                zIndex: getDepthZIndex(playerPosition.y, 10),
              }}
            >
              <img alt={activePokemon.nickname} src={activePokemon.profile.sprite} />
            </div>
          ) : null}

          <div
            className={`world-trainer ${isWalking ? "world-trainer--walking" : ""}`}
            style={{
              left: `${playerPosition.x}%`,
              top: `${playerPosition.y}%`,
              zIndex: trainerDepth,
            }}
          >
            <TrainerAvatar
              direction={trainerDirection}
              isAlert={nearbyPokemon !== null}
              isWalking={isWalking}
            />
          </div>
        </div>

        {nearbyPokemon ? (
          <div className={`wild-focus wild-focus--${nearbyPokemon.mood}`}>
            <img
              alt={nearbyPokemon.profile.displayName}
              src={nearbyPokemon.profile.homeArtwork}
            />
            <div>
              <span>{getMoodLabel(nearbyPokemon.mood)}</span>
              <strong>{nearbyPokemon.profile.displayName}</strong>
              <small>Nv. {nearbyPokemon.level}</small>
            </div>
            <button onClick={() => onListen(nearbyPokemon)} type="button">
              Escuchar
            </button>
            <button onClick={() => onEnterBattle(nearbyPokemon)} type="button">
              Combatir
            </button>
            <button onClick={() => onAvoid(nearbyPokemon)} type="button">
              Alejarse
            </button>
          </div>
        ) : null}

        {nearbyBoatRoute ? (
          <div className="boat-focus">
            <span>{nearbyBoatRoute.label}</span>
            <strong>Hay una barca lista</strong>
            <button onClick={() => onBoardBoat(nearbyBoatRoute)} type="button">
              Subir
            </button>
          </div>
        ) : null}
      </div>

      <div className="overworld-controls" aria-label="Controles del mapa">
        <button aria-label="Mover arriba" onClick={() => onMove(0, -1)} type="button">
          Arriba
        </button>
        <div>
          <button aria-label="Mover izquierda" onClick={() => onMove(-1, 0)} type="button">
            Izq.
          </button>
          <button aria-label="Mover derecha" onClick={() => onMove(1, 0)} type="button">
            Der.
          </button>
        </div>
        <button aria-label="Mover abajo" onClick={() => onMove(0, 1)} type="button">
          Abajo
        </button>
      </div>
    </section>
  );
}
