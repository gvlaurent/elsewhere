// Rôle : vérifie la classification des titres (title-classifier.js) sur les
// textes réellement reçus pendant les tests d'ELS-5 (docs/els-5-metadonnees-icy.md).
// Chaque faux titre relevé dans ce document est un cas de test : la règle
// « jamais de faux titre » doit les refuser. Un titre manqué vaut mieux
// qu'un faux titre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyTitle } from './title-classifier.js';

test('tableau « Conséquences pour ELS-22 » : chaque cas a le résultat attendu', () => {
  const cases = [
    // [texte reçu, nom de la station, résultat attendu]
    ['23087 - 20956', 'Nostalgie Michael Jackson', null],
    ['SPRINGBOK (511) - MONDAY - WEDNESDAY', 'Springbok Radio Revisited', null],
    ['Radio Plus - Écouté ou pou tendé', 'MRC:-Radio plus', null],
    ['GOSPEL - SHOW Bloco3', 'Rádio Profecia Expresso', null],
    ['onetv_ng - (Nwa Eze Efunamba) &#8211; God Bless You Papa', '1Radio Ikwerre', null],
    ['Now On Air:Hozier - Too Sweet', 'Love FM 107.3 Dakar', 'Hozier – Too Sweet'],
    // Le nom de la station seul ne suffit pas à refuser. L'artiste est
    // gardé tel que le flux l'écrit (« ACDC ») : on ne le corrige pas en
    // « AC/DC », ce serait inventer.
    ['ACDC - Send for the Man', 'ACDC', 'ACDC – Send for the Man'],
    // Cas « à trancher » d'ELS-5, tranché prudemment (ADR-0010) : un tiret
    // collé aux mots ne sépare pas sûrement l'artiste du titre.
    ['Dance On The Groove (and Do The Funk)-Love International', 'Radio Studio Nord 80 Energia', null],
  ];
  for (const [text, stationName, expected] of cases) {
    assert.equal(classifyTitle(text, stationName), expected, text);
  }
});

test('les vrais titres relevés par ELS-5 sont gardés, au format « Artiste – Titre »', () => {
  const cases = [
    ['The Jam - Tales From the Riverbank', 'The Jam – Tales From the Riverbank'],
    ['Walter Beasley - Coolness', 'Walter Beasley – Coolness'],
    ['Coi Leray - Players', 'Coi Leray – Players'],
    ['Chant Ancien Du Rif - Inach Nigh Lkhir', 'Chant Ancien Du Rif – Inach Nigh Lkhir'],
    ['A2O SOUL - SUPERSTAR', 'A2O SOUL – SUPERSTAR'],
    ['Ray Pillow - Circle of Friends', 'Ray Pillow – Circle of Friends'],
    ['BRYAN FERRY - SLAVE TO LOVE', 'BRYAN FERRY – SLAVE TO LOVE'],
    ['J.R. Monterose - Wee-Jay', 'J.R. Monterose – Wee-Jay'],
    ['Rapson, Nathan Thomas - Heat', 'Rapson, Nathan Thomas – Heat'],
    ['Xavier Gordon - Adorn', 'Xavier Gordon – Adorn'],
    ['Fleetwood Mac - Tusk', 'Fleetwood Mac – Tusk'],
    ['Europe - Final Countdown', 'Europe – Final Countdown'],
    ['The Pipis - Mando Bounce', 'The Pipis – Mando Bounce'],
    ["Sandee Hawk - Ain't Too Late to Start Again", "Sandee Hawk – Ain't Too Late to Start Again"],
    ["Yazoo - Don't go", "Yazoo – Don't go"],
    ['OV7 - Mirame A Los Ojos', 'OV7 – Mirame A Los Ojos'],
    ['Stack - ENDLESS FANTASY [リマスタリング]', 'Stack – ENDLESS FANTASY [リマスタリング]'],
    ['周传雄 - 青花', '周传雄 – 青花'],
    // Tiret en trop au début (NEU RADIO) : retiré.
    ['- Sonny & The Sunsets - Pretend You Love Me', 'Sonny & The Sunsets – Pretend You Love Me'],
  ];
  for (const [text, expected] of cases) {
    assert.equal(classifyTitle(text, 'Une station'), expected, text);
  }
});

test('les textes libres et faux titres relevés par ELS-5 sont refusés', () => {
  const refused = [
    ['', 'RMC Info Talk Sport'],
    ['-', 'Une station'],
    ['   ', 'Une station'],
    ['radio chivilcoy', 'LT32 Radio Chivilcoy'],
    ['KE GUAY VIDEO 2019', 'Color Estéreo 103.7 FM'],
    ['MIX_KOMPA_ZOUK_3___2020 (128k).m4a', 'Zig FM 100.3 Kolda'],
    ['geister transmission null distanz', 'Music Radio Techno'],
    ['2 Samuel Kapitel 1', 'RadioMV Deutsch Altes Testament'],
    ['The Mission with Daniel James and Uncle Charles Pakana', 'Triple R 102.7FM'],
    ['Arabic Deep House 2026 … Oud & Violin Instrumental', 'Radio Khushbu'],
    ['pal bhar ke liye koi humein 4k song johny mera naam(1970)', 'Radio Garhwani'],
    // Nom de playlist (premier test d'ELS-5, ligne 16).
    ['Superhit Old Classic Songs of Lata Mangeshkar - Jukebox 4', 'Bollywood Gaane Purane'],
    // « Titre / Artiste » (SWR3) : on ne sait pas quelle partie est
    // l'artiste, et « / » se trouve aussi dans les noms (AC/DC).
    ['Tonight / Reamonn', 'SWR3'],
  ];
  for (const [text, stationName] of refused) {
    assert.equal(classifyTitle(text, stationName), null, text);
  }
});

test('les entités HTML sont décodées avant la classification', () => {
  assert.equal(classifyTitle('Simon &amp; Garfunkel - The Boxer', 'X'), 'Simon & Garfunkel – The Boxer');
  assert.equal(classifyTitle('Angélique Kidjo &#8211; Agolo', 'X'), 'Angélique Kidjo – Agolo');
  assert.equal(classifyTitle('Angélique Kidjo &#x2013; Agolo', 'X'), 'Angélique Kidjo – Agolo');
  assert.equal(classifyTitle('Sade - Smooth Operator &quot;Live&quot;', 'X'), 'Sade – Smooth Operator "Live"');
});

test('le tiret long et le tiret moyen séparent aussi, entourés d\'espaces', () => {
  assert.equal(classifyTitle('Fela Kuti – Zombie', 'X'), 'Fela Kuti – Zombie');
  assert.equal(classifyTitle('Fela Kuti — Zombie', 'X'), 'Fela Kuti – Zombie');
  assert.equal(classifyTitle('  Fela   Kuti  -  Zombie  ', 'X'), 'Fela Kuti – Zombie');
});

test('les valeurs de remplissage, adresses et mots d\'antenne sont refusés', () => {
  const refused = [
    'Unknown - Unknown',
    'Artist - Title',
    'Inconnu - Sans titre',
    'Kiss FM - The Best Music',
    'Morning Show - Live',
    'Jingle - Station ID',
    'Publicité - Retour à 18 h',
    'www.radio.example - Écoutez-nous',
    'https://radio.example - Écoutez-nous',
    'Podcast - Épisode 12',
    'DJ_Set - Track 01',
    '@radiox - Now',
  ];
  for (const text of refused) {
    assert.equal(classifyTitle(text, 'Une station'), null, text);
  }
});

test('le nom de la station seul, ou suivi d\'un slogan d\'antenne, est refusé', () => {
  assert.equal(classifyTitle('Radio Teranga', 'Radio Teranga'), null);
  assert.equal(classifyTitle('Teranga - La radio du Sénégal', 'Teranga'), null);
});

test('un texte trop long, un caractère de contrôle ou une valeur qui n\'est pas un texte sont refusés', () => {
  assert.equal(classifyTitle(`${'A'.repeat(150)} - ${'B'.repeat(150)}`, 'X'), null);
  assert.equal(classifyTitle('Fela Kuti - Zom\u0000bie', 'X'), null);
  assert.equal(classifyTitle(null, 'X'), null);
  assert.equal(classifyTitle(undefined, 'X'), null);
  assert.equal(classifyTitle(42, 'X'), null);
});

test('un préfixe d\'annonce suivi de deux-points est retiré, pas un deux-points dans le titre', () => {
  assert.equal(classifyTitle('Now Playing: Burna Boy - Last Last', 'X'), 'Burna Boy – Last Last');
  assert.equal(classifyTitle('On Air : Burna Boy - Last Last', 'X'), 'Burna Boy – Last Last');
  assert.equal(classifyTitle('Burna Boy - Ye: Remix', 'X'), 'Burna Boy – Ye: Remix');
});

test('limite connue : un faux titre de forme parfaite est accepté, faute d\'indice dans le texte', () => {
  // Faux titre relevé par ELS-5 (tirage 1, ligne 3) : un épisode de
  // feuilleton sur une radio de parole (« ROKit Radio : Adventure
  // Stories »). Le texte a exactement la forme d'un morceau : deux parties
  // avec des lettres, aucun mot d'antenne. La règle l'accepte donc. Le
  // filtre en amont prévu est le filtre musique (Elsewhere ne propose que
  // des radios musicales) : il écarterait cette radio de parole par ses
  // étiquettes. Attention : aujourd'hui il n'existe que dans le script
  // d'enquête d'ELS-5 (isMusicStation), pas encore dans l'importation.
  // Ce test fixe le comportement réel, pour qu'un changement de la règle
  // sur ce cas soit visible (ADR-0010).
  assert.equal(
    classifyTitle('Wild Bill Hickok - Ghost Town Gold', 'ROKit Radio : Adventure Stories'),
    'Wild Bill Hickok – Ghost Town Gold',
  );
});
