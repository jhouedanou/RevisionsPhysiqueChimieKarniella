/**
 * pwa-install.js — Sur l'accueil, une carte « Installe l'app Karniella »,
 * tant que l'app n'est pas installée (demandé le 29/11).
 *
 * Chargé par js/coquille.js, sur l'accueil seulement. L'app installée
 * s'ouvre en plein écran, sans barre d'adresse (manifest.json).
 *
 * - Chrome, Edge, Android : le bouton « Installer » ouvre la fenêtre du
 *   navigateur. js/coquille.js garde l'événement `beforeinstallprompt` dès le
 *   début de la page (window.KarniellaInstallation), pour ne pas le rater.
 * - iPhone et iPad : pas de bouton possible ; la carte dit où toucher
 *   (Partager, puis « Sur l'écran d'accueil »).
 * - Déjà installée, ou navigateur qui ne sait pas installer : pas de carte.
 */
(function () {
    'use strict';

    if (window.KarniellaInstallCarte) { return; }
    window.KarniellaInstallCarte = true;

    function installee() {
        if (window.navigator.standalone === true) { return true; }
        try {
            return ['fullscreen', 'standalone', 'minimal-ui'].some(function (m) {
                return window.matchMedia('(display-mode: ' + m + ')').matches;
            });
        } catch (err) { return false; }
    }
    if (installee()) { return; }

    var ua = window.navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    var carte = null, action = null;

    function construire() {
        if (carte) { return carte; }
        var main = document.querySelector('main');
        if (!main) { return null; }
        carte = creer('section', 'installer-app');
        carte.setAttribute('aria-label', 'Installer l\'app');
        var texte = creer('div', 'installer-app-texte');
        texte.appendChild(creer('strong', 'installer-app-titre', '📲 Installe l\'app Karniella'));
        texte.appendChild(creer('p', '', 'Elle s\'ouvre en plein écran, sans barre d\'adresse.'));
        carte.appendChild(texte);
        action = creer('div', 'installer-app-action');
        carte.appendChild(action);
        main.insertBefore(carte, main.firstChild);
        return carte;
    }

    function bouton() {
        if (!window.KarniellaInstallation || !construire()) { return; }
        action.textContent = '';
        var b = creer('button', 'installer-app-bouton', 'Installer');
        b.type = 'button';
        b.addEventListener('click', function () {
            var invite = window.KarniellaInstallation;
            if (!invite) { return; }
            window.KarniellaInstallation = null;   // une invite ne sert qu'une fois
            invite.prompt();
            invite.userChoice.then(function (choix) {
                if (choix && choix.outcome === 'accepted') { fermer(); return; }
                action.textContent = '';
                action.appendChild(creer('p', 'installer-app-aide', 'Pas cette fois. Recharge la page pour réessayer.'));
            }).catch(function () { /* rien */ });
        });
        action.appendChild(b);
    }

    function consignesIOS() {
        if (!construire()) { return; }
        action.textContent = '';
        action.appendChild(creer('p', 'installer-app-aide',
            'Sur iPhone ou iPad : touche Partager (le carré avec la flèche ⬆️), puis « Sur l\'écran d\'accueil ».'));
    }

    function fermer() {
        if (carte && carte.parentNode) { carte.parentNode.removeChild(carte); }
        carte = null;
    }

    function demarrer() {
        if (window.KarniellaInstallation) { bouton(); } else if (ios) { consignesIOS(); }
        document.addEventListener('karniella:installable', bouton);
        window.addEventListener('appinstalled', fermer);
    }

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); } else { demarrer(); }
})();
