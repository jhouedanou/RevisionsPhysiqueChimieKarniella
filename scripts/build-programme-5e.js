#!/usr/bin/env node
/**
 * build-programme-5e.js — Génère les sommaires de matière de 5e.
 *
 *   node scripts/build-programme-5e.js      (ou : npm run build:programme)
 *
 * Lit data/programme-5e.json et écrit une page 5e/<matiere>.html par matière.
 * Les pages de leçon, elles, sont écrites à la main : seul le sommaire qui les
 * liste est généré, pour qu'ajouter une leçon ne demande qu'une entrée de
 * données plutôt que la retouche d'un fichier HTML.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const RACINE = path.join(__dirname, '..');
const PROGRAMME = path.join(RACINE, 'data', 'programme-5e.json');
const DOSSIER_5E = path.join(RACINE, '5e');
const DOSSIER_COMPOSITIONS = path.join(RACINE, 'data', 'compositions');

/** Échappe le texte destiné au HTML : il vient d'un fichier de données. */
function echapper(texte) {
    return String(texte === undefined || texte === null ? '' : texte)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Une étape du parcours : un rond numéroté et la carte de la leçon (lien
 * cliquable si la page existe, grisée sinon). js/chemin.js y ajoute les
 * étoiles, le niveau et le meilleur score quand la progression est là.
 */
function etapeLecon(lecon, n) {
    const titre = echapper(lecon.titre);
    // Une phrase courte et simple (`resume`, demandé le 09/12) ; sinon le sous-titre.
    const phrase = lecon.resume || lecon.sousTitre;
    const resume = (phrase ? `<p>${echapper(phrase)}</p>` : '') +
        // La description longue reste pour l'index du chat (build-chat-knowledge.js), cachée à l'écran.
        (lecon.description ? `\n          <p class="pour-le-chat" hidden>${echapper(lecon.description)}</p>` : '');
    const icone = echapper(lecon.icone || '📄');

    if (lecon.statut === 'prete') {
        return `      <li class="chemin-etape" data-lecon="${echapper(lecon.id)}">
        <span class="chemin-numero" aria-hidden="true">${n}</span>
        <a class="carte-lecon" href="${echapper(lecon.id)}.html">
          <span class="icone" aria-hidden="true">${icone}</span>
          <span class="etiquette prete">Disponible</span>
          <h3>${titre}</h3>
          ${resume}
        </a>
      </li>`;
    }

    return `      <li class="chemin-etape a-venir">
        <span class="chemin-numero" aria-hidden="true">${n}</span>
        <div class="carte-lecon a-venir">
          <span class="icone" aria-hidden="true">${icone}</span>
          <span class="etiquette attente">À venir</span>
          <h3>${titre}</h3>
          ${resume}
        </div>
      </li>`;
}

/** Message affiché quand aucune leçon n'a encore été saisie. */
function sommaireVide(matiere) {
    return `      <div class="vide">
        <p class="gros" aria-hidden="true">${echapper(matiere.icone)}</p>
        <p><strong>Pas encore de leçon de ${echapper(matiere.nom)} ici.</strong></p>
        <p>Dès que le cours est pris en note, il apparaîtra sur cette page. 🐴</p>
      </div>`;
}

/**
 * La carte « Composition blanche » (5e/composition.html), si la matière a des
 * sujets dans data/compositions/<matiere>.json.
 */
/** Ce que l'accueil doit savoir des compositions d'une matière, ou null. */
function infoComposition(matiere) {
    const fichier = path.join(DOSSIER_COMPOSITIONS, matiere.id + '.json');
    if (!fs.existsSync(fichier)) return null;
    const sujets = JSON.parse(fs.readFileSync(fichier, 'utf8')).sujets || [];
    if (!sujets.length) return null;
    const genres = [];
    sujets.forEach((s) => (s.exercices || []).forEach((ex, i) => {
        const g = ex.genre || (i === 0 ? 'restitution' : 'application');
        if (!genres.includes(g)) genres.push(g);
    }));
    return { sujets: sujets.length, duree: Math.max(...sujets.map((s) => s.duree || 45)), genres };
}

function carteComposition(matiere) {
    const info = infoComposition(matiere);
    if (!info) return '';
    const sujets = info.sujets;
    return `      <div class="composition-matiere">
        <a class="interro-carte" href="composition.html?matiere=${encodeURIComponent(matiere.id)}">
          <span class="interro-eclair" aria-hidden="true">📝</span>
          <span class="interro-texte">
            <strong class="interro-titre">Composition blanche</strong>
            <span class="interro-detail">${sujets} sujet${sujets > 1 ? 's' : ''} sur 20, comme en classe. ${info.duree} min.</span>
          </span>
          <span class="interro-fleche" aria-hidden="true">→</span>
        </a>
      </div>
`;
}

function pageMatiere(matiere, programme) {
    const lecons = matiere.lecons || [];
    const pretes = lecons.filter((l) => l.statut === 'prete').length;

    // La carte de l'interro surprise, remplie par js/interro.js si la matière en a une.
    const corps = lecons.length
        ? `${carteComposition(matiere)}      <div class="interro-matiere" hidden></div>
      <div class="chemin-jauge" hidden></div>
      <ol class="chemin">
${lecons.map((l, i) => etapeLecon(l, i + 1)).join('\n')}
      </ol>`
        : sommaireVide(matiere);

    const compte = lecons.length
        ? `Mes ${pretes} leçon${pretes > 1 ? 's' : ''}` +
          (lecons.length > pretes ? ` · ${lecons.length - pretes} à venir` : '')
        : 'Mes leçons';

    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${echapper(matiere.nom)} ${programme.niveau} - Révisions Karniella</title>
<meta name="description" content="${echapper(matiere.description)}">
<link rel="manifest" href="../manifest.json">
<link rel="stylesheet" href="../css/theme.css">
<link rel="stylesheet" href="../css/matieres.css">
<script src="../js/theme.js"></script>
<script src="../js/programme-5e.js"></script>
<script src="../js/interros-index.js"></script>
<link rel="stylesheet" href="../css/coquille.css">
<script src="../js/coquille.js"></script>
<link rel="stylesheet" href="../css/lecon-5e.css">
<link rel="stylesheet" href="../css/interro.css">
<link rel="stylesheet" href="../css/jeu.css">
<link rel="stylesheet" href="../css/cahier.css">
</head>
<body class="lecon-5e page-matiere" data-matiere="${echapper(matiere.id)}">
<header>
<span class="badge-niveau">Classe de ${echapper(programme.niveau)}</span>
<h1>${echapper(matiere.icone)} ${echapper(matiere.nom)}</h1>
<p>${echapper(matiere.description)}</p>
</header>

<main class="content">
  <section class="container">
    <h2>${echapper(compte)}</h2>
${corps}
  </section>
</main>

<p class="pied">Révisions de Karniella · ${echapper(programme.niveau)} · ${echapper(programme.anneeScolaire)}</p>

<script src="../js/cahier.js" defer></script>
<script src="../js/chemin.js" defer></script>
<script src="../js/interro.js" defer></script>
<script src="../js/lecons-saisies.js" defer></script>
<script src="../js/chat-assistant.js" defer></script>
</body>
</html>
`;
}

/* ============================================================
   Couleurs des matières — css/matieres.css
   ============================================================ */

const FICHIER_MATIERES_CSS = path.join(RACINE, 'css', 'matieres.css');
const SURFACE_CLAIRE = '#FFFFFF';
const SURFACE_SOMBRE = '#2A2027';     // --surface du mode sombre, css/theme.css

function versRVB(hex) {
    const h = hex.replace('#', '');
    const plein = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return [0, 2, 4].map((i) => parseInt(plein.slice(i, i + 2), 16));
}

function versHex(rvb) {
    return '#' + rvb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase();
}

function melanger(a, b, part) {
    const x = versRVB(a);
    const y = versRVB(b);
    return versHex(x.map((c, i) => c + (y[i] - c) * part));
}

function luminance(hex) {
    const [r, v, b] = versRVB(hex).map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

function contraste(a, b) {
    const [claire, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (claire + 0.05) / (sombre + 0.05);
}

/** Rapproche `couleur` de `vers` jusqu'à atteindre 4,5:1 face à `fond`. */
function lisible(couleur, fond, vers) {
    for (let part = 0; part <= 1; part += 0.05) {
        const essai = melanger(couleur, vers, part);
        if (contraste(essai, fond) >= 4.5) { return essai; }
    }
    return vers;
}

/**
 * Trois teintes par matière et par thème :
 *   --matiere-fort   fond d'en-tête ou d'onglet actif, sous du texte blanc
 *   --matiere-texte  titres et liens, sur la surface de la page
 *   --matiere-pale   fond teinté des cartes et encadrés
 * Toutes vérifiées à 4,5:1 : la couleur choisie dans le programme est une
 * intention, pas une garantie de lisibilité (le vert de la SVT, en blanc
 * dessus, ne passait pas).
 */
function ecrireCouleursMatieres(matieres) {
    const lignes = [
        '/**',
        ' * matieres.css — GÉNÉRÉ par scripts/build-programme-5e.js',
        ' * Ne pas éditer à la main : modifier `couleur` dans data/programme-5e.json',
        ' * puis relancer `npm run build:programme`.',
        ' */',
        ''
    ];

    for (const m of matieres) {
        if (!m.couleur) { continue; }
        const fort = lisible(m.couleur, '#FFFFFF', '#000000');
        // Le texte de matière est vérifié sur le fond PÂLE, pas sur la surface :
        // c'est là qu'il est le moins lisible (onglet actif, encadrés). Vérifié
        // sur la surface seule, il tombait entre 3,6 et 4,2:1 sur l'onglet actif.
        // Le pâle étant entre la couleur et la surface, ce qui passe sur lui
        // passe aussi sur la surface.
        const paleClair = melanger(m.couleur, SURFACE_CLAIRE, 0.9);
        const paleSombre = melanger(m.couleur, SURFACE_SOMBRE, 0.78);
        lignes.push(
            `[data-matiere="${m.id}"] {`,
            `    --matiere: ${m.couleur};`,
            `    --matiere-fort: ${fort};`,
            `    --matiere-texte: ${lisible(m.couleur, paleClair, '#000000')};`,
            `    --matiere-pale: ${paleClair};`,
            '}',
            `html[data-theme="dark"] [data-matiere="${m.id}"] {`,
            `    --matiere-texte: ${lisible(m.couleur, paleSombre, '#FFFFFF')};`,
            `    --matiere-pale: ${paleSombre};`,
            '}',
            ''
        );
    }

    fs.writeFileSync(FICHIER_MATIERES_CSS, lignes.join('\n'), 'utf8');
}

/* ============================================================
   Catalogue pour l'accueil
   ============================================================ */

const FICHIER_PROGRAMME_JS = path.join(RACINE, 'js', 'programme-5e.js');

/**
 * Écrit le programme sous forme de fichier JavaScript.
 *
 * Un `.js` plutôt qu'un `.json` : l'accueil le charge par une balise <script>,
 * donc sans `fetch`. Il est servi en cache-first par le service worker et
 * s'affiche hors-ligne sans dépendre d'une requête réseau — ce qui compte pour
 * la page d'entrée du site.
 *
 * `self` et non `window` : le service worker importe le même fichier.
 */
function ecrireProgrammeJS(programme, matieres) {
    const donnees = {
        niveau: programme.niveau,
        anneeScolaire: programme.anneeScolaire,
        matieres: matieres.map((m) => ({
            id: m.id,
            nom: m.nom,
            icone: m.icone,
            couleur: m.couleur || null,
            description: m.description,
            // `composition` : les compositions blanches de la matière
            // (data/compositions/<id>.json), pour le programme du jour de l'accueil.
            composition: infoComposition(m),
            lecons: (m.lecons || []).map((l) => Object.assign({
                id: l.id,
                titre: l.titre,
                sousTitre: l.sousTitre || '',
                resume: l.resume || '',
                icone: l.icone || '📄',
                statut: l.statut,
                mission: Boolean(l.mission)
            // `saisie` : le numéro de la leçon tapée sur saisie.html d'où vient
            // cette leçon. js/lecons-saisies.js cache alors la version saisie.
            }, l.saisie ? { saisie: l.saisie } : {}))
        }))
    };

    const contenu =
        '/**\n' +
        ' * programme-5e.js — GÉNÉRÉ par scripts/build-programme-5e.js\n' +
        ' * Ne pas éditer à la main : modifier data/programme-5e.json puis\n' +
        ' * relancer `npm run build:programme`.\n' +
        ' */\n' +
        'self.KarniellaProgramme = ' + JSON.stringify(donnees) + ';\n';

    fs.writeFileSync(FICHIER_PROGRAMME_JS, contenu, 'utf8');
    return Buffer.byteLength(contenu);
}

function main() {
    const programme = JSON.parse(fs.readFileSync(PROGRAMME, 'utf8'));
    const matieres = (programme.matieres || [])
        .slice()
        .sort((a, b) => (a.ordre || 99) - (b.ordre || 99));

    fs.mkdirSync(DOSSIER_5E, { recursive: true });

    let totalLecons = 0;
    let totalPretes = 0;

    for (const matiere of matieres) {
        const fichier = path.join(DOSSIER_5E, matiere.id + '.html');
        fs.writeFileSync(fichier, pageMatiere(matiere, programme), 'utf8');

        const lecons = matiere.lecons || [];
        const pretes = lecons.filter((l) => l.statut === 'prete');
        totalLecons += lecons.length;
        totalPretes += pretes.length;

        console.log(
            '  ' + matiere.icone + ' ' + matiere.nom.padEnd(20) +
            (lecons.length ? pretes.length + '/' + lecons.length + ' leçon(s)' : '(vide)')
        );

        // Une leçon annoncée « prête » dont la page n'existe pas produirait un
        // lien mort sur le sommaire : mieux vaut le dire tout de suite.
        for (const lecon of pretes) {
            if (!fs.existsSync(path.join(DOSSIER_5E, lecon.id + '.html'))) {
                console.warn('     ⚠ page manquante : 5e/' + lecon.id + '.html');
            }
        }
    }

    const taille = ecrireProgrammeJS(programme, matieres);
    ecrireCouleursMatieres(matieres);

    console.log('\n✓ ' + matieres.length + ' sommaires écrits dans 5e/');
    console.log('  ' + totalPretes + ' leçon(s) disponible(s) sur ' + totalLecons + ' annoncée(s)');
    console.log('  js/programme-5e.js  ' + Math.round(taille / 1024) + ' Ko (catalogue de l\'accueil)');
}

main();
