// Rôle : la liste des codes pays (ISO 3166-1, deux lettres, en minuscules)
// qui ont un drapeau en pixels dans web/public/flags/ (ELS-85, ADR-0020).
// PixelFlag (PixelArt.jsx) la lit pour savoir, sans requête réseau, s'il
// montre un drapeau ou garde la petite antenne : jamais une image cassée.
//
// FICHIER PRODUIT : ne pas le modifier à la main. Il est écrit par
// web/scripts/build-pixel-flags.js.
export const FLAG_CODES = Object.freeze(["ad","ae","af","ag","ai","al","am","ao","aq","ar","as","at","au","aw","ax","az","ba","bb","bd","be","bf","bg","bh","bi","bj","bl","bm","bn","bo","bq","br","bs","bt","bv","bw","by","bz","ca","cc","cd","cf","cg","ch","ci","ck","cl","cm","cn","co","cr","cu","cv","cw","cx","cy","cz","de","dj","dk","dm","do","dz","ec","ee","eg","eh","er","es","et","fi","fj","fk","fm","fo","fr","ga","gb","gd","ge","gf","gg","gh","gi","gl","gm","gn","gp","gq","gr","gs","gt","gu","gw","gy","hk","hm","hn","hr","ht","hu","id","ie","il","im","in","io","iq","ir","is","it","je","jm","jo","jp","ke","kg","kh","ki","km","kn","kp","kr","kw","ky","kz","la","lb","lc","li","lk","lr","ls","lt","lu","lv","ly","ma","mc","md","me","mf","mg","mh","mk","ml","mm","mn","mo","mp","mq","mr","ms","mt","mu","mv","mw","mx","my","mz","na","nc","ne","nf","ng","ni","nl","no","np","nr","nu","nz","om","pa","pe","pf","pg","ph","pk","pl","pm","pn","pr","ps","pt","pw","py","qa","re","ro","rs","ru","rw","sa","sb","sc","sd","se","sg","sh","si","sj","sk","sl","sm","sn","so","sr","ss","st","sv","sx","sy","sz","tc","td","tf","tg","th","tj","tk","tl","tm","tn","to","tr","tt","tv","tw","tz","ua","ug","um","us","uy","uz","va","vc","ve","vg","vi","vn","vu","wf","ws","ye","yt","za","zm","zw"])

// Les drapeaux dessinés à la main (ADR-0015), les autres étant tirés de
// flag-icons : la planche des drapeaux les marque (e2e/tests/planche-drapeaux.test.js).
export const HANDMADE_FLAG_CODES = Object.freeze(["co","gh","ng","pt","sn","tr"])
