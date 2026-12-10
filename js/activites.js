/*
 * activites.js — trois activités pour retenir une notion en agissant.
 *
 * Demandé le 09/12 : « Elle oublie le texte aussitôt qu'elle l'a lu. Il faut
 * illustrer les concepts. Plus d'interactivité. » Chaque activité s'écrit en
 * HTML dans la leçon, dans un <div class="schema-interactif" data-schema="…">.
 * Quand elle est finie, elle envoie « karniella:interaction » : la carte
 * suivante s'ouvre (js/cartes-lecon.js). Aya donne le résultat, puis le
 * « Pourquoi ? » écrit dans data-pourquoi. Un bouton « Refaire » la relance.
 * À charger avant js/cartes-lecon.js.
 *
 * 1. legende : un dessin avec des numéros (data-points : x,y dans le viewBox).
 *    D'abord elle touche chaque numéro : le nom apparaît. Puis « À toi » :
 *    Aya donne un nom, elle touche son numéro. Un nom écrit dans le dessin
 *    avec data-n="2" ne s'affiche que quand le numéro 2 est trouvé.
 *    data-rayon : la taille des ronds (dans le viewBox), si les points sont serrés.
 *
 *    <div class="schema-interactif" data-schema="legende" data-points="150,40 150,95"
 *         data-pourquoi="Les lamelles portent les spores.">
 *      <svg viewBox="0 0 300 200" role="img" aria-label="…">…</svg>
 *      <ol><li data-pourquoi="Il protège les lamelles.">le chapeau</li>…</ol>
 *      <p class="si-legende">Schéma 1 : le champignon à chapeau.</p>
 *    </div>
 *
 * 2. etapes : un processus, ou un cycle avec data-cycle="oui".
 *    Les étapes arrivent une par une (dessin + flèche). Puis elle les remet
 *    dans l'ordre en les touchant.
 *
 *    <div class="schema-interactif" data-schema="etapes" data-cycle="oui" data-pourquoi="…">
 *      <ol><li data-image="🍄" data-pourquoi="…">Le chapeau libère les spores.</li>…</ol>
 *    </div>
 *
 * 3. tri : ranger des étiquettes dans 2 à 4 boîtes. Une étiquette est
 *    choisie d'avance : elle touche la boîte (ou une autre étiquette).
 *
 *    <div class="schema-interactif" data-schema="tri" data-pourquoi="…">
 *      <ul data-boite="Physique" data-image="👀"><li>les yeux verts</li></ul>
 *      <ul data-boite="Moral" data-image="💛"><li data-pourquoi="…">généreuse</li></ul>
 *    </div>
 *
 * Téléphone : tout en colonne. Tablette en paysage (900 px et plus) : le
 * dessin à côté des noms, les étapes en ligne, les boîtes côte à côte
 * (css/lecon-5e.css, « Activités »).
 */
(function () {
    'use strict';

    var NS = 'http://www.w3.org/2000/svg';

    function creer(tag, classe, html) {
        var el = document.createElement(tag);
        if (classe) { el.className = classe; }
        if (html !== undefined) { el.innerHTML = html; }
        return el;
    }
    function bouton(classe, html) {
        var b = creer('button', classe, html);
        b.type = 'button';
        return b;
    }
    function melanger(liste) {
        var l = liste.slice();
        for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; }
        return l;
    }
    function texteDe(html) { var d = creer('div', '', html); return d.textContent.replace(/\s+/g, ' ').trim(); }
    function pourquoi(texte) {
        return texte ? '<span class="si-pourquoi"><strong>Pourquoi ?</strong> ' + texte + '</span>' : '';
    }
    function erreursTexte(n) {
        return n === 0 ? 'Parfait, sans aucune erreur !' : 'Fini ! ' + n + (n > 1 ? ' erreurs' : ' erreur') + ' : refais-le pour bien les retenir.';
    }

    /* ---------- Le cadre commun : figure, Aya, fin ---------- */

    function cadre(hote, type) {
        var figure = creer('figure', 'schema si-figure act act-' + type);
        // Ce qui est écrit avant l'activité (une consigne) reste au-dessus.
        var legende = hote.querySelector('.si-legende');

        var obs = creer('p', 'si-observation');
        obs.setAttribute('aria-live', 'polite');
        figure.appendChild(obs);
        var aya = null, dernier = null;

        function dire(html, pose) {
            dernier = [html, pose];
            if (!aya && window.KarniellaJeu && window.KarniellaJeu.guide) {
                aya = window.KarniellaJeu.guide({ taille: 84 });
                aya.el.classList.add('si-aya', 'act-aya');
                figure.replaceChild(aya.el, obs);
            }
            if (!aya) { obs.innerHTML = html; return; }
            aya.dire(creer('p', '', html), pose || 'idle');
        }
        // js/jeu.js (Aya) arrive parfois après ce script.
        window.addEventListener('load', function () { if (!aya && dernier) { dire(dernier[0], dernier[1]); } });

        var corps = creer('div', 'act-corps');
        figure.appendChild(corps);
        var actions = creer('div', 'act-actions');
        figure.appendChild(actions);
        if (legende) {
            var fc = creer('figcaption', '', legende.innerHTML);
            figure.appendChild(fc);
            legende.remove();
        }

        var signale = false;
        function finir(erreurs, recommencer) {
            dire(erreursTexte(erreurs) + pourquoi(hote.dataset.pourquoi), erreurs === 0 ? 'cheer' : 'point');
            actions.textContent = '';
            var refaire = bouton('si-bouton act-refaire', '↺ Refaire');
            refaire.addEventListener('click', function () { actions.textContent = ''; recommencer(); });
            actions.appendChild(refaire);
            hote.dispatchEvent(new CustomEvent('karniella:activite', { bubbles: true, detail: { type: type, erreurs: erreurs } }));
            if (!signale) {
                signale = true;
                hote.dispatchEvent(new CustomEvent('karniella:interaction', { bubbles: true }));
            }
        }
        function suivant(libelle, action) {
            actions.textContent = '';
            var b = bouton('si-bouton act-suivant', libelle);
            b.addEventListener('click', action);
            actions.appendChild(b);
            return b;
        }

        hote.appendChild(figure);
        return { figure: figure, corps: corps, actions: actions, dire: dire, finir: finir, suivant: suivant };
    }

    /* ---------- 1. Légende : un dessin et ses numéros ---------- */

    function legende(hote) {
        var svg = hote.querySelector('svg');
        var ol = hote.querySelector(':scope > ol');
        if (!svg || !ol) { return; }
        var items = Array.prototype.map.call(ol.children, function (li, i) {
            return { n: i + 1, nom: li.innerHTML.trim(), texte: texteDe(li.innerHTML), pourquoi: li.dataset.pourquoi || '' };
        });
        var points = (hote.dataset.points || '').trim().split(/\s+/).map(function (p) { return p.split(',').map(Number); });
        ol.remove();
        var c = cadre(hote, 'legende');

        // Le dessin, avec un rond numéroté sur chaque point.
        var dessin = creer('div', 'act-dessin');
        svg.setAttribute('role', 'group');
        dessin.appendChild(svg);
        var vue = (svg.getAttribute('viewBox') || '0 0 300 200').split(/[\s,]+/).map(Number);
        var r = +hote.dataset.rayon || Math.max(9, Math.round(Math.min(vue[2], vue[3] * 1.5) * 0.04));
        // Les noms écrits dans le dessin (data-n="1"…) n'apparaissent qu'une fois trouvés.
        var nomsDessin = Array.prototype.slice.call(svg.querySelectorAll('[data-n]'));
        var reperes = items.map(function (it, i) {
            var p = points[i] || [vue[0] + r * 2, vue[1] + r * 2 + i * r * 3];
            var g = document.createElementNS(NS, 'g');
            g.setAttribute('class', 'act-repere');
            g.setAttribute('tabindex', '0');
            g.setAttribute('role', 'button');
            g.setAttribute('aria-label', 'Numéro ' + it.n);
            g.innerHTML = '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/>' +
                '<text x="' + p[0] + '" y="' + p[1] + '" text-anchor="middle" dominant-baseline="central" font-size="' + Math.round(r * 1.25) + '">' + it.n + '</text>';
            svg.appendChild(g);
            return g;
        });

        // La liste des noms, à côté (tablette) ou dessous (téléphone).
        var liste = creer('ol', 'act-noms');
        var lignes = items.map(function (it) {
            var li = creer('li');
            var b = bouton('act-nom', '<span class="act-num">' + it.n + '</span><span class="act-texte">?</span>');
            b.setAttribute('aria-label', 'Numéro ' + it.n);
            li.appendChild(b);
            liste.appendChild(li);
            return b;
        });
        c.corps.appendChild(dessin);
        c.corps.appendChild(liste);

        var phase = 'decouvre', vus = {}, ordre = [], k = 0, essais = 0, erreurs = 0;

        function etat(i, classe, montrer) {
            lignes[i].className = 'act-nom' + (classe ? ' ' + classe : '');
            lignes[i].querySelector('.act-texte').innerHTML = montrer ? items[i].nom : '?';
            lignes[i].setAttribute('aria-label', 'Numéro ' + items[i].n + (montrer ? ' : ' + items[i].texte : ''));
            reperes[i].setAttribute('class', 'act-repere' + (classe ? ' ' + classe : ''));
            nomsDessin.forEach(function (el) {
                if (+el.getAttribute('data-n') === i + 1) { el.classList.toggle('act-cache', !montrer); }
            });
        }

        function decouvrir() {
            phase = 'decouvre';
            vus = {};
            items.forEach(function (it, i) { etat(i, '', false); });
            c.actions.textContent = '';
            c.dire('Touche chaque <strong>numéro</strong> du dessin : son nom apparaît.', 'wave');
        }

        function aToi() {
            phase = 'atoi';
            ordre = melanger(items.map(function (it, i) { return i; }));
            k = 0;
            essais = 0;
            erreurs = 0;
            items.forEach(function (it, i) { etat(i, '', false); });
            c.actions.textContent = '';
            demander();
        }

        function demander() {
            essais = 0;
            c.dire('À toi ! Touche le numéro de : <strong>' + items[ordre[k]].nom + '</strong>.', 'think');
        }

        function toucher(i) {
            if (phase === 'decouvre') {
                vus[i] = true;
                etat(i, 'vu', true);
                var tous = Object.keys(vus).length === items.length;
                c.dire('<strong>' + items[i].n + ' : ' + items[i].nom + '.</strong>' + (items[i].pourquoi ? ' ' + items[i].pourquoi : '') +
                    (tous ? '<br>Tu as tout vu. Touche « À toi ! ».' : ''), 'point');
                if (tous) { c.suivant('À toi ! →', aToi).focus({ preventScroll: true }); }
                return;
            }
            if (phase !== 'atoi') { return; }
            var cible = ordre[k];
            if (lignes[i].classList.contains('juste')) { return; }
            if (i === cible) {
                etat(i, 'juste', true);
                k++;
                if (k < ordre.length) { demander(); return; }
                phase = 'fini';
                c.finir(erreurs, aToi);
                return;
            }
            essais++;
            erreurs++;
            if (essais >= 2) {
                etat(cible, 'indice', false);
                c.dire('C\'est le numéro <strong>' + items[cible].n + '</strong> : ' + items[cible].nom + '. Touche-le.', 'point');
                return;
            }
            c.dire('Non : le ' + items[i].n + ', c\'est ' + items[i].nom + '. Cherche <strong>' + items[cible].nom + '</strong>.', 'think');
        }

        lignes.forEach(function (b, i) { b.addEventListener('click', function () { toucher(i); }); });
        reperes.forEach(function (g, i) {
            g.addEventListener('click', function () { toucher(i); });
            g.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toucher(i); }
            });
        });
        decouvrir();
    }

    /* ---------- 2. Étapes : un processus ou un cycle ---------- */

    function etapes(hote) {
        var ol = hote.querySelector(':scope > ol');
        if (!ol) { return; }
        var items = Array.prototype.map.call(ol.children, function (li, i) {
            return { n: i + 1, html: li.innerHTML.trim(), texte: texteDe(li.innerHTML), image: li.dataset.image || '', pourquoi: li.dataset.pourquoi || '' };
        });
        var cycle = hote.dataset.cycle === 'oui';
        ol.remove();
        var c = cadre(hote, 'etapes');
        var frise = creer('ol', 'act-frise' + (cycle ? ' act-cycle' : ''));
        frise.style.setProperty('--act-n', Math.min(items.length, 5));
        var pile = creer('div', 'act-pile');
        c.corps.appendChild(frise);
        c.corps.appendChild(pile);

        function etape(it, montrer) {
            var li = creer('li', 'act-etape' + (montrer ? '' : ' vide'));
            li.innerHTML = '<span class="act-picto" aria-hidden="true">' + (montrer ? it.image : '') + '</span>' +
                '<span class="act-rang">' + it.n + '</span><span class="act-etape-texte">' + (montrer ? it.html : '?') + '</span>';
            return li;
        }
        function boucle() {
            if (!cycle) { return; }
            frise.appendChild(creer('li', 'act-boucle', '↻ Et ça recommence à l\'étape 1.'));
        }

        var vu = 0, k = 0, essais = 0, erreurs = 0, boutons = [];

        function regarder() {
            frise.textContent = '';
            pile.textContent = '';
            vu = 0;
            c.dire('Regarde les étapes, une par une. Touche « Étape suivante ».', 'wave');
            c.suivant('Étape suivante →', montrer);
        }

        function montrer() {
            var it = items[vu];
            var li = etape(it, true);
            li.classList.add('arrive');
            frise.appendChild(li);
            vu++;
            var fin = vu === items.length;
            c.dire('<strong>Étape ' + it.n + ' :</strong> ' + it.html + (it.pourquoi ? ' ' + it.pourquoi : ''), 'point');
            if (fin) {
                boucle();
                c.dire('<strong>Étape ' + it.n + ' :</strong> ' + it.html + (it.pourquoi ? ' ' + it.pourquoi : '') +
                    '<br>' + (cycle ? 'Et le cycle recommence. ' : '') + 'À toi de les remettre dans l\'ordre !', 'point');
                c.suivant('À toi ! →', aToi).focus({ preventScroll: true });
            }
        }

        function aToi() {
            frise.textContent = '';
            pile.textContent = '';
            k = 0;
            essais = 0;
            erreurs = 0;
            c.actions.textContent = '';
            items.forEach(function (it) { frise.appendChild(etape(it, false)); });
            boutons = melanger(items).map(function (it) {
                var b = bouton('act-carte', '<span class="act-picto" aria-hidden="true">' + it.image + '</span><span>' + it.html + '</span>');
                b.addEventListener('click', function () { choisir(it, b); });
                pile.appendChild(b);
                return { it: it, b: b };
            });
            demander();
        }

        function demander() {
            essais = 0;
            boutons.forEach(function (x) { x.b.classList.remove('indice', 'pas-encore'); });
            c.dire(k === 0 ? 'Qu\'est-ce qui vient <strong>en premier</strong> ? Touche la bonne carte.'
                : 'Bien. Et après « ' + items[k - 1].texte + ' » ?', k === 0 ? 'think' : 'point');
        }

        function choisir(it, b) {
            if (b.disabled) { return; }
            if (it.n === k + 1) {
                frise.replaceChild(etape(it, true), frise.children[k]);
                frise.children[k].classList.add('juste');
                b.disabled = true;
                b.classList.add('place');
                k++;
                if (k < items.length) { demander(); return; }
                boucle();
                c.finir(erreurs, aToi);
                return;
            }
            essais++;
            erreurs++;
            b.classList.remove('pas-encore');
            void b.offsetWidth;   // relance la petite secousse
            b.classList.add('pas-encore');
            if (essais >= 2) {
                boutons.forEach(function (x) { if (x.it.n === k + 1) { x.b.classList.add('indice'); } });
                c.dire('Regarde la carte entourée : c\'est l\'étape ' + (k + 1) + '.', 'point');
                return;
            }
            c.dire('Pas encore : « ' + it.texte + ' » vient plus ' + (it.n < k + 1 ? 'tôt' : 'tard') + '. Essaie une autre carte.', 'think');
        }

        regarder();
    }

    /* ---------- 3. Tri : ranger des étiquettes dans des boîtes ---------- */

    function tri(hote) {
        var uls = hote.querySelectorAll(':scope > ul[data-boite]');
        if (uls.length < 2) { return; }
        var boites = [], etiquettes = [];
        Array.prototype.forEach.call(uls, function (ul, bi) {
            boites.push({ nom: ul.dataset.boite, image: ul.dataset.image || '' });
            Array.prototype.forEach.call(ul.children, function (li) {
                etiquettes.push({ html: li.innerHTML.trim(), texte: texteDe(li.innerHTML), boite: bi, pourquoi: li.dataset.pourquoi || '' });
            });
            ul.remove();
        });
        var c = cadre(hote, 'tri');
        var pile = creer('div', 'act-pile');
        var zone = creer('div', 'act-boites');
        zone.style.setProperty('--act-colonnes', boites.length);
        c.corps.appendChild(pile);
        c.corps.appendChild(zone);

        var choisie = null, essais = 0, erreurs = 0, puces = [], reste = 0;
        var cases = boites.map(function (bx, bi) {
            var b = bouton('act-boite', '<span class="act-boite-titre">' + (bx.image ? '<span aria-hidden="true">' + bx.image + '</span> ' : '') + bx.nom + '</span>');
            var dedans = creer('span', 'act-boite-liste');
            b.appendChild(dedans);
            b.addEventListener('click', function () { ranger(bi); });
            zone.appendChild(b);
            return { b: b, dedans: dedans };
        });

        function choisir(p) {
            choisie = p;
            essais = 0;
            puces.forEach(function (x) { x.b.setAttribute('aria-pressed', x === p ? 'true' : 'false'); });
            cases.forEach(function (x) { x.b.classList.remove('indice'); });
        }

        function commencer() {
            pile.textContent = '';
            cases.forEach(function (x) { x.dedans.textContent = ''; x.b.classList.remove('indice'); });
            erreurs = 0;
            puces = melanger(etiquettes).map(function (e) {
                var b = bouton('act-etiquette', e.html);
                var p = { e: e, b: b };
                b.addEventListener('click', function () {
                    if (b.disabled) { return; }
                    choisir(p);
                    c.dire('Dans quelle boîte va « <strong>' + e.html + '</strong> » ?', 'think');
                });
                pile.appendChild(b);
                return p;
            });
            reste = puces.length;
            choisir(puces[0]);
            c.dire('Range chaque étiquette dans sa boîte. Commence par « <strong>' + puces[0].e.html + '</strong> » : touche sa boîte.', 'wave');
        }

        function ranger(bi) {
            if (!choisie) { c.dire('Touche d\'abord une étiquette.', 'think'); return; }
            var p = choisie;
            if (p.e.boite === bi) {
                p.b.disabled = true;
                p.b.setAttribute('aria-pressed', 'false');
                p.b.classList.add('place');
                cases[bi].dedans.appendChild(creer('span', 'act-range', p.e.html));
                cases.forEach(function (x) { x.b.classList.remove('indice'); });
                reste--;
                choisie = null;
                if (!reste) { c.finir(erreurs, commencer); return; }
                var suite = puces.filter(function (x) { return !x.b.disabled; })[0];
                choisir(suite);
                c.dire('Oui : « ' + p.e.html + ' » va dans <strong>' + boites[bi].nom + '</strong>.' + (p.e.pourquoi ? ' ' + p.e.pourquoi : '') +
                    '<br>Et « <strong>' + suite.e.html + '</strong> » ?', 'cheer');
                return;
            }
            essais++;
            erreurs++;
            if (essais >= 2) {
                cases[p.e.boite].b.classList.add('indice');
                c.dire('« ' + p.e.html + ' » va dans la boîte entourée : <strong>' + boites[p.e.boite].nom + '</strong>.' + (p.e.pourquoi ? ' ' + p.e.pourquoi : ''), 'point');
                return;
            }
            c.dire('Pas dans « ' + boites[bi].nom + ' ». Relis « <strong>' + p.e.html + '</strong> » et essaie une autre boîte.', 'think');
        }

        commencer();
    }

    /* ---------- Le démarrage ---------- */

    var ACTIVITES = { legende: legende, etapes: etapes, tri: tri };

    function demarrer() {
        var hotes = document.querySelectorAll('.schema-interactif[data-schema]');
        for (var i = 0; i < hotes.length; i++) {
            var h = hotes[i], f = ACTIVITES[h.dataset.schema];
            if (!f || h.dataset.pret) { continue; }
            h.dataset.pret = '1';
            f(h);
        }
    }

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); } else { demarrer(); }
})();
