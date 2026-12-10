/**
 * progression.js — Ce que Karniella a déjà révisé.
 *
 * Avant ce module, aucun score n'était conservé nulle part : chaque quiz du
 * site calculait un pourcentage, l'affichait, et l'oubliait au rechargement.
 *
 * Tout tient dans une seule clé localStorage. Chaque accès est protégé : en
 * navigation privée stricte, dans un iframe cloisonné ou avec le stockage
 * désactivé, `localStorage` lève au lieu de renvoyer null. Le site doit rester
 * parfaitement utilisable dans ce cas — on perd le suivi, rien d'autre.
 *
 * Chargé automatiquement par chat-assistant.js : aucune page HTML à modifier.
 */
(function () {
    'use strict';

    if (window.KarniellaProgression) { return; }

    var CLE = 'karniella-progression';
    var VERSION = 1;
    var MAX_QUIZ_GARDES = 10;   // par page : de quoi voir une évolution, pas un journal
    var MAX_JOURS_GARDES = 60;  // assez pour la série en cours ; le record est gardé à part

    // Leçons déplacées d'une matière à une autre : l'ancien slug garde les
    // visites et les scores déjà faits, on les reporte sur le nouveau.
    var RENOMMEES = {
        'francais-exploitation-documents': { slug: 'histoire-geo-exploitation-documents', matiere: 'histoire-geo' }
    };

    /* ============================================================
       Stockage
       ============================================================ */

    function lire() {
        try {
            var brut = JSON.parse(window.localStorage.getItem(CLE));
            if (!brut || brut.version !== VERSION) { return { version: VERSION, pages: {} }; }
            if (!brut.pages) { brut.pages = {}; }
            Object.keys(RENOMMEES).forEach(function (ancien) {
                var nouveau = RENOMMEES[ancien];
                if (brut.pages[ancien] && !brut.pages[nouveau.slug]) {
                    brut.pages[nouveau.slug] = brut.pages[ancien];
                    brut.pages[nouveau.slug].matiere = nouveau.matiere;
                }
                delete brut.pages[ancien];
            });
            return brut;
        } catch (err) {
            return { version: VERSION, pages: {} };
        }
    }

    function ecrire(donnees) {
        try {
            window.localStorage.setItem(CLE, JSON.stringify(donnees));
        } catch (err) {
            return false;   // quota atteint ou stockage refusé : sans conséquence
        }
        // Les badges (js/badges.js) écoutent pour féliciter au bon moment.
        try {
            window.dispatchEvent(new CustomEvent('karniella:progression'));
        } catch (err) { /* très vieux navigateur : pas de félicitations, rien d'autre */ }
        return true;
    }

    function entree(donnees, slug) {
        if (!donnees.pages[slug]) {
            donnees.pages[slug] = { visites: 0, matiere: null, quiz: [], questions: 0 };
        }
        return donnees.pages[slug];
    }

    /* ============================================================
       Suivi à distance (js/suivi.js) — pour que tonton voie les progrès
       ============================================================ */

    /**
     * Passe la ligne à js/suivi.js. S'il n'est pas encore chargé, on la dépose
     * dans sa file localStorage : il l'enverra en arrivant.
     */
    function signaler(ligne) {
        ligne.date = Date.now();
        if (window.KarniellaSuivi) { window.KarniellaSuivi.noter(ligne); return; }
        try {
            var file = JSON.parse(window.localStorage.getItem('karniella-suivi-file')) || [];
            file.push(ligne);
            window.localStorage.setItem('karniella-suivi-file', JSON.stringify(file.slice(-300)));
        } catch (err) { /* stockage refusé : pas de suivi, rien d'autre */ }
    }

    /** Les réponses d'un quiz, en court : 40 questions, 200 caractères par texte. */
    function detailsCourts(details) {
        function court(t) { return t == null ? null : String(t).slice(0, 200); }
        return details.slice(0, 40).map(function (d) {
            return { q: court(d.q), r: court(d.r), b: court(d.b), ok: !!d.ok };
        });
    }

    /* ============================================================
       Jours de révision — pour la série de jours
       ============================================================ */

    /** « 2026-09-23 », à l'heure de Karniella et pas en UTC. */
    function jourDe(date) {
        var d = date || new Date();
        var mois = d.getMonth() + 1;
        var jour = d.getDate();
        return d.getFullYear() + '-' + (mois < 10 ? '0' : '') + mois + '-' + (jour < 10 ? '0' : '') + jour;
    }

    function veilleDe(cle) {
        var morceaux = cle.split('-');
        return jourDe(new Date(+morceaux[0], +morceaux[1] - 1, +morceaux[2] - 1));
    }

    /** Longueur de la série qui se termine le jour `cle`. */
    function serieFinissantLe(jours, cle) {
        var n = 0;
        while (jours[cle]) { n++; cle = veilleDe(cle); }
        return n;
    }

    /** Compte une activité (`lecons` ou `quiz`) pour aujourd'hui. */
    function noterJour(donnees, quoi) {
        var jours = donnees.jours || (donnees.jours = {});
        var aujourdhui = jourDe();
        var jour = jours[aujourdhui] || (jours[aujourdhui] = { lecons: 0, quiz: 0 });
        jour[quoi] += 1;

        donnees.record = Math.max(donnees.record || 0, serieFinissantLe(jours, aujourdhui));

        var cles = Object.keys(jours).sort();
        cles.slice(0, Math.max(0, cles.length - MAX_JOURS_GARDES)).forEach(function (c) {
            delete jours[c];
        });
    }

    /* ============================================================
       Écriture
       ============================================================ */

    /** Karniella a ouvert cette leçon. */
    function marquerVisite(slug, matiere) {
        if (!slug) { return; }
        var donnees = lire();
        var page = entree(donnees, slug);
        page.visites += 1;
        page.derniereVisite = Date.now();
        if (matiere) { page.matiere = matiere; }
        noterJour(donnees, 'lecons');
        ecrire(donnees);
        signaler({ type: 'visite', page: slug, matiere: matiere || null });
    }

    /**
     * Elle a répondu à un quiz — dans le chat ou dans la page.
     *
     * `serie` permet d'enregistrer au fil des réponses plutôt qu'à la fin :
     * dans le chat, une leçon peut compter 20 questions et Karniella s'arrête
     * quand elle veut. Tant que l'identifiant de série ne change pas, on met à
     * jour la même entrée au lieu d'en empiler une par question.
     */
    function enregistrerQuiz(slug, correct, total, serie, extra) {
        if (!slug || !total) { return; }
        var donnees = lire();
        var page = entree(donnees, slug);
        var dernier = page.quiz[page.quiz.length - 1];

        if (serie && dernier && dernier.serie === serie) {
            dernier.correct = correct;
            dernier.total = total;
            dernier.date = Date.now();
        } else {
            var tentative = { correct: correct, total: total, date: Date.now(), serie: serie || null };
            // Mode Ghost 👻 : le temps mis, en secondes, et si c'était une course contre le fantôme.
            if (extra && typeof extra.temps === 'number') { tentative.temps = Math.round(extra.temps); }
            if (extra && extra.fantome) { tentative.fantome = true; }
            // La plus longue suite de bonnes réponses (badge « Série de 5 »).
            if (extra && typeof extra.suite === 'number') { tentative.suite = extra.suite; }
            page.quiz.push(tentative);
            page.quiz = page.quiz.slice(-MAX_QUIZ_GARDES);
            // Un quiz compte une fois, pas à chaque réponse d'une même série.
            noterJour(donnees, 'quiz');
            // Le record sert au fantôme : gardé à part, il survit à la coupe des 10 derniers.
            if (typeof tentative.temps === 'number') { majRecord(page, tentative); }
        }
        ecrire(donnees);
        signaler({
            type: 'quiz', page: slug, matiere: page.matiere || null, score: correct, total: total,
            duree: (extra && typeof extra.temps === 'number') ? Math.round(extra.temps) : null,
            serie: serie ? String(serie).slice(0, 80) : null,
            details: (extra && extra.details) ? detailsCourts(extra.details) : null
        });
    }

    /**
     * « Réviser mes erreurs » : un quiz réduit aux questions ratées. Il compte
     * pour la série de jours et le badge « Réviseuse », mais pas pour le
     * meilleur score, le record ni le niveau de la leçon : 3/3 sur les erreurs
     * ne vaut pas un sans-faute sur tout le quiz.
     */
    function enregistrerRevision(slug, correct, total) {
        if (!slug || !total) { return; }
        var donnees = lire();
        var page = entree(donnees, slug);
        page.revisions = (page.revisions || 0) + 1;
        noterJour(donnees, 'quiz');
        ecrire(donnees);
        // Une série unique par révision : le tableau de suivi garde une ligne par série.
        signaler({ type: 'quiz', page: slug, matiere: page.matiere || null, score: correct, total: total, duree: null, serie: 'revision-' + Date.now(), details: null });
    }

    /**
     * Les questions ratées au dernier quiz d'une page (leur énoncé), pour
     * « Réviser mes erreurs ». `liste` remplace la précédente ; vide, elle l'efface.
     */
    function noterErreurs(slug, liste) {
        if (!slug) { return; }
        var donnees = lire();
        var page = entree(donnees, slug);
        var propre = (liste || []).map(function (q) { return String(q).slice(0, 300); }).slice(0, 60);
        if (propre.length) { page.erreurs = propre; } else { delete page.erreurs; }
        ecrire(donnees);
    }

    function erreurs(slug) {
        var page = lire().pages[slug];
        return (page && page.erreurs) ? page.erreurs.slice() : [];
    }

    /* ============================================================
       Le carnet d'erreurs : une erreur revient plusieurs jours de suite
       ============================================================
       Chaque question ratée (quiz de leçon, interro, composition blanche)
       entre dans `donnees.carnet`. Elle revient le lendemain, puis 3 jours
       après. Deux bonnes réponses de suite, ces jours-là : elle sort. Une
       question déjà ratée deux fois revient une 3e fois, 7 jours après.
       Une nouvelle erreur la fait repartir du début.

       Une entrée : { o: origine (lecon, interro, composition), l: leçon,
       r: sujet de composition, q: texte de la question, f: nombre de jours
       d'erreur, b: bonnes réponses de suite, p: jour où elle revient,
       e: dernier jour d'erreur, a: ajout, m: dernière modification }.
       La question entière est relue dans les données au moment de revoir
       (js/carnet.js, js/composition.js). `carnetSortis` garde la date de
       sortie, pour que la sauvegarde (js/sauvegarde.js) ne la fasse pas revenir. */

    var INTERVALLES = [1, 3, 7];   // jours avant le retour, selon les bonnes réponses déjà faites
    var MAX_CARNET = 200;

    function plusJours(cle, n) {
        var m = cle.split('-');
        return jourDe(new Date(+m[0], +m[1] - 1, +m[2] + n));
    }

    function cleCarnet(x) {
        return (x.origine || x.o) + '|' + (x.ref || x.r || x.lecon || x.l || '') + '|' + String(x.q).slice(0, 200);
    }

    /** Bonnes réponses de suite pour sortir du carnet. */
    function besoin(e) { return e.f >= 2 ? 3 : 2; }

    /**
     * `liste` : [{ origine, lecon, ref, q, ok }] — les questions d'un quiz
     * qui vient de finir. Une erreur entre (ou repart du début) ; une bonne
     * réponse ne compte que le jour où la question revient (pas avant).
     */
    function carnetNoter(liste) {
        if (!liste || !liste.length) { return; }
        var donnees = lire();
        var carnet = donnees.carnet || (donnees.carnet = {});
        var sortis = donnees.carnetSortis || (donnees.carnetSortis = {});
        var aujourdhui = jourDe(), maintenant = Date.now(), change = false;
        liste.forEach(function (x) {
            if (!x || !x.q || !x.origine) { return; }
            var cle = cleCarnet(x), e = carnet[cle];
            if (!x.ok) {
                if (!e) {
                    e = carnet[cle] = { o: x.origine, l: x.lecon || null, q: String(x.q).slice(0, 300), f: 0, b: 0, a: maintenant };
                    if (x.ref) { e.r = String(x.ref); }
                }
                if (e.e !== aujourdhui) { e.f += 1; e.e = aujourdhui; }
                e.b = 0;
                e.p = plusJours(aujourdhui, INTERVALLES[0]);
                e.m = maintenant;
                delete sortis[cle];
                change = true;
            } else if (e && e.p <= aujourdhui) {
                e.b += 1;
                e.m = maintenant;
                if (e.b >= besoin(e)) {
                    delete carnet[cle];
                    sortis[cle] = maintenant;
                } else {
                    e.p = plusJours(aujourdhui, INTERVALLES[Math.min(e.b, INTERVALLES.length - 1)]);
                }
                change = true;
            }
        });
        if (!change) { return; }
        // Trop d'entrées : les plus anciennes partent.
        var cles = Object.keys(carnet);
        if (cles.length > MAX_CARNET) {
            cles.sort(function (a, b) { return carnet[a].a - carnet[b].a; })
                .slice(0, cles.length - MAX_CARNET)
                .forEach(function (k) { delete carnet[k]; });
        }
        ecrire(donnees);
    }

    /** Une question introuvable dans les données (leçon modifiée) : elle sort. */
    function carnetRetirer(cle) {
        var donnees = lire();
        if (!donnees.carnet || !donnees.carnet[cle]) { return; }
        delete donnees.carnet[cle];
        (donnees.carnetSortis || (donnees.carnetSortis = {}))[cle] = Date.now();
        ecrire(donnees);
    }

    /**
     * Les entrées du carnet, avec leur clé. `quand` : 'jour' (à revoir
     * aujourd'hui, les plus en retard d'abord), sinon toutes.
     */
    function carnet(quand) {
        var c = lire().carnet || {}, aujourdhui = jourDe();
        return Object.keys(c).map(function (k) {
            var e = c[k];
            return { cle: k, origine: e.o, lecon: e.l, ref: e.r || null, q: e.q, fois: e.f, bonnes: e.b, prochaine: e.p };
        }).filter(function (e) {
            return quand !== 'jour' || e.prochaine <= aujourdhui;
        }).sort(function (a, b) {
            return a.prochaine < b.prochaine ? -1 : a.prochaine > b.prochaine ? 1 : b.fois - a.fois;
        });
    }

    /** Meilleure tentative chronométrée : d'abord le score, puis le temps le plus court. */
    function majRecord(page, t) {
        var r = page.record;
        if (!r || t.correct > r.correct || (t.correct === r.correct && t.temps < r.temps)) {
            page.record = { correct: t.correct, total: t.total, temps: t.temps, date: t.date };
        }
    }

    /** Le record chronométré d'une page — pour le mode Ghost 👻 — ou null. */
    function record(slug) {
        var page = lire().pages[slug];
        return (page && page.record) ? page.record : null;
    }

    /** Elle a posé une question au chat sur cette leçon. */
    function enregistrerQuestion(slug) {
        if (!slug) { return; }
        var donnees = lire();
        var page = entree(donnees, slug);
        page.questions += 1;
        ecrire(donnees);
        signaler({ type: 'question', page: slug, matiere: page.matiere || null });
    }

    /**
     * Karniella a lu une étape (un onglet, jusqu'en bas) de la leçon `slug`.
     * `etapes` : toutes les étapes à lire. Quand elles le sont toutes, la
     * leçon est « lue » pour de bon — c'est ce qui débloque sa mission.
     * Renvoie true si la leçon est lue.
     *
     * Rien n'est envoyé au suivi à distance : la table Supabase n'accepte que
     * visite, temps, quiz et question (supabase/suivi.sql).
     */
    function marquerLecture(slug, etape, etapes) {
        if (!slug || !etape) { return false; }
        var donnees = lire();
        var page = entree(donnees, slug);
        var liste = page.etapesLues || (page.etapesLues = []);
        var change = false;
        if (liste.indexOf(etape) === -1) { liste.push(etape); change = true; }
        if (etapes && etapes.length) {
            var toutes = etapes.every(function (e) { return liste.indexOf(e) !== -1; });
            if (toutes && !page.lue) { page.lue = Date.now(); change = true; }
            // Une partie a été ajoutée à la leçon depuis : elle n'est plus lue en entier.
            if (!toutes && page.lue) { delete page.lue; change = true; }
        }
        if (change) { ecrire(donnees); }
        return !!page.lue;
    }

    /* ============================================================
       Lecture
       ============================================================ */

    /** Meilleur pourcentage obtenu sur une page, ou null. */
    function meilleurScore(page) {
        if (!page || !page.quiz.length) { return null; }
        var meilleur = 0;
        for (var i = 0; i < page.quiz.length; i++) {
            var pct = Math.round((page.quiz[i].correct / page.quiz[i].total) * 100);
            if (pct > meilleur) { meilleur = pct; }
        }
        return meilleur;
    }

    function pourPage(slug) {
        var page = lire().pages[slug];
        if (!page) { return null; }
        return {
            visites: page.visites,
            questions: page.questions,
            quiz: page.quiz,
            meilleurScore: meilleurScore(page),
            derniereVisite: page.derniereVisite || null,
            etapesLues: (page.etapesLues || []).slice(),
            lue: !!page.lue,
            erreurs: (page.erreurs || []).length,
            revisions: page.revisions || 0
        };
    }

    /**
     * Résumé par matière. `catalogue` est l'index du chat
     * (window.KarniellaChatKnowledge.pages) : sans lui on ne connaît que les
     * pages déjà visitées, donc on ne saurait pas dire ce qu'il RESTE à voir.
     */
    function resume(catalogue) {
        var donnees = lire();
        var matieres = {};

        function bucket(matiere) {
            if (!matieres[matiere]) {
                matieres[matiere] = { total: 0, vues: 0, quiz: 0, sommeScores: 0, nbScores: 0 };
            }
            return matieres[matiere];
        }

        if (catalogue) {
            Object.keys(catalogue).forEach(function (slug) {
                var matiere = catalogue[slug].matiere;
                if (!matiere || matiere === 'general') { return; }
                bucket(matiere).total += 1;
            });
        }

        Object.keys(donnees.pages).forEach(function (slug) {
            var page = donnees.pages[slug];
            var matiere = (catalogue && catalogue[slug] && catalogue[slug].matiere) || page.matiere;
            if (!matiere || matiere === 'general') { return; }

            var b = bucket(matiere);
            if (page.visites > 0) { b.vues += 1; }
            if (page.quiz.length) {
                b.quiz += page.quiz.length;
                var score = meilleurScore(page);
                if (score !== null) { b.sommeScores += score; b.nbScores += 1; }
            }
        });

        return Object.keys(matieres).map(function (matiere) {
            var b = matieres[matiere];
            return {
                matiere: matiere,
                total: b.total,
                vues: b.vues,
                quiz: b.quiz,
                scoreMoyen: b.nbScores ? Math.round(b.sommeScores / b.nbScores) : null
            };
        }).sort(function (a, b) { return b.vues - a.vues; });
    }

    /**
     * La série de jours de révision.
     *   actuelle    : jours d'affilée jusqu'à aujourd'hui — ou jusqu'à hier, tant
     *                 qu'aujourd'hui n'est pas fini : la série n'est pas perdue à 8 h
     *   record      : la plus longue série jamais faite
     *   aujourdhui  : { lecons, quiz } faits aujourd'hui
     */
    function serie() {
        var donnees = lire();
        var jours = donnees.jours || {};
        var aujourdhui = jourDe();
        var actuelle = jours[aujourdhui]
            ? serieFinissantLe(jours, aujourdhui)
            : serieFinissantLe(jours, veilleDe(aujourdhui));
        return {
            actuelle: actuelle,
            record: Math.max(donnees.record || 0, actuelle),
            aujourdhui: jours[aujourdhui] || { lecons: 0, quiz: 0 },
            jour: aujourdhui
        };
    }

    /** Toutes les pages suivies — pour les badges et la carte « Reprendre ». */
    function pages() {
        var brutes = lire().pages;
        var liste = {};
        Object.keys(brutes).forEach(function (slug) {
            var p = brutes[slug];
            liste[slug] = {
                visites: p.visites,
                questions: p.questions,
                quiz: p.quiz,
                meilleurScore: meilleurScore(p),
                derniereVisite: p.derniereVisite || null,
                matiere: p.matiere,
                lue: !!p.lue,
                erreurs: (p.erreurs || []).length,
                revisions: p.revisions || 0
            };
        });
        return liste;
    }

    function reinitialiser() {
        try { window.localStorage.removeItem(CLE); } catch (err) { /* rien à faire */ }
    }

    /** Le stockage est-il réellement disponible ? (affichage conditionnel) */
    function disponible() {
        try {
            window.localStorage.setItem(CLE + '-test', '1');
            window.localStorage.removeItem(CLE + '-test');
            return true;
        } catch (err) {
            return false;
        }
    }

    window.KarniellaProgression = {
        marquerVisite: marquerVisite,
        enregistrerQuiz: enregistrerQuiz,
        enregistrerRevision: enregistrerRevision,
        noterErreurs: noterErreurs,
        erreurs: erreurs,
        carnetNoter: carnetNoter,
        carnetRetirer: carnetRetirer,
        carnet: carnet,
        jour: function () { return jourDe(); },
        enregistrerQuestion: enregistrerQuestion,
        marquerLecture: marquerLecture,
        record: record,
        pourPage: pourPage,
        resume: resume,
        serie: serie,
        pages: pages,
        reinitialiser: reinitialiser,
        disponible: disponible
    };
})();
