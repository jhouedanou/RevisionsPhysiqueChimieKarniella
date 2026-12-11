# 📚 Révisions Karniella — Classe de 5<sup>e</sup>

> **Année en cours : 5<sup>e</sup>.** Le site ne propose que le programme de 5<sup>e</sup>.
> Les ~58 pages de 6<sup>e</sup> restent dans le dépôt à la racine, mais plus rien ne les
> référence : ni l'accueil, ni le chat, ni le service worker. Pour les remettre en
> ligne, il suffirait de les réintégrer au programme.


Site de révisions scolaires avec système de gestion de contenu (CMS) pour créer et modifier facilement les leçons et quiz.

## 🚀 Installation et Démarrage

### Prérequis
- Node.js (version 14 ou supérieure)
- npm (installé avec Node.js)

### Installation

1. Ouvrir un terminal dans le dossier du projet

2. Installer les dépendances :
```bash
npm install
```

3. Démarrer le serveur :
```bash
npm start
```

Le serveur démarrera sur `http://localhost:3000`

## 🌐 Accès au Site

- **Site public** : http://localhost:3000
- **Interface admin** : http://localhost:3000/admin/login.html

### Identifiants Admin

Ils ne sont **pas** dans le dépôt (il est public) : ils viennent des variables
d'environnement `ADMIN_USERNAME` (par défaut `karniella`) et `ADMIN_PASSWORD`.
Sans `ADMIN_PASSWORD`, la connexion admin est refusée.

- En local : `ADMIN_PASSWORD=mon-mot-de-passe npm start`
- Sur Vercel : *Settings → Environment Variables*, puis redéployer.

Voir `.env.example` (avec `SESSION_SECRET`).

## 📁 Structure du Projet

```
RevisionsPhysiqueChimieKarniella/
├── data/                    # Fichiers JSON contenant les données
│   ├── subjects.json       # Matières
│   ├── lessons.json        # Leçons
│   └── quizzes.json        # Quiz et questions
├── admin/                   # Interface d'administration
│   ├── login.html          # Page de connexion
│   ├── dashboard.html      # Dashboard admin
│   ├── css/
│   │   └── admin.css       # Styles admin
│   └── js/
│       └── admin.js        # Logique admin
├── routes/                  # Routes API
│   ├── auth.js             # Authentification
│   └── api.js              # Endpoints CRUD
├── utils/                   # Utilitaires
│   └── dataManager.js      # Gestion des fichiers JSON
├── server.js               # Serveur Express principal
├── package.json            # Configuration npm
└── *.html                  # Pages publiques du site
```

## 🎨 Fonctionnalités

### Interface Admin
- ✅ Authentification sécurisée
- ✅ Gestion des matières (CRUD)
- ✅ Gestion des leçons (CRUD)
- ✅ Gestion des quiz (CRUD)
- ✅ Éditeur de questions avec options multiples
- ✅ Activation/désactivation des contenus

### Site Public
- ✅ Affichage dynamique des matières
- ✅ Navigation par matière
- ✅ Leçons interactives
- ✅ Quiz avec correction automatique
- ✅ Design rose personnalisé

## 🔧 Utilisation de l'Admin

### Ajouter une Matière
1. Connexion à l'admin
2. Onglet "Matières"
3. Cliquer sur "+ Ajouter une matière"
4. Remplir le formulaire (nom, icône emoji, description)
5. Enregistrer

### Ajouter une Leçon
1. Onglet "Leçons"
2. Cliquer sur "+ Ajouter une leçon"
3. Sélectionner la matière
4. Remplir les informations (titre, description, URL)
5. Enregistrer

### Créer un Quiz
1. Onglet "Quiz"
2. Cliquer sur "+ Ajouter un quiz"
3. Sélectionner la matière et leçon associée
4. Ajouter des questions avec "+ Ajouter une question"
5. Pour chaque question :
   - Saisir le texte de la question
   - Ajouter 4 options de réponse
   - Cocher la bonne réponse
   - Ajouter une explication (optionnel)
6. Enregistrer

## 📝 Format des Données JSON

### subjects.json
```json
{
  "subjects": [
    {
      "id": "mathematiques",
      "icon": "🔢",
      "name": "Mathématiques",
      "description": "Description...",
      "order": 1,
      "isActive": true,
      "url": "mathematiques.html"
    }
  ]
}
```

### lessons.json
```json
{
  "lessons": [
    {
      "id": "lesson-id",
      "subjectId": "mathematiques",
      "title": "Titre de la leçon",
      "icon": "📐",
      "description": "Description...",
      "url": "ma-lecon.html",
      "order": 1,
      "isActive": true,
      "hasQuiz": false
    }
  ]
}
```

### quizzes.json
```json
{
  "quizzes": [
    {
      "id": "quiz-id",
      "subjectId": "physique",
      "lessonId": "lesson-id",
      "title": "Titre du quiz",
      "description": "Description...",
      "icon": "🎓",
      "isActive": true,
      "questions": [
        {
          "id": 1,
          "text": "Question ?",
          "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
          "correctAnswer": 0,
          "explanation": "Explication..."
        }
      ]
    }
  ]
}
```

## 🔒 Sécurité

⚠️ **Important** : Ce système utilise une authentification basique adaptée pour un usage personnel/familial. Pour un déploiement en production publique, il est recommandé d'ajouter :
- Hachage des mots de passe
- HTTPS
- Tokens JWT
- Protection CSRF
- Limitation du taux de requêtes

## 🛠️ Développement

### Mode développement avec auto-reload
```bash
npm run dev
```

### Scripts disponibles
- `npm start` : Démarre le serveur
- `npm run dev` : Mode développement avec nodemon
- `npm run build:programme` : Régénère les sommaires de 5<sup>e</sup> et l'accueil
- `npm run build:chat` : Régénère la base de connaissances de l'assistant
- `npm run build:all` : Les deux, dans le bon ordre

## 🎒 Le programme de 5<sup>e</sup>

Tout part de **`data/programme-5e.json`** : c'est la source unique. Huit matières —
Anglais, Physique-Chimie, Mathématiques, SVT, Français, Histoire-Géographie, EDHC, TICE.

| Fichier | Rôle | Généré ? |
|---|---|---|
| `data/programme-5e.json` | Les matières et leurs leçons | non — **c'est ici qu'on écrit** |
| `5e/<matiere>.html` | Sommaire d'une matière | oui |
| `5e/<lecon>.html` | Une leçon | non — écrite à la main |
| `js/programme-5e.js` | Catalogue lu par l'accueil | oui |

### Ajouter une leçon

1. Écrire la page dans `5e/<slug>.html`. Partir d'une leçon existante :
   elles chargent `css/lecon-5e.css` et `js/lecon-5e.js`, et n'ont **aucun style
   propre** (contrairement aux pages de 6<sup>e</sup>, qui embarquaient chacune
   ~320 lignes de CSS recopié).
2. Ajouter son entrée dans `lecons` de la bonne matière, avec `"statut": "prete"`.
3. Pour un quiz : ajouter les questions dans `data/section-questions.json` sous la
   clé `<slug>`, dans `tab3`. Le chat les reprend automatiquement pour son mode
   « Interroge-moi », et le score alimente le suivi des progrès.
4. Écrire son aventure dans `data/aventures/<slug>.json` (voir « 🎬 Chaque
   leçon est une aventure »). Sans elle, le build échoue.
5. `npm run build:all`
6. **Incrémenter `CACHE_NAME` dans `sw.js`** (`v10` → `v11`, …).

Une leçon annoncée `"prete"` dont la page n'existe pas est signalée par le
générateur — pas de lien mort sur un sommaire.

### ✍️ Saisir une leçon sans toucher au code (`saisie.html`)

Tonton tape une leçon dans un formulaire : **matière**, **titre** et **texte**.
Elle apparaît tout de suite dans le sommaire de la matière, sous « ✍️ Leçons
ajoutées », et s'ouvre sur `5e/lecon.html?id=<n>`. Pas de build, pas de déploiement.

- Mot de passe : celui de `suivi.html`.
- Mise en forme : `# grand titre`, `## petit titre`, `- puce`,
  `> encadré de définition`, `**gras**`, ligne vide = nouveau paragraphe.
- « Visible par Karniella » décoché : la leçon reste cachée (brouillon).
- Le texte en cours est gardé dans le navigateur : rien n'est perdu si la page se ferme.
- Karniella garde les leçons déjà vues hors ligne (copie dans `localStorage`).

Stockage : table `lecon_saisie` du projet Supabase « karniella ». **À faire une
fois** : lancer `supabase/lecons-saisies.sql` dans l'éditeur SQL de Supabase
(après `supabase/suivi.sql`). Le site lit les leçons visibles avec la clé
publique ; ajouter, modifier ou effacer passe par des fonctions qui demandent
le mot de passe. Le code : `js/saisie.js` (formulaire) et `js/lecons-saisies.js`
(lecture, mise en forme, cartes du sommaire, page de la leçon).

Une leçon saisie n'a ni quiz, ni mission, ni interro. **Chaque soir**, une
tâche planifiée Claude (« Leçons du soir ») lit les nouvelles saisies, en fait
des leçons complètes selon `CLAUDE.md` et ouvre une PR « Leçons du soir ».
Quand la PR est fusionnée, l'entrée `"saisie": <n>` de `data/programme-5e.json`
fait disparaître la version saisie : son lien mène à la leçon complète.

Les leçons visibles, pour les lire à la main :

```bash
curl -s 'https://bpxhzpzybvldbyvbzslb.supabase.co/rest/v1/lecon_saisie?select=*' \
  -H 'apikey: sb_publishable_llOCHVMS5NQBudZW4E4RXw_Y1NJhWAI'
```

### Conventions des pages de 5<sup>e</sup>

- Onglets : `<button class="tab-button" data-onglet="tab2">` — `js/lecon-5e.js`
  branche les clics tout seul, plus de `onclick` à écrire.
- Encadrés : `.definition-box`, `.example-box`, `.important-box`, `.note-box`.
- Schémas : `<figure class="schema">` + `<svg>` en `currentColor` (règles dans
  `CLAUDE.md`, obligatoires en physique-chimie).
- Vocabulaire : `<table class="table-vocab">`. **Chaque ligne devient une notion
  cherchable par le chat** — « what is a canteen ? » trouve sa réponse.
- `data-hors-chat` sur un encadré : il s'affiche sur la page mais le chat l'ignore.
  À mettre sur les notes qui s'adressent à Karniella (« à compléter depuis ton
  cahier »), pas sur le contenu du cours.
- `js/cartes-lecon.js` : la leçon en cartes. Chaque onglet est découpé en
  cartes (notion, schéma, exemple, exercice), une seule à l'écran. « Carte
  suivante » attend une action : lire (minuteur), toucher le schéma, répondre,
  vérifier. Une question de passage termine la partie ; la suivante et le quiz
  s'ouvrent alors. L'avancement est gardé dans le navigateur
  (`karniella-cartes:<leçon>`) ; une partie déjà lue avant les cartes reste
  ouverte. `?libre=1` ouvre tout, `data-cartes="non"` garde un onglet en page.
- `js/a-completer.js` rend actifs les exemples (`.exemple-exo` : réponse à
  taper ou à choisir, deux essais) et les exercices à trous
  (`<span class="trou">…</span>` devient une case, vérifiée avec la correction
  de la même ligne). Aucun balisage en plus.
- `<p class="aide-memoire">` : sous le titre d'un exercice, l'icône i et un
  lien `#exemple-N` vers un exemple résolu du cours
  (`<div class="example-box exemple-exo" id="exemple-N">`, inspiré du quiz).
  Le lien ouvre l'onglet et fait briller l'exemple.
- `<span class="deduit">…</span>` : passage complété par logique (pointillé), à
  vérifier dans le cahier. Il remplace les anciens trous `a-completer`.
- `<div class="schema-interactif" data-schema="montage" data-piles="…" …>` :
  schéma de circuit à manipuler (`js/schema-interactif.js`). On touche un fil,
  une lampe, une pile ou l'interrupteur ; le circuit est recalculé. Les
  attributs sont décrits en tête du fichier. `data-schema="melange"` : le
  sucre et le sable dans l'eau. Aya dit l'observation dans sa bulle, puis un
  « Pourquoi ? » qui l'explique, et change de pose ; les rayons des lampes et
  la flèche du courant sont animés. En maths, même fichier : `angles`,
  `segment`, `droite`, `puissance`, `diviseurs` (un curseur à glisser).
- `<span class="a-completer">…</span>` : surligne un passage illisible sur la
  photo du cahier, pour qu'elle le recopie.

## 🐴 Assistant de révision

Un chat flottant est présent sur toutes les pages de 5<sup>e</sup> (`js/chat-assistant.js`). Quatre boutons :
**📝 Fiche de révision**, **🧮 Aide sur un exercice**, **🎯 Interroge-moi** et **📊 Où j'en suis ?**.

Il répond en fonction de **la page où se trouve Karniella**, en trois niveaux :

1. **Les notions de la page courante** — instantané, hors-ligne, gratuit.
2. **La base générale** en dur dans `js/chat-assistant.js`.
3. **L'API Claude** (`POST /api/chat`) — seulement si 1 et 2 n'ont rien trouvé
   *et* qu'il y a du réseau. Facultatif : sans clé API, le chat fonctionne
   simplement sans ce niveau.

### Mode « Interroge-moi »

Le chat pose les questions de quiz de la page, corrige et explique. **Entièrement hors-ligne** :
les questions sont dans `data/chat/<slug>.json`, aucun appel réseau.

**50 des 58 pages** portent des questions (584 au total, dans les 7 matières). Les 8 restantes
sont des sommaires, qui n'ont pas de quiz par nature.

Le générateur récupère les quiz de **quatre sources**, dédoublonnées par énoncé :

| Source | Où |
|---|---|
| `data/quizzes.json` | joint aux pages via `lessons.json` (`id` → `url`) |
| `data/section-questions.json` | indexé par slug de page |
| Corrigé `{ q1: 'b', … }` + `.quiz-question` | dans le HTML de la page |
| `checkAnswer('q1','b','explication')` et `quizData = [...]` | dans le JS de la page |

Les deux dernières sont indispensables : sans elles, seules 17 pages auraient un quiz, uniquement
en physique et en maths.

### 🔊 Lecture vocale

`js/lecture-vocale.js` pose un bouton 🔊 sur le vocabulaire, les questions de quiz et
les réponses du chat. Il utilise la **Web Speech API** du navigateur : pas de clé d'API,
pas de coût, et les voix étant installées sur l'appareil, **ça fonctionne hors-ligne**.
Si le navigateur ne sait pas parler, aucun bouton n'apparaît et rien ne casse.

#### La règle

> Un bouton prononce un passage **dans la langue où ce passage est écrit**, et ne
> prononce **jamais** ce qui n'est pas de la parole : une formule grammaticale
> (`like + V-ing`), une étiquette de colonne, un numéro de question, l'émoji du bouton.

Corollaire : **ce qui est prononcé ne dit jamais plus que ce que la page affiche.** Là où
le cahier était illisible, la voix s'arrête comme la page.

Un même bouton enchaîne plusieurs langues, parce que le cours les mêle au milieu d'une
ligne — « upstairs — à l'étage », un énoncé de quiz français avec des propositions
anglaises. Chaque morceau garde sa voix, et son débit : l'anglais ralentit, le français
non.

#### Les trois marqueurs

| Marqueur | Effet |
|---|---|
| `data-lire` (sans valeur) | pose un bouton, lit ce qui est écrit. **À préférer** : ne peut pas diverger de la page. Ne jamais l'imbriquer. |
| `data-lire="texte"` | lit *ceci* à la place. À réserver aux cas où l'affichage contient du non-parlé. |
| `data-lire-ignore` | ce sous-arbre n'est jamais prononcé, et aucun bouton n'y est posé. Sur un `<em>`, une cellule, une ligne ou une `<table>` entière. |
| `lang` / `data-lire-langue` | la langue, héritée du plus proche ancêtre qui en déclare une. |

Sont muets **d'office**, sans rien écrire : `<s>` et `<del>`. Une forme fautive est
affichée barrée pour être reconnue ; la prononcer avec un bon accent la ferait apprendre.

```html
<!-- Le mot anglais se dit, sa glose française non : on marque le fragment. -->
<li><strong lang="en-GB" data-lire>upstairs</strong> — à l'étage</li>

<!-- Tableau « Construction | Example » : la formule ne se prononce pas. -->
<tr><td data-lire-ignore>like + V-ing</td><td>I like speaking English.</td></tr>
```

Une ligne de tableau prononce **toutes ses cellules parlables**, dans l'ordre : un
tableau de vocabulaire dit le mot *et* sa définition, un tableau à quatre colonnes n'en
perd aucune.

#### Les quiz

Chaque question de `data/section-questions.json` peut porter `langue` et, si ses
propositions sont dans une autre langue, `optionsLangue` :

```json
{ "question": "Quelle phrase est CORRECTE ?", "options": ["I like speak English.", "…"],
  "langue": "fr", "optionsLangue": "en" }
```

`js/section-quiz.js` les pose sur la page, et `scripts/build-chat-knowledge.js` les
propage dans `data/chat/<slug>.json` — le mode « Interroge-moi » du chat affiche les
mêmes questions et doit les lire pareil. Pour un énoncé réellement bilingue
(« Complète : « I dislike ____ the board. » »), on marque la langue **dominante**.

#### Le chargement

Les pages de leçon chargent le module elles-mêmes, **avant** `chat-assistant.js` :

```html
<script src="../js/lecture-vocale.js" defer></script>
```

`chat-assistant.js` l'injecte aussi en filet pour les pages qui n'ont pas la balise.
Les deux chemins sont idempotents, et le module porte son propre CSS — il fonctionne
donc aussi sur l'accueil, qui ne charge pas `css/lecon-5e.css`.

### Suivi des progrès

`js/progression.js` retient ce que Karniella a vu et ses scores, dans une clé `localStorage`.
Chargé par le chat : **aucune page HTML à modifier**. Alimenté par le mode quiz, par les visites
de leçons et par `js/section-quiz.js` (10 pages). Visible sur l'accueil (avancement par matière et
par leçon) et via le bouton 📊 du chat.

Si le navigateur refuse le stockage, tout reste utilisable — seul le suivi disparaît, et le chat
le dit clairement.

⚠️ Les 9 pages dont le quiz est corrigé par leur propre JS inline ne sont **pas** branchées sur le
suivi : leurs fonctions de correction sont toutes différentes. Leurs questions restent jouables
dans le chat, qui lui enregistre la progression.

### Régénérer la base après avoir modifié une leçon

```bash
npm run build:chat
```

Le script lit les pages de `5e/`, `data/quizzes.json` et `data/section-questions.json`,
puis écrit :

| Fichier | Rôle |
|---|---|
| `js/chat-knowledge-index.js` | Index de toutes les pages (titres des notions) |
| `data/chat/<slug>.json` | Détail d'une page : textes des notions + quiz |
| `js/recherche-index.js` | Index de la recherche : notions (avec extrait) et quiz de toutes les pages |

**Ces fichiers sont générés — ne pas les éditer à la main.** Ils sont committés
car Vercel sert le site en statique, sans étape de build.

Après régénération, incrémenter `CACHE_NAME` dans `sw.js` (`karniella-cache-v13`
→ `v14`, …) : le précache hors-ligne est alors refait. Ce n'est plus ce qui
fait apparaître les nouvelles leçons : `sw.js` sert pages, scripts, styles et
JSON **réseau d'abord** (le cache ne sert que hors-ligne, ou si le réseau met
plus de 4 s), et seulement images et polices en cache d'abord. Un simple
rechargement suffit, plus besoin de rechargement forcé.

### Activer le repli IA

Copier `.env.example` vers `.env` et renseigner `ANTHROPIC_API_KEY`
(sur Vercel : variable d'environnement du projet).

`CHAT_MODEL` permet de changer de modèle — `claude-opus-5` par défaut,
`claude-haiku-4-5` pour un coût nettement plus bas.

Le navigateur n'envoie que le **slug** de la page, jamais son contenu : le
contexte donné au modèle est relu côté serveur depuis `data/chat/`.

## 🏠 La page d'accueil

**Une seule mission** (09/12, « trop chargée ») : en haut, le salut et les
8 matières en tuiles. Puis Aya dit la prochaine étape du programme du jour et
pourquoi ; un gros bouton « C'est parti ! » y mène, visible sans défiler. À
côté, le programme (erreurs du jour, interro surprise, réciter le cours,
exercice de composition, leçon du jour), puis une ligne série · jauge ·
récompenses et les cours de demain. La page est
passée d'environ 12 écrans de haut à 2,5 sur téléphone, et tient presque dans
un écran de tablette en paysage.

**Les listes se feuillettent comme un cahier** (09/12, `js/cahier.js`) : la
liste des leçons montre une matière par page, les pages des matières 4 leçons
par page. On tourne la page du doigt, avec les flèches ou les onglets ; sur
tablette, le cahier est ouvert sur deux pages. Sous chaque titre de leçon, une
phrase courte (`resume` dans `data/programme-5e.json`).

Trois vues sur la même page (`js/accueil.js`, selon l'ancre) :
- sans ancre : « Aujourd'hui » ;
- `#sommaire` : toutes les leçons et la recherche (onglet « Leçons ») ;
- `#mes-badges` : les récompenses (onglet « Badges »).

Les matières encore vides ne prennent **pas** un bloc chacune : dans la vue
des leçons, elles sont réunies sur une ligne « Bientôt ».

La recherche de l'accueil filtre **carte par carte** : noms de matières, titres
de leçons **et titres des notions** (via l'index du chat). Taper « canteen » ou
« dissolution » garde la bonne leçon. Un bouton en dessous passe le même mot à la
recherche complète.

### 🔍 Recherche complète

Bouton **🔍 Rechercher** en haut à droite de chaque page, ou touche `/` (ou Ctrl+K).
Chargée par `chat-assistant.js` : aucune page HTML à modifier.

- Cherche dans les leçons, **le texte des notions** et les questions de quiz
  (`js/recherche-index.js`, généré par `npm run build:chat`, chargé à la première recherche).
- Sans accents, pluriels compris, une faute de frappe tolérée (« circiut » trouve « circuit »).
- Un résultat de notion ouvre la leçon **sur le bon onglet** et fait briller la notion :
  `js/lecon-5e.js` lit l'adresse `#onglet=tab3&notion=Mélange homogène`.
- Dernière ligne : « Demander au poney », qui passe la question au chat.

### 🔥 Série de jours et 🏅 badges

`js/progression.js` note chaque jour de révision (leçon ouverte ou quiz fait).
L'accueil affiche la série et le programme du jour ; sa dernière étape mène
à la dernière leçon ouverte. `js/badges.js` déduit les badges de la progression, les garde une fois
gagnés (clé `karniella-badges`) et affiche un message de félicitations à chaque nouveau
badge, ou au premier progrès du jour quand la série continue. Chaque nouveau badge
s'affiche dans la bannière « Récompense débloquée » avec sa médaille dessinée
(`js/jeu.js`). Badges du quiz : Série de 5, Éclair, Niveau expert, Réviseuse.

### 📝 Compositions blanches, 📒 carnet d'erreurs, 📅 programme du jour

Ajoutés le 08/12 : 8/20 de moyenne, 3/20 à la composition de physique. Le site
entraînait à reconnaître (QCM, indices) ; la composition demande d'écrire de
mémoire, sans aide, en temps limité.

- **Composition blanche** : `5e/composition.html?matiere=<matière>`
  (`js/composition.js`, `css/composition.css`), dans les 8 matières. Un sujet
  sur 20 (45 ou 60 min), ou un exercice seul (sa part du temps). Chat et
  recherche fermés, aucune aide, correction à la fin. Les sujets sont dans
  `data/compositions/<matière>.json` ; le format, matière par matière, est
  dans `docs/prompt-compositions.md`. Les formes d'évaluation : restitution,
  texte à trous, vrai ou faux, QCM, relier, remettre dans l'ordre, calcul,
  schéma à compléter, dessin ou construction sur papier, texte d'étude,
  documents (tableau, figure), dictée lue par la voix du navigateur,
  expression écrite, situation d'évaluation. `&imprimer=1` : le sujet sur
  papier, puis le corrigé et le barème. `&lancer=1&exo=2` : l'exercice 2 du
  sujet fait le moins récemment. La note part au suivi
  (`composition/<matière>/<sujet>`, score en quarts de point) : partie
  « Compositions blanches » de `suivi.html`.
  `npm run verifier:compositions` (lancé par `build:all`) vérifie chaque sujet :
  la réponse modèle rapporte tous les points, une copie vide n'en rapporte aucun.
- **Carnet d'erreurs** (`js/progression.js`, `carnet`) : une question ratée dans
  un quiz de leçon, une interro ou une composition revient le lendemain, puis
  3 jours après. Juste deux fois de suite : elle sort. On les revoit dans
  `5e/erreurs.html` (`js/carnet.js`) ; celles de composition se réécrivent dans
  `5e/composition.html?matiere=…&erreurs=1`. Sauvegardé avec la progression.
- **Programme du jour** (`js/accueil.js`, carte en haut de l'accueil) : mes
  erreurs du jour (10 min), réciter le cours (15 min, `&genre=restitution`),
  un exercice de composition dans une autre matière (20 min, `&genre=autre`),
  la leçon du jour (20 min). Le week-end : une composition complète. Chaque
  étape prend la matière travaillée il y a le plus longtemps, et se coche
  toute seule.

Pour une nouvelle matière : écrire `data/compositions/<matière>.json`, puis
`npm run build:all`. Le catalogue (`composition` dans `js/programme-5e.js`)
ajoute alors la matière à l'accueil, au programme du jour, au cache hors-ligne
et à sa page de matière.

### 📅 Emploi du temps

L'emploi du temps de la 5e 2 est écrit dans `js/emploi-du-temps.js` (tableau
`SEMAINE`, d'après `docs/sources/emploi-du-temps-2026-10-18.md`). Sous la série,
l'accueil montre les cours du prochain jour de classe : aujourd'hui jusqu'à
12 h 30, sinon le jour suivant. Chaque matière mène à sa page pour la réviser, et
un devoir prévu est signalé. `5e/emploi-du-temps.html` montre un jour au choix et
toute la semaine. Pour changer l'emploi du temps : modifier `SEMAINE`, puis
incrémenter `CACHE_NAME` dans `sw.js`.

### 🌙 Mode sombre (désactivé), A+ et couleurs des matières

> Depuis le 15/11, le mode sombre est **désactivé** : `js/theme.js` pose toujours
> `data-theme="light"`, ne suit plus le réglage de l'appareil, et le bouton 🌙
> n'existe plus. Les thèmes foncés de la boutique sont retirés depuis le 29/11
> (les XP dépensés pour eux sont rendus) : le site est toujours clair. Les
> couleurs sombres de `css/theme.css` ne servent plus.

- `css/theme.css` porte **toutes** les couleurs du site, en clair et en sombre.
  `js/theme.js`, chargé sans `defer` dans le `<head>`, pose `data-theme` sur `<html>`
  avant l'affichage : toujours `light`.
  Le bouton **A+** (dans la barre du haut) agrandit le texte.
- `css/matieres.css` est **généré** par `npm run build:programme` à partir du champ
  `couleur` de `data/programme-5e.json` : trois teintes par matière, vérifiées à
  4,5:1 en clair et en sombre. Les pages portent `data-matiere` sur `<body>`.
- Une nouvelle page de leçon doit donc avoir, dans son `<head>` :

```html
<link rel="stylesheet" href="../css/theme.css">
<link rel="stylesheet" href="../css/matieres.css">
<script src="../js/theme.js"></script>
<script src="../js/programme-5e.js"></script>
<link rel="stylesheet" href="../css/coquille.css">
<script src="../js/coquille.js"></script>
```

et `<body class="lecon-5e" data-matiere="<id-de-la-matière>">`. Pas de bouton
« Retour » à écrire : la barre du haut s'en charge.

### 🧭 La coquille : barre du haut et navigation du bas

`js/coquille.js` + `css/coquille.css`, chargés dans le `<head>` de toutes les pages.
Comme sur une plateforme de cours en ligne :

- une **barre fixe en haut** : le logo 🐴 ramène à l'accueil, un fil d'Ariane
  (`Accueil › Physique-Chimie › Les mélanges`) mène partout en un clic, puis
  🔥 la série, ⭐ les XP, A+, 🔍 et l'avatar (→ boutique) ;
- sur **téléphone**, une barre en bas : Accueil · Leçons · Boutique · Badges ;
- dans les leçons, les onglets deviennent un **parcours** numéroté : colonne à
  gauche sur grand écran, puces sous la barre sur téléphone, coche sur les
  étapes vues (gardées pour la session), « étape 2 sur 4 ».
- La flamme 🔥 est grise tant que rien n'a été révisé aujourd'hui et **clignote
  après 18 h** si la série est en danger. Un clic ouvre le résumé de la semaine.

### ⭐ XP et boutique

`js/xp.js` (clé `karniella-xp`) : **+10 XP par bonne réponse, +50 XP pour un
sans-faute** (quiz d'au moins 3 questions), **+20 XP « Éclair »** (80 % juste, 8 s
au plus par question, au moins 5 questions) et **+20 XP « Série »** (5 bonnes
réponses de suite). Une révision des erreurs ne rapporte que ses bonnes réponses. `boutique.html` propose **27
récompenses en 6 rayons**, de 100 à 1 500 XP, qui changent vraiment l'application :

| Rayon | Effet | Exemples |
|---|---|---|
| Badges (6) | s'ajoutent à « Mes badges » | Apprentie Alchimiste 100 · Savante Suprême 1500 |
| Thèmes (6) | couleurs de tout le site, `html[data-skin=…]` dans `css/theme.css` | Cyberpunk Rose, Grand Océan (jour), Or Royal |
| Avatars (6) | le rond dans la barre du haut | Licorne 350 · Poney astronaute 500 · Reine 1000 |
| Cadres (3) | anneau autour de l'avatar | argent, or, arc-en-ciel |
| Confettis (3) | la pluie des réussites (`js/badges.js`) | étoiles, cœurs, feu d'artifice |
| Titres (3) | sous « Salut Karniella » sur l'accueil | Capitaine Karniella, Reine de l'écurie |

Les rayons se feuillettent comme un cahier (`js/cahier.js`, 09/12) : un rayon
par page, un onglet par rayon, deux rayons côte à côte sur tablette.

Un seul actif par rayon (sauf les badges). Les thèmes « de nuit » imposent le mode
sombre, ceux « de jour » le clair ; le bouton « Retirer » de la boutique enlève le thème actif.

**Les XP sont comptés par appareil** (`gagnes`) et les cadeaux par id
(`cadeaux`). Tant que l'appareil n'est pas relié à la sauvegarde en ligne
(voir « ☁️ Sauvegarde en ligne »), ils restent dans son localStorage : un autre
téléphone, un autre navigateur, l'app installée sur iPhone ou une fenêtre
privée repartent de 0 XP.

**Offrir des XP** : ajouter une ligne dans `data/bonus-xp.json`, avec un `id` neuf
(au plus 1 000 XP par ligne), puis incrémenter `CACHE_NAME` dans `sw.js`. À
l'ouverture suivante, chaque appareil reçoit chaque cadeau **une seule fois**, avec la
bannière « Cadeau surprise » et les confettis.

    { "id": "2026-11-08-travail", "xp": 250, "raison": "Bravo pour ton travail du 8 novembre !", "date": "2026-11-08" }

### 🎨 Polices et icônes

Titres en **Baloo 2**, texte en **Nunito** (Google Fonts, chargées par
`js/coquille.js` ; hors-ligne la pile système prend le relais). Les commandes
(navigation, 🌙, 🔍, flamme, XP) sont des icônes SVG (`KarniellaIcones.svg(nom)`
dans `js/coquille.js`) ; les emojis restent pour le contenu et les récompenses.
Les skills de design du projet vivent dans `.claude/skills/` (`ui-ux-pro-max`).

### 🇫🇷 Traductions dans les leçons d'anglais

Chaque définition, exemple et ligne de dialogue en anglais porte sa traduction
(`data-fr="…"`). `js/traduction.js` ajoute un bouton **FR** à côté de chacune et un
interrupteur « Afficher toutes les traductions », mémorisé dans le navigateur. Les
traductions vivent dans `scripts/traductions-anglais.json` ;
`python3 scripts/poser-traductions.py 5e/anglais-*.html` les pose dans les pages. Voir
`CLAUDE.md` pour la règle à suivre à chaque nouvelle leçon.

### 🎯 Quiz en étapes et mode Ghost 👻

`initSectionQuiz(id, questions, { etapes: true })` affiche **une question à la
fois**, comme expertenergie : on **choisit** une réponse (clic, ou touches **A à D**
/ 1 à 4), puis on **valide** (bouton ou **Entrée**). Aya réagit (« Bien vu ! »,
« Presque. »), redonne la bonne réponse et l'explication ; des pastilles suivent
l'avancement. L'écran final donne le score, un **niveau** (À reprendre, Acquis,
Niveau expert : 12/15 et 8/15 au prorata), **1 à 3 étoiles**, le temps, la meilleure
série et le détail des XP. La **correction** est repliée dessous (ouverte s'il y a
des erreurs).

**Pendant le quiz, la leçon est fermée** : les autres onglets ne s'ouvrent plus
(classe `quiz-en-cours` sur `<body>`, lue par `js/lecon-5e.js`), le chat et la
recherche non plus (`js/chat-assistant.js`, `js/recherche.js`). « Quitter le
quiz » la rouvre ; l'avancement est gardé. **Deuxième chance** : à la première
erreur sur un QCM, la réponse choisie est barrée, une autre mauvaise réponse est
retirée s'il y a 4 choix ou plus, un indice nomme la partie de la leçon, et
Karniella réessaie une fois. La question compte comme une erreur
(`deuxiemeChance: false` dans les options pour s'en passer). **Lecture
imposée** : après chaque réponse, juste ou fausse, « Question suivante » reste
désactivé. La correction est mise en avant, un minuteur de 10 secondes tourne,
puis le bouton « J'ai compris » débloque la suite ; le chrono s'arrête pendant
ce temps (`lecture: 20` pour une autre durée, `lecture: false` pour s'en passer).

**Preuve de lecture** : après une erreur à un QCM, la correction se cache à la
fin du minuteur et Karniella doit retrouver la bonne réponse parmi les réponses
mélangées ; une erreur la renvoie lire (`preuve: false` pour s'en passer).

**Aide-mémoire après 8 secondes** : sans réponse au bout de 8 secondes, un
aide-mémoire apparaît sous la question avec sa notion (`aide: false` pour s'en
passer). La notion vient du champ `notion` de la question
(`python3 scripts/poser-notions.py` le pose : le nom de l'onglet de la leçon),
de l'étape de la mission (`js/mission.js`) ou de la leçon pour une interro
(`js/interro.js`). **Fin du quiz** : les points manqués sont redonnés avec leur
notion, et le seul bouton est « Refaire ces questions » ; la leçon ne se rouvre
qu'après cette révision (`refaire: false` pour s'en passer).

- **Réviser mes erreurs** : les questions ratées sont gardées
  (`KarniellaProgression.noterErreurs` / `erreurs`) ; le bouton les repose seules.
  Une révision ne change pas le record (`enregistrerRevision`).
- **Reprise** : un quiz commencé est sauvé à chaque réponse (clé
  `karniella-quiz-en-cours`) ; après un rechargement, « Reprendre à la question N ».
- `this.questions` reste la liste complète : la **fiche à imprimer** la lit pour
  le quiz à cocher et son corrigé.

Le quiz « toutes les questions d'un coup », le mode « Interroge-moi » du chat et
les pages `francais-quiz.html` / `education-civique-quiz.html` ont le même.
`js/progression.js` garde le **record chronométré** de chaque quiz
(`KarniellaProgression.record(slug)`). Au quiz suivant, « 👻 Battre mon fantôme »
fait courir l'ancien record sur une piste pendant qu'on répond.

### 🎮 Mécanismes de jeu (repris de brikelec, expertenergie et quizRH)

`css/jeu.css` (chargé en dernier sur chaque page) et `js/jeu.js` (chargé par
`js/coquille.js`, exposé en `window.KarniellaJeu`) :

- **Le look** : fond bleu clair, cartes blanches, traits d'encre de 3 px, boutons
  pilules orange (`.btn`, `.btn-ghost`, `.btn-energie`), puces (`.chip`). Les
  couleurs sont des variables de `css/theme.css` (`--orange`, `--contour`,
  `--energie`, `--marine`…), avec leur version sombre ; les thèmes de la boutique
  marchent toujours.
- **Aya**, l'élève dessinée qui guide Karniella (`KarniellaJeu.guide`,
  `dessin(pose)` : idle, wave, cheer, point, think). Son visage sert de logo.
- **Sons** synthétisés (Web Audio) : choix, juste, faux, fin, fanfare, récompense.
  Bouton son dans la barre (caché sous 480 px) et dans le quiz ; clé `karniella-son`.
- **Récompense débloquée** : la bannière des badges (`KarniellaJeu.recompense`).
- **Jauge** (`KarniellaJeu.jauge`) : « Ma jauge de l'année » sur l'accueil (moyenne
  des meilleurs scores), « Ma jauge » sur chaque page de matière.
- **Chemin des leçons** (`js/chemin.js`, pages `5e/<matiere>.html`) : un rond
  numéroté par leçon, relié au suivant, coloré quand le quiz est fait ; la
  prochaine leçon est entourée. Chaque carte montre étoiles, niveau, meilleur
  score et erreurs à réviser.

### 🎬 Chaque leçon est une aventure

Chaque leçon se vit comme un petit dessin animé (`js/aventure.js`,
`css/aventure.css`). Un chapitre par onglet : une scène dessinée, des
répliques courtes, un choix. La bonne réponse change la scène. Une bobine à
la fin du chapitre, et un film après le quiz. Les compositions gardent leur
format.

- L'histoire d'une leçon : `data/aventures/<slug>.json` (format en tête de
  `js/aventure.js`).
- Dans la page : `<body data-aventure="oui">`, `css/aventure.css`, et
  `js/aventure.js` après `js/cartes-lecon.js`.
- `npm run verifier:aventures` contrôle les histoires. Il signale aussi une
  leçon sans histoire. `npm run build:all` le lance : **une leçon sans
  aventure fait échouer le build.**
- `?classique=1` dans l'adresse : la leçon sans aventure.

### 🚀 Missions de 3 minutes

`5e/mission.html?id=<slug>` joue `data/missions/<slug>.json` en trois écrans,
une carte à la fois : l'histoire, une micro-leçon par carte, le quiz en étapes.
Le format JSON et le prompt pour en générer sont dans `docs/prompt-missions.md`.
Pour afficher le bouton « 🚀 Mission 3 min » sur une leçon : `"mission": true`
dans `data/programme-5e.json`, puis `npm run build:programme`.

Le bouton n'apparaît (dans la leçon comme sur l'accueil) qu'une fois la leçon
**lue** : Karniella doit avoir vu le **bas** de chaque onglet avant le quiz.
`js/lecon-5e.js` pose un repère invisible au bas de chaque étape et
`js/progression.js` retient les étapes lues (`marquerLecture`, `pourPage(slug).lue`).
Ouvrir les onglets sans les lire ne suffit pas.

### ⚡ Interros surprises

Chaque leçon a son fichier `data/interros/<slug>.json` : des **questions de
cours** (restitution) et des **vrai ou faux** (format et règles dans
`docs/prompt-interros.md`). `npm run build:interros` (compris dans `build:all`)
vérifie ces fichiers et écrit `js/interros-index.js` : par matière, ses leçons,
la plus récente et une `version`.

Quand du nouveau contenu arrive dans une matière (une leçon, des questions ou une
`date` plus récente), sa version change. L'accueil montre alors la carte
**« ⚡ Interro surprise ! »** de la matière la plus récente (« Plus tard » la cache
jusqu'au lendemain), et la page de la matière marque sa carte « Nouveau ! ».

`5e/interro.html?matiere=<id>` tire **10 questions au hasard** : d'abord les erreurs
de la dernière fois (3 au plus), puis la moitié sur la leçon la plus récente, le
reste sur les autres leçons ; autant de vrai ou faux que de questions de cours.
Le quiz en étapes (`js/section-quiz.js`) sait poser trois types en plus du QCM :

| Type | Ce que fait Karniella |
|---|---|
| `vrai-faux` | Vrai ou Faux (touches V et F) |
| `saisie` | tape une réponse courte, corrigée toute seule (majuscules, accents, article du début ignorés ; une faute de frappe tolérée sauf `exact`) |
| `cours` | écrit sa réponse, voit celle du cours, puis dit si elle l'avait |

L'interro faite est gardée dans la clé `karniella-interros` ; les XP, le
score (`interro-<matiere>`) et les erreurs passent par `js/xp.js` et
`js/progression.js`, comme tout quiz.

### 📖 Dans les leçons

Ajouté par `js/lecon-5e.js`, sans rien à écrire dans les pages :
- les onglets restent en haut de l'écran, avec une **barre de lecture** ;
- des boutons **Précédent / Suivant** au bas de chaque onglet ;
- **🃏 Réviser en cartes** : les notions de la leçon (hors situation, correction
  et quiz) en cartes à retourner, tirées de `data/chat/<slug>.json` ;
- **🖨️ Fiche à imprimer**, dans le bandeau : on coche les étapes, puis on
  imprime. Au départ, seul l'essentiel est coché : l'onglet « À retenir » /
  « Retiens l'essentiel », sinon « Mon cahier » (`data-onglet="cahier"`),
  sinon tout le cours. On peut cocher en plus les exercices (imprimés sans
  leurs corrigés) et le quiz (questions à cocher, corrigé en une ligne à la
  fin). Les encadrés « ✏️ À vérifier » restent à l'écran. Le papier est
  toujours en clair : une colonne, marges de 8 mm, **texte à 12 pt, jamais
  réduit** (`@media print` dans `css/lecon-5e.css`). Réduit pour tenir sur
  une feuille, il tombait à 5 ou 6 pt : illisible sur A4 (18/10). Une fiche
  trop longue prend plusieurs feuilles : `mesurerFiche()` applique un instant
  les règles d'impression à l'écran, mesure la hauteur, et la fenêtre dit
  « Tient sur 1 feuille » ou « 2 feuilles ». Un Ctrl+P donne la même fiche ;
- des **confettis** 🎉 à 80 % et plus à un quiz, à chaque nouveau badge et à la
  fin d'un paquet de cartes (`window.KarniellaFete`, dans `js/badges.js`).

## 👀 Le suivi (pour tonton)

Chaque leçon ouverte, le temps passé sur chaque page, chaque quiz (avec la
réponse choisie à chaque question) et chaque question au chat partent dans la
table `activite` du projet Supabase **karniella** (organisation socialmedia).

- `js/suivi.js` envoie les lignes. Il est chargé par `chat-assistant.js`, donc
  sur toutes les pages. Hors ligne, les lignes attendent dans `localStorage`.
  Rien n'est envoyé depuis `localhost`.
- `js/progression.js` lui passe les visites, les quiz et les questions.
- `suivi.html` (non listée, `noindex`) affiche le tableau de bord, avec un mot
  de passe. Le bouton « Ne pas compter cet appareil » évite de mélanger le
  téléphone de tonton avec celui de Karniella.
- `supabase/suivi.sql` décrit la base : la clé publique permet seulement
  d'ajouter des lignes. La lecture passe par la fonction `tableau_suivi(mdp)`.
  Pour changer le mot de passe, voir la fin de ce fichier.

### 🎤 Prononciation au micro (anglais)

Chaque leçon d'anglais a un onglet « Say it! 🎤 ». `js/prononciation.js`
transforme chaque `<div class="prononciation">` en cartes : 🔊 écouter le
modèle (`js/lecture-vocale.js`), 🎤 dire la phrase. La reconnaissance vocale du
navigateur (Web Speech API, `en-GB`, Chrome et Safari, avec Internet) écrit ce
qu'elle a entendu ; chaque mot passe en vert (entendu) ou surligné en rouge
(pas entendu), avec un score sur 100. Les contractions (`it's` = `it is`), les
chiffres (`6` = `six`) et l'anglais américain (`mom` = `mum`) sont acceptés ;
les prénoms de `data-noms` ne comptent pas.

Réussite à 85/100 : +5 XP, une fois par jour et par phrase. Le meilleur score
de chaque phrase est dans `karniella-prononciation`, sauvegardé en ligne. Sans
reconnaissance vocale (Firefox), le bloc garde 🔊 et explique quoi utiliser.

### ☁️ Sauvegarde en ligne

`js/sauvegarde.js` garde dans la table `sauvegarde` (une seule ligne) tout ce
qui doit survivre à un changement d'appareil :

| Clé localStorage | Contenu | Fusion entre deux appareils |
|---|---|---|
| `karniella-xp` | XP par appareil, cadeaux, achats, récompenses actives | max par appareil, cadeaux et achats réunis, actifs les plus récents |
| `karniella-progression` | scores, records, erreurs, jours, leçons lues | 10 dernières tentatives réunies, meilleur record, erreurs du quiz le plus récent |
| `karniella-badges` | badges obtenus | réunis |
| `karniella-interros` | interros faites | la plus récente par matière |
| `karniella-prononciation` | meilleur score de chaque phrase dite au micro | meilleur score, dernier jour d'XP |

Restent sur l'appareil : thème clair ou sombre, son, taille du texte,
historique du chat, recherches, quiz en cours.

1. Lancer `supabase/sauvegarde.sql` dans l'éditeur SQL (après `suivi.sql`).
2. Sur `suivi.html`, carte « ☁️ Sauvegarde » : enregistrer un code (8 à 64
   caractères ; un code au hasard est proposé). La carte donne le lien
   `sauvegarde.html#code=…`.
3. Ouvrir ce lien une fois sur chaque appareil de Karniella. Ensuite tout se
   synchronise seul : à l'ouverture, 3 s après un gain, toutes les 30 s si
   quelque chose a changé, et en quittant la page.

Sans le code, la clé publique ne lit rien. Chaque envoi donne la version lue :
si un autre appareil a écrit entre-temps, la base renvoie son état, l'appareil
fusionne et renvoie. Changer le code déconnecte les appareils, qui affichent
« Le code a changé » sur `sauvegarde.html`. En local (`localhost`), rien ne part,
sauf avec `localStorage['karniella-sauvegarde-test'] = '1'`.

## 📞 Support

Pour toute question ou problème :
1. Vérifier que le serveur est bien démarré
2. Vérifier les logs dans le terminal
3. S'assurer que le port 3000 est disponible

## 🎀 Design

Le site conserve le thème rose original avec :
- Gradient rose (#FFB6D9, #FF69B4, #FFE5F0)
- Police Comic Sans MS
- Animations douces
- Interface ludique et attractive

---

**Auteur** : Créé pour Karniella 💕
**Version** : 1.0.0
