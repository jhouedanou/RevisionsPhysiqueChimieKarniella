/**
 * relance.js — Karniella ne fait plus rien depuis 1 minute : Aya la ramène
 * à son exercice (demandé le 29/11 ; d'abord 5 minutes, puis 1 minute).
 *
 * Chargé par js/coquille.js sur toutes les pages : aucune page à modifier.
 *
 * Ce qui compte comme activité : un clic, une touche, le défilement, écrire,
 * toucher un schéma. Le temps ne compte pas quand la page est cachée (autre
 * onglet, écran éteint), ni pendant qu'Aya lit à voix haute.
 *
 * Trois paliers, toujours doux (pas de rouge, pas de clignotement, un seul
 * petit son coupable avec le bouton du son). Jamais de pause : le seul bouton
 * la ramène à ce qu'elle doit faire.
 *   1 min : Aya au milieu de l'écran, « Tu es là ? », un gros bouton.
 *   2 min : l'écran s'assombrit, une seule consigne, un seul bouton.
 *   3 min : « Je t'attends » ; le petit son revient chaque minute.
 * Le bouton dit où il mène (« Retour à mon exercice », « Retour à ma
 * question »…) : la case vide, la question du quiz ou la carte en cours
 * s'allume. Sur une page sans leçon, il ramène à la dernière leçon ouverte.
 * Quand elle reprend vraiment (un clic ou une touche dans la page), +2 XP,
 * trois fois par jour au plus.
 *
 * Pas d'alerte : sur suivi.html, sauvegarde.html, saisie.html, avec
 * `?libre=1` (un adulte), ni sur un appareil marqué « ne pas compter »
 * depuis suivi.html. Chaque relance est notée dans localStorage
 * (`karniella-relances`, les 100 dernières).
 */
(function () {
    'use strict';

    if (window.KarniellaRelance) { return; }

    var PALIERS = [60, 2 * 60, 3 * 60];   // en secondes d'inactivité
    var RAPPEL = 60;                      // après le dernier palier, le son revient
    var TIC = 5000;
    var XP_REPRISE = 2, XP_MAX_JOUR = 3;
    var CLE_JOURNAL = 'karniella-relances';
    var CLE_DERNIERE = 'karniella-relance-derniere';

    var chemin = window.location.pathname;
    if (/(suivi|sauvegarde|saisie)\.html$|\/admin\//.test(chemin) || /[?&]libre=1\b/.test(window.location.search)) { return; }
    try { if (window.localStorage.getItem('karniella-suivi-off') === '1') { return; } } catch (err) { /* stockage fermé : on continue */ }

    var RACINE = (function () {
        var s = document.currentScript;
        return s && s.src ? s.src.replace(/js\/relance\.js(\?.*)?$/, '') : '';
    })();

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    function lireJSON(cle, defaut) {
        try { return JSON.parse(window.localStorage.getItem(cle)) || defaut; } catch (err) { return defaut; }
    }
    function ecrireJSON(cle, valeur) {
        try { window.localStorage.setItem(cle, JSON.stringify(valeur)); } catch (err) { /* rien à faire */ }
    }

    function estLecon() { return document.body.classList.contains('lecon-5e') && !document.body.classList.contains('page-matiere'); }

    /* ============================================================
       L'activité
       ============================================================ */

    var inactif = 0;        // secondes d'inactivité, page visible
    var palier = -1;        // le dernier palier montré
    var dernierRappel = 0;
    var episode = null;     // { debut, palier } pendant une relance
    var attendReprise = false;

    function activite(e) {
        // Un clic sur la fenêtre d'Aya n'est pas du travail : seul son bouton compte.
        if (e && e.target && e.target.closest && e.target.closest('.relance')) { return; }
        // L'écran sombre (alertes 2 et 3) ne part qu'avec le bouton.
        if (palier >= 1) { return; }
        if (attendReprise && e && (e.type === 'pointerdown' || e.type === 'keydown' || e.type === 'input')) { reprise(); }
        inactif = 0;
        if (palier === 0) { fermer(false); }   // le premier palier part tout seul ; les autres attendent le bouton
    }

    ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'].forEach(function (type) {
        document.addEventListener(type, activite, { capture: true, passive: true });
    });
    window.addEventListener('scroll', function () { activite(); }, { passive: true });
    document.addEventListener('karniella:interaction', function () { activite(); });

    function lectureEnCours() {
        try { return !!(window.speechSynthesis && window.speechSynthesis.speaking); } catch (err) { return false; }
    }

    window.setInterval(function () {
        if (document.hidden || lectureEnCours()) { return; }
        inactif += TIC / 1000;
        for (var i = PALIERS.length - 1; i >= 0; i--) {
            if (inactif >= PALIERS[i] && palier < i) { montrer(i); return; }
        }
        if (palier === PALIERS.length - 1 && inactif - dernierRappel >= RAPPEL) {
            dernierRappel = inactif;
            son();
            if (fenetre) { fenetre.classList.remove('relance-rappel'); void fenetre.offsetWidth; fenetre.classList.add('relance-rappel'); }
        }
    }, TIC);

    /* ============================================================
       Où elle doit retourner
       ============================================================ */

    function visible(el) { return !!(el && el.getClientRects().length && !el.closest('[hidden]')); }

    function premier(zone, selecteur, filtre) {
        var liste = zone.querySelectorAll(selecteur);
        for (var i = 0; i < liste.length; i++) {
            if (visible(liste[i]) && !liste[i].disabled && (!filtre || filtre(liste[i]))) { return liste[i]; }
        }
        return null;
    }

    /** { bloc, focus, texte } : ce qu'elle doit faire maintenant. */
    function cible() {
        var zone = document.querySelector('.tab-content.active') || document.querySelector('main') || document.body;
        var vide = function (c) { return !c.value.trim(); };

        var question = premier(zone, '.quiz-question');
        if (question) {
            var champ = premier(question, '.quiz-champ', vide);
            var choix = premier(question, '.quiz-option:not(.barree) .quiz-radio');
            var bouton = premier(zone, '.quiz-compris, .quiz-valider, .quiz-suivant, .quiz-avais');
            return { bloc: question, focus: champ || choix || bouton || question, texte: 'Retour à ma question' };
        }
        var depart = premier(zone, '.quiz-depart .btn, .quiz-reviser, .quiz-rejouer');
        if (depart) { return { bloc: depart.closest('.quiz-depart, .quiz-fin') || depart, focus: depart, texte: 'Retour à mon quiz' }; }

        var carte = premier(zone, '.carte-lecon.active') || zone;
        var exercice = carte.querySelector('.exercice, .exemple-exo, .carte-passage');
        var caseVide = premier(carte, 'input.ac-champ, .ac-option', function (c) { return c.tagName !== 'INPUT' || vide(c); });
        var verifier = premier(carte, '.ac-verifier, .ac-option, details:not([open]) > summary');
        var suite = premier(zone, '.cartes-apres') || premier(zone, '.suite-suivant');
        var texte = exercice || caseVide ? 'Retour à mon exercice' : (carte !== zone ? 'Retour à ma carte' : 'Retour à ma leçon');
        if (estLecon() || carte !== zone) {
            return { bloc: carte, focus: caseVide || verifier || suite || carte, texte: texte };
        }
        // Mission ou interro, avant le quiz : son bouton de départ.
        var corps = document.body.classList;
        var ici = corps.contains('mission-page') ? 'ma mission' : (corps.contains('interro-page') ? 'mon interro' : null);
        if (ici) {
            var go = premier(zone, '.btn, button');
            return { bloc: go || zone, focus: go || zone, texte: 'Retour à ' + ici };
        }
        // Une page sans leçon : la dernière leçon ouverte.
        var derniere = lireJSON(CLE_DERNIERE, null);
        if (derniere && derniere.url) { return { url: derniere.url, texte: 'Retour à ma leçon' + (derniere.titre ? ' : ' + derniere.titre : '') }; }
        var sommaire = document.getElementById('sommaire');
        return { bloc: sommaire || zone, focus: sommaire ? (sommaire.querySelector('a') || sommaire) : zone, texte: 'Choisir ma leçon' };
    }

    /** La leçon ouverte, pour y revenir depuis une autre page. */
    function retenirLecon() {
        if (!estLecon()) { return; }
        var titre = document.querySelector('header h1');
        ecrireJSON(CLE_DERNIERE, {
            url: window.location.pathname + window.location.search,
            titre: titre ? titre.textContent.replace(/^[^\wÀ-ÿ]+/, '').trim().slice(0, 60) : ''
        });
    }

    /* ============================================================
       La fenêtre d'Aya
       ============================================================ */

    var fenetre = null, voile = null, bulle = null, perso = null, bouton = null;

    var MESSAGES = [
        { pose: 'wave', titre: 'Karniella, tu es là ?', texte: 'Ton travail t\'attend. On continue ?' },
        { pose: 'point', titre: 'On reprend ensemble.', texte: 'Une seule chose à faire : touche le bouton.' },
        { pose: 'think', titre: 'Je t\'attends, Karniella.', texte: 'Touche le bouton. On continue ensemble.' }
    ];

    function son() {
        var J = window.KarniellaJeu;
        if (J && J.sons) { J.sons.jouer('appel'); }
    }

    function construire() {
        if (fenetre) { return; }
        voile = creer('div', 'relance-voile');
        voile.hidden = true;
        fenetre = creer('div', 'relance');
        fenetre.setAttribute('role', 'alertdialog');
        fenetre.setAttribute('aria-labelledby', 'relance-titre');
        fenetre.hidden = true;
        perso = creer('div', 'relance-aya');
        perso.setAttribute('aria-hidden', 'true');
        bulle = creer('div', 'relance-bulle');
        var titre = creer('p', 'relance-titre');
        titre.id = 'relance-titre';
        bulle.appendChild(titre);
        bulle.appendChild(creer('p', 'relance-texte'));
        bouton = creer('button', 'relance-bouton');
        bouton.type = 'button';
        bouton.addEventListener('click', retourner);
        fenetre.appendChild(perso);
        fenetre.appendChild(bulle);
        fenetre.appendChild(bouton);
        // La fenêtre garde le clavier : Tab reste sur le bouton, Échap y ramène aussi.
        fenetre.addEventListener('keydown', function (e) {
            if (e.key === 'Tab') { e.preventDefault(); bouton.focus(); }
            if (e.key === 'Escape') { e.preventDefault(); retourner(); }
        });
        document.body.appendChild(voile);
        document.body.appendChild(fenetre);
    }

    function montrer(n) {
        construire();
        var but = cible();
        var m = MESSAGES[n];
        palier = n;
        dernierRappel = inactif;
        if (!episode) { episode = { debut: Date.now() - inactif * 1000, palier: n }; }
        episode.palier = n;
        var J = window.KarniellaJeu;
        perso.innerHTML = J && J.dessin ? J.dessin(m.pose, 96) : '🐴';
        bulle.querySelector('.relance-titre').textContent = m.titre;
        bulle.querySelector('.relance-texte').textContent = m.texte;
        bouton.textContent = (/question|quiz|mission|interro/.test(but.texte) ? '🎯 ' : '✍️ ') + but.texte + ' →';
        fenetre.classList.toggle('relance-forte', n > 0);
        fenetre.setAttribute('aria-modal', n > 0 ? 'true' : 'false');
        voile.hidden = n === 0;
        fenetre.hidden = false;
        fenetre.classList.remove('relance-arrive');
        void fenetre.offsetWidth;
        fenetre.classList.add('relance-arrive');
        son();
        bouton.focus({ preventScroll: true });
    }

    function fermer(revenu) {
        if (!fenetre || fenetre.hidden) { return; }
        fenetre.hidden = true;
        voile.hidden = true;
        if (episode) {
            var ligne = {
                date: episode.debut, page: chemin.split('/').pop() || 'index.html',
                palier: episode.palier + 1, duree: Math.round((Date.now() - episode.debut) / 1000), bouton: !!revenu
            };
            var journal = lireJSON(CLE_JOURNAL, []);
            journal.push(ligne);
            ecrireJSON(CLE_JOURNAL, journal.slice(-100));
            // Pour tonton, sur suivi.html (type « relance » : supabase/suivi.sql).
            var S = window.KarniellaSuivi;
            if (S && typeof S.noter === 'function') {
                S.noter({ type: 'relance', date: ligne.date, score: ligne.palier, duree: Math.min(ligne.duree, 86400), serie: revenu ? 'bouton' : 'seule' });
            }
            episode = null;
        }
        palier = -1;
        inactif = 0;
    }

    /** Le bouton : on ferme et on l'emmène à ce qu'elle doit faire. */
    function retourner() {
        var but = cible();
        fermer(true);
        if (but.url) { window.location.href = but.url.charAt(0) === '/' ? but.url : RACINE + but.url; return; }
        attendReprise = true;
        var doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (but.bloc && but.bloc.scrollIntoView) { but.bloc.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'center' }); }
        if (but.focus && but.focus.focus) {
            if (!but.focus.hasAttribute('tabindex') && !/^(INPUT|BUTTON|A|SUMMARY|TEXTAREA|SELECT)$/.test(but.focus.tagName)) { but.focus.setAttribute('tabindex', '-1'); }
            but.focus.focus({ preventScroll: true });
        }
        var allume = but.bloc || but.focus;
        if (allume && allume.classList) {
            allume.classList.remove('relance-ciblee');
            void allume.offsetWidth;
            allume.classList.add('relance-ciblee');
            window.setTimeout(function () { allume.classList.remove('relance-ciblee'); }, 3000);
        }
    }

    /** Elle a vraiment repris : un petit bonus, trois fois par jour au plus. */
    function reprise() {
        attendReprise = false;
        var XP = window.KarniellaXP;
        if (!XP || typeof XP.gagner !== 'function') { return; }
        var jour = new Date().toISOString().slice(0, 10);
        var avant = lireJSON('karniella-relance-xp', {})[jour] || 0;
        if (avant >= XP_MAX_JOUR) { return; }
        var compte = {};
        compte[jour] = avant + 1;     // seul aujourd'hui est gardé
        ecrireJSON('karniella-relance-xp', compte);
        XP.gagner(XP_REPRISE, 'Tu as repris ton travail');
        var J = window.KarniellaJeu;
        if (J && J.sons) { J.sons.jouer('juste'); }
    }

    function demarrer() { retenirLecon(); }

    window.KarniellaRelance = {
        /** Pour essayer sans attendre : KarniellaRelance.essayer(0, 1 ou 2). */
        essayer: function (n) { inactif = PALIERS[n || 0]; montrer(n || 0); },
        journal: function () { return lireJSON(CLE_JOURNAL, []); },
        PALIERS: PALIERS
    };

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); } else { demarrer(); }
})();
