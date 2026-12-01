# Maquettes de référence — refonte Atlas (ordinateur et téléphone)

Maquettes statiques en HTML, exportées du canevas de design (rangée « B — Atlas »).
Elles servent de référence visuelle pour les tickets Linear ELS-95 à ELS-115.

## Ordinateur (1440 × 900)

| Fichier | Vue | Ticket principal |
|---|---|---|
| ecran-principal.html | Carte + colonne, vue Écoute et tampons | ELS-97, ELS-98, ELS-99, ELS-100, ELS-103 |
| accueil.html | Écran d'entrée : passeport fermé | ELS-101 |
| moments.html | Mes moments | ELS-104 |
| compte.html | Compte | ELS-105 |
| connexion.html | Connexion | ELS-106 |

## Téléphone (390 × 844)

| Fichier | Vue | Ticket principal |
|---|---|---|
| telephone-accueil.html | Entrée : passeport fermé dans le tiroir | ELS-114 |
| telephone-carte.html | Carte zoomée, tiroir replié (mini-lecteur) | ELS-110, ELS-111, ELS-112 |
| telephone-liste.html | Bascule « Liste » : la liste des lieux | ELS-111 |
| telephone-ecoute.html | Tiroir à mi-hauteur : vue Écoute et tampons | ELS-110, ELS-100 |
| telephone-moments.html | Tiroir plein écran : Mes moments | ELS-113, ELS-104 |
| telephone-compte.html | Tiroir plein écran : Compte | ELS-113, ELS-105 |
| telephone-connexion.html | Tiroir plein écran : Connexion (e-mail et mot de passe) | ELS-113, ELS-106 |

Les drapeaux de la liste téléphone sont figurés par des codes pays : garder les vrais drapeaux en pixels (ELS-85).

## À savoir

Ce ne sont pas des composants à copier : les styles sont en ligne et les données sont fictives.
Reprendre les couleurs et les polices depuis les jetons (ELS-96), et les données depuis l'API.

`atlas-map.svg` est la carte en pointillé générée pour la maquette (projection équirectangulaire,
longitude −180 → 180, latitude 80 → −58). Elle peut servir de fond provisoire.

**Attention, connexion :** la maquette ordinateur (connexion.html) montre une connexion par lien e-mail. Ce n'est pas ce qu'on construit maintenant :
ELS-106 garde l'e-mail et le mot de passe actuels, avec deux onglets « Se connecter » / « Créer mon passeport ».
La maquette téléphone montre déjà la bonne version. Le lien par e-mail est le ticket ELS-108, en attente. En cas d'écart, le ticket l'emporte sur la maquette.
