# Écrire les compositions blanches d'une matière (data/compositions/<matière>.json)

Une composition blanche est un sujet **noté sur 20**, fait comme en classe :
sans cahier, sans aide, en temps limité (`5e/composition.html?matiere=<id>`,
moteur `js/composition.js`). Karniella peut faire le sujet entier, ou un seul
exercice en 15 minutes. Ses erreurs vont au carnet d'erreurs.

Vérifier un fichier : `node scripts/verifier-compositions.js data/compositions/<matière>.json`.
Le script dit ce qui manque, et vérifie que **la réponse modèle de chaque
question rapporte tous ses points** (le corrigé contient bien les mots clés).

## Les règles

- **Fidèle aux leçons du site** (`5e/<leçon>.html`, `docs/sources/`). On n'interroge
  que sur ce qui est dans une leçon prête de la matière (`data/programme-5e.json`).
- **2 sujets par matière**, chacun sur **20 points**, avec la structure de la
  matière (plus bas). Les deux sujets couvrent ensemble toutes les leçons.
- Phrases courtes, tutoiement, mots simples, comme les leçons (CLAUDE.md, « Écrire simple »).
  Les consignes ressemblent à celles du professeur : « Réponds par vrai ou faux »,
  « Relie… », « Complète… », « Justifie ta réponse ».
- Contexte de la Côte d'Ivoire : prénoms (Aya, Koffi, Awa, Yao, Fatou, Konan,
  Adjoua…), lieux (Abidjan, Bouaké, Yopougon, Korhogo…), vie quotidienne.
- Les textes d'étude sont **écrits pour l'entraînement** : jamais une fausse
  citation d'auteur. Pas de `source` inventée.
- Points au quart près (0,25 ; 0,5 ; 0,75 ; 1…). La somme des questions fait
  les points de l'exercice ; la somme des exercices fait 20.
- Chaque question a `lecon` (l'id de sa leçon) et, sauf indication, un `corrige`
  (la réponse modèle, en phrases complètes quand c'est une rédaction).

## Le fichier

```json
{
  "matiere": "svt",
  "nom": "SVT",
  "sujets": [
    {
      "id": "1",
      "titre": "Composition blanche n° 1",
      "duree": 45,
      "exercices": [
        {
          "titre": "Exercice 1 — Je récite le cours",
          "genre": "restitution",
          "points": 6,
          "questions": [ … ]
        }
      ]
    }
  ]
}
```

### L'exercice

| Champ | Rôle |
|---|---|
| `titre` | « Exercice 1 — … » (anglais : « Part 1 — Reading comprehension ») |
| `genre` | `restitution` (le cours de mémoire), `application` (exercices : calcul, grammaire, langue), `schema` (schéma à annoter, construction, dessin), `texte` (texte d'étude à comprendre), `documents` (exploitation de documents), `dictee`, `production` (expression écrite), `situation` (situation d'évaluation). Le programme du jour s'en sert : « Réciter » prend un exercice `restitution` (ou `application`). |
| `points` | total de l'exercice |
| `contexte` | facultatif : la situation, en 2 à 5 phrases |
| `document` | facultatif : un texte d'étude `{ "titre": "…", "texte": "§ 1\n\n§ 2…" }` (paragraphes séparés par une ligne vide ; ils sont numérotés à l'écran) |
| `tableau` | facultatif : `{ "titre": "…", "entetes": ["Année", "Population"], "lignes": [["1975", "6,7 millions"], …] }` |
| `figure` | facultatif : `{ "svg": "<svg …>…</svg>", "legende": "Document 2 : …" }` (règles des SVG plus bas) |
| `langue` | `"en-GB"` pour un exercice en anglais (Vrai/Faux devient True/False) |

### Les questions

Champs communs : `type`, `q` (l'énoncé), `points`, `lecon`, `corrige`.
`figure` (même format que plus haut) met un dessin au-dessus de la question.

| `type` | Champs | Ce que fait Karniella | Correction |
|---|---|---|---|
| `saisie` | `reponse`, `accepte` (autres formes), `exact` (true : orthographe exacte) | tape 1 à 3 mots | automatique |
| `calcul` | `reponse` (un nombre ou une expression : `"-7"`, `"2,5"`, `"2^3 x 5"`), `accepte` | tape le résultat | automatique (`12,50` = `12,5`) ; mettre les étapes dans `corrige` |
| `trous` | `texte` avec `[[réponse\|autre forme]]`, `exact` (true : orthographe exacte, pour un accord) | remplit les cases | un trou = une part des points. Sans `exact`, une faute de frappe est pardonnée à partir de 6 lettres |
| `vrai-faux` | `vrai` (true/false) | coche | `corrige` : la bonne idée en une phrase |
| `choix` | `options` (3 ou 4), `bonne` (indice à partir de 0) | coche | |
| `relier` | `paires` : `[["gauche", "droite"], …]` | choisit, pour chaque élément de gauche, son élément de droite (liste) | une paire = une part des points. La droite peut se répéter : pour **classer** (« entrée » / « sortie »). 3 à 6 paires. |
| `ordre` | `elements` : dans le **bon ordre** | donne le rang de chaque élément (affichés mélangés) | un rang juste = une part. Chronologie, étapes, cycle. 3 à 6 éléments. |
| `redaction` | `idees` : `[{ "texte", "mots": [], "points" }]`, `corrige` | écrit 1 à 3 phrases | une idée trouvée = ses points (somme des idées = points de la question) |
| `dictee` | `texte` (40 à 70 mots), `parFaute` (0,5 par défaut) | écoute (le site lit le texte à voix haute) et écrit | points − fautes × `parFaute` (pas en dessous de 0) |
| `production` | `mots` (nombre minimum), `criteres` (3 à 5), `exemple` (un texte modèle) | écrit un texte (expression écrite) | à la fin, elle relit son texte à côté de l'exemple et coche les critères réussis ; « au moins N mots » est vérifié tout seul |
| `papier` | `criteres` (4 à 6), `modele` : `{ "svg": "…" }` (ou un circuit, en physique) | dessine ou construit sur sa feuille | à la fin, elle compare au modèle et coche |
| `schema` | circuit électrique à compléter (physique seulement) | | |

**Les mots clés d'une rédaction** (`mots`) : le site les cherche dans la
réponse, sans accents, espaces ni ponctuation. Donc :
- au moins **4 lettres**, et jamais un bout de mot courant (« mal », « sel »,
  « eau » se trouvent dans d'autres mots) ;
- plusieurs formes : synonymes, singulier et racine (`"grill"` trouve grille,
  grillé, griller) ;
- `"a&b"` : les deux morceaux sont demandés ;
- **le `corrige` doit contenir un mot clé de chaque idée** (le script le vérifie).

**Les SVG** (figure, modèle) : `viewBox` (largeur 320 au plus), `role="img"`,
`aria-label`, traits en `stroke="currentColor"`, formes en `fill="none"`,
texte sans `fill`, accents avec `style="fill:var(--rose)"` ou
`style="stroke:var(--rose)"`. Jamais de couleur écrite en dur. Lisible à 390 px :
texte de 12 à 14. Pour un schéma à annoter : des numéros dans de petits cercles
(1, 2, 3…), et une question `trous` : `"1 : [[noyau]] · 2 : [[cytoplasme]]"`.
Dans le JSON, écrire les attributs du SVG entre apostrophes simples.

## La structure de chaque matière

Inspirée des compositions de 5e en Côte d'Ivoire (approche par compétences) :
des exercices sur le cours, puis une situation d'évaluation.

| Matière | Durée | Exercices (points) |
|---|---|---|
| Physique-chimie | 45 min | Restitution (6) · Schéma (6) · Situation d'évaluation (8) |
| SVT | 45 min | Restitution : définitions, vrai ou faux, QCM, texte à trous, relier (6) · Schéma à annoter ou cycle à remettre dans l'ordre (5) · Exploitation de documents ou situation d'évaluation : un tableau ou un texte, puis analyser, interpréter, conclure ou proposer (9) |
| Mathématiques | 60 min | Vrai ou faux et QCM (4) · Calculs (5) · Géométrie : construction sur papier, puis 2 ou 3 questions sur la figure (5) · Situation d'évaluation : un problème de la vie courante en 3 ou 4 tâches, calculs et phrase de réponse (6) |
| Français | 60 min | Texte d'étude : compréhension (5) · Vocabulaire et grammaire, sur le texte (5) · Dictée (3) · Expression écrite (7) |
| Anglais | 60 min | Part 1 Reading comprehension : un texte, True or false, questions, mots du texte (7) · Part 2 Language in use : vocabulaire, grammaire, relier questions et réponses, remettre des mots dans l'ordre (7) · Part 3 Writing : un court texte guidé (6). Consignes en anglais simple. |
| Histoire-géographie | 45 min | Restitution : définitions, dates, vrai ou faux, relier, chronologie (6) · Exploitation de documents : un texte, un tableau ou une carte simple, puis nature du document, idée principale, relever, expliquer (6) · Situation d'évaluation : identifier, expliquer, proposer ou justifier (8) |
| EDHC | 45 min | Restitution : définitions, relier un droit à un exemple, vrai ou faux, texte à trous (8) · Situation d'évaluation : un cas de la vie courante, puis identifier le problème, expliquer, proposer des solutions (12) |
| TICE | 45 min | Restitution (6) · Schéma : légender un ordinateur, classer les périphériques, comparer des performances (6) · Situation d'évaluation : choisir un ordinateur, ou les étapes dans le traitement de texte (8) |

Dans chaque sujet, varier les types : au moins 5 types différents par sujet,
et chaque type de la ligne de la matière au moins une fois dans les deux sujets.
