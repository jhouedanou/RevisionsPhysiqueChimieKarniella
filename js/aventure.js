/*
 * aventure.js — une leçon se vit comme un dessin animé (pilote, demandé le 10/12).
 *
 * « Le format actuel est trop rigide » : chaque chapitre (onglet) s'ouvre sur
 * une scène dessinée. Des personnages parlent en bulles, Karniella répond, et
 * sa réponse change la scène. À la fin du chapitre, elle gagne une bobine. À
 * la fin du quiz, son film passe à l'écran, avec le texte qu'elle a écrit.
 *
 * Rien ne change dans le contenu : les cartes, les activités, les exercices
 * et le quiz restent ceux de la leçon (js/cartes-lecon.js). Ce script ajoute
 * seulement le « plateau » au-dessus.
 *
 * Dans la page : <body data-aventure="oui">, css/aventure.css, et ce script
 * chargé après js/cartes-lecon.js. L'histoire est dans
 * data/aventures/<slug>.json :
 *
 *   { "titre": "…", "icone": "🎬", "decor": "garage", "enseigne": "GARAGE SÉKOU",
 *     "personnages": { "g": "…", "d": "…", "aya": "Aya" },
 *     "chapitres": { "tab1": { "titre": "…", "etat": "fige",
 *         "scene": [ { "qui": "g", "texte": "…", "etat": "panique" },
 *                    { "qui": "aya", "texte": "…", "choix": ["…", "…"], "bonne": 1,
 *                      "faux": "…", "juste": "…", "etat": "action" } ],
 *         "fin": { "qui": "g", "texte": "…" } } },
 *     "film": { "titre": "…", "bouton": "…", "modele": ["…"] } }
 *
 * « g » est le personnage de gauche, « d » la vedette, au milieu. Le film de
 * la fin joue `modele` (le résumé de la leçon, en sous-titres).
 *
 * Une réplique : 10 mots au plus. `etat` change le dessin (voir DECORS).
 * `?classique=1` dans l'adresse rend la leçon sans aventure. Avec `?libre=1`,
 * les scènes ne se lancent pas toutes seules (« Revoir la scène » reste).
 */
(function () {
    'use strict';

    var corps = document.body;
    if (!corps || !corps.hasAttribute('data-aventure')) { return; }
    if (/[?&]classique=1\b/.test(window.location.search)) { return; }

    var LIBRE = /[?&]libre=1\b/.test(window.location.search);
    var SLUG = window.location.pathname.split('/').pop().replace(/\.html$/, '');
    var CLE = 'karniella-aventure:' + SLUG;
    var CLE_VOIX = 'karniella-aventure-voix';
    var histoire = null;
    var plateaux = {};         // id de l'onglet → plateau
    var ICONE = '🎬';
    var ALIAS = { capot: 'action', muscle: 'joie' };

    var ENCRE = '#1f2832', PEAU = '#8a5a34', CHEVEUX = '#22160e', ORANGE = '#ed7f06', VERT = '#0d9330';

    function creer(balise, classe, html) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (html !== undefined) { e.innerHTML = html; }
        return e;
    }
    function bouton(classe, html) {
        var b = creer('button', classe, html);
        b.type = 'button';
        return b;
    }
    function lire() {
        try { return JSON.parse(window.localStorage.getItem(CLE)) || {}; } catch (err) { return {}; }
    }
    var memoire = lire();      // { vues: { tab1: true }, bobines: { tab1: true } }
    memoire.vues = memoire.vues || {};
    memoire.bobines = memoire.bobines || {};
    function garder() {
        try { window.localStorage.setItem(CLE, JSON.stringify(memoire)); } catch (err) { /* rien à faire */ }
    }

    /* ---------- La voix (un bouton la coupe) ---------- */

    var voixActive = true;
    try { voixActive = window.localStorage.getItem(CLE_VOIX) !== 'non'; } catch (err) { voixActive = true; }
    function taire() {
        try { if (window.speechSynthesis) { window.speechSynthesis.cancel(); } } catch (err) { /* pas de voix */ }
    }
    function direTout(texte) {
        taire();
        if (!voixActive || !window.speechSynthesis || !window.SpeechSynthesisUtterance) { return; }
        try {
            var u = new window.SpeechSynthesisUtterance(String(texte).replace(/[«»]/g, ''));
            u.lang = 'fr-FR';
            u.rate = 0.95;
            window.speechSynthesis.speak(u);
        } catch (err) { /* pas de voix : la bulle suffit */ }
    }

    /* ---------- Les dessins ---------- */

    function tete(x, y, coiffe) {
        return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + PEAU + '" stroke="' + ENCRE + '" stroke-width="2"/>' + coiffe +
            '<circle cx="' + (x - 4) + '" cy="' + (y - 1) + '" r="1.5" fill="' + ENCRE + '"/><circle cx="' + (x + 4) + '" cy="' + (y - 1) + '" r="1.5" fill="' + ENCRE + '"/>' +
            '<path class="av-bouche" d="M' + (x - 4) + ' ' + (y + 4) + ' Q' + x + ' ' + (y + 8) + ' ' + (x + 4) + ' ' + (y + 4) + '" fill="none" stroke="' + ENCRE + '" stroke-width="1.6" stroke-linecap="round"/>';
    }
    var COIFFE_ONCLE = '<path d="M129 67 Q140 52 151 67 Q140 61 129 67 Z" fill="' + CHEVEUX + '"/>';
    var COIFFE_REAL = '<path d="M36 68 Q36 56 50 57 Q62 58 60 68 Q48 62 36 68 Z" fill="' + ORANGE + '" stroke="' + ENCRE + '" stroke-width="1.6"/><circle cx="50" cy="55" r="2" fill="' + ENCRE + '"/>';

    function portrait(qui) {
        if (qui === 'aya') {
            return window.KarniellaJeu && window.KarniellaJeu.visage ? window.KarniellaJeu.visage(52) : '<span class="av-clap-titre" aria-hidden="true">🙂</span>';
        }
        if (qui === 'd') {
            return '<svg viewBox="124 52 32 32" width="52" height="52" aria-hidden="true" focusable="false">' + tete(140, 70, COIFFE_ONCLE) + '</svg>';
        }
        return '<svg viewBox="32 52 32 34" width="52" height="52" aria-hidden="true" focusable="false">' + tete(48, 72, COIFFE_REAL) + '</svg>';
    }

    /*
     * Un décor = un fond, un objet qui change, et deux personnages : « g »
     * (à gauche, celui qui demande de l'aide) et « d » (à droite, la vedette).
     * Les états sont des classes sur l'écran (css/aventure.css) :
     *   fige    : rien ne bouge (dans le garage : une photo) ;
     *   action  : la vedette lève le bras, l'objet change (.av-off → .av-on) ;
     *   joie    : elle lève les deux bras ;   salue : elle fait signe ;
     *   tourne  : elle travaille sans arrêt, l'objet reste changé ;
     *   panique : le personnage de gauche lève les bras.
     * Décors : garage, labo, jardin, classe, chantier, village, ecole,
     * quartier, salle.
     */
    function trait(d, plus) { return '<path d="' + d + '" fill="none" stroke="' + ENCRE + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (plus || '') + '/>'; }
    var FONDS = {
        garage: {
            label: 'Un garage. À droite, une voiture.',
            enseigne: 'GARAGE',
            fond: '<g stroke="' + ENCRE + '" stroke-width="2" fill="none" stroke-linecap="round"><path d="M244 44 H306 M244 66 H306"/><path d="M254 44 V36 M266 44 V30 M278 44 V38"/><circle cx="296" cy="58" r="6"/><rect x="250" y="54" width="14" height="12" rx="2"/></g>' +
                '<path d="M214 106 L226 82 H276 L292 106 Z" fill="#fff" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/>' +
                '<rect class="av-c2" x="176" y="104" width="136" height="30" rx="9" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<rect x="180" y="110" width="12" height="7" rx="3" fill="#fff" stroke="' + ENCRE + '" stroke-width="1.6"/>' +
                '<circle cx="204" cy="136" r="12" fill="' + ENCRE + '"/><circle cx="204" cy="136" r="5" fill="#fff"/>' +
                '<circle cx="282" cy="136" r="12" fill="' + ENCRE + '"/><circle cx="282" cy="136" r="5" fill="#fff"/>' +
                '<rect class="av-capot av-c2" x="176" y="99" width="40" height="7" rx="3.5" stroke="' + ENCRE + '" stroke-width="2"/>',
            outil: true, camera: true, photo: true
        },
        labo: {
            label: 'Un laboratoire. Sur la table, une pile et une lampe.',
            enseigne: 'LABORATOIRE',
            fond: '<rect class="av-c3" x="176" y="112" width="132" height="8" rx="3" stroke="' + ENCRE + '" stroke-width="2"/>' + trait('M186 120 V146 M298 120 V146') +
                '<rect x="188" y="94" width="26" height="18" rx="3" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><text x="201" y="107" text-anchor="middle" font-size="10" font-weight="800" fill="' + ENCRE + '">+ −</text>' +
                trait('M214 100 H262 V96 M214 108 H270 V96') +
                '<g class="av-off"><circle cx="266" cy="84" r="12" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/></g>' +
                '<g class="av-on"><circle class="av-c3" cx="266" cy="84" r="12" stroke="' + ENCRE + '" stroke-width="2"/>' + trait('M266 62 V54 M284 70 L290 64 M248 70 L242 64 M288 86 H296 M236 86 H244') + '</g>'
        },
        jardin: {
            label: 'Un jardin, avec un arbre et un pot.',
            enseigne: 'LE JARDIN',
            fond: '<circle class="av-c3" cx="292" cy="30" r="12" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<rect x="234" y="86" width="10" height="60" fill="' + PEAU + '" stroke="' + ENCRE + '" stroke-width="2"/><circle cx="239" cy="68" r="26" fill="' + VERT + '" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<path d="M178 126 H206 L202 146 H182 Z" fill="' + ORANGE + '" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/>' +
                '<g class="av-off">' + trait('M192 126 V118 M192 120 Q186 116 186 112') + '</g>' +
                '<g class="av-on">' + trait('M192 126 V98 M192 114 Q182 110 180 102 M192 108 Q202 104 204 96') + '<circle class="av-c3" cx="192" cy="92" r="8" stroke="' + ENCRE + '" stroke-width="2"/></g>'
        },
        classe: {
            label: 'Une salle de classe, avec un tableau.',
            enseigne: 'LA CLASSE',
            fond: '<rect x="180" y="46" width="126" height="70" rx="4" fill="' + ENCRE + '" stroke="' + PEAU + '" stroke-width="4"/>' +
                '<g class="av-off"><text x="243" y="90" text-anchor="middle" font-size="26" font-weight="800" fill="#fff">?</text></g>' +
                '<g class="av-on" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M194 64 H280 M194 80 H292 M194 96 H262"/></g>' +
                '<rect class="av-c3" x="196" y="124" width="96" height="8" rx="3" stroke="' + ENCRE + '" stroke-width="2"/>' + trait('M204 132 V146 M284 132 V146')
        },
        chantier: {
            label: 'Un chantier. Une maison se construit.',
            enseigne: 'LE CHANTIER',
            fond: '<rect x="200" y="92" width="92" height="54" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><rect class="av-c2" x="236" y="116" width="20" height="30" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<rect x="208" y="102" width="16" height="14" fill="none" stroke="' + ENCRE + '" stroke-width="2"/><rect x="268" y="102" width="16" height="14" fill="none" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<g class="av-off">' + trait('M194 92 L246 52 L298 92', ' stroke-dasharray="5 6"') + '</g>' +
                '<g class="av-on"><path class="av-c3" d="M194 92 L246 52 L298 92 Z" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/></g>' +
                trait('M176 146 L176 128 L190 128 L190 146')
        },
        village: {
            label: 'Un village : des cases et un grand arbre.',
            enseigne: 'LE VILLAGE',
            fond: '<rect x="262" y="84" width="10" height="62" fill="' + PEAU + '" stroke="' + ENCRE + '" stroke-width="2"/><ellipse cx="267" cy="66" rx="34" ry="24" fill="' + VERT + '" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<rect x="184" y="112" width="44" height="34" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><path class="av-c3" d="M176 114 L206 84 L236 114 Z" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/><rect x="200" y="126" width="12" height="20" fill="' + ENCRE + '"/>' +
                '<g class="av-off">' + trait('M96 164 H300', ' stroke-dasharray="2 10"') + '</g>' +
                '<g class="av-on">' + trait('M96 164 H300', ' stroke-dasharray="10 8" stroke-width="4"') + trait('M290 156 L302 164 L290 172') + '</g>'
        },
        ecole: {
            label: 'Une école, avec son drapeau.',
            enseigne: 'MY SCHOOL',
            fond: '<rect x="192" y="80" width="112" height="66" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><path class="av-c2" d="M184 82 L248 50 L312 82 Z" stroke="' + ENCRE + '" stroke-width="2" stroke-linejoin="round"/>' +
                '<rect class="av-c3" x="238" y="112" width="20" height="34" stroke="' + ENCRE + '" stroke-width="2"/><rect x="204" y="96" width="18" height="16" fill="none" stroke="' + ENCRE + '" stroke-width="2"/><rect x="274" y="96" width="18" height="16" fill="none" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<g class="av-off"><rect x="172" y="50" width="34" height="22" rx="8" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><text x="189" y="66" text-anchor="middle" font-size="13" font-weight="800" fill="' + ENCRE + '">…</text></g>' +
                '<g class="av-on"><rect class="av-c3" x="162" y="48" width="52" height="24" rx="8" stroke="' + ENCRE + '" stroke-width="2"/><text x="188" y="65" text-anchor="middle" font-size="12" font-weight="800" fill="' + ENCRE + '">Hello!</text></g>'
        },
        quartier: {
            label: 'Un quartier : des maisons et une rue.',
            enseigne: 'LE QUARTIER',
            fond: '<rect x="182" y="84" width="50" height="62" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><rect class="av-c2" x="240" y="66" width="62" height="80" stroke="' + ENCRE + '" stroke-width="2"/>' +
                '<rect x="196" y="120" width="14" height="26" fill="' + ENCRE + '"/><rect x="252" y="80" width="14" height="14" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><rect x="276" y="80" width="14" height="14" fill="#fff" stroke="' + ENCRE + '" stroke-width="2"/><rect x="264" y="118" width="16" height="28" fill="' + ENCRE + '"/>' +
                '<g class="av-off">' + trait('M178 160 l8 -6 l6 8 z M230 166 h10 v-8 M272 158 l10 6') + '</g>' +
                '<g class="av-on"><path class="av-c3" d="M214 172 C200 160 206 150 214 158 C222 150 228 160 214 172 Z" stroke="' + ENCRE + '" stroke-width="2"/></g>'
        },
        salle: {
            label: 'Une salle informatique, avec un ordinateur.',
            enseigne: 'SALLE INFORMATIQUE',
            fond: '<rect class="av-c3" x="176" y="118" width="132" height="8" rx="3" stroke="' + ENCRE + '" stroke-width="2"/>' + trait('M186 126 V146 M298 126 V146') +
                '<rect x="204" y="62" width="78" height="48" rx="5" fill="' + ENCRE + '"/>' + trait('M243 110 V118 M226 118 H260') +
                '<g class="av-off"><rect x="210" y="68" width="66" height="36" rx="2" fill="' + ENCRE + '" stroke="#fff" stroke-width="1"/></g>' +
                '<g class="av-on"><rect x="210" y="68" width="66" height="36" rx="2" fill="#fff"/><path d="M216 76 H262 M216 84 H270 M216 92 H250" stroke="' + ENCRE + '" stroke-width="2.4" stroke-linecap="round"/></g>'
        }
    };

    function decor(nom) {
        var f = FONDS[nom] || FONDS.classe;
        var enseigne = histoire.enseigne || f.enseigne;
        var l = Math.max(96, enseigne.length * 9 + 24);
        return '<svg class="av-decor av-decor-' + (FONDS[nom] ? nom : 'classe') + '" viewBox="0 0 320 180" role="img" aria-label="' + f.label + ' À gauche, ' +
            (histoire.personnages.g || 'un personnage') + '. Au milieu, ' + (histoire.personnages.d || 'un personnage') + '.">' +
            '<rect class="av-mur" x="0" y="0" width="320" height="146"/><rect class="av-sol" x="0" y="146" width="320" height="34"/>' +
            '<path d="M0 146 H320" stroke="' + ENCRE + '" stroke-width="2"/>' +
            '<rect class="av-enseigne" x="' + (160 - l / 2) + '" y="10" width="' + l + '" height="24" rx="6" stroke="' + ENCRE + '" stroke-width="2"/>' +
            '<text x="160" y="27" text-anchor="middle" font-size="12" font-weight="800" fill="' + ENCRE + '">' + enseigne + '</text>' +
            '<g class="av-objet">' + f.fond + '</g>' +
            // la vedette (« d »)
            '<g class="av-oncle">' +
            '<rect x="131" y="118" width="8" height="26" rx="3" fill="' + ENCRE + '"/><rect x="142" y="118" width="8" height="26" rx="3" fill="' + ENCRE + '"/>' +
            '<g class="av-bras av-bras-g"><path d="M131 90 L121 108" stroke="' + PEAU + '" stroke-width="7" stroke-linecap="round"/></g>' +
            '<rect class="av-bleu" x="128" y="82" width="25" height="40" rx="8" stroke="' + ENCRE + '" stroke-width="2"/>' +
            '<g class="av-bras av-bras-d"><path d="M151 90 L166 104" stroke="' + PEAU + '" stroke-width="7" stroke-linecap="round"/>' +
            (f.outil ? '<path class="av-cle" d="M165 103 L176 96" stroke="' + ENCRE + '" stroke-width="3" stroke-linecap="round"/><circle class="av-cle" cx="178" cy="95" r="3.5" fill="none" stroke="' + ENCRE + '" stroke-width="2.4"/>' : '') + '</g>' +
            tete(140, 70, COIFFE_ONCLE) + '</g>' +
            (f.photo ? '<g class="av-photo"><rect x="108" y="46" width="64" height="104" rx="4" fill="none" stroke="#fff" stroke-width="6"/><rect x="108" y="46" width="64" height="104" rx="4" fill="none" stroke="' + ENCRE + '" stroke-width="1.6"/></g>' : '') +
            // le personnage de gauche (« g »)
            '<g class="av-real">' +
            '<rect x="39" y="120" width="8" height="24" rx="3" fill="' + ENCRE + '"/><rect x="50" y="120" width="8" height="24" rx="3" fill="' + ENCRE + '"/>' +
            '<g class="av-bras av-real-g"><path d="M38 92 L28 108" stroke="' + PEAU + '" stroke-width="7" stroke-linecap="round"/></g>' +
            '<g class="av-bras av-real-d"><path d="M59 92 L71 100" stroke="' + PEAU + '" stroke-width="7" stroke-linecap="round"/></g>' +
            '<rect x="36" y="84" width="25" height="40" rx="8" fill="' + VERT + '" stroke="' + ENCRE + '" stroke-width="2"/>' +
            tete(48, 72, COIFFE_REAL) + '</g>' +
            (f.camera ? '<g class="av-camera" stroke="' + ENCRE + '" stroke-width="2" stroke-linecap="round">' +
            '<path d="M86 108 L76 146 M86 108 L96 146 M86 108 V146" fill="none"/>' +
            '<circle class="av-bobine-cam" cx="80" cy="86" r="6" fill="#fff"/><circle class="av-bobine-cam" cx="93" cy="86" r="6" fill="#fff"/>' +
            '<rect x="74" y="92" width="26" height="16" rx="3" fill="' + ENCRE + '"/><path d="M100 96 L109 92 V108 L100 104 Z" fill="' + ENCRE + '"/>' +
            '<circle class="av-rec" cx="80" cy="100" r="3" stroke="none"/></g>' : '') +
            '</svg>';
    }

    function bobine(gagnee) {
        return '<svg class="av-bobine' + (gagnee ? ' gagnee' : '') + '" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' +
            '<circle cx="12" cy="12" r="10" stroke-width="2"/><circle cx="12" cy="12" r="2"/>' +
            '<circle cx="12" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="18" cy="12" r="2"/></svg>';
    }

    /* ---------- Le plateau d'un chapitre ---------- */

    function ordreChapitres() {
        return Array.prototype.map.call(document.querySelectorAll('.tab-button[data-onglet]'), function (b) { return b.getAttribute('data-onglet'); })
            .filter(function (id) { return histoire.chapitres[id]; });
    }

    function Plateau(id, section) {
        var chapitre = histoire.chapitres[id];
        var rang = ordreChapitres().indexOf(id) + 1;
        var el = creer('div', 'av-plateau');
        el.setAttribute('data-hors-chat', '');
        var bandeau = creer('div', 'av-bandeau');
        var titre = creer('p', 'av-titre', '<span class="av-chapitre">' + ICONE + ' Chapitre ' + rang + '</span> <strong></strong>');
        titre.querySelector('strong').textContent = chapitre.titre;
        var bobines = creer('div', 'av-bobines');
        var revoir = bouton('av-revoir', 'Revoir la scène');
        bandeau.appendChild(titre);
        bandeau.appendChild(bobines);
        bandeau.appendChild(revoir);

        var scene = creer('div', 'av-scene');
        scene.hidden = true;
        var ecran = creer('div', 'av-ecran');
        ecran.innerHTML = decor(histoire.decor) +
            '<span class="av-mode" aria-hidden="true"></span><div class="av-clap" aria-hidden="true">' + ICONE + '</div><p class="av-sous-titre" hidden></p>';
        var son = bouton('av-son', '');
        ecran.appendChild(son);
        var bulle = creer('div', 'av-bulle');
        bulle.setAttribute('role', 'status');
        var tetePerso = creer('div', 'av-portrait');
        var texte = creer('div', 'av-texte');
        var nom = creer('strong', 'av-nom');
        var replique = creer('p', 'av-replique');
        texte.appendChild(nom);
        texte.appendChild(replique);
        bulle.appendChild(tetePerso);
        bulle.appendChild(texte);
        var actions = creer('div', 'av-actions');
        scene.appendChild(ecran);
        scene.appendChild(bulle);
        scene.appendChild(actions);

        el.appendChild(bandeau);
        el.appendChild(scene);
        section.insertBefore(el, section.firstChild);

        function majSon() {
            son.textContent = voixActive ? '🔊' : '🔇';
            son.setAttribute('aria-label', voixActive ? 'Couper la voix' : 'Remettre la voix');
        }
        majSon();
        son.addEventListener('click', function () {
            voixActive = !voixActive;
            try { window.localStorage.setItem(CLE_VOIX, voixActive ? 'oui' : 'non'); } catch (err) { /* rien à faire */ }
            if (!voixActive) { taire(); }
            majSon();
        });

        function majBobines() {
            var ids = ordreChapitres();
            var n = ids.filter(function (c) { return memoire.bobines[c]; }).length;
            bobines.innerHTML = ids.map(function (c) { return bobine(!!memoire.bobines[c]); }).join('');
            bobines.setAttribute('role', 'img');
            bobines.setAttribute('aria-label', n + ' bobine' + (n > 1 ? 's' : '') + ' sur ' + ids.length);
        }
        majBobines();

        function etat(e) {
            e = ALIAS[e] || e;
            ecran.className = 'av-ecran' + (e ? ' av-etat-' + e : '');
            var modes = histoire.modes || {};
            var m = e === 'fige' || e === 'panique' ? modes.fige : modes.action;
            var pastille = ecran.querySelector('.av-mode');
            pastille.textContent = m || '';
            pastille.hidden = !m;
        }
        function parler(qui, phrase, muet) {
            ecran.setAttribute('data-parle', qui);
            tetePerso.innerHTML = portrait(qui);
            nom.textContent = histoire.personnages[qui] || '';
            replique.textContent = phrase;
            if (!muet) { direTout(phrase); }
        }
        function ouvrir(ouvert) {
            scene.hidden = !ouvert;
            section.classList.toggle('av-en-scene', ouvert);
            revoir.hidden = ouvert;
            if (!ouvert) { taire(); }
        }
        function suite(libelle, fait) {
            actions.innerHTML = '';
            var b = bouton('av-suite', libelle);
            b.addEventListener('click', fait);
            actions.appendChild(b);
            return b;
        }

        function jouer() {
            var lignes = chapitre.scene || [];
            var i = -1;
            etat(chapitre.etat);
            ouvrir(true);
            ecran.querySelector('.av-sous-titre').hidden = true;
            // L'écran-titre : le premier toucher lance la voix.
            ecran.setAttribute('data-parle', '');
            tetePerso.innerHTML = '<span class="av-clap-titre" aria-hidden="true">' + ICONE + '</span>';
            nom.textContent = histoire.titre;
            replique.textContent = 'Chapitre ' + rang + ' : ' + chapitre.titre;
            suite('Action ! ▶', avancer);

            function fin() {
                memoire.vues[id] = true;
                garder();
                ouvrir(false);
                el.dispatchEvent(new CustomEvent('karniella:scene-finie', { bubbles: true, detail: { id: id } }));
            }
            function avancer() {
                i++;
                if (i >= lignes.length) { fin(); return; }
                var l = lignes[i];
                var dernier = i === lignes.length - 1;
                if (l.choix) { poserChoix(l, dernier); return; }
                if (l.etat) { etat(l.etat); }
                if (l.clap) { clap(); }
                parler(l.qui, l.texte);
                suite(dernier ? 'C\'est parti ! ▶' : 'Suite ▶', avancer);
            }
            function poserChoix(l, dernier) {
                parler(l.qui, l.texte);
                actions.innerHTML = '';
                var groupe = creer('div', 'av-choix');
                l.choix.forEach(function (c, k) {
                    var b = bouton('av-option', '');
                    b.textContent = c;
                    b.addEventListener('click', function () {
                        if (k === l.bonne) {
                            groupe.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
                            b.classList.add('juste');
                            if (l.etat) { etat(l.etat); }
                            parler('aya', l.juste || 'Oui !');
                            var s = bouton('av-suite', dernier ? 'C\'est parti ! ▶' : 'Suite ▶');
                            s.addEventListener('click', avancer);
                            actions.appendChild(s);
                            s.focus();
                        } else {
                            b.disabled = true;
                            b.classList.add('faux');
                            ecran.classList.add('av-flash');
                            window.setTimeout(function () { ecran.classList.remove('av-flash'); }, 500);
                            parler('aya', l.faux || 'Pas tout à fait. Essaie encore.');
                        }
                    });
                    groupe.appendChild(b);
                });
                actions.appendChild(groupe);
            }
        }

        function clap() {
            ecran.classList.remove('av-clap-joue');
            void ecran.offsetWidth;
            ecran.classList.add('av-clap-joue');
        }

        /** La fin du chapitre : une bobine de plus. */
        function gagner() {
            if (memoire.bobines[id]) { return; }
            memoire.bobines[id] = true;
            garder();
            Object.keys(plateaux).forEach(function (k) { plateaux[k].majBobines(); });
            var f = chapitre.fin || { qui: 'aya', texte: 'Bravo !' };
            etat('salue');
            ouvrir(true);
            clap();
            var n = Object.keys(memoire.bobines).length, total = ordreChapitres().length;
            parler(f.qui, f.texte);
            nom.textContent = 'Bobine ' + n + ' sur ' + total + ' gagnée !';
            suite('Continuer ▶', function () {
                ouvrir(false);
                el.dispatchEvent(new CustomEvent('karniella:scene-finie', { bubbles: true, detail: { id: id, fin: true } }));
            });
            el.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }

        var filmEnCours = null;

        /** Le film : la scène tourne, et son texte passe en sous-titres. */
        function film(phrases) {
            var sous = ecran.querySelector('.av-sous-titre');
            var k = 0, minuteur = null;
            // Un deuxième appui sur le bouton ne lance pas deux films à la fois.
            if (filmEnCours) { window.clearInterval(filmEnCours); }
            etat('tourne');
            ouvrir(true);
            clap();
            tetePerso.innerHTML = '<span class="av-clap-titre" aria-hidden="true">' + ICONE + '</span>';
            nom.textContent = histoire.film.titre;
            replique.textContent = histoire.film.signature || 'Le résumé de la leçon.';
            sous.hidden = false;
            function montrer() {
                sous.textContent = phrases[k];
                direTout(phrases[k]);
            }
            function arreter() {
                window.clearInterval(minuteur);
                sous.hidden = true;
                ouvrir(false);
            }
            montrer();
            minuteur = filmEnCours = window.setInterval(function () {
                k++;
                if (k >= phrases.length) {
                    window.clearInterval(minuteur);
                    sous.textContent = 'FIN';
                    etat('salue');
                    return;
                }
                montrer();
            }, 4200);
            suite('Fermer', arreter);
            el.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }

        revoir.addEventListener('click', jouer);
        return { el: el, jouer: jouer, gagner: gagner, film: film, majBobines: majBobines };
    }

    /* ---------- Le film de la fin ---------- */

    /** Le texte qu'elle a écrit dans l'exercice de rédaction, phrase par phrase. */
    function sonTexte() {
        var texte = '';
        try {
            for (var i = 0; i < window.localStorage.length; i++) {
                var cle = window.localStorage.key(i);
                if (cle.indexOf('karniella-redaction:' + SLUG + ':') !== 0) { continue; }
                var morceaux = JSON.parse(window.localStorage.getItem(cle)) || [];
                var t = morceaux.filter(function (m) { return typeof m === 'string' && m.trim(); }).join(' ');
                if (t.length > texte.length) { texte = t; }
            }
        } catch (err) { texte = ''; }
        var phrases = (texte.match(/[^.!?…]+[.!?…]*/g) || []).map(function (p) { return p.trim(); }).filter(function (p) { return p.length > 2; });
        return phrases.length >= 3 ? phrases.slice(0, 14) : null;
    }

    function proposerFilm() {
        var quiz = null;
        Object.keys(plateaux).forEach(function (id) { if (plateaux[id].el.parentNode.querySelector('[id^="quiz"]')) { quiz = plateaux[id]; } });
        if (!quiz || quiz.el.querySelector('.av-voir-film') || !histoire.film.modele || !histoire.film.modele.length) { return; }
        var b = bouton('av-suite av-voir-film', histoire.film.bouton || (ICONE + ' Voir le résumé'));
        b.addEventListener('click', function () { quiz.film((histoire.film.sonTexte && sonTexte()) || histoire.film.modele); });
        quiz.el.querySelector('.av-bandeau').appendChild(b);
    }

    /* ---------- Le démarrage ---------- */

    function demarrer(donnees) {
        histoire = donnees;
        ICONE = histoire.icone || '🎬';
        if (!histoire.film) { histoire.film = { titre: histoire.titre, modele: [] }; }
        corps.classList.add('aventure');
        Array.prototype.forEach.call(document.querySelectorAll('.tab-content'), function (section) {
            if (histoire.chapitres[section.id]) { plateaux[section.id] = new Plateau(section.id, section); }
        });

        function arrivee(section) {
            var p = plateaux[section.id];
            if (p && !LIBRE && !memoire.vues[section.id] && !section.classList.contains('av-en-scene')) { p.jouer(); }
        }
        var veille = new MutationObserver(function (changes) {
            changes.forEach(function (c) { if (c.target.classList.contains('active')) { arrivee(c.target); } else { taire(); } });
        });
        Object.keys(plateaux).forEach(function (id) {
            veille.observe(plateaux[id].el.parentNode, { attributes: true, attributeFilter: ['class'] });
        });
        var active = document.querySelector('.tab-content.active');
        if (active) { arrivee(active); }

        document.addEventListener('karniella:partie-faite', function (e) {
            var p = e.detail && plateaux[e.detail.id];
            if (p) { p.gagner(); }
        });

        // La fin du quiz : la dernière bobine, puis le film. On guette l'écran
        // de fin du quiz lui-même : js/progression.js arrive parfois après nous.
        Object.keys(plateaux).forEach(function (id) {
            var section = plateaux[id].el.parentNode;
            if (!section.querySelector('[id^="quiz"]')) { return; }
            var finVue = false;
            new MutationObserver(function () {
                var fin = !!section.querySelector('.quiz-fin-score');
                if (fin && !finVue) {
                    try { plateaux[id].gagner(); proposerFilm(); } catch (err) { /* le quiz passe avant le film */ }
                }
                finVue = fin;
            }).observe(section, { childList: true, subtree: true });
        });
        var quizFait = Object.keys(plateaux).some(function (id) {
            return memoire.bobines[id] && plateaux[id].el.parentNode.querySelector('[id^="quiz"]');
        });
        if (quizFait) { proposerFilm(); }
    }

    function charger() {
        if (typeof window.fetch !== 'function') { return; }
        window.fetch('../data/aventures/' + SLUG + '.json')
            .then(function (r) { if (!r.ok) { throw new Error('pas d\'aventure'); } return r.json(); })
            .then(demarrer)
            .catch(function () { /* sans histoire, la leçon reste comme avant */ });
    }

    window.KarniellaAventure = {
        jouer: function (id) { if (plateaux[id]) { plateaux[id].jouer(); } },
        film: function () { proposerFilm(); }
    };

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', charger); } else { charger(); }
})();
