/**
 * carnet.js — « Mes erreurs du jour » (5e/erreurs.html).
 *
 * Les questions ratées entrent dans le carnet d'erreurs (js/progression.js,
 * `carnet`). Elles reviennent le lendemain, puis 3 jours après ; deux bonnes
 * réponses de suite, et elles sortent.
 *
 * Ici : celles des quiz de leçon et des interros, en un seul quiz
 * (js/section-quiz.js, `carnet: 'revue'` : chaque question garde son origine).
 * La question entière est relue dans data/section-questions.json ou
 * data/interros/<leçon>.json ; introuvable (leçon modifiée), elle sort du
 * carnet. Celles des compositions blanches se réécrivent dans
 * 5e/composition.html?matiere=…&erreurs=1 : un lien par matière.
 */
(function () {
    'use strict';

    var MAX = 12;                     // questions par séance : 10 minutes environ
    var zone = document.getElementById('carnet');
    var questionsLecons = null;       // data/section-questions.json, chargé une fois

    function el(balise, classe, texte) {
        var n = document.createElement(balise);
        if (classe) { n.className = classe; }
        if (texte != null) { n.textContent = texte; }
        return n;
    }

    function bouton(texte, classe, action) {
        var b = el('button', classe, texte);
        b.type = 'button';
        b.addEventListener('click', action);
        return b;
    }

    function P() { return window.KarniellaProgression; }

    function catalogue() {
        var lecons = {}, matieres = {};
        ((window.KarniellaProgramme && window.KarniellaProgramme.matieres) || []).forEach(function (m) {
            matieres[m.id] = m;
            (m.lecons || []).forEach(function (l) { lecons[l.id] = { titre: l.titre, matiere: m.id }; });
        });
        return { lecons: lecons, matieres: matieres };
    }

    function titreLecon(id) {
        var l = catalogue().lecons[id];
        return l ? l.titre : id;
    }

    function pluriel(n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); }

    /* ============================================================
       Relire les questions
       ============================================================ */

    function chargerJSON(url) {
        return window.fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }

    function meme(a, b) { return String(a).slice(0, 200) === String(b).slice(0, 200); }

    function questionLecon(e) {
        var p = questionsLecons ? Promise.resolve(questionsLecons)
            : chargerJSON('../data/section-questions.json').then(function (d) { questionsLecons = d || {}; return questionsLecons; });
        return p.then(function (toutes) {
            var trouvee = null;
            var onglets = toutes[e.lecon] || {};
            Object.keys(onglets).forEach(function (t) {
                (onglets[t] || []).forEach(function (q) { if (!trouvee && meme(q.question, e.q)) { trouvee = q; } });
            });
            return trouvee;
        });
    }

    var interros = {};
    function questionInterro(e) {
        var I = window.KarniellaInterro;
        if (!I || !I.versQuiz) { return Promise.resolve(null); }
        if (!interros[e.lecon]) { interros[e.lecon] = chargerJSON('../data/interros/' + encodeURIComponent(e.lecon) + '.json'); }
        return interros[e.lecon].then(function (d) {
            if (!d) { return null; }
            var liste = (d.vrai_faux || []).map(function (q) { return I.versQuiz(q, e.lecon, true); })
                .concat((d.restitution || []).map(function (q) { return I.versQuiz(q, e.lecon, false); }));
            return liste.filter(function (q) { return meme(q.question, e.q); })[0] || null;
        });
    }

    /** Les questions du quiz ; celles qu'on ne retrouve plus sortent du carnet. */
    function preparer(entrees) {
        return Promise.all(entrees.map(function (e) {
            var cherche = e.origine === 'interro' ? questionInterro(e) : questionLecon(e);
            return cherche.then(function (q) {
                if (!q) { if (P().carnetRetirer) { P().carnetRetirer(e.cle); } return null; }
                var copie = Object.assign({}, q, { lecon: e.lecon, carnetOrigine: e.origine });
                if (!copie.indice) { copie.indice = 'Pense à la leçon « ' + titreLecon(e.lecon) + ' ».'; }
                if (!copie.notion) { copie.notion = titreLecon(e.lecon); }
                return copie;
            });
        })).then(function (l) { return l.filter(Boolean); });
    }

    /* ============================================================
       Les écrans
       ============================================================ */

    function lienAccueil() {
        var p = el('p', 'interro-retour');
        var a = el('a', '', '↩ Revenir à l\'accueil');
        a.href = '../index.html';
        p.appendChild(a);
        return p;
    }

    function ecran() {
        zone.textContent = '';
        var progression = P();
        if (!progression || !progression.carnet) {
            zone.appendChild(el('p', 'interro-erreur', 'Le carnet n\'est pas disponible sur cet appareil.'));
            zone.appendChild(lienAccueil());
            return;
        }
        var duJour = progression.carnet('jour');
        var tout = progression.carnet();
        var quiz = duJour.filter(function (e) { return e.origine === 'lecon' || e.origine === 'interro'; });
        var compo = {};
        duJour.forEach(function (e) {
            if (e.origine !== 'composition') { return; }
            var m = String(e.ref || '').split('/')[0];
            compo[m] = (compo[m] || 0) + 1;
        });

        var carte = el('section', 'interro-depart');
        carte.appendChild(el('span', 'interro-etiquette', '📒 Carnet d\'erreurs'));
        carte.appendChild(el('h1', '', 'Mes erreurs du jour'));
        carte.appendChild(el('p', '', 'Une question ratée revient le lendemain, puis 3 jours après. Juste deux fois de suite : elle sort du carnet.'));

        if (!duJour.length) {
            carte.appendChild(el('p', 'interro-nouveau-lecon', 'Rien à revoir aujourd\'hui. 🎉'));
            var plusTard = tout.length;
            carte.appendChild(el('p', 'interro-detail', plusTard
                ? pluriel(plusTard, 'question reviendra', 'questions reviendront') + ' les prochains jours.'
                : 'Ton carnet est vide. Chaque erreur d\'un quiz y entrera.'));
            zone.appendChild(carte);
            zone.appendChild(lienAccueil());
            return;
        }

        if (quiz.length) {
            var n = Math.min(MAX, quiz.length);
            carte.appendChild(el('p', 'interro-nouveau-lecon', pluriel(quiz.length, 'question', 'questions') + ' de tes leçons et interros.'));
            if (quiz.length > MAX) { carte.appendChild(el('p', 'interro-detail', 'Aujourd\'hui, les ' + MAX + ' plus urgentes. Les autres, demain.')); }
            var boutons = el('div', 'interro-boutons');
            boutons.appendChild(bouton('Je commence (' + n + ') →', 'btn', function () { lancer(quiz.slice(0, MAX)); }));
            carte.appendChild(boutons);
        }
        zone.appendChild(carte);

        var cat = catalogue();
        Object.keys(compo).forEach(function (m) {
            var lien = el('a', 'interro-carte');
            lien.href = 'composition.html?matiere=' + encodeURIComponent(m) + '&erreurs=1';
            lien.appendChild(el('span', 'interro-eclair', '📝')).setAttribute('aria-hidden', 'true');
            var texte = el('span', 'interro-texte');
            texte.appendChild(el('strong', 'interro-titre', 'À réécrire : ' + (cat.matieres[m] ? cat.matieres[m].nom : m)));
            texte.appendChild(el('span', 'interro-detail', pluriel(compo[m], 'question de composition', 'questions de composition') + ', sans aide.'));
            lien.appendChild(texte);
            lien.appendChild(el('span', 'interro-fleche', '→')).setAttribute('aria-hidden', 'true');
            zone.appendChild(lien);
        });
        zone.appendChild(lienAccueil());
    }

    function lancer(entrees) {
        zone.textContent = '';
        zone.appendChild(el('p', 'interro-chargement', '📒 Je prépare tes questions…'));
        preparer(entrees).then(function (questions) {
            if (!questions.length) { ecran(); return; }
            zone.textContent = '';
            var conteneur = el('div', 'interro-quiz');
            conteneur.id = 'carnet-quiz';
            zone.appendChild(conteneur);
            var apres = el('div', 'interro-apres');
            apres.hidden = true;
            zone.appendChild(apres);
            zone.appendChild(lienAccueil());
            window.scrollTo({ top: 0, behavior: 'auto' });
            window.initSectionQuiz('carnet-quiz', questions, {
                etapes: true,
                slug: 'carnet',
                titre: 'Mes erreurs du jour',
                reprise: false,
                accueil: false,
                carnet: 'revue',
                finir: function () { rendreApres(apres); }
            });
        });
    }

    /** Sous le résultat : ce qui reste aujourd'hui. */
    function rendreApres(apres) {
        apres.textContent = '';
        var reste = P().carnet('jour').length;
        apres.appendChild(el('p', 'interro-revoir-titre', reste
            ? 'Encore ' + pluriel(reste, 'question', 'questions') + ' à revoir aujourd\'hui.'
            : 'Tout est revu pour aujourd\'hui. Bravo ! 🎉'));
        apres.appendChild(el('p', 'interro-detail', 'Tes nouvelles erreurs reviendront demain.'));
        apres.appendChild(bouton(reste ? 'Continuer →' : 'Voir mon carnet', 'btn btn-ghost', ecran));
        apres.hidden = false;
    }

    function demarrer() {
        if (!zone) { return; }
        // progression.js est chargé avant (defer, dans l'ordre) : il est là.
        ecran();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', demarrer);
    } else {
        demarrer();
    }
})();
