// Rôle : couche « contrôleurs » de la documentation de l'API (C12,
// ELS-29). Répond avec le document OpenAPI brut, en JSON. Pas de service :
// il n'y a aucune règle métier, seulement un fichier à renvoyer.

// Fabrique le contrôleur de GET /api/openapi.json. Reçoit le document déjà
// lu (une fois, par createDocsRoutes) ; renvoie la fonction Express qui
// l'envoie en JSON, avec le code 200.
export function createGetOpenApiDocument(document) {
  return function getOpenApiDocument(req, res) {
    res.json(document);
  };
}
