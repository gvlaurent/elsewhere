// Rôle : crochet React des titres en cours montrés dès l'ouverture d'un écran
// (ELS-90, ADR-0023), le moment « waouh » d'Aminata : elle ouvre Dakar et
// voit ce qui passe avant de toucher une station. Partagé par le tableau du
// direct d'un lieu et la page d'un thème (téléphone), et par le menu
// « Radio » de la page Lieux (ordinateur).
//
// L'écran s'affiche tout de suite avec ce que l'API a en base. Puis, une
// seule fois à l'ouverture (et à chaque nouvelle liste : autre lieu, autre
// thème), ce crochet demande le titre en cours de chaque station qui donne
// ses titres (givesTitles === true, test d'ELS-89) et n'a pas de titre
// frais, par la route du lecteur : GET /api/stations/:id/now-playing. Il ne
// relit rien ensuite : seul le lecteur relit le titre toutes les 30 s.
//
// Jamais de faux titre : un titre n'est ajouté que si l'API en renvoie un
// (classé et frais, règles du serveur, ADR-0010). Une réponse sans titre,
// une erreur ou un refus (429) n'affichent rien : la station garde son
// « Titre non transmis par la radio ». L'ordre des stations ne bouge jamais.
import { useEffect, useMemo, useState } from 'react'
import { getNowPlaying } from '../api/stations-api.js'

// Demandes en même temps au plus, depuis ce navigateur : un lieu riche ne
// lance pas trente demandes d'un coup, et chaque titre arrive dès qu'il est
// lu, sans attendre les autres.
export const MAX_PARALLEL_TITLE_REQUESTS = 4

// Titres demandés au plus par passe, les premiers dans l'ordre de l'écran.
// Lien avec l'API : elle permet 300 demandes du titre en cours par minute
// et par adresse IP (NOW_PLAYING_MAX_PER_MINUTE, dans
// api/src/middlewares/now-playing-rate-limit.js). Une demande coupée en
// quittant l'écran a déjà été comptée par le serveur : avec 60 par écran,
// on peut changer quatre fois de lieu en une minute et le lecteur garde de
// quoi relire son titre toutes les 30 secondes.
export const MAX_TITLES_PER_PASS = 60

// Reçoit la liste des stations affichées, telle que l'API la renvoie
// ({ id, givesTitles, title, … }), ou null pendant le chargement. Elle doit
// garder la même identité tant qu'elle ne change pas (c'est le cas de la
// donnée de useApiData) : une nouvelle liste relance une passe.
// Renvoie la même liste, dans le même ordre, où chaque station dont le
// titre vient d'être lu est remplacée par une copie qui porte ce titre ;
// null si la liste est null.
export function useLiveTitles(stations) {
  // Les titres lus, rangés avec la liste qu'ils concernent : on ne les
  // montre que pour cette liste-là (comme useNowPlaying le fait pour la
  // station).
  const [live, setLive] = useState({ stations: null, titles: new Map() })

  useEffect(() => {
    if (!stations) return undefined
    const queue = stations
      .filter((station) => station.givesTitles === true && !station.title)
      .slice(0, MAX_TITLES_PER_PASS)
    if (queue.length === 0) return undefined

    // Asynchrone : quand l'écran est quitté ou que la liste change, abort()
    // coupe les demandes en cours, et aucune autre ne part.
    const controller = new AbortController()
    const { signal } = controller

    // Une « file » : chaque travailleur prend la station suivante dès que
    // sa demande précédente est finie, jusqu'à ce qu'il n'en reste plus.
    async function worker() {
      while (queue.length > 0 && !signal.aborted) {
        const station = queue.shift()
        try {
          const { title } = await getNowPlaying(station.id, { signal })
          // Asynchrone : la réponse peut arriver après le départ de l'écran.
          if (title && !signal.aborted) {
            setLive((current) => {
              // Le premier titre de cette liste repart d'une mémoire vide :
              // un titre d'une autre liste n'est jamais gardé.
              const titles = current.stations === stations ? new Map(current.titles) : new Map()
              titles.set(station.id, title)
              return { stations, titles }
            })
          }
        } catch {
          // Erreur, 429 ou demande coupée : rien à afficher (ADR-0023).
        }
      }
    }
    // Le nombre de travailleurs est fixé avant de les lancer : chacun prend
    // aussitôt une station dans la file, qui raccourcit pendant la boucle.
    const workerCount = Math.min(MAX_PARALLEL_TITLE_REQUESTS, queue.length)
    for (let n = 0; n < workerCount; n += 1) worker()

    return () => controller.abort()
  }, [stations])

  return useMemo(() => {
    if (!stations) return null
    if (live.stations !== stations) return stations
    return stations.map((station) =>
      live.titles.has(station.id) ? { ...station, title: live.titles.get(station.id) } : station,
    )
  }, [stations, live])
}
