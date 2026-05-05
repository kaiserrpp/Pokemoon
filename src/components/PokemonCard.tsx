import type { ReactNode } from "react";
import { getAvailableAttacks, getMaxHp, getScaledStats } from "../lib/game";
import type { BattleMotion, PokemonProfile } from "../types/game";

type PokemonCardProps = {
  title: string;
  name: string;
  subtitle: string;
  profile: PokemonProfile;
  level: number;
  currentHp: number;
  highlight?: boolean;
  footer?: ReactNode;
  variant?: "ally" | "wild";
  motion?: BattleMotion;
};

export function PokemonCard({
  title,
  name,
  subtitle,
  profile,
  level,
  currentHp,
  highlight = false,
  footer,
  variant = "ally",
  motion = "idle",
}: PokemonCardProps) {
  const maxHp = getMaxHp(profile, level);
  const hpRatio = Math.max(0, Math.min(100, (currentHp / maxHp) * 100));
  const scaledStats = getScaledStats(profile, level);
  const availableAttacks = getAvailableAttacks(profile, level);
  const className = [
    "pokemon-card",
    highlight ? "pokemon-card--highlight" : "",
    `pokemon-card--${variant}`,
    motion !== "idle" ? `pokemon-card--motion-${motion}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={className}>
      <header className="pokemon-card__header">
        <div>
          <p className="section-label">{title}</p>
          <h3>{name}</h3>
          <p className="pokemon-card__subtitle">{subtitle}</p>
        </div>
        <span className="level-badge">Nv. {level}</span>
      </header>

      <div className="pokemon-card__content">
        <div className="pokemon-card__media">
          <span aria-hidden="true" className="pokemon-card__aura" />
          <img className="pokemon-card__sprite" src={profile.artwork} alt={name} />
        </div>

        <div className="pokemon-card__details">
          <div className="type-row">
            {profile.types.map((type) => (
              <span className={`type-pill type-pill--${type}`} key={type}>
                {type}
              </span>
            ))}
          </div>

          <div className="hp-block">
            <div className="hp-block__labels">
              <span>PS</span>
              <span>
                {currentHp}/{maxHp}
              </span>
            </div>
            <div className="hp-bar">
              <span className="hp-bar__fill" style={{ width: `${hpRatio}%` }} />
            </div>
          </div>

          <div className="stat-grid">
            <div>
              <span>Ataque</span>
              <strong>{scaledStats.attack}</strong>
            </div>
            <div>
              <span>Defensa</span>
              <strong>{scaledStats.defense}</strong>
            </div>
            <div>
              <span>At. Esp.</span>
              <strong>{scaledStats.specialAttack}</strong>
            </div>
            <div>
              <span>Velocidad</span>
              <strong>{scaledStats.speed}</strong>
            </div>
          </div>

          <div className="moves-preview">
            <span className="section-label">Ataques disponibles</span>
            <div className="moves-preview__list">
              {availableAttacks.map((attack) => (
                <span className="move-pill" key={`${attack.id}-${attack.requiredLevel}`}>
                  {attack.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {footer ? <div className="pokemon-card__footer">{footer}</div> : null}
    </article>
  );
}
