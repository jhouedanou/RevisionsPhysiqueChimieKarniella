/**
 * plein-ecran.js — Le site en plein écran (demandé le 29/11).
 *
 * Chargé par js/coquille.js sur toutes les pages : aucune page à modifier.
 *
 * L'app installée (manifest.json, display « fullscreen ») s'ouvre déjà en
 * plein écran : rien à faire. Dans le navigateur, un site ne peut pas se
 * mettre en plein écran tout seul : il faut un geste. Au premier toucher ou à
 * la première touche de chaque page, on le demande ; si Karniella en sort,
 * le geste suivant le redemande. Changer de page fait sortir du plein écran :
 * c'est le navigateur, on n'y peut rien (l'app installée n'a pas ce défaut).
 *
 * Pas sur un lien (la page change aussitôt), une liste déroulante ou un choix
 * de fichier. Rien sur iPhone (Safari ne le permet pas : installer l'app),
 * sur suivi.html, sauvegarde.html, saisie.html, avec `?libre=1`, ni sur
 * l'appareil marqué « ne pas compter » depuis suivi.html.
 */
(function () {
    'use strict';

    if (window.KarniellaPleinEcran) { return; }

    var chemin = window.location.pathname;
    if (/(suivi|sauvegarde|saisie)\.html$|\/admin\//.test(chemin) || /[?&]libre=1\b/.test(window.location.search)) { return; }
    try { if (window.localStorage.getItem('karniella-suivi-off') === '1') { return; } } catch (err) { /* on continue */ }
    try { if (window.self !== window.top) { return; } } catch (err) { return; }

    var racine = document.documentElement;
    var demander = racine.requestFullscreen || racine.webkitRequestFullscreen;
    if (!demander) { return; }   // iPhone : seule l'app installée cache la barre

    function dejaPlein() {
        if (document.fullscreenElement || document.webkitFullscreenElement) { return true; }
        try { return window.matchMedia('(display-mode: fullscreen)').matches; } catch (err) { return false; }
    }

    function surGeste(e) {
        if (dejaPlein()) { return; }
        var cible = e.target;
        if (cible && cible.closest && cible.closest('a[href]:not([href^="#"]), select, input[type="file"], [data-pas-plein-ecran]')) { return; }
        try {
            var promesse = demander.call(racine, { navigationUI: 'hide' });
            if (promesse && typeof promesse.catch === 'function') { promesse.catch(function () { /* refusé : on réessaiera au geste suivant */ }); }
        } catch (err) { /* vieux navigateur */ }
    }

    document.addEventListener('click', surGeste, true);
    document.addEventListener('keydown', function (e) {
        // Échap et F11 servent à sortir : on ne relance pas sur ces touches-là.
        if (e.key === 'Escape' || e.key === 'F11') { return; }
        surGeste(e);
    }, true);

    window.KarniellaPleinEcran = { actif: dejaPlein };
})();
