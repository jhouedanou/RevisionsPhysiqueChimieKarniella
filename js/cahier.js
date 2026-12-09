/**
 * cahier.js — Un cahier à feuilleter (demandé le 09/12 : « la liste des
 * leçons est trop longue… comme sur un cahier, flip book »).
 *
 * Au lieu d'une longue page qui défile, les blocs deviennent des pages :
 *   - sur téléphone, une page à la fois ;
 *   - sur tablette (900 px et plus), le cahier est ouvert : deux pages ;
 *   - on tourne la page en glissant le doigt, avec les flèches ou au clavier ;
 *   - les onglets (comme les intercalaires d'un classeur) mènent à une page ;
 *   - sans animation si l'appareil demande moins de mouvement.
 *
 *   var c = KarniellaCahier.monter(hote, pages, options);
 *
 * pages   : [{ el, nom, onglet: '🇬🇧', court: 'Anglais', matiere: 'anglais', groupe }]
 *           `groupe` réunit plusieurs pages sous un seul onglet (une matière
 *           coupée en deux pages).
 * options : { cle: 'sommaire' (le cahier se rouvre à la même page),
 *             depart: n, onglets: false (pas d'onglets), titre: 'Mes leçons' }
 * Renvoie : { aller(n, anime), page(), indexDe(el), aPlat(oui) }.
 *   aPlat(true) montre toutes les pages l'une sous l'autre (pour la recherche).
 */
(function () {
    'use strict';

    var DOUBLE = window.matchMedia ? window.matchMedia('(min-width: 900px)') : null;
    var CALME = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    var DUREE = 650;
    var memoire = {};

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    function lire(cle) {
        if (Object.prototype.hasOwnProperty.call(memoire, cle)) { return memoire[cle]; }
        try {
            var v = parseInt(window.localStorage.getItem('karniella-cahier-' + cle), 10);
            return isNaN(v) ? null : v;
        } catch (err) { return null; }
    }

    function ecrire(cle, n) {
        memoire[cle] = n;
        try { window.localStorage.setItem('karniella-cahier-' + cle, String(n)); } catch (err) { /* sans conséquence */ }
    }

    function calme() { return Boolean(CALME && CALME.matches); }

    /** Une copie de la page pour la feuille qui tourne : à regarder seulement. */
    function copie(el) {
        if (!el) { return null; }
        var c = el.cloneNode(true);
        c.classList.remove('cahier-cache', 'cahier-gauche', 'cahier-droite');
        c.removeAttribute('id');
        Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
        c.setAttribute('inert', '');
        return c;
    }

    function monter(hote, pages, options) {
        options = options || {};
        var n = pages.length;
        hote.textContent = '';

        var cahier = creer('div', 'cahier');
        cahier.setAttribute('role', 'region');
        cahier.setAttribute('aria-label', options.titre || 'Mon cahier');
        cahier.setAttribute('aria-roledescription', 'cahier');

        // Les onglets : un par groupe, sur la première page du groupe.
        var onglets = [];
        var barre = null;
        if (options.onglets !== false && n > 1) {
            barre = creer('div', 'cahier-onglets');
            var vus = {};
            pages.forEach(function (p, i) {
                var g = p.groupe || p.nom || String(i);
                if (vus[g] !== undefined) { onglets[vus[g]].fin = i; return; }
                vus[g] = onglets.length;
                var b = creer('button', 'cahier-onglet');
                b.type = 'button';
                if (p.matiere) { b.dataset.matiere = p.matiere; }
                b.setAttribute('aria-label', p.nom || ('Page ' + (i + 1)));
                b.appendChild(creer('span', 'cahier-onglet-icone', p.onglet || String(i + 1))).setAttribute('aria-hidden', 'true');
                b.appendChild(creer('span', 'cahier-onglet-nom', p.court || p.nom || '')).setAttribute('aria-hidden', 'true');
                b.addEventListener('click', function () { aller(i); });
                barre.appendChild(b);
                onglets.push({ bouton: b, debut: i, fin: i });
            });
            cahier.appendChild(barre);
        }

        var feuilles = creer('div', 'cahier-feuilles');
        pages.forEach(function (p, i) {
            var el = p.el;
            el.classList.add('cahier-page', 'cahier-cache');
            if (p.matiere) { el.dataset.matiere = p.matiere; }
            el.setAttribute('role', 'group');
            el.setAttribute('aria-roledescription', 'page');
            el.setAttribute('aria-label', 'Page ' + (i + 1) + ' sur ' + n + (p.nom ? ' : ' + p.nom : ''));
            var ancien = el.querySelector(':scope > .cahier-numero');
            if (ancien) { el.removeChild(ancien); }
            el.appendChild(creer('span', 'cahier-numero', String(i + 1))).setAttribute('aria-hidden', 'true');
            feuilles.appendChild(el);
        });
        cahier.appendChild(feuilles);

        var nav = creer('div', 'cahier-nav');
        var prec = creer('button', 'cahier-tourne cahier-prec', '←');
        prec.type = 'button';
        prec.setAttribute('aria-label', 'Page d\'avant');
        var etat = creer('p', 'cahier-etat');
        etat.setAttribute('aria-live', 'polite');
        var suiv = creer('button', 'cahier-tourne cahier-suiv', '→');
        suiv.type = 'button';
        suiv.setAttribute('aria-label', 'Page suivante');
        nav.appendChild(prec);
        nav.appendChild(etat);
        nav.appendChild(suiv);
        if (n > 1) { cahier.appendChild(nav); }
        hote.appendChild(cahier);

        var courant = 0;
        var plat = false;
        var occupe = false;

        function double() { return Boolean(DOUBLE && DOUBLE.matches) && n > 1; }
        function pas() { return double() ? 2 : 1; }
        function debut(i) { return double() ? i - (i % 2) : i; }
        function visibles(d) { return double() && d + 1 < n ? [d, d + 1] : [d]; }

        function afficher(d) {
            var v = visibles(d);
            var dbl = double();
            pages.forEach(function (p, i) {
                p.el.classList.toggle('cahier-cache', !plat && v.indexOf(i) === -1);
                p.el.classList.toggle('cahier-gauche', dbl && i === v[0]);
                p.el.classList.toggle('cahier-droite', dbl && v.length > 1 && i === v[1]);
            });
            courant = d;
            maj();
        }

        function maj() {
            var v = visibles(courant);
            cahier.classList.toggle('cahier-double', double());
            cahier.classList.toggle('cahier-a-plat', plat);
            prec.disabled = courant === 0;
            suiv.disabled = courant + pas() >= n;
            etat.textContent = 'Page ' + (v[0] + 1) + (v.length > 1 ? ' et ' + (v[1] + 1) : '') + ' sur ' + n;
            onglets.forEach(function (o) {
                var ici = v.some(function (i) { return i >= o.debut && i <= o.fin; });
                if (ici) { o.bouton.setAttribute('aria-current', 'page'); } else { o.bouton.removeAttribute('aria-current'); }
            });
            if (options.cle) { ecrire(options.cle, courant); }
        }

        // Le haut du cahier revient à l'écran après une page tournée en bas.
        function remonter() {
            var haut = cahier.getBoundingClientRect().top;
            if (haut < 60) { window.scrollBy({ top: haut - 72, behavior: calme() ? 'auto' : 'smooth' }); }
        }

        /** La feuille qui tourne : la copie de la page, recto et verso. */
        function feuille(zone, recto, verso) {
            var r = zone.getBoundingClientRect();
            var base = feuilles.getBoundingClientRect();
            var f = creer('div', 'cahier-feuille');
            f.setAttribute('aria-hidden', 'true');
            f.style.left = (r.left - base.left) + 'px';
            f.style.top = (r.top - base.top) + 'px';
            f.style.width = r.width + 'px';
            f.style.height = r.height + 'px';
            var a = creer('div', 'cahier-face cahier-recto');
            if (recto) { a.appendChild(recto); }
            f.appendChild(a);
            var b = creer('div', 'cahier-face cahier-verso');
            if (verso) { b.appendChild(verso); }
            f.appendChild(b);
            feuilles.appendChild(f);
            return f;
        }

        function aller(cible, anime) {
            if (plat || occupe || !n) { return; }
            cible = Math.max(0, Math.min(n - 1, cible));
            var d = debut(cible);
            if (d === courant) { return; }
            var avant = d > courant;
            if (anime === false || calme() || !feuilles.animate) {
                afficher(d);
                remonter();
                return;
            }

            occupe = true;
            var anciens = visibles(courant);
            var nouveaux = visibles(d);
            var dbl = double();
            var f, origine, de, a, apres;

            if (dbl && avant) {
                // La page de droite se soulève et passe à gauche.
                var droite = pages[anciens[anciens.length - 1]].el;
                f = feuille(droite, copie(droite), copie(pages[nouveaux[0]].el));
                origine = 'left center'; de = 0; a = -180;
                pages.forEach(function (p, i) {
                    p.el.classList.toggle('cahier-cache', i !== anciens[0] && i !== nouveaux[1]);
                });
                if (nouveaux[1] !== undefined) {
                    pages[nouveaux[1]].el.classList.add('cahier-droite');
                    pages[nouveaux[1]].el.classList.remove('cahier-gauche');
                }
                apres = function () { afficher(d); };
            } else if (dbl) {
                // La page de gauche revient à droite.
                var gauche = pages[anciens[0]].el;
                f = feuille(gauche, copie(gauche), copie(nouveaux[1] !== undefined ? pages[nouveaux[1]].el : null));
                origine = 'right center'; de = 0; a = 180;
                pages.forEach(function (p, i) {
                    p.el.classList.toggle('cahier-cache', i !== nouveaux[0] && i !== anciens[1]);
                });
                pages[nouveaux[0]].el.classList.add('cahier-gauche');
                pages[nouveaux[0]].el.classList.remove('cahier-droite');
                apres = function () { afficher(d); };
            } else if (avant) {
                // Une page à la fois : elle se soulève vers la gauche.
                var page = pages[courant].el;
                f = feuille(page, copie(page), null);
                origine = 'left center'; de = 0; a = -110;
                afficher(d);
                apres = function () {};
            } else {
                // La page d'avant revient se poser par-dessus.
                var dessus = pages[courant].el;
                f = feuille(dessus, copie(pages[d].el), null);
                origine = 'left center'; de = -110; a = 0;
                apres = function () { afficher(d); };
            }

            f.style.transformOrigin = origine;
            // Une page seule s'efface en partant ; le cahier ouvert montre le dos de la feuille.
            var images = dbl
                ? [{ transform: 'rotateY(' + de + 'deg)' }, { transform: 'rotateY(' + a + 'deg)' }]
                : [{ transform: 'rotateY(' + de + 'deg)', opacity: de ? 0 : 1 },
                   { transform: 'rotateY(' + (de + a) / 2 + 'deg)', opacity: 1, offset: 0.5 },
                   { transform: 'rotateY(' + a + 'deg)', opacity: a ? 0 : 1 }];
            var anim = f.animate(images, { duration: DUREE, easing: 'cubic-bezier(.35,.1,.25,1)' });

            var fini = false;
            function terminer() {
                if (fini) { return; }
                fini = true;
                apres();
                if (f.parentNode) { f.parentNode.removeChild(f); }
                occupe = false;
                remonter();
            }
            anim.onfinish = terminer;
            anim.oncancel = terminer;
            window.setTimeout(terminer, DUREE + 400);
        }

        prec.addEventListener('click', function () { aller(courant - pas()); });
        suiv.addEventListener('click', function () { aller(courant + pas()); });

        // Glisser le doigt : vers la gauche, page suivante ; vers la droite, page d'avant.
        var x0 = null, y0 = 0, t0 = 0, glisse = false;
        feuilles.addEventListener('pointerdown', function (e) {
            if (plat || (e.pointerType === 'mouse' && e.button !== 0)) { return; }
            x0 = e.clientX; y0 = e.clientY; t0 = Date.now();
        });
        feuilles.addEventListener('pointerup', function (e) {
            if (x0 === null) { return; }
            var dx = e.clientX - x0, dy = e.clientY - y0;
            x0 = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy) && Date.now() - t0 < 1000) {
                glisse = true;
                window.setTimeout(function () { glisse = false; }, 400);
                aller(dx < 0 ? courant + pas() : courant - pas());
            }
        });
        feuilles.addEventListener('pointercancel', function () { x0 = null; });
        // À la souris, glisser un lien le traînerait au lieu de tourner la page.
        feuilles.addEventListener('dragstart', function (e) { e.preventDefault(); });
        // Un doigt qui glisse sur une leçon tourne la page, il n'ouvre pas la leçon.
        feuilles.addEventListener('click', function (e) {
            if (glisse) { e.preventDefault(); e.stopPropagation(); }
        }, true);

        cahier.addEventListener('keydown', function (e) {
            if (plat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { return; }
            if (e.key === 'ArrowRight') { aller(courant + pas()); e.preventDefault(); }
            if (e.key === 'ArrowLeft') { aller(courant - pas()); e.preventDefault(); }
        });

        if (DOUBLE) {
            var changer = function () { afficher(debut(courant)); };
            if (DOUBLE.addEventListener) { DOUBLE.addEventListener('change', changer); } else if (DOUBLE.addListener) { DOUBLE.addListener(changer); }
        }

        var depart = typeof options.depart === 'number' ? options.depart : (options.cle ? lire(options.cle) : null);
        afficher(debut(Math.max(0, Math.min(n - 1, depart || 0))));

        return {
            aller: aller,
            page: function () { return courant; },
            indexDe: function (el) {
                for (var i = 0; i < n; i++) { if (pages[i].el === el || pages[i].el.contains(el)) { return i; } }
                return -1;
            },
            aPlat: function (oui) {
                if (plat === Boolean(oui)) { return; }
                plat = Boolean(oui);
                afficher(courant);
            }
        };
    }

    window.KarniellaCahier = { monter: monter };
})();
