import type { PokemonProfile } from "../types/game";

type StarterSelectionProps = {
  options: PokemonProfile[];
  loading: boolean;
  onSelect: (profile: PokemonProfile) => void;
  error?: string | null;
};

export function StarterSelection({
  options,
  loading,
  onSelect,
  error,
}: StarterSelectionProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <p className="section-label">Comienzo de partida</p>
          <h2>Elige a tu primer companero</h2>
        </div>
      </div>

      <p className="panel-copy">
        Para este primer corte he priorizado un arranque muy rapido: eliges starter,
        empiezas a entrenar y ya puedes salir a buscar encuentros salvajes.
      </p>

      {error ? <div className="message-banner message-banner--error">{error}</div> : null}

      {loading ? (
        <div className="empty-state">
          <p>Cargando opciones iniciales desde PokeAPI...</p>
        </div>
      ) : (
        <div className="starter-grid">
          {options.map((pokemon) => (
            <button
              className="starter-card"
              key={pokemon.speciesId}
              onClick={() => onSelect(pokemon)}
              type="button"
            >
              <img src={pokemon.artwork} alt={pokemon.displayName} />
              <div className="starter-card__body">
                <div>
                  <h3>{pokemon.displayName}</h3>
                  <p>{pokemon.types.join(" / ")}</p>
                </div>
                <span className="button button--primary">Elegir</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
