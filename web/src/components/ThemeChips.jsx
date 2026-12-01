// Rôle : les puces de thèmes au-dessus de la carte de l'ordinateur (ELS-99),
// dans PlacesDesktop.jsx, à la place du menu « Thème » (ELS-86) :
//
//   (■ Tout) (Jazz) (Fado) (Afrobeats) …   ← la rangée défile si elle déborde
//
// Ce sont de vrais boutons à bascule (aria-pressed) : le lecteur d'écran
// dit lequel est enfoncé. La puce active est pleine (encre), les autres
// blanches avec un trait (maquette docs/design/atlas/ecran-principal.html).
// Le filtre lui-même (les villes visibles de la carte) est appliqué par
// PlacesDesktop.

// Reçoit l'état du chargement des thèmes (useApiData sur GET /api/themes),
// le slug du thème choisi (ou null pour « Tout ») et onChoose(slug), appelée
// avec le slug de la puce cliquée (null pour « Tout »). Renvoie la rangée.
export function ThemeChips({ themes, selected, onChoose }) {
  return (
    <div className="theme-chips" role="group" aria-label="Thèmes">
      <ThemeChip name="Tout" isPressed={selected === null} onClick={() => onChoose(null)} />
      {themes.status === 'success' &&
        themes.data.map((theme) => (
          <ThemeChip
            key={theme.slug}
            name={theme.name}
            isPressed={selected === theme.slug}
            onClick={() => onChoose(theme.slug)}
          />
        ))}
      {/* Sans la liste, le filtre reste sur « Tout » ; on le dit. */}
      {themes.status === 'error' && <span className="theme-chips__note">Thèmes indisponibles</span>}
    </div>
  )
}

// Une puce. Reçoit son nom, isPressed (est-ce le thème choisi ?) et son
// action au clic. Renvoie le bouton.
function ThemeChip({ name, isPressed, onClick }) {
  return (
    <button type="button" className="theme-chips__chip" aria-pressed={isPressed} onClick={onClick}>
      {name}
    </button>
  )
}
