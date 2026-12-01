// Rôle : les valeurs de l'en-tête Cache-Control posées par l'API, écrites
// une seule fois (ELS-119, ADR-0029). Lues par les contrôleurs des lieux et
// des thèmes.

// Ce que le navigateur peut garder des listes publiques (lieux et thèmes) :
// une minute, partagée par tous (public), car la réponse ne dépend ni du
// compte ni d'un cookie. Le thème est dans l'adresse (?theme=), et le
// navigateur range chaque adresse à part : la liste d'un thème ne remplace
// jamais celle d'un autre. Posé seulement sur une réponse réussie : une
// erreur n'est jamais gardée.
export const PUBLIC_LIST_CACHE_CONTROL = 'public, max-age=60';
