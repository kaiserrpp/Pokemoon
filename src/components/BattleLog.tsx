import type { BattleLogEntry } from "../types/game";

type BattleLogProps = {
  entries: BattleLogEntry[];
};

export function BattleLog({ entries }: BattleLogProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="section-label">Registro</p>
          <h2>Bitacora de combate y progreso</h2>
        </div>
      </div>

      <div className="battle-log">
        {entries.length === 0 ? (
          <p className="battle-log__empty">Todavia no hay eventos registrados.</p>
        ) : (
          entries.map((entry) => (
            <div className={`battle-log__entry battle-log__entry--${entry.tone}`} key={entry.id}>
              {entry.text}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
