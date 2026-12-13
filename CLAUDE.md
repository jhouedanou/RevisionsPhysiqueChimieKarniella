# Révisions Karniella — règles pour ajouter une leçon

Site statique (HTML + JS vanilla), classe de 5e, Côte d'Ivoire. Le README
détaille l'architecture ; ce fichier garde les règles que Karniella a
demandées et qu'il faut appliquer à chaque nouvelle leçon.

**Règle n° 1 : garder simple.** Chaque leçon, chaque ajout, chaque
correction reste court et facile à lire pour une élève de 5e. Avant de
publier, se demander : « Est-ce que je peux le dire plus court ? » Le détail
est dans la section « Écrire simple » ci-dessous.

## Toute leçon

- **Une leçon se lit carte par carte** (demandé le 25/11, pour de meilleures
  notes) : plus de longue page. `js/cartes-lecon.js` (à charger en dernier,
  juste avant `js/chat-assistant.js`) découpe chaque onglet en cartes : une
  carte par titre (`<h3>`, `<h4>`) pour les notions, une carte à part pour
  chaque schéma, une par exemple, une par exercice. Avant « Carte suivante »,
  Karniella agit : elle lit (minuteur), touche le schéma, répond à l'exemple,
  vérifie l'exercice. **La carte suivante ne s'ouvre qu'après une réponse
  juste** (demandé le 13/12) : une erreur ne suffit pas pour avancer. Pareil
  pour « Sans regarder ! » (après 2 erreurs, les mots en vert 5 s, puis elle
  les remet) et pour le quiz : après une erreur, elle retrouve la bonne
  réponse sans regarder (QCM touché, réponse écrite réécrite). À la fin d'une partie, une question de passage tirée du
  quiz. La partie suivante et le quiz ne s'ouvrent qu'après. **Après une
  actualisation, elle reprend où elle était** (demandé le 13/12) : le même
  onglet (`karniella-onglet:<page>`) et la même carte (`ici` dans
  `karniella-cartes:<slug>`), jamais après sa première carte pas réussie. Pour que le
  découpage soit bon : **un titre par notion, des textes courts sous chaque
  titre, et chaque schéma dans sa propre `<figure>` ou son propre
  `<div class="schema-interactif">`, jamais dans un encadré de texte.**
  `?libre=1` dans l'adresse ouvre tout (pour un adulte) ; `data-cartes="non"`
  sur une `<section>` la laisse en une page. Les `<h3>` d'un onglet sont aussi
  ses **sous-chapitres** dans le parcours, à gauche (demandé le 29/11) :
  des titres courts, et jamais un `<h3>` de notion dans un encadré.
- **Une notion défile mot par mot, avec une voix** (demandé le 13/12) :
  `js/defilement-mots.js` (à charger juste avant `js/cartes-lecon.js`)
  montre les mots un par un et les fait lire par la voix du navigateur
  (gratuite, hors-ligne). Barre en haut de la carte : Pause / Reprendre,
  Voix / Sans voix (mémorisé), « Tout le texte ». La suite attend la fin du
  texte et le minuteur, puis « Sans regarder ! ». Une notion déjà lue
  défile aussi à son arrivée, et « Carte suivante » attend que tous les mots
  soient affichés (demandé le 13/12). Bouton 🐢 Lent / 🚶 Normal /
  🐇 Rapide pour le rythme (mémorisé). Les leçons
  tapées (`5e/lecon.html`) défilent aussi. Rien à écrire de plus ;
  les phrases en anglais se marquent `lang="en"`.

- Modèle de page : une leçon existante de la même matière dans `5e/`
  (même `<head>`, `<body class="lecon-5e" data-matiere="…">`, onglets
  `data-onglet="tabN"`, dernier onglet = quiz en étapes
  `initSectionQuiz(id, questions.tabN, { etapes: true })`).
- Fidèle au cahier ou au manuel envoyé (photo, PDF, vocal). Ce qui est
  complété ou deviné va dans `<span class="deduit">`, sans encadré
  « ✏️ À vérifier dans ton cahier » (retirés partout le 13/12).
- Entrée dans `data/programme-5e.json` (`statut: "prete"`, `mission: true`,
  et `resume` : une phrase simple de 8 mots au plus, qui dit de quoi parle la
  leçon, comme « Comment naissent les champignons. »), questions dans `data/section-questions.json`, mission de 3 minutes dans
  `data/missions/<slug>.json` (format de `docs/prompt-missions.md`).
- Interro surprise dans `data/interros/<slug>.json` : questions de cours et
  vrai ou faux (format de `docs/prompt-interros.md`), `date` = jour de
  l'ajout. C'est ce qui fait apparaître l'interro surprise de la matière.
- **Un aide-mémoire sous le titre de chaque exercice** (demandé le 15/11) :
  l'icône i, puis un lien qui atterrit sur un **exemple résolu**, proche de
  l'exercice. Une phrase, sans donner la réponse de l'exercice.

      <p class="aide-memoire" data-hors-chat><span class="aide-i" aria-hidden="true">i</span><span><strong>Aide-mémoire :</strong> regarde <a href="#exemple-4">l'exemple 4</a>, dans <a href="#tab2">« 2. En dérivation »</a>. Regarde le schéma 6.</span></p>

- **Les exemples des exercices** : à la fin de l'onglet du cours visé, sous `<h3 class="exemples-titre">💡 Exemples pour les
  exercices</h3>`. Chaque exemple s'inspire d'une ou deux questions du quiz
  (question, réponse, explication), avec d'autres données que l'exercice :

      <div class="example-box exemple-exo" id="exemple-4">
        <h4>Exemple 4</h4>
        <p><strong>Question :</strong> …</p>
        <p><strong>Réponse :</strong> …<br>…</p>
      </div>

  Le lien `#exemple-4` ouvre l'onglet et montre l'exemple (`js/lecon-5e.js`).
- **Des exemples et des exercices actifs** (demandé le 15/11, pour toutes les
  leçons) : Karniella complète, elle ne lit pas seulement. `js/a-completer.js`
  (à charger après `js/section-quiz.js`) le fait tout seul, à condition
  d'écrire le balisage habituel :
  - un **exemple** : la réponse est cachée ; elle la tape si elle est courte
    (3 mots au plus), sinon elle la choisit parmi les réponses du quiz. Deux
    essais, puis la réponse et l'explication s'affichent, puis elle
    réessaie sans la voir ;
  - un **exercice à trous** : chaque `<span class="trou">…</span>` devient une
    case à remplir, avec un bouton « Vérifier ». La réponse est lue dans
    « Voir la correction » : même nombre de lignes que l'énoncé, et sur chaque
    ligne la réponse en `<strong>` (une par trou, dans l'ordre), ou seule sur
    la ligne, ou séparées par « · ». Exemple : les pluriels,
    `un chien → des <span class="trou">…</span>` et
    `des <strong>chiens</strong> : on ajoute un s.`
  - un **exercice sans trous** (demandé le 29/11) : si « Voir la correction »
    a autant de lignes que l'énoncé, une case s'ajoute sous chaque ligne. Sa
    réponse est juste si les **mots clés** de la correction y sont : mettre
    ces mots en `<strong>` dans la correction (sinon le script devine). En
    français et en anglais, une réponse d'un seul mot doit être bien écrite.
  - un **exercice de rédaction** (demandé le 29/11) : jamais un exemple à lire
    seulement. Écrire les étapes dans `<ol class="redaction">`, une par `<li>` :
    une zone de texte s'ajoute sous chaque étape. Une étape est faite avec
    6 mots (`data-mots="10"` pour en demander plus). À la fin, son texte
    s'affiche en entier, à recopier dans le cahier.
  - **La correction s'ouvre après l'essai** (demandé le 29/11) : dans un
    exercice actif, « Voir la correction » ou « Voir un exemple » reste caché.
    Il se montre quand tout est juste, ou au 2e essai avec toutes les cases
    remplies. En rédaction : quand toutes les étapes sont écrites.
  - un **exercice « dessine » ou « construis »** (demandé le 29/11) : elle
    dessine dans son cahier, puis répond dans la page. Sous la consigne :
    « Quand ton dessin est fait, réponds. » et 2 ou 3 questions courtes sur le
    dessin (trous). Dans la correction : la liste des réponses, puis le schéma,
    hors des `<li>`.
  - **Aucun exercice à lire seulement** (demandé le 29/11) : chaque
    `<div class="exercice">` a des cases. La page charge `js/a-completer.js`.
  Préférer des exercices à trous avec des réponses d'un à trois mots : ce sont
  ceux qui deviennent actifs.
- **Le quiz** (demandé le 15/11, `js/section-quiz.js`) : pendant le quiz, la
  leçon est fermée (les autres onglets ne s'ouvrent plus), le chat et la
  recherche aussi ; « Quitter le quiz » les rouvre et garde l'avancement. À la première erreur sur un QCM,
  Karniella a une **deuxième chance** : sa réponse est barrée, une autre
  mauvaise réponse est retirée (4 choix ou plus), et un indice nomme la partie
  de la leçon. La question compte quand même comme une erreur. L'indice nomme
  le **sous-chapitre** où est la réponse (demandé le 29/11) : `js/cartes-lecon.js`
  cherche les mots clés de la bonne réponse dans la leçon. Un titre qui
  donnerait la réponse n'est pas nommé : l'indice dit alors la partie. Un
  titre d'activité (« 🕹️ … ») n'est jamais nommé. On peut
  aussi l'écrire dans la question : `"indice": "Pense à la partie « 2. En dérivation »."`.
  Jamais la réponse dans l'indice. Les exercices font pareil : « Relis aussi
  « … » » s'ajoute à leur aide-mémoire. Après chaque réponse, juste ou fausse, « Question
  suivante » reste désactivé : la correction est mise en avant, un minuteur de
  10 secondes tourne, puis le bouton « J'ai compris » débloque la suite. Après
  une **erreur** à un QCM, « J'ai compris » ne suffit pas (demandé le 25/11) :
  la correction se cache et Karniella doit retrouver la bonne réponse parmi
  les réponses mélangées ; si elle se trompe, elle relit, puis recommence.
- **Aide-mémoire après 8 secondes** (demandé le 15/11) : si Karniella met plus
  de 8 secondes à répondre, un aide-mémoire apparaît sous la question avec la
  notion, pour la pousser à réfléchir. Pareil dans les missions (l'étape de la
  mission) et les interros (la leçon). La notion d'une question de leçon est
  le champ `"notion"` : après avoir écrit les questions, lancer
  `python3 scripts/poser-notions.py` (il trouve l'onglet ; `"notionFixe": true`
  garde une notion écrite à la main).
- **Fin du quiz** (demandé le 15/11) : les points qu'elle n'a pas trouvés sont
  redonnés (question, bonne réponse, explication, notion à revoir), et elle
  refait tout de suite ces questions. La leçon reste fermée jusque-là. Ensuite,
  « À revoir » devient un lien vers le sous-chapitre (demandé le 29/11).
- **Illustrer chaque notion, et la faire agir** (demandé le 09/12 : « elle
  oublie le texte aussitôt qu'elle l'a lu ») :
  - chaque notion a une **image qui porte l'idée** (schéma légendé, carte,
    frise, tableau), jamais une image pour décorer ;
  - chaque partie a au moins une **activité** de `js/activites.js` (à
    charger juste avant `js/cartes-lecon.js`), sous un `<h3>` court
    (« 🕹️ Range les causes ») : `legende` (un dessin, des numéros : elle
    touche le numéro de chaque nom), `etapes` (un processus ou un cycle à
    remettre dans l'ordre), `tri` (des étiquettes à ranger dans 2 à 4
    boîtes). Le balisage est en tête de `js/activites.js`. Chaque nom,
    étape ou étiquette peut avoir un `data-pourquoi` d'une phrase ;
  - un schéma du cours qui porte des noms devient une activité `legende`
    (les noms écrits dans le dessin prennent `data-n`) ;
  - **« Sans regarder ! »** est automatique (`js/cartes-lecon.js`) : après
    la lecture d'une notion, le texte se cache et revient avec 1 à 3 **mots
    en gras** à retrouver parmi des étiquettes. Donc : mettre les mots clés
    en gras (ceux de la définition d'abord), jamais un mot vague.
    `data-rappel="non"` sur un bloc l'en retire ;
  - pas d'animation pour décorer : seulement ce qui bouge vraiment ou ce
    qu'elle manipule ;
  - lisible sur téléphone (390 px) et sur sa **tablette 11 pouces en
    paysage** (environ 1194 × 834) : vérifier les deux.
- **Des questions de composition** (demandé le 08/12, après 3/20 en
  physique ; toutes les matières en ont) : chaque nouvelle leçon ajoute ses
  questions dans `data/compositions/<matière>.json`, réparties dans les
  sujets, selon les exercices de la matière (restitution, schéma ou
  construction, texte d'étude, documents, dictée, expression écrite,
  situation d'évaluation). Chaque question a `lecon`, `points` et un
  corrigé ; les mots clés d'une réponse rédigée sont précis (jamais un mot
  court qui se trouve dans d'autres mots). Chaque sujet reste sur 20. Format
  et structure par matière : `docs/prompt-compositions.md` ; puis
  `npm run verifier:compositions`. Les erreurs des quiz, des interros et des
  compositions vont toutes seules au carnet d'erreurs.
- **Une aventure pour chaque leçon** (demandé le 11/12 : « pris en compte à
  l'avenir ») : une nouvelle leçon a son histoire dans
  `data/aventures/<slug>.json` et ses trois balises, selon « Chaque leçon est
  une aventure ». Sans elle, `npm run build:all` échoue.
- Puis `npm run build:all` et incrémenter `CACHE_NAME` dans `sw.js`.
- Quand Karniella envoie son **cahier** pour une leçon déjà faite d'après le
  manuel : ajouter un premier onglet « Mon cahier » (`data-onglet="cahier"`)
  qui suit le plan du professeur, corriger seulement l'orthographe, et
  compléter ce qui manque dans `<span class="deduit">`. Garder le texte brut reçu
  dans `docs/sources/`. Ajouter à l'interro des questions sur le cahier et
  mettre sa `date` au jour de l'ajout.

## Chaque leçon est une aventure

Demandé le 10/12 (« le format actuel est trop rigide… comme un dessin
animé »), puis pour toutes les leçons (« c'est un bon mécanisme »). Les
compositions gardent leur format.
- Dans la page : `<body data-aventure="oui">`, `css/aventure.css`, et
  `js/aventure.js` chargé après `js/cartes-lecon.js`.
- L'histoire : `data/aventures/<slug>.json` (format en tête de
  `js/aventure.js`). Un chapitre par onglet, quiz compris.
- Un chapitre s'ouvre sur une scène dessinée : 2 à 5 répliques de 10 mots au
  plus, et un choix. La bonne réponse change la scène. Le choix porte sur une
  idée de l'onglet, sans donner une réponse du quiz.
- À la fin du chapitre, une bobine. Après le quiz, un film : 4 à 8 phrases
  qui résument la leçon.
- Décors : `garage`, `labo`, `jardin`, `classe`, `chantier`, `village`,
  `ecole`, `quartier`, `salle`. États : `fige`, `action`, `joie`, `salue`,
  `tourne`, `panique`. Un nouveau décor s'ajoute dans `FONDS`.
- L'histoire ne change pas le contenu : cartes, activités, exercices et quiz
  restent. Elle ne dit rien qui ne soit pas dans la leçon.
- `?classique=1` : la leçon sans aventure.
- Puis `npm run verifier:aventures` (il signale aussi une leçon sans
  histoire ; `npm run build:all` le lance), et jouer les scènes à 390 px et
  à 1194 × 834.
- La fin du quiz se guette sur son écran de fin (`.quiz-fin-score`) :
  `js/progression.js` arrive parfois après `js/aventure.js`.

## Un mot difficile 🔎

Demandé le 13/12, puis simplifié (« pas de clé IA, un truc simple et
basique »). `js/mot-difficile.js`, chargé par `js/chat-assistant.js` (rien à
ajouter dans les pages) :
- un **bandeau** en haut du contenu de chaque leçon (à droite des onglets) : elle tape un
  mot, « Chercher » ;
- elle **sélectionne** un mot de la leçon (appui long, double-clic) : un
  bouton « 🔎 C'est quoi ? » apparaît sous le mot ;
- **clic droit** sur un mot : Gemini s'ouvre avec la question écrite, qui
  nomme la leçon (la question est aussi copiée).
La fenêtre prend la place du chat : la notion de la leçon qui contient le
mot (`data/chat/<slug>.json`), le sens du Wiktionnaire (celui de la
matière d'abord, `DOMAINES_MATIERE`), l'extrait et l'image de Wikipédia
(demandé le 13/12 : Google est bloqué sur son Chrome), et trois boutons
(Google, Images, Gemini). Pas d'IA du site, pas de clé.
- Jamais pendant le quiz, ni dans un exercice, un exemple à compléter, une
  activité ou « Sans regarder ! » (liste `EXCLUS`). Les notions
  « Exemple … » ne sont jamais citées.
- Leçons sur le corps (`SANS_EXTERNE`) : ni image, ni Google, ni Gemini.
- Pour une nouvelle matière, son mot de recherche va dans `INDICE_MATIERE`.
- Des titres courts pour les notions (« Nœud », « En série ») : c'est eux que
  la fenêtre montre comme définition.

## Relance après 1 minute sans rien faire

Demandé le 29/11 : Karniella reste parfois sans rien faire devant l'écran.
`js/relance.js` (chargé par `js/coquille.js`, sur toutes les pages) : après
1 min, Aya demande « Tu es là ? » ; à 2 min l'écran s'assombrit ; à 3 min
« Je t'attends », puis le petit son revient chaque minute. **Jamais de pause** : le seul bouton la ramène à son
exercice (la case vide, la question du quiz, la carte en cours). Doux et
prévisible : pas de rouge, pas de clignotement, un petit son coupable. Chaque
relance part dans le suivi (type `relance`, `supabase/suivi.sql`). Pour
essayer : `KarniellaRelance.essayer(0)` (ou 1, 2) dans la console.

## Page d'accueil : une seule mission

Demandé le 09/12 (« trop chargée ») : l'accueil montre **une seule action
principale**. Dans l'ordre : le salut, **les 8 matières en tuiles** (en haut,
demandé le 09/12), puis la mission : Aya dit la prochaine étape du programme
du jour et pourquoi, un gros bouton « C'est parti ! » y mène (`js/accueil.js`,
`rendreGalop`). À côté : le programme, puis une ligne (série, jauge,
récompenses), et demain. Les tuiles restent basses : « C'est parti ! » doit
se voir sans défiler, sur téléphone et sur tablette. Toutes les leçons sont
dans la vue `#sommaire` (onglet « Leçons »), les badges dans `#mes-badges`. L'interro surprise est une étape
du programme. Un nouveau bloc sur l'accueil devient une étape du programme ou
va dans une de ces vues : jamais un bloc de plus en haut.

## Les listes se feuillettent comme un cahier

Demandé le 09/12 (« la liste des leçons est trop longue… flip book ») :
`js/cahier.js` (avec `css/cahier.css`) range une longue liste en pages. Sur
téléphone, une page à la fois ; sur tablette, le cahier ouvert (2 pages).
Karniella tourne la page du doigt, avec les flèches ou avec les onglets.
- La liste des leçons (`#sommaire`, `js/accueil.js`) : une matière par page,
  6 leçons au plus (au-delà, la matière prend deux pages). Pendant une
  recherche, les pages s'affichent l'une sous l'autre.
- Les pages des matières (`5e/<matiere>.html`, `js/chemin.js`) : 4 leçons par
  page ; le cahier s'ouvre sur la prochaine leçon à faire.
- La boutique (`boutique.html`, `js/boutique.js`) : un rayon par page, un
  onglet par rayon ; après un achat, elle reste sur la même page.
- Une nouvelle liste longue devient un cahier (`KarniellaCahier.monter`),
  jamais une page de plus de 2 écrans sur téléphone.

## Clair, plein écran, app installée

Demandé le 29/11.
- **Toujours clair par défaut** : `color-scheme: only light` (css/theme.css et
  la balise posée par js/theme.js) interdit au navigateur d'assombrir le site
  tout seul. La boutique n'a plus de thème foncé (retirés le 29/11).
- **Plein écran** : l'app installée s'ouvre en plein écran (`manifest.json`,
  `display: fullscreen`). Dans le navigateur, `js/plein-ecran.js` (chargé par
  js/coquille.js) le redemande au premier toucher de chaque page. Rien sur
  iPhone (Safari ne le permet pas), ni sur suivi, sauvegarde, saisie, `?libre=1`.
- **App** : sur l'accueil, une carte « Installe l'app Karniella »
  (`js/pwa-install.js`) tant qu'elle n'est pas installée.

## Leçons tapées sur `saisie.html`

Karniella tape l'essentiel d'une leçon (matière, titre, texte) sur
`saisie.html` : elle s'affiche aussitôt sur `5e/lecon.html?id=<n>`, sans quiz
ni mission. Chaque soir, une tâche planifiée en fait une leçon complète. Les
leçons visibles se lisent dans la table Supabase `lecon_saisie` (commande
`curl` dans le README).

- Le texte saisi compte comme le cahier : onglet « Mon cahier » avec ce texte
  (orthographe corrigée seulement), puis les onglets de cours, les schémas,
  les exercices et le quiz, selon « Toute leçon ». Ce qui n'est pas dans le
  texte saisi va dans `<span class="deduit">`, sans encadré à vérifier.
- Copie du texte saisi dans `docs/sources/saisie-<n>.md`, avec en tête son
  `modifie_le`. Si la saisie change plus tard (nouveau `modifie_le`), mettre
  la leçon à jour.
- Entrée de `data/programme-5e.json` : `"saisie": <n>`. Une fois en ligne,
  la version saisie quitte le sommaire et son lien mène à la leçon complète.
- Une saisie déjà dans `data/programme-5e.json` ou dans une PR ouverte
  « Leçons du soir » n'est pas refaite.

## Écrire simple

Demandé le 14/10 : des leçons courtes, que Karniella comprend du premier coup.

- **Pas d'encadré « 📖 D'où vient cette leçon ? »**, ni aucune phrase sur la
  provenance du contenu dans la page (note vocale, enregistrement, message,
  « rédigé d'après le programme », « aide en plus », « j'entends »…). La
  provenance va dans `docs/sources/` et dans le message de commit.
- Phrases d'environ 15 mots, une idée par phrase, tutoiement, mots simples.
  Les phrases de l'interface (Aya, boutons, sous les titres) : 10 mots au
  plus (demandé le 09/12 : « il faut des phrases simples »).
- Au plus un encadré 🐴 par partie (1 à 3 phrases) ; ⚠️ seulement pour un vrai
  piège ou un danger ; pas d'idée dite deux fois.
- **Pas d'encadré « ✏️ À vérifier dans ton cahier »** (demandé le 13/12 :
  « retirer les sections à vérifier dans ton cahier partout »).
- **Pas de trou « à recopier de ton cahier »** (demandé le 15/11) : un passage
  inaudible ou illisible est complété par la logique de la leçon, dans
  `<span class="deduit">…</span>` (pointillé discret), sans encadré
  à vérifier. On ne devine pas une citation d'un texte d'étude : on
  l'enlève.
- On ne simplifie jamais le texte du cahier ni les textes d'étude (seule
  l'orthographe est corrigée), ni les définitions, les schémas, les exercices
  et leurs corrections.
- **Les skills d'écriture et de design** (`.claude/skills/`, ajoutés le 09/12 :
  anti-slop, humanizer, stop-slop, impeccable…) relisent seulement nos
  phrases et l'interface. Ils ne touchent jamais au texte du cahier, aux
  définitions, aux textes d'étude ni aux citations. CLAUDE.md passe avant
  eux : on garde les « », les tirets de dialogue, les phrases en « parce
  que » et les questions-réponses, utiles à une élève de 5e. Ne pas lancer
  les scripts d'`impeccable` (ils téléchargent un programme), ni ses hooks,
  ni `npx impeccable login`.

## Leçons d'anglais : bouton de traduction sur chaque phrase

Chaque définition, phrase d'exemple et ligne de dialogue en anglais porte sa
traduction française dans un attribut `data-fr`. `js/traduction.js` (à
charger dans la page, après `js/lecon-5e.js`) y ajoute un bouton « FR » et
un interrupteur « Afficher toutes les traductions » mémorisé dans le
navigateur.

    <td data-fr="C'est une grande porte.">It's a big door.</td>
    <p data-fr="B : C'est en haut des escaliers, à l'étage."><span class="qui">B:</span> It's upstairs.</p>

Méthode : ajouter les phrases et leur traduction dans
`scripts/traductions-anglais.json`, puis lancer
`python3 scripts/poser-traductions.py 5e/anglais-*.html`, qui pose les
`data-fr` et signale les phrases sans traduction. Ne pas traduire une phrase
dont la traduction donnerait la réponse d'un exercice.

Chaque leçon d'anglais a aussi un onglet « C/ Practice » (exercices avec
correction dans `<details>`, classe `.exercice`) avant le quiz.

Et un onglet « Say it! 🎤 » (`data-onglet="dire"`) juste avant « Practice » :
6 à 8 phrases de la leçon que Karniella dit au micro. `js/prononciation.js`
(à charger après `js/traduction.js`) l'écoute, colore les mots bien dits et
donne 5 XP par phrase réussie (85/100), une fois par jour. Phrases courtes
(4 à 10 mots), jamais la réponse d'un exercice ; `data-noms` pour les prénoms
ivoiriens, que la reconnaissance anglaise comprend mal.

    <div class="prononciation" lang="en-GB"><ol>
      <li data-fr="Koffi est le frère d'Aya." data-noms="Koffi Aya">Koffi is Aya's brother.</li>
    </ol></div>

## Leçons de mathématiques : des figures à manipuler

Même logique qu'en physique-chimie (demandé le 15/11) : quand une notion se
voit sur une figure, ajouter un bloc « 🕹️ Essaie toi-même » avec une figure à
manipuler. Karniella fait glisser un curseur, la figure suit, Aya dit le
résultat puis le « Pourquoi ? ». Les figures fixes du cahier restent.

    <h3>🕹️ Essaie toi-même</h3>
    <p>Change les angles Â et B̂. Regarde l'angle Ĉ.</p>
    <div class="schema-interactif" data-schema="angles" data-figure="triangle"></div>

Figures prêtes (`js/schema-interactif.js`, à charger après `js/lecon-5e.js`) :
`angles` (`data-figure` : `adjacents`, `complementaires`, `supplementaires`,
`opposes`, `triangle`), `segment` (`milieu`, `mediatrice`), `droite` (nombre
relatif, opposé, distance à zéro), `puissance`, `diviseurs` (premier ou pas).
Pour une nouvelle notion, ajouter un schéma dans `SCHEMAS`, avec `curseur(…)`
pour une valeur à faire glisser.

## Leçons de physique-chimie : toujours des schémas

Karniella l'a demandé : chaque leçon de physique-chimie a des **schémas**
(circuit, montage, expérience, appareil de mesure). Au moins un par partie
du cours, et un schéma dans chaque exercice qui parle d'un montage.

- SVG écrit dans la page (pas d'image externe), dans
  `<figure class="schema">` avec une `<figcaption>` qui dit ce qu'on voit.
  `viewBox`, `role="img"` et `aria-label` sur le `<svg>`.
- **Le mode sombre est désactivé** (demandé le 15/11) : le site est toujours
  en clair, sans bouton 🌙 (`js/theme.js`). Ne pas le remettre. Les thèmes
  foncés de la boutique sont retirés aussi (29/11). La règle des couleurs
  reste : les thèmes clairs de la boutique changent les variables.
- Couleurs : traits en `stroke="currentColor"`, texte sans `fill`
  (la classe `.schema` le met en `currentColor`), accents avec les variables
  du thème (`var(--rose)`, `var(--boite-exemple-texte)`…). Jamais de
  couleur codée en dur.
- Circuits : symboles normalisés (pile, lampe, interrupteur ouvert / fermé,
  moteur, DEL, fil, nœud), étiquettes en français, lisibles à 390 px.
  Pile : grand trait fin = borne +, petit trait épais = borne −. Flèche du
  courant : de la borne + vers la borne −, à l'extérieur de la pile.
- Schéma du manuel ou du cahier : le refaire fidèlement. S'il est
  illisible, le compléter par la logique de la leçon, sans encadré à vérifier.
- **Tout schéma de circuit du cours se manipule** (demandé le 15/11) :
  Karniella enlève un fil, dévisse une lampe, ouvre l'interrupteur, retourne
  une pile, et voit la conséquence. Au lieu d'un `<svg>` fixe, écrire le
  montage en attributs ; la légende reste dans la page :

      <div class="schema-interactif" data-schema="montage" data-piles="4.5"
           data-lampes="2" data-montage="derivation" data-inter="ferme" data-court="2">
        <p class="si-legende">Schéma 6 : un fil relie les bornes de L2.</p>
      </div>

  Attributs (détail en tête de `js/schema-interactif.js`, à charger après
  `js/lecon-5e.js`) : `data-piles` (tensions), `data-retournees`,
  `data-lampes` (1 à 3), `data-montage="derivation"`, `data-nominal`,
  `data-inter`, `data-inter-branches`, `data-devissees`, `data-grillees`,
  `data-court`, `data-voltmetre`, `data-options="retourner nombre choix grille"`.
  Le script calcule le circuit : ne pas écrire l'éclat des lampes à la main.
- **Des animations avec Aya, le personnage** (demandé le 15/11, pour toutes
  les leçons à venir) : dans un schéma à manipuler, Aya dit l'observation dans
  sa bulle et change de pose (`wave` au départ, `cheer` quand tout brille,
  `point`, `think` quand le circuit est ouvert, `alerte` au court-circuit). Les
  rayons des lampes et la flèche du courant bougent. C'est automatique pour
  `montage` et `melange`. Un nouveau schéma dans `SCHEMAS` fournit `texte(etat)`
  et `pose(etat)`.
- **Aya explique en détail** (demandé le 15/11) : la bulle donne l'observation,
  puis un « Pourquoi ? » d'une à trois phrases qui dit la cause
  (`<span class="si-pourquoi">` dans `texte(etat)`). Jamais l'observation
  seule. Dans une autre matière, pour animer une explication,
  réutiliser Aya (`KarniellaJeu.guide`, `KarniellaJeu.dessin(pose)` dans
  `js/jeu.js`) plutôt qu'un nouveau personnage.
- Restent en `<svg>` fixe : les schémas des **exercices** (le schéma vivant
  donnerait la réponse) et les dessins qui ne sont pas des circuits (pile
  plate, lampe torche, verre). Pour une expérience sans circuit, un bloc
  « 🕹️ Essaie toi-même » (`data-schema="melange"`), ou un nouveau schéma dans
  `SCHEMAS`.

    <figure class="schema">
      <svg viewBox="0 0 240 120" role="img" aria-label="Pile reliée à une lampe">…</svg>
      <figcaption>Schéma 1 : une pile alimente une lampe.</figcaption>
    </figure>
