// Rôle : les petites icônes des maquettes, dessinées en SVG dans le code
// (pas de bibliothèque d'icônes à charger). Elles sont décoratives : chaque
// icône est accompagnée d'un texte visible, donc cachée aux lecteurs d'écran.

const ICONS = {
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6m0-9.5v.5" />
    </>
  ),
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4m-4-4h10" />,
  // Une loupe (recherche au-dessus de la carte, ELS-99).
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  chevron: <path d="m9 6 6 6-6 6" />,
  // Une croix : vider le champ de recherche des lieux (ELS-92).
  close: <path d="M6 6l12 12M18 6 6 18" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2Z" />
      <path d="M12 6.5v14" />
    </>
  ),
  // La corbeille d'une ligne de Mes moments (ELS-104), d'après la maquette
  // Atlas, agrandie à la grille 24 × 24.
  trash: <path d="M4.5 6.75h15M9.75 6.75V4.5h4.5v2.25M6.75 6.75l.9 12.75h8.7l.9-12.75" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3.5" />,
  next: <path d="M6 5.5v13l9-6.5-9-6.5ZM18 5v14" />,
  alert: (
    <>
      <path d="M12 3 2 20h20L12 3Z" />
      <path d="M12 10v4m0 3v.5" />
    </>
  ),
  // Une main qui touche, avec trois traits de « toucher » au-dessus de
  // l'index (écran d'entrée, ELS-78).
  tap: (
    <>
      <path d="M9.5 13V8a1.5 1.5 0 0 1 3 0v4.5m0-1a1.5 1.5 0 0 1 3 0v1m0-.5a1.5 1.5 0 0 1 3 0V17a5 5 0 0 1-5 5h-1a5 5 0 0 1-4-2l-3-4a1.5 1.5 0 0 1 2.3-1.9L9.5 16" />
      <path d="M11 3.5V2M7 5 6 4m9 1 1-1" />
    </>
  ),
  // Un tampon : un cercle en pointillé et une coche (bouton « Tamponner ce
  // moment » du tiroir replié, ELS-110, maquette telephone-carte.html).
  stamp: (
    <>
      <circle cx="12" cy="12" r="9" strokeDasharray="3 2.5" />
      <path d="m8 12.3 2.7 2.7L16 9.2" />
    </>
  ),
}

// Reçoit le nom de l'icône (une clé de ICONS) et sa taille en pixels ;
// renvoie le dessin SVG, qui prend la couleur du texte autour de lui.
export function Icon({ name, size = 20 }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  )
}
