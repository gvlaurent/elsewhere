// Rôle : message d'un écran dont les données n'ont pas pu être chargées
// (API en panne, réseau coupé), avec un bouton pour réessayer.

// Reçoit l'erreur (une ApiError, dont le message est déjà lisible) et la
// fonction à appeler pour réessayer. Renvoie le message et le bouton.
export function LoadError({ error, onRetry }) {
  return (
    <div className="load-error">
      {/* role="alert" : le lecteur d'écran annonce le message dès qu'il paraît. */}
      <p className="form-alert" role="alert">{error.message}</p>
      <button type="button" className="button-secondary" onClick={onRetry}>
        Réessayer
      </button>
    </div>
  )
}
