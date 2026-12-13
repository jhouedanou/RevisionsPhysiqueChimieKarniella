/**
 * cartes-lecon.js — une leçon se lit carte par carte, plus en une longue page.
 *
 * Chargé en dernier sur les pages de leçon (après js/lecon-5e.js,
 * js/schema-interactif.js et js/a-completer.js). Rien à écrire de plus dans la
 * page : le script découpe chaque partie (onglet) en cartes.
 *
 *   - une carte « notion » : un titre et son texte (définition, liste, encadré) ;
 *   - une carte « schéma » : chaque schéma est à part, pas noyé dans le texte ;
 *   - une carte par exemple et par exercice.
 *
 * Avant « Carte suivante », Karniella agit :
 *   - notion : elle lit (un petit minuteur, selon la longueur), puis
 *     « Sans regarder ! » : 1 à 3 mots en gras deviennent des trous, elle
 *     touche les bons mots parmi des étiquettes (voir preparerRappel) ;
 *   - schéma fixe : elle le regarde (le minuteur) ;
 *   - schéma à manipuler : elle le touche au moins une fois ;
 *   - exemple : elle répond ; exercice : elle vérifie ou ouvre la correction.
 * À la fin d'une partie, une « question de passage » tirée du quiz (les
 * questions dont la notion est cette partie) : il faut une bonne réponse.
 * La partie suivante et le quiz ne s'ouvrent qu'après.
 *
 * Sur grand écran, le parcours (à gauche) liste sous l'étape ouverte ses
 * sous-chapitres : les titres <h3> de l'onglet. Un clic mène à la carte du
 * titre, si elle est déjà atteinte.
 *
 * Une partie déjà lue (js/progression.js) ou terminée reste libre : on s'y
 * promène sans minuteur. `?libre=1` dans l'adresse ouvre tout (pour un adulte).
 * `data-cartes="non"` sur une <section> la laisse en une page.
 */
(function () {
    'use strict';

    if (!document.body.classList.contains('lecon-5e')) { return; }

    var LIBRE = /[?&]libre=1\b/.test(window.location.search);
    var SLUG = window.location.pathname.split('/').pop().replace(/\.html$/, '');
    var CLE = 'karniella-cartes:' + SLUG;
    var parties = [];          // { id, section, bouton, cartes[], position, faite, quiz }
    var questions = null;      // data/section-questions.json, pour les questions de passage

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    function lire() {
        try { return JSON.parse(window.localStorage.getItem(CLE)) || {}; } catch (err) { return {}; }
    }
    function ecrire(etat) {
        try { window.localStorage.setItem(CLE, JSON.stringify(etat)); } catch (err) { /* rien à faire */ }
    }
    var memoire = lire();      // { faites: { tab1: true }, cartes: { tab1: 3 }, ici: { tab1: 2 } }
    memoire.faites = memoire.faites || {};
    memoire.cartes = memoire.cartes || {};
    // La carte qu'elle regardait dans chaque partie, pour reprendre là après
    // une actualisation (demandé le 13/12). Jamais plus loin que ses cartes acquises.
    memoire.ici = memoire.ici || {};
    // L'onglet ouvert, écrit par js/lecon-5e.js.
    var CLE_ONGLET = 'karniella-onglet:' + window.location.pathname;

    function estQuiz(bouton, section) {
        return /quiz|teste/i.test(bouton.textContent) || !!section.querySelector('[id^="quiz"]');
    }

    /* ============================================================
       Le découpage en cartes
       ============================================================ */

    function genre(el) {
        if (/^H[2-5]$/.test(el.tagName)) { return 'titre'; }
        if (el.classList.contains('exercice')) { return 'exercice'; }
        if (el.classList.contains('exemple-exo')) { return 'exemple'; }
        if (el.classList.contains('schema-interactif') || (el.tagName === 'FIGURE' && el.classList.contains('schema'))) { return 'schema'; }
        return 'texte';
    }

    function longueur(elements) {
        return elements.reduce(function (n, e) { return n + (/^H[2-5]$/.test(e.tagName) ? 0 : e.textContent.trim().length); }, 0);
    }

    function decouper(conteneur) {
        var enfants = Array.prototype.slice.call(conteneur.children);
        var cartes = [], courante = null, titres = [], nouveau = true;

        function ouvrir(type) {
            courante = { type: type, elements: titres.slice() };
            titres = [];
            cartes.push(courante);
            nouveau = false;
        }

        enfants.forEach(function (el) {
            var g = genre(el);
            if (g === 'titre') { titres.push(el); nouveau = true; return; }
            if (g === 'exercice' || g === 'exemple') { ouvrir(g); courante.elements.push(el); courante = null; nouveau = true; return; }
            if (g === 'schema') {
                // Une courte consigne juste avant (« Ouvre et ferme l'interrupteur ») reste avec son schéma.
                var courte = courante && courante.type === 'texte' && !titres.length && longueur(courante.elements) < 200 &&
                    !courante.elements.some(function (e) { return /-box|table/.test(e.className || '') || e.tagName === 'TABLE'; });
                if (courte) { courante.type = 'schema'; } else { ouvrir('schema'); }
                courante.elements.push(el);
                courante = null;
                nouveau = true;
                return;
            }
            // Du texte : une carte par titre ; une carte trop longue se coupe à l'encadré suivant.
            var bloc = /-box/.test(el.className || '') || el.tagName === 'TABLE' || el.tagName === 'UL' || el.tagName === 'OL';
            if (!courante || nouveau || courante.type !== 'texte' || (bloc && longueur(courante.elements) > 650)) { ouvrir('texte'); }
            courante.elements.push(el);
        });
        if (titres.length) {
            if (cartes.length) { cartes[cartes.length - 1].elements = cartes[cartes.length - 1].elements.concat(titres); }
            else { cartes.push({ type: 'texte', elements: titres }); }
        }
        return cartes;
    }

    var NOMS = { texte: 'Notion', schema: 'Schéma', exemple: 'Exemple', exercice: 'Exercice', passage: 'Question de passage' };
    var ICONES = { texte: '📘', schema: '🔌', exemple: '💡', exercice: '✏️', passage: '🎯' };

    /* ============================================================
       « Sans regarder ! » : juste après la lecture d'une notion
       ============================================================
       Le texte de la carte se cache. Il revient avec 1 à 3 mots en gras
       remplacés par des trous (d'abord ceux de l'encadré de définition).
       Karniella touche les bons mots parmi des étiquettes : les bons, et 2 ou
       3 mots en gras d'autres cartes de la partie. Juste : la carte est
       acquise. Faux : le texte revient 3 secondes, puis un 2e essai ; ensuite
       la réponse s'affiche. Pas de rappel pour une carte sans mot en gras
       utilisable, ni dans un bloc data-rappel="non". */

    var EXCLUS_RAPPEL = '[data-hors-chat], .deduit, .deduit-bloc, figure, .schema-interactif, [data-rappel="non"], ' +
        '.exemple-exo, .exercice, details, button, a';

    function normal(t) { return String(t).replace(/\s+/g, ' ').trim(); }
    function cleMot(t) {
        return normal(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[«»"'’.,;:!?()]/g, '').replace(/\s+/g, ' ').trim();
    }
    function melanger(liste) {
        var l = liste.slice();
        for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; }
        return l;
    }
    function estTitre(e) { return /^H[2-5]$/.test(e.tagName); }

    /** Les mots en gras d'une carte qu'on peut cacher : [{ el, texte, cle, def }]. */
    function motsGras(carte) {
        var titres = cleMot(carte.elements.filter(estTitre).map(function (h) { return h.textContent; }).join(' '));
        var vus = {}, liste = [];
        carte.elements.forEach(function (e) {
            if (estTitre(e) || e.closest(EXCLUS_RAPPEL)) { return; }
            Array.prototype.forEach.call(e.querySelectorAll('strong, b'), function (s) {
                if (s.closest(EXCLUS_RAPPEL) || s.querySelector('strong, b')) { return; }
                var t = normal(s.textContent).replace(/^[,;.]\s*|\s*[,;.]$/g, '');
                if (t.length < 2 || t.length > 40 || /[:?]$/.test(t) || t.split(' ').length > 4) { return; }
                var k = cleMot(t);
                if (!k || vus[k] || (' ' + titres + ' ').indexOf(' ' + k + ' ') !== -1) { return; }
                vus[k] = true;
                liste.push({ el: s, texte: t, cle: k, def: !!s.closest('.definition-box') });
            });
        });
        return liste;
    }

    /** { choisis, leurres } pour une carte de notion, ou null (pas de rappel). */
    function preparerRappel(carte) {
        if (carte.type !== 'texte' || !carte.partie) { return null; }
        var tous = motsGras(carte);
        if (!tous.length) { return null; }
        var ordre = tous.slice().sort(function (a, b) { return (b.def ? 1 : 0) - (a.def ? 1 : 0); }).slice(0, 3);
        var choisis = tous.filter(function (m) { return ordre.indexOf(m) !== -1; });
        var pris = {};
        choisis.forEach(function (m) { pris[m.cle] = true; });
        var leurres = [];
        function ajouter(texte) { var k = cleMot(texte); if (!pris[k]) { pris[k] = true; leurres.push(texte); } }
        melanger(carte.partie.cartes.filter(function (c) { return c !== carte && c.type === 'texte'; }))
            .forEach(function (c) { melanger(motsGras(c)).slice(0, 2).forEach(function (m) { ajouter(m.texte); }); });
        tous.forEach(function (m) { if (choisis.indexOf(m) === -1) { ajouter(m.texte); } });
        var voulus = choisis.length === 1 ? 3 : 2;
        leurres = melanger(leurres).slice(0, voulus);
        if (choisis.length + leurres.length < 3) { return null; }
        return { choisis: choisis, leurres: leurres };
    }

    function rappel(carte, prep, fait, afficher) {
        var el = carte.el, choisis = prep.choisis;
        var bloc = creer('div', 'rappel');
        var aya = null;
        if (window.KarniellaJeu && window.KarniellaJeu.guide) {
            aya = window.KarniellaJeu.guide({ taille: 64 });
            aya.el.classList.add('si-aya', 'rappel-aya');
            bloc.appendChild(aya.el);
        }
        function dire(texte, pose) { if (aya) { aya.dire(texte, pose); } }

        // La copie du texte : seulement les blocs qui ont un mot caché.
        var texte = creer('div', 'rappel-texte');
        var trous = [];
        carte.elements.forEach(function (e) {
            if (estTitre(e)) { return; }
            var dedans = choisis.filter(function (c) { return e.contains(c.el); });
            if (!dedans.length) { return; }
            dedans.forEach(function (c) { c.el.setAttribute('data-rappel-trou', choisis.indexOf(c)); });
            var copie = e.cloneNode(true);
            dedans.forEach(function (c) { c.el.removeAttribute('data-rappel-trou'); });
            copie.removeAttribute('id');
            Array.prototype.forEach.call(copie.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
            Array.prototype.forEach.call(copie.querySelectorAll('[data-rappel-trou]'), function (s) {
                var n = +s.getAttribute('data-rappel-trou');
                var b = creer('button', 'rappel-trou', '…');
                b.type = 'button';
                b.dataset.n = n;
                s.parentNode.replaceChild(b, s);
                trous[n] = b;
            });
            texte.appendChild(copie);
        });
        bloc.appendChild(texte);

        var etiquettes = creer('div', 'rappel-etiquettes');
        var mots = melanger(choisis.map(function (c) { return c.texte; }).concat(prep.leurres));
        var puces = mots.map(function (m) {
            var b = creer('button', 'rappel-etiquette', m);
            b.type = 'button';
            etiquettes.appendChild(b);
            return b;
        });
        bloc.appendChild(etiquettes);
        var verifier = creer('button', 'ac-verifier rappel-verifier', 'Vérifier');
        verifier.type = 'button';
        verifier.disabled = true;
        bloc.appendChild(verifier);
        el.appendChild(bloc);

        var actif = 0, essai = 1, fini = false;
        function nomTrou(b) { return 'Trou ' + (+b.dataset.n + 1) + (b.dataset.mot ? ' : ' + b.dataset.mot : ', vide'); }
        function maj() {
            trous.forEach(function (b, n) {
                b.classList.toggle('actif', n === actif && !fini);
                b.setAttribute('aria-label', nomTrou(b));
            });
            verifier.disabled = fini || trous.some(function (b) { return !b.dataset.mot; });
        }
        function prochainVide(depuis) {
            for (var k = 0; k < trous.length; k++) {
                var n = (depuis + k) % trous.length;
                if (!trous[n].dataset.mot) { return n; }
            }
            return depuis;
        }
        function vider(b) {
            if (!b.dataset.mot) { return; }
            puces[+b.dataset.puce].disabled = false;
            delete b.dataset.mot;
            delete b.dataset.puce;
            b.textContent = '…';
            b.classList.remove('faux', 'juste');
        }
        trous.forEach(function (b, n) {
            b.addEventListener('click', function () {
                if (fini || b.classList.contains('juste')) { return; }
                vider(b);
                actif = n;
                maj();
            });
        });
        puces.forEach(function (p, i) {
            p.addEventListener('click', function () {
                if (fini || p.disabled) { return; }
                var b = trous[actif];
                if (b.dataset.mot) { vider(b); }
                b.dataset.mot = p.textContent;
                b.dataset.puce = i;
                b.textContent = p.textContent;
                b.classList.remove('faux');
                p.disabled = true;
                actif = prochainVide(actif);
                maj();
                if (!verifier.disabled) { verifier.focus({ preventScroll: true }); }
            });
        });

        function terminer(delai) {
            fini = true;
            bloc.classList.add('rappel-fini');
            maj();
            fait();
            window.setTimeout(function () {
                el.classList.remove('en-rappel');
                if (bloc.parentNode) { bloc.parentNode.removeChild(bloc); }
            }, delai);
        }

        verifier.addEventListener('click', function () {
            var fautes = trous.filter(function (b) { return cleMot(b.dataset.mot) !== choisis[+b.dataset.n].cle; });
            trous.forEach(function (b) {
                var ok = fautes.indexOf(b) === -1;
                b.classList.toggle('juste', ok);
                b.classList.toggle('faux', !ok);
            });
            el.dispatchEvent(new CustomEvent('karniella:rappel', { bubbles: true, detail: { juste: !fautes.length, essai: essai } }));
            if (!fautes.length) {
                dire('Bravo, tu t\'en souviens ! Ces mots restent dans ta tête.', 'cheer');
                afficher('✓ Bravo !');
                terminer(1800);
                return;
            }
            if (essai >= 2) {
                // Demandé le 13/12 : on ne passe pas sur une erreur. Elle voit les
                // bons mots, puis elle remet ceux qui manquaient, sans regarder.
                fini = true;
                maj();
                fautes.forEach(function (b) {
                    b.textContent = choisis[+b.dataset.n].texte;
                    b.classList.remove('faux');
                    b.classList.add('montre');
                });
                dire('Voici les bons mots. Retiens-les : je vais te les redemander.', 'point');
                var vu = 5;
                afficher('Retiens les mots en vert… ' + vu + ' s');
                var montre = window.setInterval(function () {
                    if (document.hidden || !el.offsetParent) { return; }
                    vu--;
                    if (vu > 0) { afficher('Retiens les mots en vert… ' + vu + ' s'); return; }
                    window.clearInterval(montre);
                    fautes.forEach(function (b) { b.classList.remove('montre'); vider(b); });
                    fini = false;
                    actif = prochainVide(0);
                    maj();
                    dire('À toi, sans regarder : remets les mots qui manquent.', 'point');
                    afficher('🙈 Sans regarder ! Encore un essai.');
                }, 1000);
                return;
            }
            essai = 2;
            fini = true;
            maj();
            dire('Pas encore. Relis bien : le texte revient 3 secondes.', 'think');
            var reste = 3;
            window.setTimeout(function () {
                el.classList.remove('en-rappel');
                afficher('👀 Relis… ' + reste + ' s');
                var tic = window.setInterval(function () {
                    if (document.hidden || !el.offsetParent) { return; }
                    reste--;
                    if (reste > 0) { afficher('👀 Relis… ' + reste + ' s'); return; }
                    window.clearInterval(tic);
                    el.classList.add('en-rappel');
                    fautes.forEach(vider);
                    fini = false;
                    actif = prochainVide(0);
                    maj();
                    dire('À toi, sans regarder : remets les mots qui manquent.', 'point');
                    afficher('🙈 Sans regarder ! 2e essai.');
                }, 1000);
            }, 1200);
        });

        el.classList.add('en-rappel');
        maj();
        dire('Sans regarder ! Touche les mots qui manquent dans le texte.', 'think');
        afficher('🙈 Sans regarder ! Remets les mots qui manquent.');
    }

    /* ============================================================
       Ce qu'il faut faire sur une carte avant de continuer
       ============================================================ */

    /** true si la réponse envoyée par js/a-completer.js est fausse. */
    function faux(e) { return !!(e && e.detail && e.detail.juste === false); }

    /** Renvoie { consigne, attendre(fait) } : `fait()` est appelé quand la carte est acquise. */
    function exigence(carte) {
        var el = carte.el;
        var vivant = el.querySelector('.schema-interactif');
        if (carte.type === 'passage') {
            return { consigne: 'Réponds juste pour terminer cette partie.', attendre: function (fait) { carte.passage(fait); } };
        }
        if (vivant) {
            return {
                consigne: '👆 Touche le schéma pour continuer.',
                attendre: function (fait) { el.addEventListener('karniella:interaction', function une() { el.removeEventListener('karniella:interaction', une); fait(); }); }
            };
        }
        if (carte.type === 'exemple' && el.querySelector('.ac-exemple')) {
            return {
                consigne: '✍️ Réponds juste à l\'exemple pour continuer.',
                attendre: function (fait, afficher) {
                    var reste = el.querySelectorAll('.ac-exemple').length;
                    el.addEventListener('karniella:interaction', function (e) {
                        if (faux(e)) { afficher('✗ Ce n\'est pas encore juste. Lis la réponse, puis réessaie pour passer à la carte suivante.'); return; }
                        reste--;
                        if (reste <= 0) { fait(); }
                    });
                }
            };
        }
        if (carte.type === 'exercice') {
            var details = el.querySelector('details');
            var actif = el.querySelector('.ac-verifier');
            return {
                consigne: el.querySelector('.ac-redaction') ? '✍️ Écris chaque étape, puis vérifie pour continuer.'
                    : actif ? '✍️ Remplis les cases et vérifie pour continuer.' : '✍️ Cherche, puis ouvre la correction pour continuer.',
                attendre: function (fait, afficher) {
                    var une = false;
                    function ok() { if (!une) { une = true; fait(); } }
                    el.addEventListener('karniella:interaction', function (e) {
                        if (faux(e)) { afficher('✗ Pas encore tout juste. Corrige tes réponses pour passer à la carte suivante.'); return; }
                        ok();
                    });
                    // Ouvrir la correction ne suffit que s'il n'y a rien à vérifier.
                    if (details && !actif) { details.addEventListener('toggle', function () { if (details.open) { ok(); } }); }
                    if (!details && !actif) { ok(); }
                }
            };
        }
        // Une notion ou un schéma fixe : le temps de lire. Puis, pour une notion,
        // « Sans regarder ! » (les mots en gras à retrouver).
        var mots = el.textContent.trim().split(/\s+/).length;
        var secondes = Math.max(3, Math.min(12, Math.ceil(mots * 0.22)));
        var prep = preparerRappel(carte);
        return {
            consigne: null,
            secondes: secondes,
            rappel: !!prep,
            attendre: function (fait, afficher) {
                var reste = secondes;
                // Le texte défile mot par mot : la suite attend le minuteur ET la fin du texte.
                var lu = !carte.defile, temps = false, parti = false;
                function suite() {
                    if (parti || !lu || !temps) { return; }
                    parti = true;
                    // Une relecture lancée entre-temps s'arrête : la voix ne doit pas souffler les mots cachés.
                    if (carte.defile) { carte.defile.finir(); }
                    if (prep) { rappel(carte, prep, fait, afficher); } else { fait(); }
                }
                if (carte.defile) { carte.defile.lancer(function () { lu = true; suite(); }); }
                afficher('📖 Lis la carte… ' + reste + ' s');
                carte.minuteur = window.setInterval(function () {
                    // Le temps ne compte que si la carte est à l'écran.
                    if (document.hidden || !el.offsetParent) { return; }
                    reste--;
                    if (reste > 0) { afficher('📖 Lis la carte… ' + reste + ' s'); return; }
                    window.clearInterval(carte.minuteur);
                    temps = true;
                    if (!lu) { afficher('📖 Suis le texte jusqu\'au bout.'); }
                    suite();
                }, 1000);
            }
        };
    }

    /* ============================================================
       La question de passage
       ============================================================ */

    function questionsDe(partie) {
        if (!questions) { return []; }
        var nom = partie.nom;
        var liste = [];
        Object.keys(questions).forEach(function (cle) {
            questions[cle].forEach(function (q) { if (q.options && q.notion === nom) { liste.push(q); } });
        });
        return liste;
    }

    function cartePassage(partie) {
        var liste = questionsDe(partie);
        if (!liste.length) { return null; }
        var el = creer('div', 'carte-lecon carte-passage');
        var zone = creer('div', 'passage-zone');
        el.appendChild(creer('h3', '', '🎯 Question de passage'));
        el.appendChild(creer('p', 'passage-consigne', 'Une bonne réponse, et la partie est terminée.'));
        el.appendChild(zone);
        var carte = { type: 'passage', el: el, elements: [] };
        var reste = liste.slice();

        carte.passage = function (fait) {
            function poser() {
                if (!reste.length) { reste = liste.slice(); }
                var q = reste.splice(Math.floor(Math.random() * reste.length), 1)[0];
                zone.textContent = '';
                var enonce = creer('p', 'passage-question');
                enonce.innerHTML = q.question;
                zone.appendChild(enonce);
                var choix = creer('div', 'ac-choix');
                var retour = creer('div', 'passage-retour');
                retour.setAttribute('role', 'status');
                q.options.forEach(function (option, k) {
                    var b = creer('button', 'ac-option');
                    b.type = 'button';
                    b.innerHTML = option;
                    b.addEventListener('click', function () {
                        choix.querySelectorAll('button').forEach(function (x) { x.disabled = true; });
                        var juste = k === q.correctAnswer;
                        b.classList.add(juste ? 'juste' : 'faux');
                        if (!juste) { choix.children[q.correctAnswer].classList.add('juste'); }
                        retour.className = 'passage-retour ' + (juste ? 'juste' : 'faux');
                        var titre = creer('strong', '', juste ? '✓ Bravo, c\'est ça !' : '✗ Pas encore.');
                        retour.appendChild(titre);
                        if (q.explanation) { var ex = creer('p'); ex.innerHTML = q.explanation; retour.appendChild(ex); }
                        if (juste) { fait(); return; }
                        var encore = creer('button', 'ac-verifier', 'Lis la correction…');
                        encore.type = 'button';
                        encore.disabled = true;
                        retour.appendChild(encore);
                        var secondes = 6;
                        var tic = window.setInterval(function () {
                            secondes--;
                            if (secondes > 0) { encore.textContent = 'Lis la correction… ' + secondes; return; }
                            window.clearInterval(tic);
                            encore.disabled = false;
                            encore.textContent = 'Une autre question →';
                        }, 1000);
                        encore.addEventListener('click', poser);
                    });
                    choix.appendChild(b);
                });
                zone.appendChild(choix);
                zone.appendChild(retour);
            }
            poser();
        };
        return carte;
    }

    /* ============================================================
       Une partie (un onglet) en cartes
       ============================================================ */

    function monter(partie) {
        var section = partie.section;
        var conteneur = section.querySelector(':scope > .container') || section;
        var morceaux = decouper(conteneur);
        if (morceaux.length < 2) { partie.cartes = []; return; }

        var barre = creer('div', 'cartes-barre');
        var compte = creer('span', 'cartes-compte-lecon');
        compte.setAttribute('aria-live', 'polite');
        var points = creer('div', 'cartes-points');
        points.setAttribute('aria-hidden', 'true');
        barre.appendChild(compte);
        barre.appendChild(points);

        var pile = creer('div', 'cartes-pile');
        morceaux.forEach(function (m) {
            var el = creer('div', 'carte-lecon carte-' + m.type);
            var etiquette = creer('span', 'carte-etiquette', ICONES[m.type] + ' ' + NOMS[m.type]);
            el.appendChild(etiquette);
            m.elements.forEach(function (e) { el.appendChild(e); });
            m.el = el;
            m.partie = partie;
            pile.appendChild(el);
            // Une notion se lit mot par mot, avec la voix (js/defilement-mots.js).
            if (m.type === 'texte' && window.KarniellaDefilement) { m.defile = window.KarniellaDefilement.preparer(el, m.elements); }
        });

        var nav = creer('div', 'cartes-nav-lecon');
        var avant = creer('button', 'cartes-avant', '← Carte précédente');
        avant.type = 'button';
        var etat = creer('p', 'cartes-etat');
        etat.setAttribute('role', 'status');
        var apres = creer('button', 'cartes-apres', 'Carte suivante →');
        apres.type = 'button';
        nav.appendChild(avant);
        nav.appendChild(etat);
        nav.appendChild(apres);

        conteneur.appendChild(barre);
        conteneur.appendChild(pile);
        conteneur.appendChild(nav);
        section.classList.add('en-cartes');

        partie.cartes = morceaux;
        partie.pile = pile;
        partie.position = 0;
        partie.acquises = partie.faite || LIBRE ? morceaux.length : Math.min(memoire.cartes[partie.id] || 0, morceaux.length);
        partie.rendre = rendre;
        partie.aller = aller;

        morceaux.forEach(function () { points.appendChild(creer('i')); });

        function ajouterPassage() {
            if (partie.passagePose || partie.faite || LIBRE) { return; }
            var c = cartePassage(partie);
            partie.passagePose = true;
            if (!c) { return; }
            pile.appendChild(c.el);
            partie.cartes.push(c);
            points.appendChild(creer('i'));
        }

        function rendre() {
            if (partie.majSous) { partie.majSous(); }
            var n = partie.cartes.length, i = partie.position, carte = partie.cartes[i];
            partie.cartes.forEach(function (c, k) { c.el.classList.toggle('active', k === i); });
            Array.prototype.forEach.call(points.children, function (p, k) {
                p.className = k === i ? 'ici' : (k < partie.acquises ? 'fait' : '');
            });
            compte.textContent = 'Carte ' + (i + 1) + ' sur ' + n;
            avant.disabled = i === 0;
            var derniere = i === n - 1;
            var acquise = i < partie.acquises || partie.faite || LIBRE;
            apres.textContent = derniere ? (partie.faite ? 'Partie terminée ✓' : 'Terminer la partie ✓') : 'Carte suivante →';
            // Une notion déjà lue défile aussi à son arrivée ; la suite attend que tous les mots soient là.
            var attendMots = acquise && !LIBRE && carte.defile && !carte.defile.fini();
            apres.disabled = !acquise || attendMots || (derniere && partie.faite);
            etat.textContent = '';
            if (acquise) {
                if (attendMots) {
                    etat.textContent = '📖 Suis le texte jusqu\'au bout.';
                    if (carte.defile.neuf()) {
                        carte.defile.lancer(function () { if (partie.cartes[partie.position] === carte) { rendre(); } });
                    }
                }
                return;
            }

            if (!carte.exigence) {
                carte.exigence = exigence(carte);
                carte.exigence.attendre(function () {
                    carte.acquise = true;
                    if (partie.position === partie.cartes.indexOf(carte)) {
                        partie.acquises = Math.max(partie.acquises, partie.position + 1);
                        memoire.cartes[partie.id] = Math.min(partie.acquises, morceaux.length);
                        ecrire(memoire);
                        rendre();
                        apres.focus({ preventScroll: true });
                    }
                }, function (texte) { if (partie.cartes[partie.position] === carte) { etat.textContent = texte; } });
            } else if (carte.acquise) {
                partie.acquises = Math.max(partie.acquises, i + 1);
                rendre();
                return;
            }
            if (carte.exigence.consigne) { etat.textContent = carte.exigence.consigne; }
        }

        function aller(i, sansDefiler) {
            partie.position = Math.max(0, Math.min(partie.cartes.length - 1, i));
            var ici = Math.min(partie.position, morceaux.length - 1);
            if (memoire.ici[partie.id] !== ici) { memoire.ici[partie.id] = ici; ecrire(memoire); }
            rendre();
            if (sansDefiler) { return; }
            var haut = barre.getBoundingClientRect().top;
            if (haut < 60 || haut > window.innerHeight * 0.5) {
                var doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                var fixe = document.querySelector('.coquille-barre');
                var marge = (fixe ? fixe.offsetHeight : 0) + 70;
                window.scrollTo({ top: Math.max(0, haut + window.pageYOffset - marge), behavior: doux ? 'smooth' : 'auto' });
            }
        }

        avant.addEventListener('click', function () { aller(partie.position - 1); });
        apres.addEventListener('click', function () {
            var derniereDuCours = partie.position === morceaux.length - 1;
            if (derniereDuCours) { ajouterPassage(); }
            if (partie.position < partie.cartes.length - 1) { aller(partie.position + 1); return; }
            terminer(partie);
        });

        // Les flèches du clavier, quand on n'écrit pas.
        section.addEventListener('keydown', function (e) {
            if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName) || e.target.closest('[role="button"]')) { return; }
            if (e.key === 'ArrowRight' && !apres.disabled) { apres.click(); }
            if (e.key === 'ArrowLeft' && !avant.disabled) { avant.click(); }
        });

        // On reprend où elle s'était arrêtée : la carte qu'elle regardait, sans
        // dépasser la première carte pas encore réussie.
        var vue = memoire.ici[partie.id];
        var depart = typeof vue === 'number' ? vue : (partie.faite || LIBRE ? 0 : partie.acquises);
        if (!partie.faite && !LIBRE) { depart = Math.min(depart, partie.acquises); }
        aller(Math.min(depart, morceaux.length - 1), true);
    }

    function terminer(partie) {
        if (partie.faite) { return; }
        partie.faite = true;
        memoire.faites[partie.id] = true;
        ecrire(memoire);
        partie.section.classList.add('partie-faite');
        partie.acquises = partie.cartes.length;
        if (partie.rendre) { partie.rendre(); }
        majVerrous();
        // L'étape est lue : le repère de fin d'étape (js/lecon-5e.js) devient visible.
        var suite = partie.section.querySelector('.suite-suivant');
        if (suite) { suite.focus({ preventScroll: true }); }
        document.dispatchEvent(new CustomEvent('karniella:partie-faite', { detail: { id: partie.id } }));
    }

    /* ============================================================
       Les verrous : une partie après l'autre
       ============================================================ */

    /** La première partie de cours pas encore terminée, ou null. */
    function premiereAFaire() {
        for (var i = 0; i < parties.length; i++) {
            if (!parties[i].quiz && parties[i].cartes && parties[i].cartes.length && !parties[i].faite) { return parties[i]; }
        }
        return null;
    }

    function rangDe(id) {
        for (var i = 0; i < parties.length; i++) { if (parties[i].id === id) { return i; } }
        return -1;
    }

    /** true si l'onglet `id` est encore fermé (js/lecon-5e.js le demande avant d'ouvrir). */
    function ferme(id) {
        if (LIBRE) { return false; }
        var blocage = premiereAFaire();
        if (!blocage) { return false; }
        var cible = rangDe(id);
        if (cible === -1 || cible <= parties.indexOf(blocage)) { return false; }
        dire('🔒 Termine d\'abord « ' + blocage.nom + ' » : lis ses cartes jusqu\'à la dernière.');
        return true;
    }

    function majVerrous() {
        var blocage = premiereAFaire();
        var limite = blocage ? parties.indexOf(blocage) : parties.length;
        parties.forEach(function (p, i) {
            var verrou = !LIBRE && i > limite;
            p.bouton.classList.toggle('partie-verrou', verrou);
            p.bouton.classList.toggle('partie-terminee', !!p.faite);
            if (verrou) { p.bouton.setAttribute('aria-disabled', 'true'); } else { p.bouton.removeAttribute('aria-disabled'); }
            var suite = p.section.querySelector('.suite-suivant');
            if (suite) { suite.disabled = !LIBRE && !p.quiz && p.cartes && p.cartes.length > 0 && !p.faite; }
        });
    }

    var message = null;
    function dire(texte) {
        var active = document.querySelector('.tab-content.active');
        if (!active) { return; }
        if (!message) {
            message = creer('p', 'cartes-message');
            message.setAttribute('role', 'status');
        }
        message.textContent = texte;
        active.insertBefore(message, active.firstChild);
        window.clearTimeout(dire.fin);
        dire.fin = window.setTimeout(function () { if (message.parentNode) { message.parentNode.removeChild(message); } }, 6000);
    }

    /** Montre la carte qui contient `element` (un lien vers un exemple, une notion). */
    function montrer(element) {
        for (var i = 0; i < parties.length; i++) {
            var p = parties[i];
            if (!p.cartes || !p.section.contains(element)) { continue; }
            for (var k = 0; k < p.cartes.length; k++) {
                if (p.cartes[k].el.contains(element)) {
                    // Une carte pas encore atteinte reste fermée : on montre la dernière ouverte.
                    p.aller(Math.min(k, Math.max(p.acquises, 0)), true);
                    return;
                }
            }
        }
    }

    /* ============================================================
       Les sous-chapitres dans le parcours
       ============================================================
       Sous l'étape ouverte, le parcours (à gauche, sur grand écran) liste ses
       sous-chapitres : les titres <h3> de l'onglet (hors encadrés). Un
       sous-chapitre déjà atteint s'ouvre d'un clic ; les suivants restent
       fermés (🔒) tant que les cartes d'avant ne sont pas lues. */

    function texteTitre(h) {
        if (h.classList.contains('exemples-titre')) { return '💡 Exemples'; }
        return h.textContent.replace(/\s+/g, ' ').trim();
    }

    /** Garde le sous-chapitre en cours visible quand le parcours défile. */
    function garderVisible(li) {
        var groupe = li.closest('.tabs');
        if (!groupe || groupe.scrollHeight <= groupe.clientHeight + 1) { return; }
        var g = groupe.getBoundingClientRect(), r = li.getBoundingClientRect();
        if (!r.height) { return; }
        if (r.top < g.top + 8) { groupe.scrollTop -= g.top + 8 - r.top; }
        else if (r.bottom > g.bottom - 8) { groupe.scrollTop += r.bottom - g.bottom + 8; }
    }

    function poserSous(partie) {
        if (partie.quiz) { return; }
        var titres = Array.prototype.filter.call(partie.section.querySelectorAll('h3'), function (h) {
            return !h.closest('[class*="-box"], details, .carte-passage, .section-quiz, [id^="quiz"]');
        });
        if (!titres.length) { return; }

        var liste = creer('ol', 'parcours-sous');
        liste.setAttribute('aria-label', 'Sous-chapitres de « ' + partie.nom + ' »');
        var avecCartes = partie.cartes && partie.cartes.length > 0;
        var items = titres.map(function (h) {
            var rang = -1;
            if (avecCartes) {
                for (var k = 0; k < partie.cartes.length; k++) { if (partie.cartes[k].el.contains(h)) { rang = k; break; } }
            }
            var li = creer('li', 'sous-chapitre');
            var b = creer('button', 'sous-lien');
            b.type = 'button';
            var texte = texteTitre(h);
            b.title = texte;
            b.appendChild(creer('span', 'sous-texte', texte));
            li.appendChild(b);
            liste.appendChild(li);
            var item = { titre: h, rang: rang, li: li, bouton: b };
            b.addEventListener('click', function () { allerSous(partie, item); });
            return item;
        });
        partie.bouton.parentNode.insertBefore(liste, partie.bouton.nextSibling);
        partie.sous = items;

        if (!avecCartes) { return; }
        // Les cartes du cours seulement : la question de passage n'a pas de titre ici.
        var fin = partie.cartes.length;
        partie.majSous = function () {
            var libre = partie.faite || LIBRE;
            var ici = null;
            items.forEach(function (it, j) {
                if (it.rang !== -1 && it.rang <= partie.position) { ici = it; }
                var suivant = j + 1 < items.length ? items[j + 1].rang : fin;
                it.ferme = !libre && it.rang > partie.acquises;
                it.lu = libre || (suivant !== -1 && partie.acquises >= suivant);
            });
            items.forEach(function (it) {
                it.li.classList.toggle('ferme', it.ferme);
                it.li.classList.toggle('lu', it.lu && it !== ici);
                it.li.classList.toggle('ici', it === ici);
                if (it === ici) { it.bouton.setAttribute('aria-current', 'step'); } else { it.bouton.removeAttribute('aria-current'); }
                if (it.ferme) { it.bouton.setAttribute('aria-disabled', 'true'); } else { it.bouton.removeAttribute('aria-disabled'); }
            });
            if (ici) { garderVisible(ici.li); }
        };
        partie.majSous();
    }

    function allerSous(partie, item) {
        // L'étape doit être ouverte (un clic ailleurs a pu en ouvrir une autre).
        if (!partie.bouton.classList.contains('active')) { partie.bouton.click(); }
        if (!partie.bouton.classList.contains('active')) { return; }
        if (item.ferme) { dire('🔒 Lis d\'abord les cartes d\'avant.'); return; }
        if (item.rang !== -1 && partie.aller) { partie.aller(item.rang); return; }
        // Une partie sans cartes : on descend jusqu'au titre.
        var fixe = document.querySelector('.coquille-barre');
        var haut = item.titre.getBoundingClientRect().top + window.pageYOffset - (fixe ? fixe.offsetHeight : 0) - 16;
        var doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: Math.max(0, haut), behavior: doux ? 'smooth' : 'auto' });
    }

    /* ============================================================
       Le sous-chapitre d'une question ou d'un exercice
       ============================================================
       Demandé le 29/11 : le quiz et les exercices renvoient au sous-chapitre
       où se trouve la réponse. On cherche les mots clés de la bonne réponse
       (et, moins fort, ceux de la question) dans le texte de chaque
       sous-chapitre, sans les exemples, les exercices ni « À vérifier ». */

    var VIDES = {};
    ('le la les l un une des du de d au aux et ou a en est sont il elle ils elles on ce c cet cette ces se s ' +
        'qui que qu ne n pas pour par sur dans avec son sa ses leur leurs mon ma mes ton ta tes y je j tu nous ' +
        'vous lui plus tres aussi quel quelle quels quelles est-ce comment pourquoi combien the an is are am ' +
        'be to of in on at it its you he she we they what which this that and or do does').split(' ').forEach(function (m) { VIDES[m] = true; });

    /** Les mots qui comptent, sans accents ni pluriel. */
    function motsCles(texte) {
        var t = String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe');
        var vus = {};
        return t.split(/[^a-z0-9]+/).filter(function (m) {
            // Les nombres (« 40° et 50° ») reviennent partout : ils égarent.
            return !(!m || VIDES[m] || m.length < 2 || /^\d+$/.test(m));
        }).map(function (m) {
            if (m.length > 3) { m = m.replace(/[sx]$/, ''); }
            return m.length > 7 ? m.slice(0, 7) : m;
        }).filter(function (m) { if (vus[m]) { return false; } vus[m] = true; return true; });
    }

    var HORS_SECTION = '.exemple-exo, details, [data-hors-chat], .exercice, .schema-interactif, .cartes-barre, ' +
        '.cartes-nav-lecon, .carte-etiquette, .carte-passage, .suite-onglets, .fin-etape, .cartes-message, script, style, button';

    var regions = null;

    /** Les sous-chapitres de la leçon et leurs mots (une fois). */
    function lesRegions() {
        if (regions) { return regions; }
        if (!parties.length) { return []; }   // avant le démarrage : rien à garder
        regions = [];
        var numero = 0;
        parties.forEach(function (p) {
            if (p.quiz) { return; }
            // Un titre d'activité (« 🕹️ Range… ») n'est jamais un indice : le
            // texte qui le suit reste au sous-chapitre d'avant.
            var titres = Array.prototype.filter.call(p.section.querySelectorAll('h3'), function (h) {
                return !h.closest('[class*="-box"], details, .exercice, .carte-passage, .section-quiz') &&
                    !/^\s*🕹/.test(h.textContent);
            });
            if (!titres.length) { return; }
            var sacs = titres.map(function () { return {}; });
            var courant = -1;
            var marcheur = document.createTreeWalker(p.section, NodeFilter.SHOW_TEXT);
            for (var n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
                while (courant + 1 < titres.length &&
                        (titres[courant + 1].contains(n) || (titres[courant + 1].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING))) {
                    courant++;
                }
                if (courant < 0 || !n.parentElement || n.parentElement.closest(HORS_SECTION)) { continue; }
                var poids = titres[courant].contains(n) ? 2 : 1;
                motsCles(n.textContent).forEach(function (m) { sacs[courant][m] = (sacs[courant][m] || 0) + poids; });
            }
            // Le nom de l'étape compte pour chacun de ses sous-chapitres (« En dérivation »).
            var deLEtape = motsCles(p.nom);
            titres.forEach(function (h, k) {
                deLEtape.forEach(function (m) { sacs[k][m] = (sacs[k][m] || 0) + 1; });
                if (!h.id) { h.id = 'sous-' + p.id + '-' + (++numero); }
                regions.push({
                    titre: h, id: h.id, nom: texteTitre(h), partie: p, mots: sacs[k],
                    exemples: h.classList.contains('exemples-titre'),
                    cahier: p.id === 'cahier' || /cahier/i.test(p.nom)
                });
            });
        });
        return regions;
    }

    function memeNom(a, b) {
        var net = function (t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
        return net(a) === net(b);
    }

    /**
     * Le sous-chapitre où se trouve `reponse` (la bonne réponse), aidé par
     * `question`. `partie` (le nom ou l'id d'une étape, ou une liste, comme
     * `notion` dans le quiz) : ses sous-chapitres passent devant ; si elle
     * n'en a pas (la réponse est dans son texte), rien. Renvoie { id, nom,
     * partie, partieNom, revele } ou null. `revele` : le titre contient la
     * réponse, il ne faut pas le donner en indice pendant le quiz.
     */
    function chercherSection(reponse, question, partie) {
        var etapes = partie ? [].concat(partie) : [];
        function dansEtape(r) {
            return etapes.some(function (e) { return r.partie.id === e || memeNom(r.partie.nom, e); });
        }
        var tous = lesRegions().filter(function (r) { return !r.exemples; });
        var candidats = tous.filter(function (r) { return !r.cahier || dansEtape(r); });
        if (!candidats.length) { candidats = tous; }
        if (etapes.length && !candidats.some(dansEtape)) { return null; }
        if (!candidats.length) { return null; }
        var A = motsCles(reponse);
        var Q = motsCles(question).filter(function (m) { return A.indexOf(m) === -1; });
        // Un mot présent partout ne départage rien.
        function rarete(m) {
            var n = candidats.filter(function (r) { return r.mots[m]; }).length;
            return n ? 1 / n : 0;
        }
        var meilleur = null, score = 0;
        candidats.forEach(function (r) {
            var s = 0;
            A.forEach(function (m) { if (r.mots[m]) { s += 3 * rarete(m); } });
            Q.forEach(function (m) { if (r.mots[m]) { s += rarete(m); } });
            if (dansEtape(r)) { s *= 1.25; }
            if (s > score + 1e-9) { score = s; meilleur = r; }
        });
        if (!meilleur) { return null; }
        var dansTitre = motsCles(meilleur.titre.textContent);
        return {
            id: meilleur.id, nom: meilleur.nom, partie: meilleur.partie.id, partieNom: meilleur.partie.nom,
            revele: A.some(function (m) { return m.length >= 3 && dansTitre.indexOf(m) !== -1; })
        };
    }

    /** Sous l'aide-mémoire de chaque exercice : « Relis aussi « … ». » */
    function lierExercices() {
        Array.prototype.forEach.call(document.querySelectorAll('.exercice'), function (ex) {
            var aide = ex.querySelector('.aide-memoire');
            var details = ex.querySelector(':scope > details');
            if (!aide || !details || aide.querySelector('.lien-sous-chapitre')) { return; }
            // Les étapes nommées par l'aide-mémoire (« dans « 2. En dérivation » »).
            var etape = [];
            Array.prototype.forEach.call(aide.querySelectorAll('a[href^="#"]'), function (a) {
                var cible = document.getElementById(a.getAttribute('href').slice(1));
                if (cible && cible.classList.contains('tab-content')) { etape.push(cible.id); }
            });
            var copie = ex.cloneNode(true);
            copie.querySelectorAll('details, .aide-memoire, .ac-barre, h3, h4').forEach(function (e) { e.remove(); });
            var trouve = chercherSection(details.textContent, copie.textContent, etape);
            var maPartie = ex.closest('.tab-content');
            if (!trouve || (maPartie && trouve.partie === maPartie.id)) { return; }
            var texte = aide.querySelector('span:not(.aide-i)') || aide;
            var lien = creer('a', 'lien-sous-chapitre', '« ' + trouve.nom + ' »');
            lien.href = '#' + trouve.id;
            texte.appendChild(document.createTextNode(' Relis aussi '));
            texte.appendChild(lien);
            texte.appendChild(document.createTextNode('.'));
        });
    }

    /* ============================================================
       Démarrage
       ============================================================ */

    function demarrer() {
        var boutons = document.querySelectorAll('.tab-button[data-onglet]');
        if (boutons.length < 2) { return; }
        Array.prototype.forEach.call(boutons, function (bouton) {
            var id = bouton.getAttribute('data-onglet');
            var section = document.getElementById(id);
            if (!section) { return; }
            parties.push({
                id: id, section: section, bouton: bouton,
                nom: (bouton.getAttribute('data-nom') || bouton.textContent).trim(),
                quiz: estQuiz(bouton, section),
                faite: !!memoire.faites[id]
            });
        });
        // Le nom de la partie avant que le parcours n'y ajoute son numéro.
        parties.forEach(function (p) {
            if (p.quiz || p.section.getAttribute('data-cartes') === 'non') { p.cartes = []; return; }
            monter(p);
            if (p.faite) { p.section.classList.add('partie-faite'); }
        });
        parties.forEach(poserSous);
        try { lierExercices(); } catch (err) { /* les exercices restent sans lien */ }
        majVerrous();
        // Arrivée par un lien sur une partie encore fermée : on revient à celle à faire.
        var blocage = premiereAFaire(), ouverte = document.querySelector('.tab-content.active');
        if (!LIBRE && blocage && ouverte && rangDe(ouverte.id) > parties.indexOf(blocage)) { blocage.bouton.click(); }
        // Page actualisée ou rouverte sans #ancre : on rouvre l'onglet où elle était.
        else if (!window.location.hash) {
            var dernier = null;
            try { dernier = window.localStorage.getItem(CLE_ONGLET); } catch (err) { /* rien */ }
            var cible = dernier && parties.filter(function (p) { return p.id === dernier; })[0];
            var permise = cible && (LIBRE || !blocage || rangDe(cible.id) <= parties.indexOf(blocage));
            if (cible && !permise) { cible = blocage; }
            if (cible && (!ouverte || ouverte.id !== cible.id)) { cible.bouton.click(); }
        }

        // Ce qu'elle avait déjà lu avant les cartes reste acquis (js/progression.js).
        var essais = 40;
        (function attendre() {
            var suivi = window.KarniellaProgression;
            if (!suivi) { if (essais-- > 0) { window.setTimeout(attendre, 250); } return; }
            var deja = suivi.pourPage(SLUG);
            var lues = deja && deja.etapesLues ? deja.etapesLues : [];
            var change = false;
            parties.forEach(function (p) {
                if (!p.faite && lues.indexOf(p.id) !== -1) {
                    p.faite = true; memoire.faites[p.id] = true; change = true;
                    p.section.classList.add('partie-faite');
                    if (p.cartes && p.cartes.length) { p.acquises = p.cartes.length; p.aller(0, true); }
                }
            });
            if (change) { ecrire(memoire); majVerrous(); }
        })();

        if (typeof window.fetch === 'function') {
            window.fetch('../data/section-questions.json')
                .then(function (r) { return r.json(); })
                .then(function (d) { questions = d[SLUG] || {}; })
                .catch(function () { questions = {}; });
        }
    }

    window.KarniellaCartes = {
        ferme: ferme, montrer: montrer, libre: LIBRE,
        section: function (reponse, question, partie) {
            try { return chercherSection(reponse, question, partie); } catch (err) { return null; }
        }
    };

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); } else { demarrer(); }
})();
