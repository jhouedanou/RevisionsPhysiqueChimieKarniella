/**
 * accueil.js — Construit le sommaire des leçons et la recherche.
 *
 * Le catalogue vit dans js/programme-5e.js, généré depuis
 * data/programme-5e.json par `npm run build:programme`. Ce fichier-ci ne fait
 * que l'afficher : ajouter une leçon ne demande jamais d'y toucher.
 *
 * Le sommaire est groupé par matière. Les matières encore vides ne prennent
 * PAS un bloc chacune — elles sont réunies sur une ligne en bas de page.
 * Six blocs vides sur huit rendraient la page plus lourde, pas plus claire.
 *
 * Au-dessus du sommaire : la série de jours, l'objectif du jour et la leçon à
 * reprendre. En dessous : les badges (js/badges.js). Les deux restent cachés
 * tant que js/progression.js n'est pas là, ou si le navigateur refuse le
 * stockage — sans suivi, une série à 0 découragerait plus qu'autre chose.
 */
(function () {
    'use strict';

    var ICONE_DEFAUT = '📄';

    function $(id) { return document.getElementById(id); }

    /** Minuscules sans accents, pour comparer une recherche à un titre. */
    function normaliser(texte) {
        return String(texte || '')
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .trim()
            .toLowerCase();
    }

    /* ============================================================
       Progression — le module arrive de façon asynchrone
       ============================================================ */

    /**
     * Leçons ouvertes et score moyen d'une matière, comptés sur les leçons du
     * programme. (Le résumé de progression.js compte aussi la page sommaire de
     * la matière : « 1/3 vues » pour deux leçons.)
     */
    function avancementMatiere(matiere) {
        if (!window.KarniellaProgression) { return null; }
        var pages = window.KarniellaProgression.pages();
        var pretes = (matiere.lecons || []).filter(function (l) { return l.statut === 'prete'; });
        if (!pretes.length) { return null; }

        var vues = 0, somme = 0, notes = 0;
        pretes.forEach(function (l) {
            var p = pages[l.id];
            if (!p) { return; }
            if (p.visites > 0) { vues++; }
            if (p.meilleurScore !== null) { somme += p.meilleurScore; notes++; }
        });
        if (!vues) { return null; }
        return { vues: vues, total: pretes.length, score: notes ? Math.round(somme / notes) : null };
    }

    function scoreLecon(url) {
        if (!window.KarniellaProgression) { return null; }
        var slug = String(url || '').split('/').pop().replace(/\.html$/, '');
        var suivi = window.KarniellaProgression.pourPage(slug);
        if (!suivi || suivi.meilleurScore === null) { return null; }
        return '🎯 ' + suivi.meilleurScore + '%';
    }

    /** La leçon a-t-elle été lue jusqu'au bout ? (js/lecon-5e.js, suivi de lecture) */
    function leconLue(id) {
        if (!window.KarniellaProgression) { return false; }
        var suivi = window.KarniellaProgression.pourPage(id);
        return !!(suivi && suivi.lue);
    }

    /* ============================================================
       Rendu
       ============================================================ */

    /** Une carte de leçon. Un <a> quand la page existe, un <div> sinon. */
    function carteLecon(lecon) {
        var li = document.createElement('li');
        var prete = lecon.statut === 'prete';

        var carte = document.createElement(prete ? 'a' : 'div');
        carte.className = prete ? 'carte' : 'carte a-venir';
        if (prete) { carte.href = '5e/' + lecon.id + '.html'; }

        var icone = document.createElement('span');
        icone.className = 'icone';
        icone.setAttribute('aria-hidden', 'true');
        icone.textContent = prete ? (lecon.icone || ICONE_DEFAUT) : '⏳';
        carte.appendChild(icone);

        var titre = document.createElement('span');
        titre.className = 'titre';
        titre.textContent = lecon.titre;
        carte.appendChild(titre);

        var sous = document.createElement('span');
        sous.className = 'sous';
        sous.textContent = prete ? (lecon.sousTitre || '') : 'à venir';
        if (sous.textContent) { carte.appendChild(sous); }

        var score = prete ? scoreLecon(lecon.id) : null;
        if (score) {
            var badge = document.createElement('span');
            badge.className = 'score-lecon';
            badge.textContent = score;
            badge.setAttribute('title', 'Ton meilleur score au quiz');
            carte.appendChild(badge);
        }

        li.appendChild(carte);

        // La mission : un vrai lien, À CÔTÉ de celui de la carte (un lien dans
        // un lien n'est pas atteignable au clavier, et un doigt qui tombait à
        // côté ouvrait la leçon). Seulement une fois la leçon lue jusqu'au bout.
        if (prete && lecon.mission && leconLue(lecon.id)) {
            var mission = document.createElement('a');
            mission.className = 'mission-lecon';
            mission.href = '5e/mission.html?id=' + encodeURIComponent(lecon.id);
            mission.textContent = '🚀 Mission 3 min';
            mission.setAttribute('aria-label', 'Mission 3 min : ' + lecon.titre);
            mission.setAttribute('title', 'Une version express : une histoire, trois cartes, un quiz');
            carte.classList.add('avec-mission');
            li.appendChild(mission);
        }
        li.dataset.recherche = normaliser(
            lecon.titre + ' ' + (lecon.sousTitre || '') + ' ' +
            (lecon.description || '') + ' ' + notionsDe(lecon.id)
        );
        return li;
    }

    /**
     * Titres des notions d'une leçon, tirés de l'index du chat.
     *
     * Sans eux, la recherche ne porterait que sur les titres de leçon : taper
     * « canteen » ou « dissolution » ne trouverait rien, alors que c'est
     * précisément ce qu'on cherche. L'index est facultatif — il arrive après
     * le premier rendu, qui est alors refait.
     */
    function notionsDe(idLecon) {
        var index = window.KarniellaChatKnowledge && window.KarniellaChatKnowledge.pages;
        var page = index && index[idLecon];
        if (!page || !page.notions) { return ''; }

        return page.notions.map(function (n) { return n.titre; }).join(' ');
    }

    function blocMatiere(matiere) {
        var section = document.createElement('section');
        section.className = 'bloc-matiere';
        section.dataset.matiere = matiere.id;   // ses couleurs, css/matieres.css

        // Sert à la recherche. Le NOM de la matière montre toutes ses leçons ;
        // sinon chaque carte est filtrée sur son propre texte (voir filtrer()).
        // Pas la description : « circuit » y figure pour la physique-chimie, et
        // ramènerait « Les mélanges », qui n'en parle pas.
        section.dataset.rechercheMatiere = normaliser(matiere.nom);

        var titre = document.createElement('h2');
        titre.className = 'titre-matiere';

        var icone = document.createElement('span');
        icone.className = 'icone';
        icone.setAttribute('aria-hidden', 'true');
        icone.textContent = matiere.icone;

        var lien = document.createElement('a');
        lien.href = '5e/' + matiere.id + '.html';
        lien.textContent = matiere.nom;

        titre.appendChild(icone);
        titre.appendChild(lien);

        var avancement = avancementMatiere(matiere);
        if (avancement) {
            var badge = document.createElement('span');
            badge.className = 'avancement';
            badge.setAttribute('title', 'Ton avancement dans cette matière');

            var anneau = document.createElement('span');
            anneau.className = 'anneau';
            anneau.setAttribute('aria-hidden', 'true');
            anneau.style.setProperty('--p', Math.round(100 * avancement.vues / avancement.total));
            badge.appendChild(anneau);

            badge.appendChild(document.createTextNode(
                avancement.vues + '/' + avancement.total + (avancement.total > 1 ? ' leçons vues' : ' leçon vue') +
                (avancement.score !== null ? ' · 🎯 ' + avancement.score + ' %' : '')
            ));
            titre.appendChild(badge);
        }

        // Tous les quiz de la matière sur une feuille (5e/imprimer-quiz.html).
        if ((matiere.lecons || []).some(function (l) { return l.statut === 'prete'; })) {
            var imprimer = document.createElement('a');
            imprimer.className = 'imprimer-quiz-lien';
            imprimer.href = '5e/imprimer-quiz.html?matiere=' + encodeURIComponent(matiere.id);
            imprimer.textContent = '🖨️ Imprimer les quiz';
            imprimer.setAttribute('aria-label', 'Imprimer les quiz de ' + matiere.nom);
            titre.appendChild(imprimer);
        }

        // Les compositions blanches (5e/composition.html), pour les matières qui en ont.
        if (matiere.composition) {
            var compo = document.createElement('a');
            compo.className = 'imprimer-quiz-lien';
            compo.href = '5e/composition.html?matiere=' + encodeURIComponent(matiere.id);
            compo.textContent = '📝 Composition blanche';
            compo.setAttribute('aria-label', 'Composition blanche de ' + matiere.nom);
            titre.appendChild(compo);
        }

        section.appendChild(titre);

        var liste = document.createElement('ul');
        liste.className = 'liste-lecons';
        (matiere.lecons || []).forEach(function (lecon) {
            liste.appendChild(carteLecon(lecon));
        });
        section.appendChild(liste);

        return section;
    }

    /** Les matières sans aucune leçon, réunies sur une seule ligne. */
    function blocAVenir(matieres) {
        var bloc = document.createElement('div');
        bloc.className = 'a-venir-matieres';
        bloc.dataset.recherche = normaliser(
            matieres.map(function (m) { return m.nom + ' ' + m.description; }).join(' ')
        );

        var intro = document.createElement('p');
        intro.innerHTML = '<strong>Bientôt</strong> — ces matières attendent leur ' +
            'première leçon. 🐴';
        bloc.appendChild(intro);

        var liste = document.createElement('ul');
        matieres.forEach(function (m) {
            var li = document.createElement('li');
            var a = document.createElement('a');
            a.href = '5e/' + m.id + '.html';
            a.textContent = m.icone + ' ' + m.nom;
            li.appendChild(a);
            liste.appendChild(li);
        });
        bloc.appendChild(liste);
        return bloc;
    }

    function rendre() {
        var conteneur = $('sommaire');
        var programme = window.KarniellaProgramme;
        if (!conteneur || !programme) { return; }

        conteneur.textContent = '';

        var pourvues = [];
        var vides = [];
        programme.matieres.forEach(function (m) {
            ((m.lecons && m.lecons.length) ? pourvues : vides).push(m);
        });

        pourvues.forEach(function (m) { conteneur.appendChild(blocMatiere(m)); });
        if (vides.length) { conteneur.appendChild(blocAVenir(vides)); }
    }

    /* ============================================================
       Recherche
       ============================================================ */

    /** Chaque mot cherché doit se trouver dans le texte, dans n'importe quel ordre. */
    function correspond(texte, motsCherches) {
        for (var i = 0; i < motsCherches.length; i++) {
            if (texte.indexOf(motsCherches[i]) === -1) { return false; }
        }
        return true;
    }

    /**
     * Filtre carte par carte. Une matière reste affichée tant qu'une de ses
     * leçons correspond ; si c'est son NOM qui correspond (« anglais »), on
     * montre toutes ses leçons.
     */
    function filtrer() {
        var champ = $('recherche');
        if (!champ) { return; }

        var terme = normaliser(champ.value);
        var motsCherches = terme ? terme.split(/\s+/) : [];
        var lecons = 0;

        var blocs = document.querySelectorAll('.bloc-matiere');
        for (var i = 0; i < blocs.length; i++) {
            var toute = !terme || correspond(blocs[i].dataset.rechercheMatiere || '', motsCherches);
            var cartes = blocs[i].querySelectorAll('li[data-recherche]');
            var visibles = 0;
            for (var j = 0; j < cartes.length; j++) {
                var montre = toute || correspond(cartes[j].dataset.recherche, motsCherches);
                cartes[j].hidden = !montre;
                if (montre) { visibles++; }
            }
            blocs[i].hidden = visibles === 0;
            lecons += visibles;
        }

        var bientot = document.querySelector('.a-venir-matieres');
        if (bientot) { bientot.hidden = Boolean(terme) && !correspond(bientot.dataset.recherche, motsCherches); }

        var compte = $('recherche-compte');
        if (compte) {
            compte.hidden = !terme || lecons === 0;
            compte.textContent = lecons + (lecons > 1 ? ' leçons trouvées' : ' leçon trouvée');
        }

        var vide = $('recherche-vide');
        if (vide) { vide.hidden = !(terme && lecons === 0); }
        var effacer = $('effacer-recherche');
        if (effacer) { effacer.hidden = !terme; }

        majRecherchePartout(champ.value.trim());
    }

    /**
     * Le bouton qui passe le même mot à la recherche complète (js/recherche.js) :
     * elle fouille aussi le texte des leçons et les quiz, et mène à l'endroit
     * exact de la leçon.
     */
    function majRecherchePartout(terme) {
        var bouton = $('recherche-partout');
        var R = window.KarniellaRecherche;
        if (!bouton) { return; }
        if (!R || terme.length < 2) { bouton.hidden = true; return; }

        bouton.hidden = false;
        bouton.textContent = '🔎 Chercher « ' + terme + ' » dans le texte des leçons';
        R.charger(function (ok) {
            // La saisie a pu changer pendant le chargement de l'index.
            if (!ok || $('recherche').value.trim() !== terme) { return; }
            var total = R.chercher(terme).total;
            bouton.textContent = total
                ? '🔎 ' + total + (total > 1 ? ' passages' : ' passage') + ' parlent de « ' + terme + ' » — les voir'
                : '🐴 Rien dans les leçons sur « ' + terme + ' » — demande au poney';
        });
    }

    function brancherRecherche() {
        var champ = $('recherche');
        if (champ) { champ.addEventListener('input', filtrer); }

        var effacer = $('effacer-recherche');
        if (effacer) {
            effacer.addEventListener('click', function () {
                champ.value = '';
                filtrer();
                champ.focus();
            });
        }

        var partout = $('recherche-partout');
        if (partout) {
            partout.addEventListener('click', function () {
                if (window.KarniellaRecherche) { window.KarniellaRecherche.ouvrir(champ.value.trim()); }
            });
        }
        filtrer();
    }

    /* ============================================================
       Ma série — série de jours, objectif du jour, leçon à reprendre
       ============================================================ */

    function suiviDisponible() {
        return window.KarniellaProgression && window.KarniellaProgression.disponible();
    }

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    /** La leçon ouverte le plus récemment, parmi celles du programme. */
    function leconAReprendre() {
        var pages = window.KarniellaProgression.pages();
        var meilleure = null;
        window.KarniellaProgramme.matieres.forEach(function (m) {
            (m.lecons || []).forEach(function (l) {
                var p = pages[l.id];
                if (l.statut !== 'prete' || !p || !p.derniereVisite) { return; }
                if (!meilleure || p.derniereVisite > meilleure.date) {
                    meilleure = { lecon: l, date: p.derniereVisite };
                }
            });
        });
        return meilleure && meilleure.lecon;
    }

    function salutation() {
        var heure = new Date().getHours();
        if (heure >= 18 || heure < 5) { return 'Bonsoir Karniella 🌙'; }
        return 'Salut Karniella 👋';
    }

    /* ------------------------------------------------------------
       Le programme du jour : 1 h, comme une composition qui se prépare
       ------------------------------------------------------------
       1. Mes erreurs du jour (le carnet, js/progression.js, 5e/erreurs.html).
       2. Réciter le cours : un exercice de restitution d'une composition
          blanche (5e/composition.html, genre=restitution).
       3. Un exercice de composition : schéma, texte, situation… (genre=autre),
          dans une autre matière.
          Le week-end, 2 et 3 deviennent une composition complète.
       4. La leçon du jour : lire une leçon et faire son quiz.
       Les matières tournent : chaque étape prend celle travaillée il y a le
       plus longtemps, sans compter aujourd'hui (le programme ne change pas
       dans la journée). Chaque case se coche toute seule quand c'est fait. */

    var NOMS_GENRES = {
        schema: 'schéma', application: 'exercice', texte: 'texte', documents: 'documents',
        dictee: 'dictée', production: 'rédaction', situation: 'situation'
    };

    /** Les matières qui ont des compositions blanches (`composition` dans js/programme-5e.js). */
    function matieresComposition() {
        var P = window.KarniellaProgramme;
        return (P && P.matieres || []).filter(function (m) { return m.composition; });
    }

    /** Les résultats des compositions blanches (js/composition.js) : [{ matiere, genre, date }]. */
    function resultatsCompositions() {
        var liste = [];
        try {
            var tous = JSON.parse(window.localStorage.getItem('karniella-compositions')) || {};
            Object.keys(tous).forEach(function (cle) {
                var m = cle.split('/');
                // Sans genre (avant le 08/12) : l'exercice 1 était la restitution.
                var ancien = m[1] === 'erreurs' ? 'erreurs' : !m[2] ? 'complete' : m[2] === '1' ? 'restitution' : 'application';
                (tous[cle] || []).forEach(function (r) {
                    liste.push({ matiere: m[0], genre: r.genre || ancien, date: r.date || 0 });
                });
            });
        } catch (err) { /* stockage indisponible : rien de coché */ }
        return liste;
    }

    /** restitution, autre (schéma, texte, situation…), complete ou erreurs. */
    function famille(genre) {
        return genre === 'restitution' || genre === 'complete' || genre === 'erreurs' ? genre : 'autre';
    }

    /** La matière de cette étape : celle travaillée il y a le plus longtemps, avant aujourd'hui. */
    function matiereDuJour(fam, resultats, debutJour, numeroJour, sauf) {
        var candidates = matieresComposition().filter(function (m) {
            var genres = m.composition.genres || [];
            if (fam === 'restitution') { return genres.indexOf('restitution') !== -1; }
            if (fam === 'autre') { return genres.some(function (g) { return g !== 'restitution'; }); }
            return true;
        });
        if (candidates.length > 1 && sauf) { candidates = candidates.filter(function (m) { return m.id !== sauf; }); }
        if (!candidates.length) { return null; }
        var n = candidates.length;
        return candidates.map(function (m, i) {
            var derniere = 0;
            resultats.forEach(function (r) {
                var compte = famille(r.genre) === fam || r.genre === 'complete';
                if (r.matiere === m.id && compte && r.date < debutJour && r.date > derniere) { derniere = r.date; }
            });
            // À égalité (jamais faites), l'ordre tourne chaque jour.
            return { m: m, derniere: derniere, tour: ((i - numeroJour) % n + n) % n };
        }).sort(function (x, y) { return x.derniere - y.derniere || x.tour - y.tour; })[0].m;
    }

    function dureeTexte(minutes) {
        var h = Math.floor(minutes / 60), mn = minutes % 60;
        return h ? h + ' h' + (mn ? ' ' + (mn < 10 ? '0' : '') + mn : '') : mn + ' min';
    }

    function erreursDuJour() {
        var P = window.KarniellaProgression;
        return P && P.carnet ? P.carnet('jour').length : 0;
    }

    function etapeProgramme(fait, lien, texte, duree, detail) {
        var li = creer('li', fait ? 'fait' : '');
        li.appendChild(creer('span', 'coche', fait ? '✓' : '')).setAttribute('aria-hidden', 'true');
        var corps = creer('span', 'programme-texte');
        var a = creer('a', '', texte);
        a.href = lien;
        corps.appendChild(a);
        corps.appendChild(creer('span', 'programme-duree', ' · ' + duree));
        if (detail) { corps.appendChild(creer('span', 'detail', detail)); }
        li.appendChild(corps);
        if (fait) { li.appendChild(creer('span', 'lecteur-seul', ' (fait)')); }
        return li;
    }

    function carteProgramme(jour, lecon) {
        var aujourdhui = new Date();
        var debutJour = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()).getTime();
        var numeroJour = Math.floor(Date.UTC(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()) / 86400000);
        var weekend = aujourdhui.getDay() === 0 || aujourdhui.getDay() === 6;
        var resultats = resultatsCompositions();
        var duJour = resultats.filter(function (r) { return r.date >= debutJour; });
        function faitAujourdhui(fam) {
            return duJour.some(function (r) { return r.genre === 'complete' || famille(r.genre) === fam; });
        }
        function lien(m, suite) {
            return '5e/composition.html?matiere=' + encodeURIComponent(m.id) + '&lancer=1' + (suite || '');
        }
        var nbErreurs = erreursDuJour();
        var etapes = [], minutes = 10 + 20;

        etapes.push(etapeProgramme(nbErreurs === 0, '5e/erreurs.html', 'Mes erreurs du jour', '10 min',
            nbErreurs ? (nbErreurs > 1 ? nbErreurs + ' questions reviennent' : '1 question revient') : 'Rien à revoir aujourd\'hui'));
        if (weekend) {
            var mc = matiereDuJour('complete', resultats, debutJour, numeroJour);
            if (mc) {
                minutes += mc.composition.duree;
                etapes.push(etapeProgramme(faitAujourdhui('complete'), lien(mc), 'Composition blanche complète',
                    mc.composition.duree + ' min', mc.icone + ' ' + mc.nom + ' · sans aide, comme en classe'));
            }
        } else {
            var mr = matiereDuJour('restitution', resultats, debutJour, numeroJour);
            if (mr) {
                minutes += 15;
                etapes.push(etapeProgramme(faitAujourdhui('restitution'), lien(mr, '&genre=restitution'),
                    'Réciter le cours', '15 min', mr.icone + ' ' + mr.nom + ' · de mémoire, comme en composition'));
            }
            var ma = matiereDuJour('autre', resultats, debutJour, numeroJour, mr && mr.id);
            if (ma) {
                minutes += 20;
                var genres = (ma.composition.genres || []).filter(function (g) { return g !== 'restitution'; })
                    .map(function (g) { return NOMS_GENRES[g] || g; });
                etapes.push(etapeProgramme(faitAujourdhui('autre'), lien(ma, '&genre=autre'),
                    'Un exercice de composition', '20 min', ma.icone + ' ' + ma.nom + ' · ' + genres.join(', ')));
            }
        }
        etapes.push(etapeProgramme(jour.lecons > 0 && jour.quiz > 0, lecon ? '5e/' + lecon.id + '.html' : '#titre-matieres',
            'La leçon du jour', '20 min', lecon ? 'Lis « ' + lecon.titre + ' », puis fais son quiz' : 'Lis une leçon, puis fais son quiz'));

        var finies = etapes.filter(function (li) { return li.classList.contains('fait'); }).length;
        var carte = creer('div', 'galop-carte galop-objectif galop-programme');
        carte.appendChild(creer('strong', 'titre-carte', finies === etapes.length
            ? 'Programme du jour fini ! 🎉'
            : '📅 Mon programme du jour · ' + dureeTexte(Math.round(minutes / 5) * 5)));
        carte.appendChild(creer('span', 'detail', finies + ' sur ' + etapes.length + ' · dans l\'ordre, c\'est mieux'));
        var liste = creer('ol', 'etapes');
        etapes.forEach(function (li) { liste.appendChild(li); });
        carte.appendChild(liste);
        return carte;
    }

    /* ------------------------------------------------------------
       Aya, la jauge de l'année et les récompenses (js/jeu.js)
       ------------------------------------------------------------ */

    /** Toutes les leçons prêtes, avec leur meilleur score au quiz (ou null). */
    function bilanAnnee() {
        var pages = window.KarniellaProgression.pages();
        var bilan = { total: 0, somme: 0, acquises: 0, aReviser: null };
        window.KarniellaProgramme.matieres.forEach(function (m) {
            (m.lecons || []).forEach(function (l) {
                if (l.statut !== 'prete') { return; }
                bilan.total++;
                var p = pages[l.id];
                if (!p || p.meilleurScore === null) { return; }
                bilan.somme += p.meilleurScore;
                if (p.meilleurScore * 15 >= 8 * 100) { bilan.acquises++; }
                if (p.erreurs && (!bilan.aReviser || p.erreurs > bilan.aReviser.erreurs)) {
                    bilan.aReviser = { lecon: l, erreurs: p.erreurs };
                }
            });
        });
        return bilan;
    }

    /** Ce que dit Aya : le plus utile d'abord. L'objectif du jour a déjà sa carte. */
    function conseilAya(jour, bilan, lecon) {
        var duJour = erreursDuJour();
        if (duJour) {
            return { pose: 'point', titre: 'Tes erreurs du jour', texte: (duJour > 1 ? duJour + ' questions ratées reviennent' : '1 question ratée revient') +
                ' aujourd\'hui. Commence par elles : c\'est comme ça qu\'on retient.' };
        }
        if (bilan.aReviser) {
            var n = bilan.aReviser.erreurs;
            return { pose: 'point', titre: 'Petit défi', texte: 'Révise ' + (n > 1 ? 'tes ' + n + ' erreurs' : 'ton erreur') +
                ' dans « ' + bilan.aReviser.lecon.titre + ' ». C\'est dans son quiz.' };
        }
        if (jour.lecons > 0 && jour.quiz > 0) {
            return { pose: 'cheer', titre: 'Bravo pour aujourd\'hui !', texte: 'Refais un quiz pour gagner une étoile de plus.' };
        }
        if (lecon) {
            return { pose: 'wave', titre: 'On continue ?', texte: 'Reprends « ' + lecon.titre + ' », puis fais son quiz.' };
        }
        return { pose: 'wave', titre: 'Bienvenue !', texte: 'Choisis une matière. Lis une leçon, puis fais son quiz.' };
    }

    function heros(jour) {
        var J = window.KarniellaJeu;
        if (!J || !window.KarniellaProgramme) { return null; }
        var bilan = bilanAnnee();
        var bloc = creer('div', 'galop-heros');

        var conseil = conseilAya(jour, bilan, leconAReprendre());
        bloc.appendChild(J.guide({ pose: conseil.pose, taille: 100, titre: conseil.titre, texte: conseil.texte }).el);

        var cote = creer('div', 'galop-jauge');
        cote.appendChild(J.jauge({
            titre: 'Ma jauge de l\'année',
            pct: bilan.total ? bilan.somme / bilan.total : 0,
            aide: bilan.acquises + ' leçon' + (bilan.acquises > 1 ? 's' : '') + ' acquise' + (bilan.acquises > 1 ? 's' : '') +
                ' au quiz, sur ' + bilan.total + '.'
        }));
        if (window.KarniellaBadges) {
            var badges = window.KarniellaBadges.liste();
            var gagnes = badges.filter(function (b) { return b.obtenu; }).length;
            var lien = creer('a', 'chip galop-recompenses');
            lien.href = '#mes-badges';
            lien.innerHTML = window.KarniellaIcones ? window.KarniellaIcones.svg('trophee', 18) : '';
            lien.appendChild(document.createTextNode('Récompenses ' + gagnes + '/' + badges.length));
            cote.appendChild(lien);
        }
        bloc.appendChild(cote);
        return bloc;
    }

    function rendreGalop() {
        var zone = $('mon-galop');
        if (!zone) { return; }
        if (!suiviDisponible()) { zone.hidden = true; return; }

        var serie = window.KarniellaProgression.serie();
        var jour = serie.aujourdhui;
        var actifAujourdhui = jour.lecons + jour.quiz > 0;
        zone.textContent = '';

        zone.appendChild(creer('h1', 'salut', salutation()));
        var titreAchete = window.KarniellaXP && window.KarniellaXP.titre();
        if (titreAchete) { zone.appendChild(creer('p', 'titre-achete', '👑 ' + titreAchete)); }
        var bandeau = heros(jour);
        if (bandeau) { zone.appendChild(bandeau); }

        var grille = creer('div', 'galop-grille');

        // -- La série
        var carteSerie = creer('div', 'galop-carte galop-serie' + (serie.actuelle ? '' : ' eteinte'));
        carteSerie.appendChild(creer('span', 'flamme', serie.actuelle ? '🔥' : '🐴')).setAttribute('aria-hidden', 'true');
        var bloc = creer('div');
        if (serie.actuelle) {
            bloc.appendChild(creer('strong', 'chiffre', serie.actuelle + (serie.actuelle > 1 ? ' jours de suite' : ' jour de suite')));
            bloc.appendChild(creer('span', 'detail', actifAujourdhui
                ? (serie.actuelle >= serie.record ? 'C\'est ton record !' : 'Ton record : ' + serie.record + ' jours')
                : 'Révise aujourd\'hui pour la continuer !'));
        } else {
            bloc.appendChild(creer('strong', 'chiffre', 'Lance ta série !'));
            bloc.appendChild(creer('span', 'detail', 'Une leçon par jour, et la flamme s\'allume.'));
        }
        carteSerie.appendChild(bloc);
        grille.appendChild(carteSerie);

        // -- Le programme du jour (1 h)
        var lecon = leconAReprendre();
        grille.appendChild(carteProgramme(jour, lecon));

        // -- La leçon à reprendre
        if (lecon) {
            var reprendre = creer('a', 'galop-carte galop-reprendre');
            reprendre.href = '5e/' + lecon.id + '.html';
            reprendre.appendChild(creer('span', 'icone', lecon.icone || ICONE_DEFAUT)).setAttribute('aria-hidden', 'true');
            var texte = creer('span');
            texte.appendChild(creer('span', 'detail', 'Reprendre où tu t\'es arrêtée'));
            texte.appendChild(creer('strong', 'titre-carte', lecon.titre));
            if (lecon.sousTitre) { texte.appendChild(creer('span', 'sous-carte', lecon.sousTitre)); }
            reprendre.appendChild(texte);
            reprendre.appendChild(creer('span', 'fleche', 'Continuer →')).setAttribute('aria-hidden', 'true');
            grille.appendChild(reprendre);
        } else {
            grille.classList.add('sans-reprendre');
        }

        zone.appendChild(grille);
        zone.hidden = false;
    }

    /* ============================================================
       Mes badges
       ============================================================ */

    function rendreBadges() {
        var zone = $('mes-badges');
        var liste = $('liste-badges');
        if (!zone || !liste) { return; }
        if (!suiviDisponible() || !window.KarniellaBadges) { zone.hidden = true; return; }

        var badges = window.KarniellaBadges.liste();
        if (window.KarniellaXP) { badges = badges.concat(window.KarniellaXP.badgesAchetes()); }
        if (!badges.length) { zone.hidden = true; return; }

        var gagnes = badges.filter(function (b) { return b.obtenu; }).length;
        $('badges-compte').textContent = gagnes
            ? gagnes + ' sur ' + badges.length + ' — continue, il en reste à gagner !'
            : 'Aucun pour l\'instant : ouvre une leçon pour gagner le premier !';
        if (gagnes === badges.length) { $('badges-compte').textContent = 'Tous gagnés ! Tu es la reine de l\'écurie. 👑'; }

        liste.textContent = '';
        var jeu = window.KarniellaJeu;
        badges.forEach(function (b) {
            var li = creer('li', 'badge' + (b.obtenu ? ' obtenu' : ''));
            var icone = creer('span', 'badge-icone');
            // Médaille dessinée (js/jeu.js) ; les badges de la boutique gardent leur emoji.
            if (jeu && !b.achete) {
                icone.className += ' badge-medaille';
                icone.innerHTML = jeu.medaille(b.id, 52, !b.obtenu, b.teinte);
            } else {
                icone.textContent = b.obtenu ? b.icone : '🔒';
            }
            icone.setAttribute('aria-hidden', 'true');
            li.appendChild(icone);
            li.appendChild(creer('strong', 'badge-nom', b.nom));
            li.appendChild(creer('span', 'badge-quoi', b.quoi));
            li.appendChild(creer('span', 'lecteur-seul', b.obtenu ? ' — gagné' : ' — pas encore gagné'));
            liste.appendChild(li);
        });
        zone.hidden = false;
    }

    function rendreSuivi() {
        rendreGalop();
        rendreBadges();
    }

    /* ============================================================
       Démarrage
       ============================================================ */

    function initialiser() {
        rendre();
        brancherRecherche();

        // js/progression.js et l'index du chat sont chargés par le chat, donc
        // après ce premier rendu. On redessine à leur arrivée, sinon les
        // avancements n'apparaîtraient qu'au rechargement suivant.
        var essais = 15;
        (function attendre() {
            if (window.KarniellaProgression && window.KarniellaChatKnowledge) {
                rendre();
                filtrer();
                rendreSuivi();
                return;
            }
            if (essais-- > 0) { window.setTimeout(attendre, 300); }
        })();

        // Les badges arrivent par le chat eux aussi, et la progression change
        // quand Karniella fait un quiz depuis le chat de l'accueil.
        window.addEventListener('karniella:xp', function () { window.setTimeout(rendreSuivi, 0); });
        window.addEventListener('karniella:progression', function () {
            // Après js/badges.js, qui écoute le même événement pour enregistrer
            // le badge gagné avant qu'on l'affiche.
            window.setTimeout(rendreSuivi, 0);
        });
        var essaisBadges = 20;
        (function attendreBadges() {
            if (window.KarniellaBadges && window.KarniellaProgression) { rendreSuivi(); return; }
            if (essaisBadges-- > 0) { window.setTimeout(attendreBadges, 300); }
        })();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialiser);
    } else {
        initialiser();
    }
})();
