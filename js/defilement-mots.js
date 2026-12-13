/**
 * defilement-mots.js — une carte de notion se lit mot par mot, avec une voix.
 *
 * Demandé le 13/12 : « que les textes des fiches défilent mot par mot, avec
 * une synthèse vocale ». Sur une carte « Notion » (js/cartes-lecon.js), les
 * mots apparaissent un par un. Le mot lu est surligné. Une voix lit le texte
 * en même temps, en français (et en anglais pour les phrases marquées
 * lang="en" des leçons d'anglais).
 *
 * La voix est celle du navigateur (Web Speech API) : pas de clé, pas de coût,
 * et elle marche hors-ligne avec les voix installées sur l'appareil. Si le
 * navigateur ne parle pas, ou refuse de parler sans un toucher, les mots
 * défilent quand même, au rythme d'une lecture à voix haute.
 *
 * Karniella garde la main, avec une petite barre en haut de la carte :
 *   - ⏸ Pause / ▶ Reprendre ;
 *   - 🔊 Voix / 🔇 Sans voix (mémorisé dans le navigateur) ;
 *   - 🐢 Lent / 🚶 Normal / 🐇 Rapide : le rythme de lecture (demandé le
 *     13/12, mémorisé), pour la voix et pour le défilement ;
 *   - 📄 Tout le texte : le texte s'affiche en entier, tout de suite ;
 *   - 🔁 Relire, une fois la lecture finie.
 *
 * « Tout le texte » ne fait pas sauter d'étape : le minuteur de lecture et
 * « Sans regarder ! » de js/cartes-lecon.js restent. Une carte déjà lue
 * défile aussi à son arrivée, et sa « Carte suivante » attend la fin.
 *
 * Utilisation (js/cartes-lecon.js) :
 *   var lecteur = KarniellaDefilement.preparer(carteEl, elements);
 *   lecteur.lancer(function () { ... la lecture est finie ... });
 * Charger ce fichier juste avant js/cartes-lecon.js.
 */
(function () {
    'use strict';

    if (window.KarniellaDefilement) { return; }

    var synthese = window.speechSynthesis;
    var VOIX_POSSIBLE = !!(synthese && window.SpeechSynthesisUtterance);
    var CLE_VOIX = 'karniella-voix-fiches';
    var CLE_RYTHME = 'karniella-rythme-fiches';
    var RYTHMES = [
        { id: 'lent', texte: '🐢 Lent', debit: 0.7 },
        { id: 'normal', texte: '🚶 Normal', debit: 0.95 },   // un peu plus lent que la normale
        { id: 'rapide', texte: '🐇 Rapide', debit: 1.2 }
    ];
    var MOTS_PAR_PHRASE = 22;       // Chrome coupe les énoncés trop longs

    // Ce qui n'est pas du texte à lire : on n'y touche pas, ça reste affiché.
    var EXCLUS = 'button, svg, script, style, select, textarea, input, label, [aria-hidden="true"], .sr-only, .carte-etiquette, .dm-barre';
    var BLOCS = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, figcaption, blockquote, div, section';

    var EMOJI = null;
    try { EMOJI = new RegExp('[\\p{Extended_Pictographic}\\u200d\\ufe0f]', 'gu'); } catch (err) { EMOJI = /[☀-➿️‍]|\ud83c[\udf00-\udfff]|\ud83d[\udc00-\udeff]|\ud83e[\udd00-\uddff]/g; }

    /* ============================================================
       Réglage de la voix (mémorisé)
       ============================================================ */

    function voixVoulue() {
        try { return window.localStorage.getItem(CLE_VOIX) !== 'non'; } catch (err) { return true; }
    }
    function memoriserVoix(oui) {
        try { window.localStorage.setItem(CLE_VOIX, oui ? 'oui' : 'non'); } catch (err) { /* rien à faire */ }
    }

    function rythme() {
        var id = 'normal';
        try { id = window.localStorage.getItem(CLE_RYTHME) || 'normal'; } catch (err) { /* rien à faire */ }
        for (var i = 0; i < RYTHMES.length; i++) { if (RYTHMES[i].id === id) { return RYTHMES[i]; } }
        return RYTHMES[1];
    }
    function rythmeSuivant() {
        var i = RYTHMES.indexOf(rythme());
        var r = RYTHMES[(i + 1) % RYTHMES.length];
        try { window.localStorage.setItem(CLE_RYTHME, r.id); } catch (err) { /* rien à faire */ }
        return r;
    }

    var listeVoix = [];
    function chargerVoix() { try { listeVoix = synthese.getVoices() || []; } catch (err) { listeVoix = []; } }
    if (VOIX_POSSIBLE) {
        chargerVoix();
        if (typeof synthese.addEventListener === 'function') { synthese.addEventListener('voiceschanged', chargerVoix); }
    }
    // Les leçons d'anglais mêlent les deux langues : chaque mot garde la sienne.
    var LANGUES = { fr: 'fr-FR', en: 'en-GB' };
    function langueDe(el) {
        var porteur = el && el.closest && el.closest('[data-lire-langue], [lang]');
        var code = porteur ? (porteur.getAttribute('data-lire-langue') || porteur.getAttribute('lang')) : '';
        code = String(code || document.documentElement.lang || 'fr').replace('_', '-');
        return LANGUES[code.toLowerCase()] || code;
    }

    /** La meilleure voix pour une langue (« fr-FR »), locale de préférence : elle marche hors-ligne. */
    function voixPour(langue) {
        if (!listeVoix.length) { chargerVoix(); }
        var cible = langue.toLowerCase(), court = cible.split('-')[0];
        var exacte = null, proche = null;
        for (var i = 0; i < listeVoix.length; i++) {
            var l = String(listeVoix[i].lang || '').replace('_', '-').toLowerCase();
            if (l === cible) {
                if (listeVoix[i].localService) { return listeVoix[i]; }
                if (!exacte) { exacte = listeVoix[i]; }
            } else if (l.indexOf(court) === 0 && !proche) { proche = listeVoix[i]; }
        }
        return exacte || proche;
    }

    /** Débit : le rythme choisi ; l'anglais part du réglage « Vitesse » de js/lecture-vocale.js. */
    function debitPour(langue) {
        var debit = rythme().debit;
        if (langue.indexOf('en') !== 0) { return debit; }
        var base = 0.85;
        try {
            var v = parseFloat(window.localStorage.getItem('karniella-vitesse-voix'));
            if (v >= 0.5 && v <= 1.2) { base = v; }
        } catch (err) { /* rien à faire */ }
        return Math.max(0.5, Math.min(1.5, base * debit / 0.95));
    }

    // La voix a refusé de parler (pas encore de toucher sur la page) ou ne
    // répond pas : on continue sans elle jusqu'à ce que Karniella la relance.
    var voixBloquee = false;

    /* ============================================================
       Les mots d'une carte
       ============================================================ */

    function parle(texte) {
        return String(texte).replace(EMOJI, '').replace(/[→←↔•·|*_#]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    /** Remplace chaque mot du texte par un <span class="dm-mot">. Rend la liste des mots. */
    function envelopper(elements) {
        var mots = [];
        elements.forEach(function (racine) {
            var marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
                acceptNode: function (n) {
                    if (!n.nodeValue.trim()) { return NodeFilter.FILTER_REJECT; }
                    var p = n.parentNode;
                    if (!p || (p.closest && p.closest(EXCLUS))) { return NodeFilter.FILTER_REJECT; }
                    return NodeFilter.FILTER_ACCEPT;
                }
            });
            var noeuds = [];
            while (marcheur.nextNode()) { noeuds.push(marcheur.currentNode); }
            noeuds.forEach(function (noeud) {
                var bloc = noeud.parentNode.closest(BLOCS) || racine;
                var langue = langueDe(noeud.parentNode);
                // Affiché mais jamais prononcé, comme dans js/lecture-vocale.js.
                var muet = !!noeud.parentNode.closest('[data-lire-ignore], s, del');
                var morceaux = noeud.nodeValue.split(/(\s+)/);
                var frag = document.createDocumentFragment();
                morceaux.forEach(function (m) {
                    if (!m) { return; }
                    if (/^\s+$/.test(m)) { frag.appendChild(document.createTextNode(m)); return; }
                    var s = document.createElement('span');
                    s.className = 'dm-mot';
                    s.textContent = m;
                    frag.appendChild(s);
                    mots.push({ el: s, texte: m, dit: muet ? '' : parle(m), bloc: bloc, langue: langue });
                });
                noeud.parentNode.replaceChild(frag, noeud);
            });
        });
        return mots;
    }

    /** Les phrases : { debut, fin } (indices des mots, fin comprise). */
    function phrases(mots) {
        var liste = [], debut = 0;
        for (var i = 0; i < mots.length; i++) {
            var dernier = i === mots.length - 1;
            var finPhrase = /[.!?;:…]["»)]?$/.test(mots[i].texte);
            var changeBloc = !dernier && (mots[i + 1].bloc !== mots[i].bloc || mots[i + 1].langue !== mots[i].langue);
            if (dernier || finPhrase || changeBloc || i - debut + 1 >= MOTS_PAR_PHRASE) {
                liste.push({ debut: debut, fin: i });
                debut = i + 1;
            }
        }
        return liste;
    }

    /** Durée d'un mot quand on lit sans voix, ou sans repères de la voix. */
    function duree(mot) {
        var n = mot.dit.length;
        if (!n) { return 120; }
        return Math.max(220, (n * 55 + 90) / rythme().debit) + (/[.!?;:]$/.test(mot.texte) ? 280 : (/,$/.test(mot.texte) ? 120 : 0));
    }

    /* ============================================================
       Un lecteur par carte
       ============================================================ */

    var actif = null;   // le lecteur qui défile en ce moment

    function bouton(texte, classe) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'dm-bouton' + (classe ? ' ' + classe : '');
        b.textContent = texte;
        return b;
    }

    /** `options.seule` : un texte hors des cartes (leçon tapée), toujours à l'écran. */
    function preparer(carteEl, elements, options) {
        var seule = !!(options && options.seule);
        var mots = envelopper(elements.filter(function (e) { return e && e.nodeType === 1; }));
        if (mots.length < 2) { return null; }
        var liste = phrases(mots);

        var barre = document.createElement('div');
        barre.className = 'dm-barre';
        barre.setAttribute('data-hors-chat', '');
        barre.setAttribute('data-rappel', 'non');
        var bLire = bouton('▶ Lire mot par mot', 'dm-lire');
        var bVoix = bouton('', 'dm-voix');
        var bRythme = bouton('', 'dm-rythme');
        var bTout = bouton('📄 Tout le texte', 'dm-tout');
        barre.appendChild(bLire);
        if (VOIX_POSSIBLE) { barre.appendChild(bVoix); }
        barre.appendChild(bRythme);
        barre.appendChild(bTout);
        var etiquette = carteEl.querySelector(':scope > .carte-etiquette');
        if (etiquette && etiquette.nextSibling) { carteEl.insertBefore(barre, etiquette.nextSibling); } else { carteEl.insertBefore(barre, carteEl.firstChild); }

        var etat = 'pret';      // pret | lecture | pause | fini
        var position = 0;       // prochain mot à montrer
        var generation = 0;     // chaque départ annule les rappels du précédent
        var minuteur = null, guetteur = null, garde = null;
        var auRetour = false;   // la lecture reprendra quand la carte revient à l'écran
        var quandFini = null;

        function montrer(jusque) {
            for (var i = position; i <= jusque && i < mots.length; i++) { mots[i].el.classList.add('dm-vu'); }
            if (jusque + 1 > position) { position = Math.min(mots.length, jusque + 1); }
            var ici = carteEl.querySelector('.dm-ici');
            if (ici) { ici.classList.remove('dm-ici'); }
            if (position > 0 && position <= mots.length && etat === 'lecture') { mots[position - 1].el.classList.add('dm-ici'); }
        }

        function majBarre() {
            bLire.textContent = etat === 'lecture' ? '⏸ Pause'
                : etat === 'pause' ? '▶ Reprendre'
                : etat === 'fini' ? '🔁 Relire' : '▶ Lire mot par mot';
            bLire.setAttribute('aria-pressed', etat === 'lecture' ? 'true' : 'false');
            var oui = voixVoulue();
            bVoix.textContent = !oui ? '🔇 Sans voix' : (voixBloquee && etat === 'lecture' ? '🔊 Active la voix' : '🔊 Voix');
            bVoix.setAttribute('aria-pressed', oui ? 'true' : 'false');
            bVoix.title = oui ? 'Couper la voix' : 'Remettre la voix';
            bRythme.textContent = rythme().texte;
            bRythme.title = 'Changer le rythme de lecture';
            bTout.hidden = etat === 'fini' || etat === 'pret';
        }

        function couperVoix() {
            if (!VOIX_POSSIBLE) { return; }
            try { synthese.cancel(); } catch (err) { /* rien à faire */ }
        }

        function nettoyer() {
            generation++;
            window.clearTimeout(minuteur);
            window.clearTimeout(garde);
            minuteur = null;
            garde = null;
            if (actif === lecteur) { couperVoix(); }
        }

        function finir() {
            if (etat === 'fini') { return; }
            nettoyer();
            window.clearInterval(guetteur);
            guetteur = null;
            position = 0;
            montrer(mots.length - 1);
            etat = 'fini';
            carteEl.classList.remove('dm-actif');
            var ici = carteEl.querySelector('.dm-ici');
            if (ici) { ici.classList.remove('dm-ici'); }
            if (actif === lecteur) { actif = null; }
            majBarre();
            var f = quandFini;
            quandFini = null;
            if (f) { f(); }
        }

        /* Sans voix : un mot après l'autre, au rythme d'une lecture. */
        function avancerSeul(gen) {
            if (gen !== generation || etat !== 'lecture') { return; }
            if (position >= mots.length) { finir(); return; }
            var mot = mots[position];
            montrer(position);
            minuteur = window.setTimeout(function () { avancerSeul(gen); }, duree(mot));
        }

        /* Avec voix : une phrase par énoncé, et les mots suivent la voix. */
        function phraseDe(i) {
            for (var k = 0; k < liste.length; k++) { if (i <= liste[k].fin) { return liste[k]; } }
            return null;
        }

        function direPhrase(gen) {
            if (gen !== generation || etat !== 'lecture') { return; }
            if (position >= mots.length) { finir(); return; }
            var ph = phraseDe(position);
            var debut = position, fin = ph.fin;
            var texte = '', reperes = [];
            for (var i = debut; i <= fin; i++) {
                reperes.push(texte.length);
                if (mots[i].dit) { texte += mots[i].dit + ' '; }
            }
            if (!texte.trim()) { montrer(fin); direPhrase(gen); return; }

            var u = new window.SpeechSynthesisUtterance(texte.trim());
            var langue = mots[debut].langue;
            u.lang = langue;
            var v = voixPour(langue);
            if (v) { u.voice = v; }
            u.rate = debitPour(langue);
            var commence = false, reperesVus = false;

            function marcher(i) {
                // Pas de repères de la voix : on estime, sans jamais finir la phrase avant elle.
                if (gen !== generation || reperesVus || etat !== 'lecture') { return; }
                if (i >= fin) { return; }
                montrer(i);
                minuteur = window.setTimeout(function () { marcher(i + 1); }, duree(mots[i]));
            }

            u.onstart = function () {
                if (gen !== generation) { return; }
                commence = true;
                window.clearTimeout(garde);
                montrer(debut);
                minuteur = window.setTimeout(function () { marcher(debut + 1); }, duree(mots[debut]));
            };
            u.onboundary = function (e) {
                if (gen !== generation || (e.name && e.name !== 'word')) { return; }
                reperesVus = true;
                window.clearTimeout(minuteur);
                var k = debut;
                while (k + 1 <= fin && reperes[k + 1 - debut] <= e.charIndex) { k++; }
                montrer(k);
            };
            u.onend = function () {
                if (gen !== generation) { return; }
                window.clearTimeout(minuteur);
                montrer(fin);
                direPhrase(gen);
            };
            u.onerror = function (e) {
                if (gen !== generation) { return; }
                window.clearTimeout(minuteur);
                window.clearTimeout(garde);
                var raison = e && e.error;
                if (raison === 'interrupted' || raison === 'canceled') {
                    // Un autre bouton 🔊 de la page a pris la parole : on se met en pause.
                    etat = 'pause';
                    if (actif === lecteur) { actif = null; }
                    var surligne = carteEl.querySelector('.dm-ici');
                    if (surligne) { surligne.classList.remove('dm-ici'); }
                    majBarre();
                    return;
                }
                // Refus (pas encore de toucher) ou voix en panne : on continue sans voix.
                voixBloquee = true;
                majBarre();
                generation++;
                avancerSeul(generation);
            };

            // Une voix qui ne démarre pas en 3 s ne démarrera pas : on continue sans elle.
            garde = window.setTimeout(function () {
                if (gen !== generation || commence) { return; }
                voixBloquee = true;
                couperVoix();
                generation++;
                majBarre();
                avancerSeul(generation);
            }, 3000);
            try { synthese.speak(u); } catch (err) { u.onerror({ error: 'exception' }); }
        }

        function visible() {
            return !document.hidden && !!carteEl.offsetParent && (seule || carteEl.classList.contains('active')) &&
                !carteEl.classList.contains('en-rappel');
        }

        /** Pause quand la carte quitte l'écran (autre carte, autre onglet, page cachée), reprise au retour. */
        function guetter() {
            if (guetteur) { return; }
            guetteur = window.setInterval(function () {
                if (etat === 'lecture' && !visible()) { pause(); auRetour = true; return; }
                if (etat === 'pause' && auRetour && visible()) { auRetour = false; jouer(); }
                if (etat === 'fini' || (etat === 'pause' && !auRetour)) { window.clearInterval(guetteur); guetteur = null; }
            }, 400);
        }

        function jouer() {
            if (actif && actif !== lecteur) { actif.pause(); }
            nettoyer();
            actif = lecteur;
            etat = 'lecture';
            carteEl.classList.add('dm-actif');
            majBarre();
            guetter();
            var gen = generation;
            if (VOIX_POSSIBLE && voixVoulue() && !voixBloquee) { couperVoix(); direPhrase(gen); } else { avancerSeul(gen); }
        }

        function pause() {
            if (etat !== 'lecture') { return; }
            nettoyer();
            etat = 'pause';
            if (actif === lecteur) { actif = null; }
            var ici = carteEl.querySelector('.dm-ici');
            if (ici) { ici.classList.remove('dm-ici'); }
            majBarre();
        }

        function depuisLeDebut() {
            nettoyer();
            mots.forEach(function (m) { m.el.classList.remove('dm-vu', 'dm-ici'); });
            position = 0;
            jouer();
        }

        bLire.addEventListener('click', function () {
            auRetour = false;
            if (etat === 'lecture') { pause(); return; }
            if (etat === 'pause') { jouer(); return; }
            depuisLeDebut();
        });
        bVoix.addEventListener('click', function () {
            var oui = voixVoulue();
            if (oui && voixBloquee && etat === 'lecture') {
                // Ce toucher autorise la voix : on la relance où on en est.
                voixBloquee = false;
                jouer();
                return;
            }
            memoriserVoix(!oui);
            if (!oui) { voixBloquee = false; }
            if (etat === 'lecture') { jouer(); } else { majBarre(); }
        });
        bRythme.addEventListener('click', function () {
            rythmeSuivant();
            // Le nouveau rythme part du mot où elle en est.
            if (etat === 'lecture') { jouer(); } else { majBarre(); }
        });
        bTout.addEventListener('click', function () { auRetour = false; finir(); });

        var lecteur = {
            /** Défile depuis le début ; `fin()` est appelé une fois, quand tout le texte est là. */
            lancer: function (fin) {
                quandFini = fin || null;
                if (visible()) { depuisLeDebut(); return; }
                // La carte n'est pas encore à l'écran (un autre onglet) : elle défilera à son arrivée.
                nettoyer();
                mots.forEach(function (m) { m.el.classList.remove('dm-vu', 'dm-ici'); });
                position = 0;
                etat = 'pause';
                auRetour = true;
                carteEl.classList.add('dm-actif');
                majBarre();
                guetter();
            },
            pause: pause,
            finir: finir,
            /** Vrai tant qu'elle n'a jamais défilé ni demandé tout le texte. */
            neuf: function () { return etat === 'pret'; },
            /** Vrai quand tous les mots sont affichés. */
            fini: function () { return etat === 'fini'; },
            barre: barre
        };
        majBarre();
        return lecteur;
    }

    window.addEventListener('pagehide', function () {
        if (actif) { actif.pause(); }
    });

    window.KarniellaDefilement = {
        preparer: preparer,
        voixPossible: function () { return VOIX_POSSIBLE; }
    };
})();
