/**
 * composition.js — les compositions blanches : un sujet noté sur 20, comme en classe.
 *
 * Page : 5e/composition.html?matiere=physique-chimie
 *        &sujet=1 &exo=2 &lancer=1   démarre tout de suite (un exercice : sa part du temps)
 *        &lancer=1 &genre=restitution (ou autre)   l'exercice de ce genre fait le
 *                                    moins récemment (le programme du jour, js/accueil.js)
 *        &erreurs=1                  réécrire ses erreurs de composition (le carnet)
 *        &sujet=1 &imprimer=1        le sujet sur papier, avec le corrigé à part
 *
 * Demandé le 08/12 après une composition de physique à 3/20 : le site
 * entraînait à reconnaître la réponse (QCM, indices, deuxième chance). Ici,
 * Karniella produit, comme le jour de la composition : de mémoire, sans aide,
 * en temps limité. Le chat et la recherche sont fermés (même verrou que le
 * quiz : classe `quiz-en-cours`, événement `karniella:quiz-verrou`).
 *
 * Les sujets : data/compositions/<matiere>.json. Le format complet, matière par
 * matière, est dans docs/prompt-compositions.md ; `npm run verifier:compositions`
 * le vérifie. Un exercice a un "genre" (restitution, application, schema, texte,
 * documents, dictee, production, situation) et peut avoir un "document" (texte
 * d'étude), un "tableau", une "figure" (SVG) et une "langue" ("en-GB").
 * Types de questions :
 *   saisie      réponse courte tapée, corrigée par corrigerSaisie() (js/section-quiz.js)
 *   calcul      "reponse" : un nombre ou une expression (12,50 = 12,5)
 *   trous       "texte" avec [[réponse|autre réponse acceptée]] pour chaque trou
 *   relier      "paires" : [[gauche, droite]] ; elle choisit la droite de chaque gauche
 *   ordre       "elements" dans le bon ordre ; ils s'affichent mélangés
 *   dictee      "texte" lu par la voix du navigateur ; − "parFaute" par faute
 *   production  expression écrite : "mots" (minimum), "criteres" à cocher, "exemple"
 *   redaction   phrases libres ; "idees" : [{ texte, mots, points }], une idée
 *               compte si l'un de ses "mots" est dans la réponse
 *               ("a&b" : les deux morceaux sont demandés)
 *   vrai-faux   "vrai" : true ou false
 *   choix       "options", "bonne" (indice)
 *   schema      "circuit" à compléter : les cases de "trous" sont vides
 *   papier      un dessin sur la feuille ; à la fin, le "modele" (circuit ou
 *               { svg }) et les "criteres" à cocher donnent les points
 * Chaque question a "points", "lecon" (id de la leçon) et "corrige".
 *
 * Circuits : { montage: "serie", haut: [..], gauche: "inter-ferme", bas: ["pile"] }
 * ou { montage: "derivation", branches: [..], gauche, bas }. Symboles : pile,
 * lampe, inter-ouvert, inter-ferme, moteur, del. Cases : "haut-0", "branche-1",
 * "gauche", "bas-0". "fleche": true dessine le sens du courant ; "court": [0]
 * relie les deux bornes de haut-0 par un fil (court-circuit).
 *
 * Le résultat : la note, le corrigé, les leçons à revoir. Il part au suivi
 * (js/suivi.js, page « composition/<matiere>/<sujet>[/<exo>] », score en
 * quarts de point) et reste dans le navigateur (karniella-compositions).
 */
(function () {
    'use strict';

    var CLE_RESULTATS = 'karniella-compositions';
    var CLE_EN_COURS = 'karniella-composition-en-cours';
    var DUREE_ERREURS = 15;          // minutes pour réécrire ses erreurs
    var GARDER = 10;                 // résultats gardés par sujet

    var params = new URLSearchParams(window.location.search);
    var matiere = params.get('matiere') || 'physique-chimie';
    var zone = document.getElementById('compo');
    var data = null;
    var etat = null;                 // la composition en cours
    var tic = null;

    /* ============================================================
       Petits outils
       ============================================================ */

    function el(balise, classe, texte) {
        var n = document.createElement(balise);
        if (classe) { n.className = classe; }
        if (texte != null) { n.textContent = texte; }
        return n;
    }

    function bouton(texte, classe, action) {
        var b = el('button', classe || 'cb-bouton', texte);
        b.type = 'button';
        if (action) { b.addEventListener('click', action); }
        return b;
    }

    function nombre(v) {
        var r = Math.round(v * 100) / 100;
        return String(r).replace('.', ',');
    }

    function quart(v) { return Math.round(v * 4) / 4; }

    function lireJSON(cle) {
        try { return JSON.parse(window.localStorage.getItem(cle)); } catch (err) { return null; }
    }

    function ecrireJSON(cle, valeur) {
        try {
            if (valeur === null) { window.localStorage.removeItem(cle); } else { window.localStorage.setItem(cle, JSON.stringify(valeur)); }
        } catch (err) { /* stockage refusé : la composition marche quand même */ }
    }

    function nomMatiere() {
        var p = window.KarniellaProgramme;
        var m = p && (p.matieres || []).filter(function (x) { return x.id === matiere; })[0];
        return m ? m.nom : (data && data.nom) || matiere;
    }

    function titreLecon(id) {
        var p = window.KarniellaProgramme, trouve = null;
        (p && p.matieres || []).forEach(function (m) {
            (m.lecons || []).forEach(function (l) { if (l.id === id) { trouve = l; } });
        });
        return trouve ? trouve.titre : id;
    }

    function sujetDe(id) {
        if (String(id) === 'erreurs') { return (etat && etat.sujetErreurs) || sujetErreurs(); }
        return (data.sujets || []).filter(function (s) { return String(s.id) === String(id); })[0] || null;
    }

    /* ============================================================
       Mes erreurs à réécrire : le carnet d'erreurs (js/progression.js)
       ============================================================
       Les questions de composition ratées reviennent le lendemain, puis
       3 jours après. On les réécrit, sans aide, dans un « sujet » fait de
       leurs exercices d'origine (avec leur texte de départ). */

    var MAX_ERREURS = 6;             // questions réécrites par séance

    function carnetDuJour() {
        var P = window.KarniellaProgression;
        if (!P || !P.carnet) { return []; }
        return P.carnet('jour').filter(function (e) {
            return e.origine === 'composition' && String(e.ref || '').indexOf(matiere + '/') === 0;
        });
    }

    function sujetErreurs() {
        var P = window.KarniellaProgression;
        var exos = {}, ordre = [], n = 0;
        carnetDuJour().forEach(function (e) {
            if (n >= MAX_ERREURS) { return; }
            var sujet = sujetDe(e.ref.split('/')[1]);
            var trouve = null;
            (sujet ? sujet.exercices : []).forEach(function (ex, i) {
                ex.questions.forEach(function (q) {
                    if (!trouve && String(q.q).slice(0, 200) === String(e.q).slice(0, 200)) { trouve = { ex: ex, i: i, q: q }; }
                });
            });
            if (!trouve) { if (P && P.carnetRetirer) { P.carnetRetirer(e.cle); } return; }
            var k = sujet.id + '/' + trouve.i;
            if (!exos[k]) {
                exos[k] = {
                    titre: trouve.ex.titre.replace(/^Exercice \d — /, '') + ' · ' + sujet.titre.replace('Composition blanche', 'sujet'),
                    genre: trouve.ex.genre,
                    contexte: trouve.ex.contexte,
                    document: trouve.ex.document,
                    tableau: trouve.ex.tableau,
                    figure: trouve.ex.figure,
                    langue: trouve.ex.langue,
                    points: 0,
                    questions: []
                };
                ordre.push(k);
            }
            exos[k].questions.push(Object.assign({}, trouve.q, { ref: e.ref }));
            exos[k].points += trouve.q.points;
            n++;
        });
        if (!n) { return null; }
        return {
            id: 'erreurs',
            titre: '📒 Mes erreurs à réécrire',
            duree: DUREE_ERREURS,
            exercices: ordre.map(function (k) { return exos[k]; })
        };
    }

    /** Le genre d'un exercice. Sans genre écrit : le 1er est la restitution. */
    function genreDe(ex, i) {
        return ex.genre || (i === 0 ? 'restitution' : 'application');
    }

    /** Le temps d'un exercice seul : sa part de la composition, arrondie à 5 min (10 min au moins). */
    function dureeExo(sujet, i) {
        var ex = sujet.exercices[i];
        if (ex.duree) { return ex.duree; }
        var total = sujet.exercices.reduce(function (t, e) { return t + e.points; }, 0) || 20;
        return Math.max(10, Math.round(sujet.duree * ex.points / total / 5) * 5);
    }

    /** L'exercice de ce genre fait le moins récemment, ou jamais fait : { sujet, exo }.
        genre : 'restitution', ou 'autre' (tout sauf la restitution). */
    function exoAuChoix(genre) {
        var choix = null, plusVieux = Infinity;
        (data.sujets || []).forEach(function (s) {
            s.exercices.forEach(function (ex, i) {
                var g = genreDe(ex, i);
                if (genre === 'restitution' ? g !== 'restitution' : g === 'restitution') { return; }
                var d = dernier(cleDe(s, i));
                var quand = d ? d.date : 0;
                if (quand < plusVieux) { plusVieux = quand; choix = { sujet: s, exo: i }; }
            });
        });
        return choix;
    }

    /** Le sujet fait le moins récemment (pour cet exercice), ou jamais fait. */
    function sujetAuChoix(exo) {
        var choix = null, plusVieux = Infinity;
        (data.sujets || []).forEach(function (s) {
            if (exo != null && !s.exercices[exo]) { return; }
            var d = dernier(cleDe(s, exo));
            var quand = d ? d.date : 0;
            if (quand < plusVieux) { plusVieux = quand; choix = s; }
        });
        return choix;
    }

    function cleDe(sujet, exo) {
        return matiere + '/' + sujet.id + (exo == null ? '' : '/' + (exo + 1));
    }

    function exercicesDe(sujet, exo) {
        return sujet.exercices.map(function (ex, i) { return { ex: ex, i: i }; })
            .filter(function (x) { return exo == null || x.i === exo; });
    }

    function maxDe(sujet, exo) {
        return exercicesDe(sujet, exo).reduce(function (s, x) { return s + x.ex.points; }, 0);
    }

    function minutes(ms) {
        var s = Math.max(0, Math.ceil(ms / 1000));
        return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }

    /* ============================================================
       Corriger
       ============================================================ */

    /** Une réponse rédigée, réduite pour chercher des mots : sans accents, espaces ni ponctuation. */
    function compact(texte) {
        var t = String(texte || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        t = t.replace(/[’‘`´]/g, "'").replace(/[−–—]/g, '-').replace(/œ/g, 'oe').replace(/×/g, 'x');
        t = t.replace(/(\d)\s*[,.]\s*(\d)/g, '$1#$2');
        t = t.replace(/([a-z])-(?=[a-z])/g, '$1');
        t = t.replace(/[«»"“”!?;:,.()[\]…/']/g, ' ').replace(/#/g, '.');
        t = t.replace(/\s+/g, '');
        return t.replace(/(\d)v(?![a-z])/g, '$1').replace(/(\d)volts?/g, '$1');
    }

    function ideeTrouvee(texteCompact, idee) {
        return (idee.mots || []).some(function (m) {
            return String(m).split('&').every(function (morceau) {
                var c = compact(morceau);
                return c && texteCompact.indexOf(c) !== -1;
            });
        });
    }

    function saisieJuste(attendue, accepte, texte, exact) {
        if (typeof window.corrigerSaisie === 'function') {
            return window.corrigerSaisie({ reponse: attendue, accepte: accepte || [], exact: !!exact }, texte).juste;
        }
        var a = compact(texte);
        return !!a && [attendue].concat(accepte || []).some(function (x) { return compact(x) === a; });
    }

    /** Les trous d'un texte : [{ avant, reponses: [..] }], puis la fin. */
    function decouper(texte) {
        var morceaux = String(texte).split(/\[\[(.*?)\]\]/);
        var trous = [];
        for (var i = 1; i < morceaux.length; i += 2) {
            trous.push({ avant: morceaux[i - 1], reponses: morceaux[i].split('|') });
        }
        return { trous: trous, fin: morceaux[morceaux.length - 1] };
    }

    /** Un résultat de calcul : « 12,50 » = « 12.5 », « − 3 » = « -3 », « 2 × 5 » = « 2x5 ». */
    function calculNormal(texte) {
        var t = String(texte == null ? '' : texte).toLowerCase().trim();
        t = t.replace(/[\s\u00a0\u202f]+/g, '').replace(/,/g, '.').replace(/[−–—]/g, '-')
            .replace(/[×*·]/g, 'x').replace(/÷/g, ':').replace(/^\+/, '').replace(/\.$/, '');
        if (/^-?\d+(\.\d+)?$/.test(t)) { t = String(parseFloat(t)); }
        return t;
    }

    function calculJuste(q, r) {
        var a = calculNormal(r);
        return !!a && [q.reponse].concat(q.accepte || []).some(function (x) { return calculNormal(x) === a; });
    }

    /** Les choix de droite d'un « relier », sans doublon, dans l'ordre alphabétique. */
    function droitesDe(q) {
        var vues = [];
        (q.paires || []).forEach(function (p) { if (vues.indexOf(p[1]) === -1) { vues.push(p[1]); } });
        return vues.sort(function (a, b) { return String(a).localeCompare(String(b), 'fr'); });
    }

    /** L'ordre d'affichage d'un « ordre » : mélangé, mais toujours le même pour une question. */
    function ordreAffiche(q) {
        var n = (q.elements || []).length, idx = [];
        for (var i = 0; i < n; i++) { idx.push(i); }
        var graine = 0;
        String(q.q || '').split('').forEach(function (c) { graine = (graine * 31 + c.charCodeAt(0)) % 9973; });
        for (var k = n - 1; k > 0; k--) {
            graine = (graine * 7919 + 13) % 9973;
            var j = graine % (k + 1);
            var t = idx[k]; idx[k] = idx[j]; idx[j] = t;
        }
        // Jamais déjà dans l'ordre : ce serait la réponse.
        if (n > 1 && idx.every(function (x, i) { return x === i; })) { idx.push(idx.shift()); }
        return idx;
    }

    /** Les mots d'une dictée : minuscules, accents gardés, sans ponctuation. */
    function motsDictee(texte) {
        return String(texte || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/œ/g, 'oe')
            .replace(/[«»"“”!?;:,.()[\]…]/g, ' ').split(/\s+/).filter(Boolean);
    }

    /** Les fautes d'une dictée : mots oubliés, en trop ou mal écrits (distance entre les deux listes). */
    function fautesDictee(attendu, donne) {
        var a = motsDictee(attendu), b = motsDictee(donne);
        var ligne = [];
        for (var j = 0; j <= b.length; j++) { ligne.push(j); }
        for (var i = 1; i <= a.length; i++) {
            var avant = ligne[0];
            ligne[0] = i;
            for (var k = 1; k <= b.length; k++) {
                var garde = ligne[k];
                ligne[k] = Math.min(ligne[k] + 1, ligne[k - 1] + 1, avant + (a[i - 1] === b[k - 1] ? 0 : 1));
                avant = garde;
            }
        }
        return ligne[b.length];
    }

    function nombreDeMots(texte) { return String(texte || '').split(/\s+/).filter(function (m) { return /[a-zà-ÿ0-9]/i.test(m); }).length; }

    /** Ce qu'elle a répondu, en texte, pour le corrigé et le suivi. */
    function reponseEnTexte(q, r) {
        if (r == null || r === '') { return ''; }
        if (q.type === 'trous') { return (r || []).map(function (x) { return x || '…'; }).join(' · '); }
        if (q.type === 'vrai-faux') { return r === 'vrai' ? 'Vrai' : r === 'faux' ? 'Faux' : ''; }
        if (q.type === 'choix') { return q.options[r] || ''; }
        if (q.type === 'schema') {
            return (q.trous || []).map(function (k, i) { return 'case ' + (i + 1) + ' : ' + (r[k] ? NOMS[r[k]] : '…'); }).join(' · ');
        }
        if (q.type === 'papier') { return r.fini ? 'dessin fait sur la feuille' : ''; }
        if (q.type === 'relier') {
            return (q.paires || []).map(function (p, i) { return p[0] + ' → ' + ((r || [])[i] || '…'); }).join(' · ');
        }
        if (q.type === 'ordre') {
            return (q.elements || []).map(function (e, i) { return ((r || [])[i] || '?') + '. ' + e; })
                .sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); }).join(' · ');
        }
        if (q.type === 'production') { return (r && r.texte) || ''; }
        return String(r);
    }

    function bonneReponse(q) {
        if (q.corrige) { return q.corrige; }
        if (q.type === 'trous') { return decouper(q.texte).trous.map(function (t) { return t.reponses[0]; }).join(' · '); }
        if (q.type === 'vrai-faux') { return q.vrai ? 'Vrai' : 'Faux'; }
        if (q.type === 'choix') { return q.options[q.bonne]; }
        if (q.type === 'saisie' || q.type === 'calcul') { return q.reponse; }
        if (q.type === 'relier') { return q.paires.map(function (p) { return p[0] + ' → ' + p[1]; }).join(' · '); }
        if (q.type === 'ordre') { return q.elements.map(function (e, i) { return (i + 1) + '. ' + e; }).join(' · '); }
        if (q.type === 'dictee') { return q.texte; }
        if (q.type === 'production') { return q.exemple || ''; }
        if (q.type === 'schema') {
            return q.trous.map(function (k, i) { return 'case ' + (i + 1) + ' : ' + NOMS[symboleA(q.circuit, k)]; }).join(' · ');
        }
        return '';
    }

    /** { pts, max, detail } pour une question. */
    function corriger(q, r) {
        var max = q.points, pts = 0, detail = {};
        if (q.type === 'saisie') {
            pts = saisieJuste(q.reponse, q.accepte, r, q.exact) ? max : 0;
        } else if (q.type === 'trous') {
            var trous = decouper(q.texte).trous, justes = 0;
            detail.trous = trous.map(function (t, i) {
                var donne = (r || [])[i] || '';
                var ok = saisieJuste(t.reponses[0], t.reponses.slice(1), donne, !!q.exact);
                if (ok) { justes++; }
                return { donne: donne, attendu: t.reponses[0], ok: ok };
            });
            pts = max * justes / trous.length;
        } else if (q.type === 'redaction') {
            var c = compact(r);
            detail.idees = (q.idees || []).map(function (idee) {
                var ok = !!c && ideeTrouvee(c, idee);
                if (ok) { pts += idee.points; }
                return { texte: idee.texte, points: idee.points, ok: ok };
            });
        } else if (q.type === 'vrai-faux') {
            pts = r === (q.vrai ? 'vrai' : 'faux') ? max : 0;
        } else if (q.type === 'choix') {
            pts = r === q.bonne ? max : 0;
        } else if (q.type === 'schema') {
            var bons = 0;
            detail.cases = q.trous.map(function (k) {
                var attendu = symboleA(q.circuit, k), donne = (r || {})[k] || null;
                if (donne === attendu) { bons++; }
                return { cle: k, donne: donne, attendu: attendu, ok: donne === attendu };
            });
            pts = max * bons / q.trous.length;
        } else if (q.type === 'papier') {
            var coches = (r && r.coches) || [];
            pts = max * coches.filter(Boolean).length / q.criteres.length;
        } else if (q.type === 'calcul') {
            pts = calculJuste(q, r) ? max : 0;
        } else if (q.type === 'relier') {
            var liees = 0;
            detail.paires = q.paires.map(function (p, i) {
                var donne = (r || [])[i] || '';
                if (donne === p[1]) { liees++; }
                return { gauche: p[0], donne: donne, attendu: p[1], ok: donne === p[1] };
            });
            pts = max * liees / q.paires.length;
        } else if (q.type === 'ordre') {
            var places = 0;
            detail.rangs = q.elements.map(function (e, i) {
                var donne = Number((r || [])[i]) || null;
                if (donne === i + 1) { places++; }
                return { element: e, donne: donne, attendu: i + 1, ok: donne === i + 1 };
            });
            pts = max * places / q.elements.length;
        } else if (q.type === 'dictee') {
            if (r && String(r).trim()) {
                detail.fautes = fautesDictee(q.texte, r);
                pts = Math.max(0, max - detail.fautes * (q.parFaute || 0.5));
            }
        } else if (q.type === 'production') {
            var texteP = (r && r.texte) || '';
            if (texteP.trim()) {
                detail.mots = nombreDeMots(texteP);
                detail.assez = detail.mots >= (q.mots || 0);
                var cochesP = ((r && r.coches) || []).filter(Boolean).length;
                pts = max * (cochesP + (detail.assez ? 1 : 0)) / (q.criteres.length + 1);
            }
        }
        pts = Math.min(max, quart(pts));
        return { pts: pts, max: max, detail: detail };
    }

    function repondue(q, r) {
        if (r == null || r === '') { return false; }
        if (q.type === 'trous') { return (r || []).some(function (x) { return x && String(x).trim(); }); }
        if (q.type === 'schema') { return q.trous.some(function (k) { return r[k]; }); }
        if (q.type === 'papier') { return !!r.fini; }
        if (q.type === 'relier' || q.type === 'ordre') { return (r || []).some(function (x) { return x; }); }
        if (q.type === 'production') { return !!(r.texte && r.texte.trim()); }
        if (typeof r === 'string') { return !!r.trim(); }
        return true;
    }

    /* ============================================================
       Les schémas de circuit
       ============================================================ */

    var NOMS = {
        pile: 'Pile',
        lampe: 'Lampe',
        'inter-ouvert': 'Interrupteur ouvert',
        'inter-ferme': 'Interrupteur fermé',
        moteur: 'Moteur',
        del: 'DEL'
    };
    var PALETTE = ['pile', 'lampe', 'inter-ouvert', 'inter-ferme', 'moteur', 'del'];
    var TRAIT = '<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">';

    /** Un symbole normalisé, horizontal, centré en (0, 0), de −18 à 18. */
    function symbole(nom) {
        var point = function (x) { return '<circle cx="' + x + '" cy="0" r="2.5" fill="currentColor" stroke="none"/>'; };
        switch (nom) {
        case 'pile':
            return TRAIT + '<path d="M-18 0 H-6 M6 0 H18"/><line x1="-6" y1="-14" x2="-6" y2="14"/>' +
                '<line x1="6" y1="-7" x2="6" y2="7" stroke-width="6"/></g>' +
                '<text x="-13" y="-15" font-size="13" font-weight="700" text-anchor="middle">+</text>' +
                '<text x="14" y="-10" font-size="13" font-weight="700" text-anchor="middle">−</text>';
        case 'lampe':
            return TRAIT + '<path d="M-18 0 H-12 M12 0 H18"/><circle cx="0" cy="0" r="12"/>' +
                '<path d="M-8.5 -8.5 L8.5 8.5 M8.5 -8.5 L-8.5 8.5"/></g>';
        case 'inter-ouvert':
            return TRAIT + '<path d="M-18 0 H-10 M10 0 H18 M-10 0 L9 -12"/></g>' + point(-10) + point(10);
        case 'inter-ferme':
            return TRAIT + '<path d="M-18 0 H18"/></g>' + point(-10) + point(10);
        case 'moteur':
            return TRAIT + '<path d="M-18 0 H-12 M12 0 H18"/><circle cx="0" cy="0" r="12"/></g>' +
                '<text x="0" y="5" font-size="14" font-weight="700" text-anchor="middle">M</text>';
        case 'del':
            return TRAIT + '<path d="M-18 0 H-8 M8 0 H18 M-8 -9 L-8 9 L8 0 Z M8 -9 L8 9"/>' +
                '<path d="M0 -11 l6 -7 m-4 0 h4 v4 M6 -9 l6 -7 m-4 0 h4 v4"/></g>';
        }
        return '';
    }

    function elementDe(v) { return typeof v === 'string' ? { s: v } : (v || {}); }

    /** Le plan : chaque élément avec sa place (x, y, vertical) et sa case. */
    function planCircuit(def) {
        var places = [], fils = [], noeuds = [], larg = 320, haut, yBas, xG;
        var bas = (def.bas || ['pile']).map(elementDe);
        var m = bas.length;
        var xp = { 1: [160], 2: [133, 187], 3: [106, 160, 214] }[m] || [160];
        var lampe = 0;

        if (def.montage === 'derivation') {
            var br = (def.branches || []).map(elementDe), n = br.length;
            var ys = br.map(function (x, b) { return 40 + 60 * b; });
            yBas = 40 + 60 * n; xG = 50; haut = yBas + 40;
            br.forEach(function (e, b) {
                fils.push([[50, ys[b]], [270, ys[b]]]);
                places.push({ cle: 'branche-' + b, e: e, x: 160, y: ys[b], nom: e.s === 'lampe' ? 'L' + (++lampe) : null, nomX: 160, nomY: ys[b] - 20 });
                if (b > 0) { noeuds.push([50, ys[b]], [270, ys[b]]); }
            });
            fils.push([[50, ys[0]], [50, yBas], [270, yBas], [270, ys[0]]]);
            if (def.gauche) {
                var yg = (ys[n - 1] + yBas) / 2;
                places.push({ cle: 'gauche', e: elementDe(def.gauche), x: 50, y: yg, vertical: true, nom: 'K', nomX: 28, nomY: yg + 5 });
            }
        } else {
            var hautes = (def.haut || []).map(elementDe), k = hautes.length;
            yBas = 150; xG = 40; haut = 200;
            fils.push([[40, 50], [280, 50], [280, 150], [40, 150], [40, 50]]);
            hautes.forEach(function (e, i) {
                var x = Math.round(40 + 240 * (i + 0.5) / k);
                places.push({ cle: 'haut-' + i, e: e, x: x, y: 50, nom: e.s === 'lampe' ? 'L' + (++lampe) : null, nomX: x, nomY: 26 });
            });
            // court: [i] : un fil relie les deux bornes de l'élément i (court-circuit).
            (def.court || []).forEach(function (i) {
                var x = Math.round(40 + 240 * (i + 0.5) / k);
                fils.push([[x - 30, 50], [x - 30, 82], [x + 30, 82], [x + 30, 50]]);
                noeuds.push([x - 30, 50], [x + 30, 50]);
            });
            if (def.gauche) {
                places.push({ cle: 'gauche', e: elementDe(def.gauche), x: 40, y: 100, vertical: true, nom: 'K', nomX: 18, nomY: 105 });
            }
        }
        bas.forEach(function (e, j) {
            places.push({ cle: 'bas-' + j, e: e, x: xp[j], y: yBas, nom: e.texte || null, nomX: xp[j], nomY: yBas + 34 });
        });
        return { places: places, fils: fils, noeuds: noeuds, vue: '0 0 ' + larg + ' ' + haut, yBas: yBas, xG: xG, xp: xp };
    }

    function symboleA(def, cle) {
        var p = planCircuit(def).places.filter(function (x) { return x.cle === cle; })[0];
        return p ? p.e.s : null;
    }

    /**
     * Le SVG du circuit. o.trous : les cases vides ; o.choix : ce qu'elle y a
     * mis ; o.marques : { cle: 'bon' | 'faux' } ; o.actif : les cases se touchent.
     */
    function circuitSVG(def, o) {
        o = o || {};
        var p = planCircuit(def), trous = o.trous || [], choix = o.choix || {}, s = '';
        s += '<svg class="cb-circuit" viewBox="' + p.vue + '" role="img" aria-label="' + (o.label || 'Schéma du circuit') + '">';
        s += TRAIT + p.fils.map(function (f) {
            return '<path d="M' + f.map(function (pt) { return pt[0] + ' ' + pt[1]; }).join(' L') + '"/>';
        }).join('') + '</g>';
        p.noeuds.forEach(function (n) { s += '<circle cx="' + n[0] + '" cy="' + n[1] + '" r="3.5" fill="currentColor"/>'; });
        if (def.fleche) {
            var xf = Math.round((p.xG + p.xp[0] - 18) / 2);
            s += '<path d="M' + xf + ' ' + p.yBas + ' l10 -5 v10 z" style="fill:var(--rose)"/>' +
                '<text x="' + (xf + 6) + '" y="' + (p.yBas - 9) + '" font-size="13" font-weight="700" text-anchor="middle" style="fill:var(--rose)">I</text>';
        }
        p.places.forEach(function (pl) {
            var numero = trous.indexOf(pl.cle);
            var tr = 'translate(' + pl.x + ' ' + pl.y + ')' + (pl.vertical ? ' rotate(90)' : '');
            s += '<g transform="' + tr + '"><rect class="cb-masque" x="-19" y="-17" width="38" height="34"/></g>';
            if (numero === -1) {
                s += '<g transform="' + tr + '">' + symbole(pl.e.s) + '</g>';
                if (pl.nom) { s += '<text x="' + pl.nomX + '" y="' + pl.nomY + '" font-size="13" font-weight="700" text-anchor="middle">' + pl.nom + '</text>'; }
                return;
            }
            var mis = choix[pl.cle] || null, marque = (o.marques || {})[pl.cle];
            var classe = 'cb-case' + (mis ? ' cb-case-pleine' : '') + (marque ? ' cb-case-' + marque : '');
            var attributs = o.actif
                ? ' tabindex="0" role="button" data-case="' + pl.cle + '" aria-label="Case ' + (numero + 1) + ' : ' + (mis ? NOMS[mis] : 'vide') + '. Touche pour choisir le symbole."'
                : '';
            s += '<g class="' + classe + '"' + attributs + '>';
            s += '<rect class="cb-case-cadre" x="' + (pl.x - 20) + '" y="' + (pl.y - 20) + '" width="40" height="40" rx="6"/>';
            if (mis) {
                s += '<g transform="' + tr + '">' + symbole(mis) + '</g>';
            } else {
                s += '<text x="' + pl.x + '" y="' + (pl.y + 6) + '" font-size="18" font-weight="800" text-anchor="middle">?</text>';
            }
            var xn = pl.vertical ? pl.x + 30 : pl.x + 26, yn = pl.vertical ? pl.y - 22 : pl.y - 22;
            s += '<circle class="cb-case-num" cx="' + xn + '" cy="' + yn + '" r="9"/>' +
                '<text x="' + xn + '" y="' + (yn + 4) + '" font-size="11" font-weight="800" text-anchor="middle" class="cb-case-num-texte">' + (numero + 1) + '</text>';
            s += '</g>';
        });
        return s + '</svg>';
    }

    function petitSymbole(nom) {
        return '<svg viewBox="-22 -22 44 44" aria-hidden="true" class="cb-mini">' + symbole(nom) + '</svg>';
    }

    /* ============================================================
       Résultats gardés
       ============================================================ */

    function resultats() { return lireJSON(CLE_RESULTATS) || {}; }

    function garderResultat(cle, r) {
        var tous = resultats();
        tous[cle] = (tous[cle] || []).concat([r]).slice(-GARDER);
        ecrireJSON(CLE_RESULTATS, tous);
    }

    function dernier(cle) {
        var l = resultats()[cle] || [];
        return l.length ? l[l.length - 1] : null;
    }

    /** Ligne pour js/suivi.js (ou sa file, s'il n'est pas encore chargé). */
    function signaler(ligne) {
        ligne.date = Date.now();
        if (window.KarniellaSuivi) { window.KarniellaSuivi.noter(ligne); return; }
        try {
            var file = JSON.parse(window.localStorage.getItem('karniella-suivi-file')) || [];
            file.push(ligne);
            window.localStorage.setItem('karniella-suivi-file', JSON.stringify(file.slice(-300)));
        } catch (err) { /* pas de suivi */ }
    }

    /* ============================================================
       Écran de départ
       ============================================================ */

    function ecranDepart() {
        arreterVerrou();
        zone.innerHTML = '';
        var entete = el('header', 'cb-entete');
        entete.appendChild(el('p', 'cb-matiere', nomMatiere() + ' · 5e'));
        entete.appendChild(el('h1', '', '📝 Composition blanche'));
        entete.appendChild(el('p', 'cb-intro',
            'Comme le jour de la composition : sans cahier, sans aide, en temps limité. Le chat et la recherche sont fermés.'));
        zone.appendChild(entete);

        var conseils = el('div', 'cb-conseils');
        conseils.appendChild(el('h2', '', '✍️ Avant de commencer'));
        var ul = el('ul');
        ['Lis tout le sujet avant d\'écrire.',
            'Écris des phrases complètes, avec les mots du cours.',
            'Pour un schéma : les symboles normalisés, à la règle.',
            'Garde 5 minutes pour te relire.'].forEach(function (t) { ul.appendChild(el('li', '', t)); });
        conseils.appendChild(ul);
        zone.appendChild(conseils);

        var enCours = lireJSON(CLE_EN_COURS);
        var sujetEnCours = enCours && enCours.matiere === matiere ? (enCours.sujetErreurs || sujetDe(enCours.sujet)) : null;
        if (sujetEnCours) {
            var reprise = el('div', 'cb-reprise');
            reprise.appendChild(el('p', '', '⏱ Tu as une composition en cours : ' + sujetEnCours.titre +
                (enCours.exo != null ? ', exercice ' + (enCours.exo + 1) : '') + '.'));
            reprise.appendChild(bouton('Reprendre', 'cb-bouton cb-principal', function () { reprendre(enCours); }));
            zone.appendChild(reprise);
        }

        var aReecrire = carnetDuJour().length;
        var plusTard = 0;
        var P = window.KarniellaProgression;
        if (P && P.carnet) {
            plusTard = P.carnet().filter(function (e) {
                return e.origine === 'composition' && String(e.ref || '').indexOf(matiere + '/') === 0;
            }).length - aReecrire;
        }
        if (aReecrire) {
            var carteErreurs = el('section', 'cb-sujet cb-erreurs');
            carteErreurs.appendChild(el('h2', '', '📒 Mes erreurs à réécrire'));
            carteErreurs.appendChild(el('p', 'cb-derniere', aReecrire + (aReecrire > 1 ? ' questions ratées reviennent' : ' question ratée revient') +
                ' aujourd\'hui. Réécris-' + (aReecrire > 1 ? 'les' : 'la') + ' sans aide.'));
            carteErreurs.appendChild(bouton('Les réécrire · ' + DUREE_ERREURS + ' min', 'cb-bouton cb-principal', function () {
                var s = sujetErreurs();
                if (s) { commencer(s, null); } else { ecranDepart(); }
            }));
            zone.appendChild(carteErreurs);
        } else if (plusTard > 0) {
            zone.appendChild(el('p', 'cb-intro', '📒 ' + plusTard + (plusTard > 1 ? ' erreurs reviendront' : ' erreur reviendra') +
                ' les prochains jours, pour les réécrire.'));
        }

        data.sujets.forEach(function (sujet) {
            var carte = el('section', 'cb-sujet');
            carte.appendChild(el('h2', '', sujet.titre));
            var d = dernier(cleDe(sujet, null));
            carte.appendChild(el('p', 'cb-derniere', d
                ? 'Dernière note : ' + nombre(d.note) + ' / 20, le ' + new Date(d.date).toLocaleDateString('fr-FR') + '.'
                : 'Pas encore fait.'));
            carte.appendChild(bouton('Composition complète · ' + sujet.duree + ' min', 'cb-bouton cb-principal', function () {
                commencer(sujet, null);
            }));
            var exos = el('div', 'cb-exos');
            exos.appendChild(el('p', 'cb-exos-titre', 'Ou un seul exercice :'));
            var rangee = el('div', 'cb-exos-boutons');
            sujet.exercices.forEach(function (ex, i) {
                var de = dernier(cleDe(sujet, i));
                var b = bouton(ex.titre.replace(/^Exercice (\d) — /, '$1. ') + ' · ' + dureeExo(sujet, i) + ' min', 'cb-bouton cb-secondaire', function () { commencer(sujet, i); });
                if (de) { b.appendChild(el('span', 'cb-mini-note', ' ' + nombre(de.note) + '/' + nombre(de.max))); }
                rangee.appendChild(b);
            });
            exos.appendChild(rangee);
            carte.appendChild(exos);
            var imp = el('a', 'cb-imprimer', '🖨️ Imprimer le sujet (pour composer sur papier)');
            imp.href = 'composition.html?matiere=' + encodeURIComponent(matiere) + '&sujet=' + encodeURIComponent(sujet.id) + '&imprimer=1';
            carte.appendChild(imp);
            zone.appendChild(carte);
        });

        var retour = el('a', 'cb-retour', '← Retour à ' + nomMatiere());
        retour.href = matiere + '.html';
        zone.appendChild(retour);
    }

    /* ============================================================
       L'épreuve
       ============================================================ */

    function commencer(sujet, exo) {
        var duree = (exo == null ? sujet.duree : dureeExo(sujet, exo)) * 60000;
        etat = { matiere: matiere, sujet: sujet.id, exo: exo, debut: Date.now(), fin: Date.now() + duree, reponses: {} };
        // Le sujet des erreurs change chaque jour : on le garde tel quel pour la reprise.
        if (sujet.id === 'erreurs') { etat.sujetErreurs = sujet; }
        sauver();
        epreuve();
    }

    function reprendre(e) {
        etat = e;
        if (etat.rendu || Date.now() >= etat.fin) { rendre(); return; }
        epreuve();
    }

    function sauver() { if (etat) { ecrireJSON(CLE_EN_COURS, etat); } }

    function verrou(ferme) {
        document.body.classList.toggle('quiz-en-cours', ferme);
        document.dispatchEvent(new CustomEvent('karniella:quiz-verrou', { detail: { ferme: ferme } }));
    }

    function arreterVerrou() {
        window.clearInterval(tic);
        if (document.body.classList.contains('quiz-en-cours')) { verrou(false); }
    }

    function idQ(ie, iq) { return 'e' + ie + 'q' + iq; }

    function epreuve() {
        var sujet = sujetDe(etat.sujet);
        zone.innerHTML = '';
        verrou(true);

        var barre = el('div', 'cb-barre');
        var chrono = el('span', 'cb-chrono', '⏱ ' + minutes(etat.fin - Date.now()));
        chrono.setAttribute('role', 'timer');
        barre.appendChild(chrono);
        barre.appendChild(el('span', 'cb-barre-titre', sujet.titre + (etat.exo != null ? ' · exercice ' + (etat.exo + 1) : '')));
        var rendreB = bouton('Rendre ma copie', 'cb-bouton cb-principal', function () { confirmer(); });
        barre.appendChild(rendreB);
        zone.appendChild(barre);

        var message = el('p', 'cb-verrou-message');
        message.setAttribute('role', 'status');
        message.hidden = true;
        zone.appendChild(message);

        exercicesDe(sujet, etat.exo).forEach(function (x) {
            zone.appendChild(rendreExercice(x.ex, x.i));
        });

        var fin = el('div', 'cb-fin-epreuve');
        fin.appendChild(el('p', '', 'Relis-toi : orthographe, unités (V), phrases complètes.'));
        fin.appendChild(bouton('Rendre ma copie', 'cb-bouton cb-principal', function () { confirmer(); }));
        var confirmation = el('div', 'cb-confirmation');
        confirmation.hidden = true;
        fin.appendChild(confirmation);
        zone.appendChild(fin);

        function majChrono() {
            var reste = etat.fin - Date.now();
            chrono.textContent = '⏱ ' + minutes(reste);
            chrono.classList.toggle('cb-chrono-fin', reste < 5 * 60000);
            if (reste <= 0) { window.clearInterval(tic); rendre(); }
        }
        window.clearInterval(tic);
        tic = window.setInterval(majChrono, 1000);
        majChrono();
        window.scrollTo(0, 0);

        function confirmer() {
            var vides = 0;
            exercicesDe(sujet, etat.exo).forEach(function (x) {
                x.ex.questions.forEach(function (q, iq) { if (!repondue(q, etat.reponses[idQ(x.i, iq)])) { vides++; } });
            });
            if (!vides) { rendre(); return; }
            confirmation.innerHTML = '';
            confirmation.hidden = false;
            confirmation.appendChild(el('p', '', 'Il te reste ' + vides + (vides > 1 ? ' questions' : ' question') +
                ' sans réponse. Tu as encore du temps : écris ce que tu sais, même une partie.'));
            confirmation.appendChild(bouton('Continuer', 'cb-bouton cb-principal', function () { confirmation.hidden = true; }));
            confirmation.appendChild(bouton('Rendre quand même', 'cb-bouton cb-secondaire', function () { rendre(); }));
            confirmation.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
    }

    document.addEventListener('karniella:lecon-fermee', function () {
        var m = zone.querySelector('.cb-verrou-message');
        if (!m) { return; }
        m.hidden = false;
        m.textContent = '🔒 Le chat et la recherche sont fermés pendant la composition. Comme en classe !';
        window.setTimeout(function () { m.hidden = true; }, 5000);
    });

    /** Le texte d'étude, le tableau, la figure et la situation d'un exercice. */
    function supports(ex, cible) {
        if (ex.contexte) { cible.appendChild(el('p', 'cb-contexte', ex.contexte)); }
        if (ex.document) {
            var doc = el('div', 'cb-document');
            if (ex.document.titre) { doc.appendChild(el('p', 'cb-document-titre', ex.document.titre)); }
            String(ex.document.texte || '').split(/\n\s*\n/).forEach(function (para, i, tous) {
                var p = el('p', 'cb-paragraphe');
                if (tous.length > 1) { p.appendChild(el('span', 'cb-numero', '§ ' + (i + 1) + ' ')); }
                p.appendChild(document.createTextNode(para.trim()));
                doc.appendChild(p);
            });
            if (ex.document.source) { doc.appendChild(el('p', 'cb-source', ex.document.source)); }
            cible.appendChild(doc);
        }
        if (ex.tableau) { cible.appendChild(tableauDe(ex.tableau)); }
        if (ex.figure) { cible.appendChild(figureDe(ex.figure)); }
    }

    function tableauDe(t) {
        var bloc = el('div', 'cb-tableau');
        var table = el('table');
        if (t.titre) { table.appendChild(el('caption', '', t.titre)); }
        var tr = el('tr');
        (t.entetes || []).forEach(function (e) { tr.appendChild(el('th', '', e)); });
        var thead = el('thead');
        thead.appendChild(tr);
        table.appendChild(thead);
        var tbody = el('tbody');
        (t.lignes || []).forEach(function (l) {
            var ligne = el('tr');
            l.forEach(function (c) { ligne.appendChild(el('td', '', c)); });
            tbody.appendChild(ligne);
        });
        table.appendChild(tbody);
        bloc.appendChild(table);
        if (t.source) { bloc.appendChild(el('p', 'cb-source', t.source)); }
        return bloc;
    }

    /** Une figure du sujet : un SVG écrit dans les données (js/composition.js n'en reçoit pas d'ailleurs). */
    function svgPropre(svg) {
        return String(svg || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+=/gi, ' data-x=');
    }

    function figureDe(f) {
        var fig = el('figure', 'cb-figure');
        var d = el('div', 'cb-figure-dessin');
        d.innerHTML = svgPropre(f.svg);
        fig.appendChild(d);
        if (f.legende) { fig.appendChild(el('figcaption', '', f.legende)); }
        return fig;
    }

    function rendreExercice(ex, ie) {
        var sec = el('section', 'cb-exercice');
        if (ex.langue) { sec.setAttribute('lang', ex.langue); }
        var h = el('h2', '', ex.titre);
        h.appendChild(el('span', 'cb-points', ' (' + nombre(ex.points) + ' points)'));
        sec.appendChild(h);
        supports(ex, sec);
        var ol = el('ol', 'cb-questions');
        ex.questions.forEach(function (q, iq) {
            var li = el('li', 'cb-question');
            var enonce = el('p', 'cb-enonce', q.q);
            enonce.appendChild(el('span', 'cb-points', ' (' + nombre(q.points) + ' pt' + (q.points > 1 ? 's' : '') + ')'));
            li.appendChild(enonce);
            if (q.figure) { li.appendChild(figureDe(q.figure)); }
            li.appendChild(champ(q, idQ(ie, iq), ex.langue));
            ol.appendChild(li);
        });
        sec.appendChild(ol);
        return sec;
    }

    function champ(q, id, langue) {
        var r = etat.reponses;
        var bloc = el('div', 'cb-champ');
        var anglais = /^en/.test(langue || '');
        if (q.type === 'calcul') {
            var calc = el('input', 'cb-saisie cb-calcul');
            calc.type = 'text';
            calc.value = r[id] || '';
            calc.setAttribute('inputmode', 'text');
            calc.setAttribute('autocomplete', 'off');
            calc.setAttribute('spellcheck', 'false');
            calc.setAttribute('aria-label', 'Résultat');
            calc.placeholder = 'Le résultat';
            calc.addEventListener('input', function () { r[id] = calc.value; sauver(); });
            bloc.appendChild(calc);
        } else if (q.type === 'relier') {
            r[id] = r[id] || q.paires.map(function () { return ''; });
            var droites = droitesDe(q);
            var grille = el('div', 'cb-relier');
            q.paires.forEach(function (p, i) {
                var lab = el('label', 'cb-relier-ligne');
                lab.appendChild(el('span', 'cb-relier-gauche', p[0]));
                var sel = el('select', 'cb-relier-choix');
                var vide = el('option', '', anglais ? '— choose —' : '— choisis —');
                vide.value = '';
                sel.appendChild(vide);
                droites.forEach(function (d) {
                    var o = el('option', '', d);
                    o.value = d;
                    sel.appendChild(o);
                });
                sel.value = r[id][i] || '';
                sel.addEventListener('change', function () { r[id][i] = sel.value; sauver(); });
                lab.appendChild(sel);
                grille.appendChild(lab);
            });
            bloc.appendChild(grille);
        } else if (q.type === 'ordre') {
            r[id] = r[id] || q.elements.map(function () { return ''; });
            var liste = el('div', 'cb-ordre');
            ordreAffiche(q).forEach(function (i) {
                var lab = el('label', 'cb-ordre-ligne');
                var sel = el('select', 'cb-ordre-rang');
                sel.setAttribute('aria-label', (anglais ? 'Position of: ' : 'Rang de : ') + q.elements[i]);
                var vide = el('option', '', '…');
                vide.value = '';
                sel.appendChild(vide);
                q.elements.forEach(function (e, k) {
                    var o = el('option', '', String(k + 1));
                    o.value = String(k + 1);
                    sel.appendChild(o);
                });
                sel.value = r[id][i] ? String(r[id][i]) : '';
                sel.addEventListener('change', function () { r[id][i] = sel.value ? Number(sel.value) : ''; sauver(); });
                lab.appendChild(sel);
                lab.appendChild(el('span', '', q.elements[i]));
                liste.appendChild(lab);
            });
            bloc.appendChild(liste);
        } else if (q.type === 'dictee') {
            bloc.appendChild(lecteurDictee(q));
            var dic = el('textarea', 'cb-redaction cb-dictee');
            dic.rows = 7;
            dic.value = r[id] || '';
            dic.placeholder = 'Écris la dictée ici.';
            dic.setAttribute('aria-label', 'Ta dictée');
            dic.setAttribute('spellcheck', 'false');
            dic.setAttribute('autocorrect', 'off');
            dic.setAttribute('autocapitalize', 'off');
            dic.addEventListener('input', function () { r[id] = dic.value; sauver(); });
            bloc.appendChild(dic);
        } else if (q.type === 'production') {
            r[id] = r[id] || { texte: '', coches: [] };
            var prod = el('textarea', 'cb-redaction cb-production');
            prod.rows = 10;
            prod.value = r[id].texte || '';
            prod.placeholder = anglais ? 'Write your text here.' : 'Écris ton texte ici.';
            prod.setAttribute('aria-label', q.q);
            var compte = el('p', 'cb-compte');
            function compter() {
                var n = nombreDeMots(prod.value);
                compte.textContent = n + ' mot' + (n > 1 ? 's' : '') + ' · ' + 'au moins ' + q.mots;
                compte.classList.toggle('cb-compte-ok', n >= q.mots);
            }
            prod.addEventListener('input', function () { r[id].texte = prod.value; sauver(); compter(); });
            compter();
            bloc.appendChild(prod);
            bloc.appendChild(compte);
        } else if (q.type === 'saisie') {
            var input = el('input', 'cb-saisie');
            input.type = 'text';
            input.value = r[id] || '';
            input.setAttribute('autocomplete', 'off');
            input.setAttribute('spellcheck', 'false');
            input.setAttribute('aria-label', q.q);
            input.addEventListener('input', function () { r[id] = input.value; sauver(); });
            bloc.appendChild(input);
        } else if (q.type === 'trous') {
            var dec = decouper(q.texte), p = el('p', 'cb-texte-trous');
            r[id] = r[id] || dec.trous.map(function () { return ''; });
            dec.trous.forEach(function (t, i) {
                p.appendChild(document.createTextNode(t.avant));
                var c = el('input', 'cb-trou');
                c.type = 'text';
                c.value = r[id][i] || '';
                c.size = Math.max(8, t.reponses[0].length + 2);
                c.setAttribute('autocomplete', 'off');
                c.setAttribute('spellcheck', 'false');
                c.setAttribute('aria-label', 'Trou ' + (i + 1));
                c.addEventListener('input', function () { r[id][i] = c.value; sauver(); });
                p.appendChild(c);
            });
            p.appendChild(document.createTextNode(dec.fin));
            bloc.appendChild(p);
        } else if (q.type === 'redaction') {
            var ta = el('textarea', 'cb-redaction');
            ta.rows = 3;
            ta.value = r[id] || '';
            ta.placeholder = 'Écris une ou deux phrases complètes.';
            ta.setAttribute('aria-label', q.q);
            ta.addEventListener('input', function () { r[id] = ta.value; sauver(); });
            bloc.appendChild(ta);
        } else if (q.type === 'vrai-faux' || q.type === 'choix') {
            var options = q.type === 'vrai-faux'
                ? (anglais ? [['vrai', 'True'], ['faux', 'False']] : [['vrai', 'Vrai'], ['faux', 'Faux']])
                : q.options.map(function (o, i) { return [i, o]; });
            var groupe = el('div', 'cb-choix' + (q.type === 'vrai-faux' ? ' cb-vf' : ''));
            groupe.setAttribute('role', 'radiogroup');
            options.forEach(function (o) {
                var lab = el('label', 'cb-option');
                var radio = el('input');
                radio.type = 'radio';
                radio.name = id;
                radio.checked = r[id] === o[0];
                radio.addEventListener('change', function () { r[id] = o[0]; sauver(); });
                lab.appendChild(radio);
                lab.appendChild(el('span', '', o[1]));
                groupe.appendChild(lab);
            });
            bloc.appendChild(groupe);
        } else if (q.type === 'schema') {
            bloc.appendChild(schemaACompleter(q, id));
        } else if (q.type === 'papier') {
            bloc.appendChild(el('p', 'cb-papier', '✏️ Fais ce dessin sur ta feuille, avec une règle. À la fin, tu le compareras au modèle.'));
            var lab2 = el('label', 'cb-option cb-fini');
            var coche = el('input');
            coche.type = 'checkbox';
            r[id] = r[id] || { fini: false, coches: [] };
            coche.checked = !!r[id].fini;
            coche.addEventListener('change', function () { r[id].fini = coche.checked; sauver(); });
            lab2.appendChild(coche);
            lab2.appendChild(el('span', '', 'J\'ai fini mon dessin.'));
            bloc.appendChild(lab2);
        }
        return bloc;
    }

    /** La dictée en morceaux de 3 à 7 mots, coupés après la ponctuation. */
    function morceauxDictee(texte) {
        var morceaux = [], courant = [];
        String(texte || '').split(/\s+/).filter(Boolean).forEach(function (mot) {
            courant.push(mot);
            var coupe = /[.!?;:]$/.test(mot) || (/,$/.test(mot) && courant.length >= 3) || courant.length >= 7;
            if (coupe) { morceaux.push(courant.join(' ')); courant = []; }
        });
        if (courant.length) { morceaux.push(courant.join(' ')); }
        return morceaux;
    }

    /** Ce que dit la voix pour un morceau : la ponctuation est dite, comme en classe. */
    var PONCTUATION = { ',': 'virgule', '.': 'point', '?': 'point d\'interrogation', '!': 'point d\'exclamation', ';': 'point-virgule', ':': 'deux points' };
    function avecPonctuation(morceau) {
        return morceau.replace(/\s*([,.?!;:])(?=\s|$)/g, function (t, c) {
            return ', ' + PONCTUATION[c] + (c === ',' || c === ';' || c === ':' ? ',' : '.');
        });
    }

    /** La voix lit la dictée : une fois en entier, puis morceau par morceau. */
    function lecteurDictee(q) {
        var bloc = el('div', 'cb-dictee-lecteur');
        var synth = window.speechSynthesis;
        if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') {
            bloc.appendChild(el('p', 'cb-aide-schema', 'Cet appareil ne lit pas à voix haute. Demande à un adulte de te lire la dictée : elle est dans le corrigé de « Imprimer le sujet ».'));
            return bloc;
        }
        var morceaux = morceauxDictee(q.texte);
        var i = 0;
        var info = el('p', 'cb-dictee-info');
        function voix() {
            var fr = synth.getVoices().filter(function (v) { return /^fr/i.test(v.lang); });
            return fr.filter(function (v) { return /fr[-_]FR/i.test(v.lang); })[0] || fr[0] || null;
        }
        function dire(texte, vitesse) {
            synth.cancel();
            var u = new window.SpeechSynthesisUtterance(texte);
            u.lang = 'fr-FR';
            u.rate = vitesse || 0.8;
            var v = voix();
            if (v) { u.voice = v; }
            synth.speak(u);
        }
        function maj() {
            info.textContent = i === 0 ? 'Écoute d\'abord tout le texte, sans écrire.'
                : i < morceaux.length ? 'Morceau ' + i + ' sur ' + morceaux.length + '.'
                    : 'Dernier morceau. Écoute tout encore une fois pour te relire.';
            suivant.disabled = i >= morceaux.length;
            repeter.disabled = i === 0;
        }
        var tout = bouton('🔊 Écouter tout le texte', 'cb-bouton cb-secondaire', function () { dire(q.texte, 0.9); });
        var suivant = bouton('▶️ Morceau suivant', 'cb-bouton cb-principal', function () {
            if (i < morceaux.length) { i++; dire(avecPonctuation(morceaux[i - 1])); maj(); }
        });
        var repeter = bouton('🔁 Répéter', 'cb-bouton cb-secondaire', function () {
            if (i > 0) { dire(avecPonctuation(morceaux[i - 1])); }
        });
        var boutons = el('div', 'cb-dictee-boutons');
        [tout, suivant, repeter].forEach(function (b) { boutons.appendChild(b); });
        bloc.appendChild(boutons);
        bloc.appendChild(info);
        maj();
        return bloc;
    }

    /** Les mots du texte juste, marqués s'ils manquent ou sont mal écrits dans sa dictée. */
    function alignerDictee(attendu, donne) {
        function jetons(t) {
            return String(t || '').split(/\s+/).filter(function (m) { return motsDictee(m).length; })
                .map(function (m) { return { vu: m, cle: motsDictee(m).join(' ') }; });
        }
        var a = jetons(attendu), b = jetons(donne);
        var d = [];
        for (var i = 0; i <= a.length; i++) {
            d.push([]);
            for (var j = 0; j <= b.length; j++) {
                d[i][j] = i === 0 ? j : j === 0 ? i
                    : Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1].cle === b[j - 1].cle ? 0 : 1));
            }
        }
        var sortie = [];
        i = a.length; j = b.length;
        while (i > 0) {
            if (j > 0 && d[i][j] === d[i - 1][j - 1] + (a[i - 1].cle === b[j - 1].cle ? 0 : 1)) {
                sortie.unshift({ mot: a[i - 1].vu, ok: a[i - 1].cle === b[j - 1].cle, ecrit: b[j - 1].vu });
                i--; j--;
            } else if (j > 0 && d[i][j] === d[i][j - 1] + 1) {
                j--;
            } else {
                sortie.unshift({ mot: a[i - 1].vu, ok: false, ecrit: '' });
                i--;
            }
        }
        return sortie;
    }

    function schemaACompleter(q, id) {
        var r = etat.reponses;
        r[id] = r[id] || {};
        var bloc = el('div', 'cb-schema');
        var dessin = el('div', 'cb-schema-dessin');
        var palette = el('div', 'cb-palette');
        palette.hidden = true;
        var active = null;

        function dessiner() {
            dessin.innerHTML = circuitSVG(q.circuit, { trous: q.trous, choix: r[id], actif: true, label: 'Schéma à compléter' });
        }
        function ouvrir(cle) {
            active = cle;
            palette.innerHTML = '';
            palette.hidden = false;
            palette.appendChild(el('p', 'cb-palette-titre', 'Case ' + (q.trous.indexOf(cle) + 1) + ' : choisis le symbole.'));
            var grille = el('div', 'cb-palette-grille');
            PALETTE.forEach(function (nom) {
                var b = bouton('', 'cb-symbole' + (r[id][cle] === nom ? ' cb-symbole-choisi' : ''), function () {
                    r[id][active] = nom;
                    sauver();
                    palette.hidden = true;
                    dessiner();
                    var c = dessin.querySelector('[data-case="' + active + '"]');
                    if (c) { c.focus(); }
                });
                b.innerHTML = petitSymbole(nom);
                b.appendChild(el('span', '', NOMS[nom]));
                grille.appendChild(b);
            });
            palette.appendChild(grille);
            var premier = palette.querySelector('button');
            if (premier) { premier.focus(); }
        }
        dessin.addEventListener('click', function (e) {
            var c = e.target.closest ? e.target.closest('[data-case]') : null;
            if (c) { ouvrir(c.getAttribute('data-case')); }
        });
        dessin.addEventListener('keydown', function (e) {
            var c = e.target.closest ? e.target.closest('[data-case]') : null;
            if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ouvrir(c.getAttribute('data-case')); }
        });
        dessiner();
        bloc.appendChild(el('p', 'cb-aide-schema', 'Touche une case « ? », puis choisis le symbole.'));
        bloc.appendChild(dessin);
        bloc.appendChild(palette);
        return bloc;
    }

    /* ============================================================
       La correction
       ============================================================ */

    function rendre() {
        window.clearInterval(tic);
        var sujet = sujetDe(etat.sujet);
        var papiers = [];
        exercicesDe(sujet, etat.exo).forEach(function (x) {
            x.ex.questions.forEach(function (q, iq) {
                if (q.type === 'papier' || (q.type === 'production' && repondue(q, etat.reponses[idQ(x.i, iq)]))) {
                    papiers.push({ q: q, id: idQ(x.i, iq), langue: x.ex.langue });
                }
            });
        });
        etat.rendu = etat.rendu || Date.now();
        sauver();
        verrou(false);
        if (papiers.length) { comparerDessins(sujet, papiers); } else { resultat(sujet); }
    }

    /** Le modèle d'un dessin sur papier : un SVG écrit dans le sujet, ou un circuit. */
    function modeleSVG(q) {
        if (q.modele && q.modele.svg) { return svgPropre(q.modele.svg); }
        return circuitSVG(q.modele || q.circuit, { label: 'Le schéma modèle' });
    }

    /** Avant la note : elle compare son dessin au modèle, relit son texte, et coche ce qui est juste. */
    function comparerDessins(sujet, papiers) {
        zone.innerHTML = '';
        var dessins = papiers.some(function (pa) { return pa.q.type === 'papier'; });
        var textes = papiers.some(function (pa) { return pa.q.type === 'production'; });
        zone.appendChild(el('h1', 'cb-titre-correction', dessins && textes ? '✏️ Ton dessin et ton texte, avant ta note'
            : dessins ? '✏️ Ton dessin, avant ta note' : '✏️ Ton texte, avant ta note'));
        zone.appendChild(el('p', 'cb-intro', dessins
            ? 'Pose ta feuille à côté de l\'écran. Coche seulement ce qui est juste sur TON travail.'
            : 'Relis ton texte. Coche seulement ce qui est vrai pour TON texte.'));
        papiers.forEach(function (pa) {
            var r = etat.reponses[pa.id] = etat.reponses[pa.id] || { fini: false, coches: [] };
            r.coches = r.coches || [];
            var bloc = el('section', 'cb-exercice');
            if (pa.langue) { bloc.setAttribute('lang', pa.langue); }
            bloc.appendChild(el('p', 'cb-enonce', pa.q.q));
            if (pa.q.type === 'papier') {
                var fig = el('figure', 'cb-modele');
                fig.innerHTML = modeleSVG(pa.q);
                fig.appendChild(el('figcaption', '', (pa.q.modele && pa.q.modele.legende) || 'Le modèle.'));
                bloc.appendChild(fig);
            } else {
                bloc.appendChild(el('p', 'cb-ta-copie', r.texte));
                var n = nombreDeMots(r.texte);
                bloc.appendChild(el('p', n >= pa.q.mots ? 'cb-ok' : 'cb-ko', (n >= pa.q.mots ? '✓ ' : '✗ ') + n + ' mots (il en faut au moins ' + pa.q.mots + ').'));
                if (pa.q.exemple) {
                    var ex = el('details', 'cb-exemple');
                    ex.appendChild(el('summary', '', 'Voir un exemple de bon texte'));
                    ex.appendChild(el('p', '', pa.q.exemple));
                    bloc.appendChild(ex);
                }
            }
            var liste = el('ul', 'cb-criteres');
            pa.q.criteres.forEach(function (c, i) {
                var li = el('li');
                var lab = el('label', 'cb-option');
                var coche = el('input');
                coche.type = 'checkbox';
                coche.checked = !!r.coches[i];
                coche.addEventListener('change', function () { r.coches[i] = coche.checked; sauver(); });
                lab.appendChild(coche);
                lab.appendChild(el('span', '', c));
                li.appendChild(lab);
                liste.appendChild(li);
            });
            bloc.appendChild(liste);
            zone.appendChild(bloc);
        });
        zone.appendChild(bouton('Voir ma note', 'cb-bouton cb-principal', function () { resultat(sujet); }));
        window.scrollTo(0, 0);
    }

    function appreciation(sur20) {
        if (sur20 >= 16) { return 'Excellent ! Tu es prête pour la composition.'; }
        if (sur20 >= 12) { return 'Bien. Relis tes erreurs ci-dessous, et vise 16.'; }
        if (sur20 >= 10) { return 'La moyenne. Relis chaque correction, puis refais ce sujet dans 2 jours.'; }
        return 'Pas encore. Relis la leçon de chaque erreur, puis refais ce sujet dans 2 jours : tu vas progresser.';
    }

    function resultat(sujet) {
        var exos = exercicesDe(sujet, etat.exo);
        var total = 0, max = 0, details = [], perdus = {}, blocs = [];
        exos.forEach(function (x) {
            var ptsEx = 0;
            var corrections = x.ex.questions.map(function (q, iq) {
                var r = etat.reponses[idQ(x.i, iq)];
                var c = corriger(q, r);
                ptsEx += c.pts;
                if (c.pts < c.max && q.lecon) { perdus[q.lecon] = (perdus[q.lecon] || 0) + (c.max - c.pts); }
                details.push({
                    q: String(q.q).slice(0, 200),
                    r: reponseEnTexte(q, r).slice(0, 400) || '—',
                    b: bonneReponse(q).slice(0, 300),
                    ok: c.pts >= c.max,
                    p: c.pts,
                    m: c.max
                });
                return { q: q, r: r, c: c };
            });
            total += ptsEx;
            max += x.ex.points;
            blocs.push({ ex: x.ex, pts: quart(ptsEx), corrections: corrections });
        });
        total = quart(total);
        var sur20 = max ? total * 20 / max : 0;
        var cle = cleDe(sujet, etat.exo);
        var avant = etat.noteFaite || sujet.id === 'erreurs' ? null : dernier(cle);
        var duree = Math.round(((etat.rendu || Date.now()) - etat.debut) / 1000);

        if (!etat.noteFaite) {
            etat.noteFaite = true;
            garderResultat(cle, {
                note: total,
                max: max,
                date: Date.now(),
                duree: duree,
                genre: sujet.id === 'erreurs' ? 'erreurs' : etat.exo == null ? 'complete' : genreDe(sujet.exercices[etat.exo], etat.exo)
            });
            signaler({
                type: 'quiz',
                page: 'composition/' + cle,
                matiere: matiere,
                score: Math.round(total * 4),
                total: Math.round(max * 4),
                duree: Math.min(duree, 86400),
                details: details
            });
            // Le carnet d'erreurs : une question pas entièrement juste revient demain.
            var P = window.KarniellaProgression;
            if (P && P.carnetNoter) {
                var carnet = [];
                exos.forEach(function (x) {
                    x.ex.questions.forEach(function (q, iq) {
                        var c = corriger(q, etat.reponses[idQ(x.i, iq)]);
                        carnet.push({ origine: 'composition', lecon: q.lecon || null, ref: q.ref || (matiere + '/' + sujet.id), q: q.q, ok: c.pts >= c.max });
                    });
                });
                P.carnetNoter(carnet);
            }
            document.dispatchEvent(new CustomEvent('karniella:composition-finie', {
                detail: { cle: cle, note: total, max: max, details: details }
            }));
        }
        ecrireJSON(CLE_EN_COURS, null);

        zone.innerHTML = '';
        var tete = el('section', 'cb-note');
        tete.appendChild(el('p', 'cb-note-titre', sujet.titre + (etat.exo != null ? ' · exercice ' + (etat.exo + 1) : '')));
        var grande = el('p', 'cb-note-valeur', nombre(total) + ' / ' + nombre(max));
        tete.appendChild(grande);
        if (etat.exo != null) { tete.appendChild(el('p', 'cb-note-sur20', 'Soit ' + nombre(Math.round(sur20 * 4) / 4) + ' / 20.')); }
        if (avant && avant.max === max) {
            var ecart = quart(total - avant.note);
            tete.appendChild(el('p', 'cb-progres', ecart > 0 ? '📈 +' + nombre(ecart) + ' point' + (ecart > 1 ? 's' : '') + ' depuis la dernière fois !'
                : ecart < 0 ? 'La dernière fois : ' + nombre(avant.note) + '. Relis bien les corrections.' : 'Comme la dernière fois.'));
        }
        tete.appendChild(el('p', 'cb-appreciation', appreciation(sur20)));
        zone.appendChild(tete);

        var aRevoir = Object.keys(perdus).sort(function (a, b) { return perdus[b] - perdus[a]; });
        if (aRevoir.length) {
            var revoir = el('section', 'cb-revoir');
            revoir.appendChild(el('h2', '', '📚 Les leçons à revoir'));
            var ul = el('ul');
            aRevoir.forEach(function (id) {
                var li = el('li');
                var a = el('a', '', titreLecon(id));
                a.href = id + '.html';
                li.appendChild(a);
                li.appendChild(el('span', 'cb-perdus', ' : ' + nombre(quart(perdus[id])) + ' point' + (perdus[id] > 1 ? 's' : '') + ' perdu' + (perdus[id] > 1 ? 's' : '')));
                ul.appendChild(li);
            });
            revoir.appendChild(ul);
            zone.appendChild(revoir);
        }

        blocs.forEach(function (b) {
            var sec = el('section', 'cb-exercice cb-corrige');
            var h = el('h2', '', b.ex.titre);
            h.appendChild(el('span', 'cb-points', ' ' + nombre(b.pts) + ' / ' + nombre(b.ex.points)));
            sec.appendChild(h);
            if (b.ex.langue) { sec.setAttribute('lang', b.ex.langue); }
            if (b.ex.document || b.ex.tableau || b.ex.figure) {
                var relire = el('details', 'cb-relire');
                relire.appendChild(el('summary', '', 'Relire le document'));
                supports(b.ex, relire);
                sec.appendChild(relire);
            } else if (b.ex.contexte) { sec.appendChild(el('p', 'cb-contexte', b.ex.contexte)); }
            var ol = el('ol', 'cb-questions');
            b.corrections.forEach(function (x) { ol.appendChild(corrigeQuestion(x.q, x.r, x.c)); });
            sec.appendChild(ol);
            zone.appendChild(sec);
        });

        var actions = el('div', 'cb-actions');
        actions.appendChild(bouton('Refaire ce sujet', 'cb-bouton cb-principal', function () { commencer(sujet, etat.exo); }));
        actions.appendChild(bouton('Choisir un autre sujet', 'cb-bouton cb-secondaire', function () { etat = null; ecranDepart(); window.scrollTo(0, 0); }));
        zone.appendChild(actions);
        window.scrollTo(0, 0);
    }

    function corrigeQuestion(q, r, c) {
        var juste = c.pts >= c.max, rien = c.pts === 0;
        var li = el('li', 'cb-question ' + (juste ? 'cb-juste' : rien ? 'cb-faux' : 'cb-partiel'));
        var enonce = el('p', 'cb-enonce', q.q);
        enonce.appendChild(el('span', 'cb-score', ' ' + (juste ? '✓ ' : rien ? '✗ ' : '◐ ') + nombre(c.pts) + ' / ' + nombre(c.max)));
        li.appendChild(enonce);

        if (q.type === 'trous') {
            var ul = el('ul', 'cb-detail');
            c.detail.trous.forEach(function (t, i) {
                ul.appendChild(el('li', t.ok ? 'cb-ok' : 'cb-ko', (t.ok ? '✓ ' : '✗ ') + 'Trou ' + (i + 1) + ' : ' +
                    (t.donne ? '« ' + t.donne + ' »' : 'vide') + (t.ok ? '' : ' → ' + t.attendu)));
            });
            li.appendChild(ul);
        } else if (q.type === 'schema') {
            var marques = {};
            c.detail.cases.forEach(function (k) { marques[k.cle] = k.ok ? 'bon' : 'faux'; });
            var fig = el('div', 'cb-schema-dessin');
            fig.innerHTML = circuitSVG(q.circuit, { trous: q.trous, choix: r || {}, marques: marques, label: 'Ton schéma corrigé' });
            li.appendChild(fig);
            var ul2 = el('ul', 'cb-detail');
            c.detail.cases.forEach(function (k, i) {
                ul2.appendChild(el('li', k.ok ? 'cb-ok' : 'cb-ko', (k.ok ? '✓ ' : '✗ ') + 'Case ' + (i + 1) + ' : ' +
                    (k.donne ? NOMS[k.donne] : 'vide') + (k.ok ? '' : ' → il fallait : ' + NOMS[k.attendu])));
            });
            li.appendChild(ul2);
        } else if (q.type === 'papier') {
            var coches = (r && r.coches) || [];
            var ul3 = el('ul', 'cb-detail');
            q.criteres.forEach(function (cr, i) { ul3.appendChild(el('li', coches[i] ? 'cb-ok' : 'cb-ko', (coches[i] ? '✓ ' : '✗ ') + cr)); });
            li.appendChild(ul3);
        } else if (q.type === 'relier' || q.type === 'ordre') {
            var ul5 = el('ul', 'cb-detail');
            if (q.type === 'relier') {
                c.detail.paires.forEach(function (p) {
                    ul5.appendChild(el('li', p.ok ? 'cb-ok' : 'cb-ko', (p.ok ? '✓ ' : '✗ ') + p.gauche + ' → ' +
                        (p.donne || 'vide') + (p.ok ? '' : ' (il fallait : ' + p.attendu + ')')));
                });
            } else {
                c.detail.rangs.forEach(function (x) {
                    ul5.appendChild(el('li', x.ok ? 'cb-ok' : 'cb-ko', (x.ok ? '✓ ' : '✗ ') + x.element + ' : ' +
                        (x.donne ? 'n° ' + x.donne : 'vide') + (x.ok ? '' : ' (il fallait : n° ' + x.attendu + ')')));
                });
            }
            li.appendChild(ul5);
        } else if (q.type === 'dictee') {
            var f = c.detail.fautes;
            li.appendChild(el('p', 'cb-ta-reponse', f == null ? 'Tu n\'as rien écrit.'
                : f === 0 ? 'Aucune faute. Bravo !' : f + ' faute' + (f > 1 ? 's' : '') + ' (− ' + nombre(q.parFaute || 0.5) + ' pt par faute).'));
            if (f) {
                li.appendChild(el('p', 'cb-legende-dictee', 'Les mots en rouge sont oubliés ou mal écrits :'));
                var texte = el('p', 'cb-dictee-corrigee');
                alignerDictee(q.texte, r).forEach(function (m) {
                    var s = el('span', m.ok ? '' : 'cb-mot-faux', m.mot);
                    if (!m.ok) { s.title = m.ecrit ? 'Tu as écrit : ' + m.ecrit : 'Oublié'; }
                    texte.appendChild(s);
                    texte.appendChild(document.createTextNode(' '));
                });
                li.appendChild(texte);
                var copie = el('details', 'cb-exemple');
                copie.appendChild(el('summary', '', 'Revoir ta dictée'));
                copie.appendChild(el('p', 'cb-ta-copie', r));
                li.appendChild(copie);
            }
            return li;
        } else if (q.type === 'production') {
            var tp = (r && r.texte) || '';
            if (!tp.trim()) { li.appendChild(el('p', 'cb-ta-reponse', 'Tu n\'as rien écrit.')); }
            var cochesP = (r && r.coches) || [];
            var ul6 = el('ul', 'cb-detail');
            if (tp.trim()) {
                ul6.appendChild(el('li', c.detail.assez ? 'cb-ok' : 'cb-ko', (c.detail.assez ? '✓ ' : '✗ ') + c.detail.mots + ' mots (au moins ' + q.mots + ')'));
            }
            q.criteres.forEach(function (cr, i) { ul6.appendChild(el('li', cochesP[i] ? 'cb-ok' : 'cb-ko', (cochesP[i] ? '✓ ' : '✗ ') + cr)); });
            li.appendChild(ul6);
            if (q.exemple) {
                var exP = el('details', 'cb-exemple');
                exP.appendChild(el('summary', '', 'Un exemple de bon texte'));
                exP.appendChild(el('p', '', q.exemple));
                li.appendChild(exP);
            }
            return li;
        } else {
            li.appendChild(el('p', 'cb-ta-reponse', 'Ta réponse : ' + (reponseEnTexte(q, r) || '(rien)')));
            if (q.type === 'redaction') {
                var ul4 = el('ul', 'cb-detail');
                c.detail.idees.forEach(function (idee) {
                    ul4.appendChild(el('li', idee.ok ? 'cb-ok' : 'cb-ko', (idee.ok ? '✓ ' : '✗ ') + idee.texte + ' (' + nombre(idee.points) + ')'));
                });
                li.appendChild(ul4);
            }
        }
        if (q.type === 'papier' && q.modele && q.modele.svg) {
            var m = el('figure', 'cb-modele');
            m.innerHTML = modeleSVG(q);
            m.appendChild(el('figcaption', '', q.modele.legende || 'Le modèle.'));
            li.appendChild(m);
        }
        var bonne = bonneReponse(q);
        if (bonne && q.type !== 'papier') {
            var p = el('p', 'cb-bonne');
            p.appendChild(el('strong', '', juste ? 'Le cours : ' : 'La bonne réponse : '));
            p.appendChild(document.createTextNode(bonne));
            li.appendChild(p);
        }
        return li;
    }

    /* ============================================================
       Le sujet à imprimer
       ============================================================ */

    function feuille(sujet) {
        document.body.classList.add('cb-impression');
        zone.innerHTML = '';
        var outils = el('div', 'cb-outils');
        var retour = el('a', 'cb-retour', '← Composition blanche');
        retour.href = 'composition.html?matiere=' + encodeURIComponent(matiere);
        outils.appendChild(retour);
        var lab = el('label', 'cb-option');
        var avec = el('input');
        avec.type = 'checkbox';
        avec.checked = true;
        lab.appendChild(avec);
        lab.appendChild(el('span', '', 'Avec le corrigé (page à part)'));
        outils.appendChild(lab);
        outils.appendChild(bouton('🖨️ Imprimer', 'cb-bouton cb-principal', function () { window.print(); }));
        zone.appendChild(outils);

        var page = el('article', 'cb-feuille');
        var tete = el('header', 'cb-feuille-tete');
        tete.appendChild(el('h1', '', sujet.titre + ' — ' + nomMatiere() + ' 5e'));
        tete.appendChild(el('p', '', 'Durée : ' + sujet.duree + ' min · Sans document · Note : ______ / 20'));
        tete.appendChild(el('p', '', 'Nom : ________________________   Date : ______________'));
        page.appendChild(tete);

        // Des lignes en bordures : l'impression n'affiche pas les fonds.
        function lignes(n) {
            var d = el('div', 'cb-lignes');
            for (var k = 0; k < n; k++) { d.appendChild(el('div', 'cb-ligne')); }
            return d;
        }
        sujet.exercices.forEach(function (ex) {
            var sec = el('section', 'cb-exercice');
            if (ex.langue) { sec.setAttribute('lang', ex.langue); }
            var anglais = /^en/.test(ex.langue || '');
            sec.appendChild(el('h2', '', ex.titre + ' (' + nombre(ex.points) + ' points)'));
            supports(ex, sec);
            var ol = el('ol', 'cb-questions');
            ex.questions.forEach(function (q) {
                var li = el('li', 'cb-question');
                li.appendChild(el('p', 'cb-enonce', q.q + ' (' + nombre(q.points) + ' pt' + (q.points > 1 ? 's' : '') + ')'));
                if (q.figure) { li.appendChild(figureDe(q.figure)); }
                if (q.type === 'calcul') {
                    li.appendChild(lignes(2));
                } else if (q.type === 'relier') {
                    var droites = droitesDe(q);
                    var tab = el('table', 'cb-relier-papier');
                    var n = Math.max(q.paires.length, droites.length);
                    for (var k = 0; k < n; k++) {
                        var tr = el('tr');
                        tr.appendChild(el('td', '', q.paires[k] ? (k + 1) + '. ' + q.paires[k][0] + '  •' : ''));
                        tr.appendChild(el('td', '', droites[k] ? '•  ' + String.fromCharCode(97 + k) + ') ' + droites[k] : ''));
                        tab.appendChild(tr);
                    }
                    li.appendChild(tab);
                } else if (q.type === 'ordre') {
                    var ul = el('ul', 'cb-ordre-papier');
                    ordreAffiche(q).forEach(function (i) { ul.appendChild(el('li', '', '☐  ' + q.elements[i])); });
                    li.appendChild(ul);
                } else if (q.type === 'dictee') {
                    li.appendChild(el('p', 'cb-aide-schema', 'Un adulte lit le texte (il est dans le corrigé) : une fois en entier, puis morceau par morceau.'));
                    li.appendChild(lignes(Math.ceil(nombreDeMots(q.texte) / 8) + 2));
                } else if (q.type === 'production') {
                    li.appendChild(lignes(Math.ceil((q.mots || 60) / 8) + 3));
                } else if (q.type === 'vrai-faux' && anglais) {
                    li.appendChild(el('p', '', '☐ True      ☐ False'));
                } else if (q.type === 'trous') {
                    var dec = decouper(q.texte), t = '';
                    dec.trous.forEach(function (x) { t += x.avant + ' ______________ '; });
                    li.appendChild(el('p', 'cb-texte-trous', t + dec.fin));
                } else if (q.type === 'saisie') {
                    li.appendChild(lignes(1));
                } else if (q.type === 'redaction') {
                    li.appendChild(lignes(3));
                } else if (q.type === 'vrai-faux') {
                    li.appendChild(el('p', '', '☐ Vrai      ☐ Faux'));
                } else if (q.type === 'choix') {
                    li.appendChild(el('p', '', q.options.map(function (o) { return '☐ ' + o; }).join('      ')));
                } else if (q.type === 'schema') {
                    li.appendChild(el('p', 'cb-aide-schema', 'Dessine le bon symbole dans chaque case numérotée.'));
                    var d = el('div', 'cb-schema-dessin');
                    d.innerHTML = circuitSVG(q.circuit, { trous: q.trous, label: 'Schéma à compléter' });
                    li.appendChild(d);
                } else if (q.type === 'papier') {
                    li.appendChild(el('div', 'cb-cadre-dessin'));
                }
                ol.appendChild(li);
            });
            sec.appendChild(ol);
            page.appendChild(sec);
        });
        zone.appendChild(page);

        var corr = el('article', 'cb-feuille cb-feuille-corrige');
        corr.appendChild(el('h1', '', 'Corrigé et barème — ' + sujet.titre));
        sujet.exercices.forEach(function (ex) {
            var sec = el('section', 'cb-exercice');
            if (ex.langue) { sec.setAttribute('lang', ex.langue); }
            sec.appendChild(el('h2', '', ex.titre + ' (' + nombre(ex.points) + ' points)'));
            var ol = el('ol', 'cb-questions');
            ex.questions.forEach(function (q) {
                var li = el('li', 'cb-question');
                li.appendChild(el('p', 'cb-enonce', q.q));
                if (q.type === 'redaction') {
                    var ul = el('ul', 'cb-detail');
                    q.idees.forEach(function (i) { ul.appendChild(el('li', '', i.texte + ' : ' + nombre(i.points) + ' pt')); });
                    li.appendChild(ul);
                } else if (q.type === 'dictee') {
                    li.appendChild(el('p', 'cb-ta-copie', q.texte));
                    li.appendChild(el('p', '', 'Barème : ' + nombre(q.points) + ' pts, moins ' + nombre(q.parFaute || 0.5) + ' pt par faute (0 au minimum).'));
                } else if (q.type === 'production') {
                    var ul3 = el('ul', 'cb-detail');
                    var part = nombre(quart(q.points / (q.criteres.length + 1)));
                    ul3.appendChild(el('li', '', 'Au moins ' + q.mots + ' mots : ' + part + ' pt'));
                    q.criteres.forEach(function (c) { ul3.appendChild(el('li', '', c + ' : ' + part + ' pt')); });
                    li.appendChild(ul3);
                    if (q.exemple) { li.appendChild(el('p', 'cb-ta-copie', 'Exemple : ' + q.exemple)); }
                } else if (q.type === 'papier' || q.type === 'schema') {
                    var d = el('div', 'cb-schema-dessin');
                    d.innerHTML = q.type === 'papier' ? modeleSVG(q) : circuitSVG(q.circuit, { label: 'Le schéma juste' });
                    li.appendChild(d);
                    if (q.type === 'papier') {
                        var ul2 = el('ul', 'cb-detail');
                        q.criteres.forEach(function (c) { ul2.appendChild(el('li', '', c + ' : ' + nombre(q.points / q.criteres.length) + ' pt')); });
                        li.appendChild(ul2);
                    }
                }
                var b = bonneReponse(q);
                if (b && q.type !== 'papier' && q.type !== 'dictee' && q.type !== 'production') { li.appendChild(el('p', 'cb-bonne', b + ' (' + nombre(q.points) + ' pt' + (q.points > 1 ? 's' : '') + ')')); }
                ol.appendChild(li);
            });
            sec.appendChild(ol);
            corr.appendChild(sec);
        });
        zone.appendChild(corr);
        avec.addEventListener('change', function () { corr.classList.toggle('cb-sans', !avec.checked); });
    }

    /* ============================================================
       Démarrage
       ============================================================ */

    function demarrer() {
        if (!zone) { return; }
        window.fetch('../data/compositions/' + encodeURIComponent(matiere) + '.json')
            .then(function (r) { if (!r.ok) { throw new Error('absent'); } return r.json(); })
            .then(function (d) {
                data = d;
                document.title = 'Composition blanche · ' + nomMatiere() + ' - Révisions Karniella';
                if (params.get('erreurs')) {
                    var enCoursE = lireJSON(CLE_EN_COURS);
                    if (enCoursE && enCoursE.matiere === matiere && enCoursE.sujet === 'erreurs' && enCoursE.sujetErreurs) { reprendre(enCoursE); return; }
                    var se = sujetErreurs();
                    if (se) { commencer(se, null); return; }
                }
                var sujet = params.get('sujet') ? sujetDe(params.get('sujet')) : null;
                if (sujet && params.get('imprimer')) { feuille(sujet); return; }
                if (params.get('lancer')) {
                    var exo = params.get('exo') ? Number(params.get('exo')) - 1 : null;
                    var enCours = lireJSON(CLE_EN_COURS);
                    // Le programme du jour demande un genre (js/accueil.js) :
                    // l'exercice en cours s'il est de ce genre, sinon le moins récent.
                    var genre = params.get('genre');
                    if (genre && !sujet && exo == null) {
                        var sujetEnCours = enCours && enCours.matiere === matiere && enCours.exo != null && enCours.sujet !== 'erreurs' ? sujetDe(enCours.sujet) : null;
                        var gEnCours = sujetEnCours && sujetEnCours.exercices[enCours.exo] ? genreDe(sujetEnCours.exercices[enCours.exo], enCours.exo) : null;
                        if (gEnCours && (genre === 'restitution') === (gEnCours === 'restitution')) {
                            sujet = sujetEnCours;
                            exo = enCours.exo;
                        } else {
                            var pris = exoAuChoix(genre) || exoAuChoix(genre === 'restitution' ? 'autre' : 'restitution');
                            if (pris) { sujet = pris.sujet; exo = pris.exo; }
                        }
                    }
                    // Sans sujet (le programme du jour, js/accueil.js) : celui en cours,
                    // sinon celui fait le moins récemment.
                    if (!sujet && enCours && enCours.matiere === matiere && enCours.exo === exo && enCours.sujet !== 'erreurs') {
                        sujet = sujetDe(enCours.sujet);
                    }
                    if (!sujet) { sujet = sujetAuChoix(exo); }
                    if (!sujet) { ecranDepart(); return; }
                    if (exo != null && !sujet.exercices[exo]) { exo = null; }
                    if (enCours && enCours.matiere === matiere && String(enCours.sujet) === String(sujet.id) && enCours.exo === exo) {
                        reprendre(enCours);
                    } else {
                        commencer(sujet, exo);
                    }
                    return;
                }
                ecranDepart();
            })
            .catch(function () {
                zone.innerHTML = '';
                zone.appendChild(el('p', 'cb-intro', 'Pas encore de composition blanche pour cette matière.'));
                var a = el('a', 'cb-retour', '← Accueil');
                a.href = '../index.html';
                zone.appendChild(a);
            });
    }

    window.KarniellaComposition = {
        compact: compact,
        corriger: corriger,
        bonneReponse: bonneReponse,
        ordreAffiche: ordreAffiche,
        droitesDe: droitesDe,
        fautesDictee: fautesDictee,
        circuitSVG: circuitSVG,
        resultats: resultats
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', demarrer);
    } else {
        demarrer();
    }
})();
