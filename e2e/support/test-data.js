// Rôle : le jeu de données des tests de bout en bout (ELS-28, ADR-0013).
// Lu par deux côtés :
// - servers/start-api.js l'écrit dans le schéma jetable au démarrage de
//   l'API, à la place d'une importation depuis Radio Browser (aucun appel
//   à l'annuaire pendant les tests) ;
// - les tests y lisent les noms et les titres qu'ils doivent voir à l'écran.
// Module de données pur : ni base, ni réseau.
//
// Les adresses de flux sont en « .invalid », un domaine réservé qui
// n'existe nulle part (RFC 2606) : même par erreur, aucun test ne peut
// joindre une vraie radio.

// Un texte piégé : du HTML et du script, comme un pirate pourrait en glisser
// dans le nom d'une station de l'annuaire ou dans les métadonnées d'un flux.
// Chaque morceau appelle alert() : s'il était exécuté, une boîte de
// dialogue s'ouvrirait et le test de sécurité échouerait.
export const XSS = {
  stationName: '<img src=x onerror=alert("station")>',
  placeName: '<img src=x onerror=alert("lieu")>Accra',
  countryName: '<script>alert("pays")</script>Ghana',
  streamTitle: '<img src=x onerror=alert("titre")> - <script>alert("morceau")</script>',
  // Le même titre après la classification de l'API (tiret moyen).
  keptTitle: '<img src=x onerror=alert("titre")> – <script>alert("morceau")</script>',
};

// Les lieux, avec leurs stations. Pour chaque station :
// - streamTitle : le texte « StreamTitle » que son flux simulé annonce
//   (métadonnées ICY). L'API le lit avec un faux client ICY (voir
//   servers/start-api.js), puis le classe avec sa vraie règle
//   (title-classifier.js) : « - » devient « – ». null : la radio ne
//   transmet aucun titre lisible ;
// - themes : les slugs de la liste fermée (config/themes.js de l'API)
//   auxquels la station est rattachée ;
// - givesTitles (facultatif) : le résultat du test des titres (ELS-89),
//   true ou false ; absent, la station n'est « pas encore testée » (null).
//   Seule une station « oui » voit son titre demandé dès l'ouverture d'un
//   écran (ELS-90, titres-des-l-ouverture.test.js).
// latitude et longitude : la position du lieu (ELS-80), qui place son
// antenne sur la carte de la version ordinateur ; absentes, pas d'antenne
// (c'est le cas du lieu piégé, qui reste dans le menu « Lieu »).
export const PLACES = [
  {
    name: 'Lagos',
    countryCode: 'NG',
    countryName: 'Nigeria',
    timezone: 'Africa/Lagos',
    latitude: 6.45,
    longitude: 3.39,
    stations: [
      {
        name: 'Lagos Groove',
        streamUrl: 'https://flux.e2e.invalid/lagos-groove',
        streamTitle: 'Burna Boy - Last Last',
        themes: ['afrobeats'],
      },
      {
        name: 'Eko Highlife',
        streamUrl: 'https://flux.e2e.invalid/eko-highlife',
        streamTitle: null,
        themes: ['highlife'],
      },
      {
        name: 'Lagos Jazz Club',
        streamUrl: 'https://flux.e2e.invalid/lagos-jazz-club',
        streamTitle: 'Fela Kuti - Water No Get Enemy',
        themes: ['jazz'],
      },
    ],
  },
  {
    name: 'Lisbonne',
    countryCode: 'PT',
    countryName: 'Portugal',
    timezone: 'Europe/Lisbon',
    latitude: 38.73,
    longitude: -9.15,
    stations: [
      {
        name: 'Fado Alfama',
        streamUrl: 'https://flux.e2e.invalid/fado-alfama',
        streamTitle: 'Amália Rodrigues - Barco Negro',
        themes: ['fado'],
        // Son flux a un titre, mais le test l'a classée « non » : l'écran ne
        // le demande jamais à l'ouverture (ELS-90).
        givesTitles: false,
      },
      {
        name: 'Lisboa Jazz',
        streamUrl: 'https://flux.e2e.invalid/lisboa-jazz',
        streamTitle: 'Miles Davis - So What',
        themes: ['jazz'],
        givesTitles: true,
      },
    ],
  },
  {
    name: XSS.placeName,
    countryCode: 'GH',
    countryName: XSS.countryName,
    timezone: 'Africa/Accra',
    stations: [
      {
        name: XSS.stationName,
        streamUrl: 'https://flux.e2e.invalid/piege',
        streamTitle: XSS.streamTitle,
        themes: [],
      },
    ],
  },
];

// Le mot de passe de tous les membres créés par les tests : faux, public,
// et valable seulement dans le schéma jetable, effacé à la fin.
export const TEST_PASSWORD = 'mot de passe de test e2e';

// Fabrique un e-mail neuf à chaque appel : les tests créent leurs propres
// membres et ne se gênent pas entre eux. Reçoit un préfixe lisible
// (« julien ») ; renvoie par exemple « julien-lq3k9z-4821@exemple.fr ».
export function uniqueEmail(prefix) {
  const suffix = `${Date.now().toString(36)}-${Math.floor(Math.random() * 10_000)}`;
  return `${prefix}-${suffix}@exemple.fr`;
}
