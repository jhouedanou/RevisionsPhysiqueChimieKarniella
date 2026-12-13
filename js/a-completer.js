/**
 * a-completer.js — les exemples et les exercices à trous deviennent actifs.
 *
 * Chargé après js/section-quiz.js sur les pages de leçon. Rien à écrire de
 * plus dans la page : le script lit le balisage habituel.
 *
 * 1. Les exemples (« 💡 Exemples pour les exercices », .exemple-exo)
 *    La réponse est cachée. Karniella la tape quand elle est courte
 *    (« des animaux », « 65° », « am »), ou la choisit parmi les réponses du
 *    quiz quand elle est longue. Deux essais, puis la réponse et l'explication
 *    s'affichent. data-mode="choix" ou "saisie" sur l'exemple force un mode ;
 *    data-mode="lecture" le laisse tel quel.
 *
 * 2. Les exercices à trous (.exercice avec <span class="trou">…</span>)
 *    Chaque trou devient une case à remplir. La réponse attendue est lue dans
 *    « Voir la correction » : même ligne, <strong> dans l'ordre des trous, ou
 *    le texte de la ligne (séparé par « · » s'il y a plusieurs trous). Une
 *    ligne dont la correction ne se lit pas ainsi, ou dont la réponse est une
 *    phrase, reste comme avant. Le bouton « Vérifier » colore les cases.
 *
 * 3. Les exercices sans trous (demandé le 29/11)
 *    Si la correction a une ligne par ligne d'énoncé, Karniella écrit sa
 *    réponse sous chaque ligne. Elle est juste si les mots clés de la
 *    correction y sont (les <strong> d'abord) ; orange s'il en manque.
 *
 * 4. Les exercices de rédaction (<ol class="redaction">, demandé le 29/11)
 *    Une zone de texte sous chaque étape. Une étape est faite quand elle a
 *    assez de mots (6, ou data-mots sur le <li>). Le texte est gardé dans le
 *    navigateur. À la fin, il s'affiche en entier, à recopier dans le cahier.
 *
 * La correction (ou l'exemple) d'un exercice actif reste cachée avant
 * l'essai : elle s'ouvre quand tout est juste, ou au 2e essai complet.
 * `?libre=1` dans l'adresse la laisse visible (pour un adulte).
 */
(function () {
    'use strict';

    function creer(balise, classe, texte) {
        var e = document.createElement(balise);
        if (classe) { e.className = classe; }
        if (texte !== undefined) { e.textContent = texte; }
        return e;
    }

    /** Sans majuscules, accents, ponctuation ni article du début (comme le quiz). */
    function reduire(texte) {
        if (typeof window.normaliserReponse === 'function') { return window.normaliserReponse(texte); }
        if (typeof normaliserReponse === 'function') { return normaliserReponse(texte); }   // eslint-disable-line no-undef
        var t = String(texte || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        t = t.replace(/[^a-z0-9+\-.,°]/g, ' ').replace(/\s+/g, ' ').trim();
        return t.replace(/^(l |le |la |les |un |une |des |du |the |a |an )/, '').replace(/\s/g, '');
    }

    /** Une faute de frappe passe si le mot est long (comme dans le quiz). */
    function estJuste(donnee, attendues) {
        var d = reduire(donnee);
        if (!d) { return false; }
        for (var i = 0; i < attendues.length; i++) {
            var a = reduire(attendues[i]);
            if (!a) { continue; }
            if (a === d) { return true; }
            if (a.length >= 6 && !/\d/.test(a) && typeof distanceMots === 'function' && distanceMots(d, a) <= 1) { return true; }   // eslint-disable-line no-undef
        }
        return false;
    }

    function courte(reponse) {
        var t = String(reponse).trim();
        return t.length > 0 && t.length <= 24 && t.split(/\s+/).length <= 3;
    }

    function champ(etiquette) {
        var c = creer('input', 'ac-champ');
        c.type = 'text';
        c.autocomplete = 'off';
        c.autocapitalize = 'off';
        c.spellcheck = false;
        c.setAttribute('aria-label', etiquette);
        return c;
    }

    var LIBRE = /[?&]libre=1\b/.test(window.location.search);

    /**
     * Cache la correction d'un exercice actif. Renvoie `essai(complet, juste)`,
     * à appeler à chaque vérification. La carte (js/cartes-lecon.js) ne
     * s'ouvre que si tout est juste ; la correction se montre quand tout est
     * juste, ou au 2e essai complet (pour l'aider à corriger).
     */
    /** Dit aux cartes (js/cartes-lecon.js) qu'elle a répondu, et si c'est juste. */
    function signaler(el, juste) {
        el.dispatchEvent(new CustomEvent('karniella:interaction', { bubbles: true, detail: { juste: !!juste } }));
    }

    function verrouiller(exercice, details, essaisMax) {
        var essais = 0;
        if (!LIBRE) { details.classList.add('ac-verrou'); }
        return function (complet, juste) {
            if (!complet) { return; }
            essais++;
            signaler(exercice, juste);
            if (juste || (essaisMax && essais >= essaisMax)) { details.classList.remove('ac-verrou'); }
        };
    }

    /* ============================================================
       1. Les exemples
       ============================================================ */

    function texteDe(p, etiquette) {
        var copie = p.cloneNode(true);
        var fort = copie.querySelector('strong');
        if (fort && fort.textContent.indexOf(etiquette) === 0) { fort.remove(); }
        return copie;
    }

    function activerExemple(bloc, parQuestion) {
        if (bloc.dataset.mode === 'lecture' || bloc.dataset.actif) { return; }
        var lignes = bloc.querySelectorAll(':scope > p');
        for (var i = 0; i + 1 < lignes.length; i += 2) { activerPaire(bloc, lignes[i], lignes[i + 1], parQuestion); }
        bloc.dataset.actif = '1';
    }

    function activerPaire(bloc, pQuestion, pReponse, parQuestion) {
        var enonce = texteDe(pQuestion, 'Question').textContent.trim();
        var copie = texteDe(pReponse, 'Réponse');
        var saut = copie.querySelector('br');
        var bonne = '';
        // La réponse : ce qui précède le saut de ligne ; l'explication vient après.
        for (var n = copie.firstChild; n && n !== saut; n = n.nextSibling) { bonne += n.textContent; }
        bonne = bonne.trim();
        if (!bonne) { return; }
        var q = parQuestion[enonce];
        var mode = bloc.dataset.mode || (courte(bonne) || !q ? 'saisie' : 'choix');
        if (mode === 'saisie' && !courte(bonne) && !q) { return; }   // une phrase, sans choix à proposer : on laisse lire
        if (mode === 'saisie' && !courte(bonne)) { mode = 'choix'; }

        pReponse.hidden = true;
        var zone = creer('div', 'ac-exemple');
        var retour = creer('p', 'ac-retour');
        retour.setAttribute('role', 'status');
        var essais = 0;

        function finir(trouve) {
            // Les cartes de la leçon attendent une bonne réponse (js/cartes-lecon.js).
            signaler(zone, trouve);
            zone.querySelectorAll('input, button').forEach(function (e) { e.disabled = true; });
            retour.className = 'ac-retour ' + (trouve ? 'juste' : 'faux');
            retour.textContent = trouve ? '✓ Bravo, c\'est ça !' : 'La réponse est juste en dessous. Lis bien l\'explication.';
            pReponse.hidden = false;
            pReponse.classList.add('ac-devoilee');
            if (!trouve && !LIBRE) { proposerEncore(); }
        }
        // Après deux erreurs : elle lit la réponse, puis elle réessaie sans la voir.
        function proposerEncore() {
            var encore = creer('button', 'ac-verifier ac-encore', 'Lis la réponse…');
            encore.type = 'button';
            encore.disabled = true;
            zone.appendChild(encore);
            var secondes = 6;
            var tic = window.setInterval(function () {
                secondes--;
                if (secondes > 0) { encore.textContent = 'Lis la réponse… ' + secondes; return; }
                window.clearInterval(tic);
                encore.disabled = false;
                encore.textContent = 'Réessayer sans regarder';
            }, 1000);
            encore.addEventListener('click', function () {
                encore.remove();
                essais = 0;
                pReponse.hidden = true;
                pReponse.classList.remove('ac-devoilee');
                retour.className = 'ac-retour';
                retour.textContent = 'À toi : retrouve la bonne réponse.';
                zone.querySelectorAll('input, button').forEach(function (e) {
                    e.disabled = false;
                    e.classList.remove('juste', 'faux');
                    if (e.tagName === 'INPUT') { e.value = ''; }
                });
                var premier = zone.querySelector('input, button');
                if (premier) { premier.focus(); }
            });
        }
        function rate(element) {
            essais++;
            if (element) { element.classList.add('faux'); }
            if (essais >= 2) { finir(false); return; }
            retour.className = 'ac-retour faux';
            retour.textContent = '✗ Pas tout à fait. Essaie encore une fois.';
        }

        if (mode === 'choix') {
            var groupe = creer('div', 'ac-choix');
            q.options.forEach(function (option, k) {
                var b = creer('button', 'ac-option');
                b.type = 'button';
                b.innerHTML = option;
                b.addEventListener('click', function () {
                    if (k === q.correctAnswer) { b.classList.add('juste'); finir(true); } else { b.disabled = true; rate(b); }
                });
                groupe.appendChild(b);
            });
            zone.appendChild(groupe);
        } else {
            var ligne = creer('div', 'ac-ligne');
            var c = champ('Ta réponse');
            c.placeholder = 'Ta réponse';
            var verifier = creer('button', 'ac-verifier', 'Vérifier');
            verifier.type = 'button';
            var valider = function () {
                if (!c.value.trim()) { c.focus(); return; }
                c.classList.remove('faux');
                if (estJuste(c.value, [bonne])) { c.classList.add('juste'); finir(true); } else { rate(c); if (essais < 2) { c.select(); } }
            };
            verifier.addEventListener('click', valider);
            c.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); valider(); } });
            ligne.appendChild(c);
            ligne.appendChild(verifier);
            zone.appendChild(ligne);
        }
        zone.appendChild(retour);
        pQuestion.insertAdjacentElement('afterend', zone);
    }

    /* ============================================================
       2. Les exercices à trous
       ============================================================ */

    /** Le texte d'une ligne de correction, sans les remarques entre parenthèses. */
    function propre(texte) {
        return String(texte).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    }

    /**
     * Les réponses attendues pour les trous d'une ligne, lues dans la ligne de
     * correction. null si on ne sait pas les lire sans risque.
     */
    function reponsesDe(correction, nombre) {
        var forts = correction.querySelectorAll('strong, b');
        var libre = /n'importe quel ordre/i.test(correction.textContent);
        var liste = null;
        if (forts.length === nombre) {
            liste = Array.prototype.map.call(forts, function (f) { return propre(f.textContent); });
        } else if (!forts.length) {
            // Sans le titre « Voir la correction », qui n'est pas une réponse.
            var copie = correction.cloneNode(true);
            Array.prototype.forEach.call(copie.querySelectorAll('summary'), function (s) { s.remove(); });
            var texte = propre(copie.textContent);
            if (nombre === 1) { liste = [texte.split(/\s[:—]\s/)[0]]; }
            else {
                var morceaux = texte.split(/\s*[·;]\s*|\s+\/\s+|\s*…\s*/).filter(Boolean);
                if (morceaux.length === nombre) { liste = morceaux; }
            }
        }
        if (!liste || liste.some(function (r) { return !courte(r) && r.split(/\s+/).length > 4; })) { return null; }
        return { reponses: liste, libre: libre };
    }

    function activerExercice(exercice) {
        if (exercice.dataset.actif) { return; }
        var details = exercice.querySelector(':scope > details');
        if (!details) { return; }
        var corps = Array.prototype.filter.call(exercice.querySelectorAll('.trou'), function (t) { return !details.contains(t); });
        if (!corps.length) { return; }

        // Les lignes de l'énoncé et celles de la correction, dans le même ordre.
        var lignes = Array.prototype.filter.call(exercice.querySelectorAll('li, p'), function (l) {
            // Une ligne de liste, ou un paragraphe qui n'est pas dans une ligne de liste.
            return !details.contains(l) && l.querySelector('.trou') && (l.tagName === 'LI' || !l.closest('li'));
        });
        var corrections = details.querySelectorAll('li');
        var enonces = Array.prototype.filter.call(exercice.querySelectorAll('li'), function (l) { return !details.contains(l) && !l.closest('.aide-memoire'); });
        var cases = [];

        lignes.forEach(function (ligne) {
            var trous = ligne.querySelectorAll('.trou');
            var rang = enonces.indexOf(ligne);
            var correction = rang >= 0 ? corrections[rang] : (lignes.length === 1 && corrections.length <= 1 ? (corrections[0] || details) : null);
            if (enonces.length !== corrections.length && rang >= 0) { correction = null; }
            var lu = correction ? reponsesDe(correction, trous.length) : null;
            if (!lu) { return; }
            var deLaLigne = [];
            Array.prototype.forEach.call(trous, function (trou, k) {
                var c = champ('Mot à compléter');
                c.className = 'ac-champ ac-trou';
                c.size = Math.max(5, Math.min(18, lu.reponses[k].length + 2));
                trou.replaceWith(c);
                var entree = { champ: c, attendues: lu.libre ? lu.reponses.slice() : [lu.reponses[k]], libre: lu.libre, groupe: deLaLigne };
                deLaLigne.push(entree);
                cases.push(entree);
            });
        });
        if (!cases.length) { return; }
        exercice.dataset.actif = '1';

        var barre = creer('div', 'ac-barre');
        var verifier = creer('button', 'ac-verifier', 'Vérifier mes réponses');
        verifier.type = 'button';
        var bilan = creer('p', 'ac-retour');
        bilan.setAttribute('role', 'status');
        barre.appendChild(verifier);
        barre.appendChild(bilan);
        details.insertAdjacentElement('beforebegin', barre);
        // Un trou resté tel quel se corrige encore avec la correction : pas de verrou.
        var resteDesTrous = Array.prototype.some.call(exercice.querySelectorAll('.trou'), function (t) { return !details.contains(t); });
        var essai = resteDesTrous
            ? function (complet, juste) { if (complet) { signaler(exercice, juste); } }
            : verrouiller(exercice, details, 2);

        function verifierTout() {
            var justes = 0, vides = 0;
            cases.forEach(function (c) {
                c.champ.classList.remove('juste', 'faux');
                if (!c.champ.value.trim()) { vides++; return; }
                var ok = estJuste(c.champ.value, c.attendues);
                // Dans n'importe quel ordre : la même réponse ne compte pas deux fois.
                if (ok && c.libre) {
                    var avant = c.groupe.slice(0, c.groupe.indexOf(c)).some(function (autre) { return reduire(autre.champ.value) === reduire(c.champ.value); });
                    if (avant) { ok = false; }
                }
                c.champ.classList.add(ok ? 'juste' : 'faux');
                if (ok) { justes++; }
            });
            var total = cases.length;
            essai(!vides, justes === total);
            bilan.className = 'ac-retour ' + (justes === total ? 'juste' : 'faux');
            bilan.textContent = justes === total
                ? '✓ Tout est juste, bravo !'
                : justes + ' sur ' + total + '. ' + (vides ? 'Remplis les cases vides. ' : '') + (total - justes - vides > 0 ? 'Corrige les cases rouges, puis vérifie encore.' : '');
        }
        verifier.addEventListener('click', verifierTout);
        cases.forEach(function (c) {
            c.champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); verifierTout(); } });
            c.champ.addEventListener('input', function () { c.champ.classList.remove('juste', 'faux'); });
        });
    }

    /* ============================================================
       3. Les exercices sans trous : une case par ligne, des mots clés
       ============================================================
       Demandé le 29/11. Quand l'énoncé et la correction ont autant de lignes,
       Karniella écrit sa réponse sous chaque ligne. Elle est juste si les
       mots clés de la correction y sont, dans n'importe quel ordre, avec ou
       sans majuscules ni accents. Les mots clés d'une ligne de correction :
         - ses <strong> (sinon ses <em>), et ce qui est entre « » ;
         - sinon le début de la ligne, avant « : », s'il est court
           (« Dérivation : les lampes sont indépendantes. » → dérivation) ;
         - sinon les mots importants de la ligne, moins ceux de l'énoncé.
       Une ligne trop longue, un dessin ou « Par exemple » : l'exercice reste
       comme avant (« Voir la correction »). */

    var MOTS_VIDES = {};
    ('le la les l un une des du de d au aux et ou a en est sont il elle ils elles on ce c cet cette ces se s ' +
        'qui que qu ne n pour par sur dans avec son sa ses leur leurs mon ma mes ton ta tes y je j tu nous vous ' +
        'me m te t lui etre plus tres aussi donc car mais the an to of in on at it its you he she ' +
        'we they my your his her our their this that and or yes no').split(' ').forEach(function (m) { MOTS_VIDES[m] = true; });

    /** Les mots d'un texte : minuscules, sans accents ; « isn't » devient « is not ». */
    function mots(texte) {
        var t = String(texte || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        t = t.replace(/[’‘`´]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae');
        t = t.replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/\bcannot\b/g, 'can not').replace(/n't\b/g, ' not');
        return t.split(/[^a-z0-9]+/).filter(Boolean);
    }

    function importants(liste) {
        return liste.filter(function (m) { return !MOTS_VIDES[m] && !/^\d+$/.test(m) && (m.length > 1); });
    }

    /** Les nombres d'un texte : « −9 », « 2,5 », « +4 » (le + ne compte pas). */
    function nombres(texte) {
        return (String(texte).replace(/[−–]/g, '-').match(/-?\d+(?:[.,]\d+)?/g) || []).map(function (n) { return n.replace(',', '.'); });
    }

    function sansPluriel(m) { return m.length > 3 ? m.replace(/[sx]$/, '') : m; }

    /**
     * Le mot est-il dans la réponse ? Pluriel et petite terminaison à part
     * (« lampes » = « lampe », « allument » = « allumer »), une faute de
     * frappe dans un mot long. « camion » ne vaut pas « camionnette ».
     */
    function motPresent(mot, donnes, strict) {
        var m = sansPluriel(mot);
        for (var i = 0; i < donnes.length; i++) {
            var d = sansPluriel(donnes[i]);
            if (d === m) { return true; }
            if (strict) { continue; }
            if (m.length >= 6 && d.length >= 6 && d.slice(0, 6) === m.slice(0, 6) && Math.abs(d.length - m.length) <= 2) { return true; }
            if (mot.length >= 6 && typeof distanceMots === 'function' && distanceMots(donnes[i], mot) <= 1) { return true; }   // eslint-disable-line no-undef
        }
        return false;
    }

    /* Les symboles se lisent dans la réponse telle quelle (`tape`), les mots
       sans accents (`brut`). */
    var SYMBOLES = {
        '∈': function (tape, brut) { return (/∈/.test(tape) && !/∉/.test(tape)) || (/appartient/.test(brut) && !/n.?appartient|ne appartient|pas/.test(brut)); },
        '∉': function (tape, brut) { return /∉/.test(tape) || /n.?appartient|appartient pas/.test(brut); },
        '<': function (tape, brut) { return /</.test(tape) || /inferieur|plus petit/.test(brut); },
        '>': function (tape, brut) { return />/.test(tape) || /superieur|plus grand/.test(brut); }
    };

    /**
     * Un mot clé est-il dans la réponse ? `cle` : { texte, mots, nombres }.
     * `tape` : la réponse telle quelle ; `brut` : en minuscules sans accents.
     */
    function clePresente(cle, donnes, nombresDonnes, tape, brut, strict) {
        if (SYMBOLES[cle.texte]) { return SYMBOLES[cle.texte](tape, brut); }
        var ok = cle.nombres.every(function (n) {
            return nombresDonnes.some(function (d) { return Number(d) === Number(n); });
        });
        if (!ok) { return false; }
        // Avec un nombre, l'unité est libre (« 5 cm » ou « 5 »).
        if (cle.nombres.length) { return true; }
        return cle.mots.every(function (m) { return motPresent(m, donnes, strict); });
    }

    function faireCle(texte) {
        texte = String(texte).replace(/\s+/g, ' ').replace(/[.:;!?]+\s*$/, '').trim();
        if (!texte) { return null; }
        if (SYMBOLES[texte]) { return { texte: texte, mots: [], nombres: [] }; }
        var tous = mots(texte);
        var forts = importants(tous);
        // « en », « qui », « am » : un petit mot peut être LE mot clé.
        return { texte: texte, mots: forts.length ? forts : tous, nombres: nombres(texte) };
    }

    /**
     * Les mots clés d'une ligne de correction : une liste de groupes ; dans un
     * groupe, un seul suffit (« FÊG ou GÊF »). null si la ligne ne se lit pas.
     */
    function clesDe(correction, enonce) {
        if (correction.querySelector('svg, img, table, .schema, .schema-interactif')) { return null; }
        var texte = correction.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
        if (!texte || /par exemple|on accepte/i.test(texte) || texte.split(' ').length > 30) { return null; }

        var marques = correction.querySelectorAll('strong, b');
        if (!marques.length) { marques = correction.querySelectorAll('em, i'); }
        var groupes = [];
        Array.prototype.forEach.call(marques, function (m) {
            if (/:\s*$/.test(m.textContent.trim())) { return; }   // une étiquette (« Introduction : »)
            var cle = faireCle(m.textContent);
            if (!cle) { return; }
            var avant = m.previousSibling;
            var alternative = groupes.length && avant && avant.nodeType === 3 && /^\s*ou\s*$/.test(avant.textContent);
            if (alternative) { groupes[groupes.length - 1].push(cle); } else { groupes.push([cle]); }
        });
        var guillemets = texte.match(/«\s*([^»]+?)\s*»/g) || [];
        guillemets.forEach(function (g) {
            var cle = faireCle(g.replace(/[«»]/g, ''));
            if (cle && !groupes.some(function (gr) { return gr[0].texte === cle.texte; })) { groupes.push([cle]); }
        });
        if (groupes.length) { return groupes; }

        // Sans mot en gras : le début court, avant « : », ou les mots de la ligne.
        var propreTexte = propre(texte).split(/\s+\/\s+/)[0];    // « Yes, I am. / No, I'm not. » : la première
        var reponse = propreTexte.match(/^(oui|non|vrai|faux|yes|no)\b/i);
        if (reponse) { return [[faireCle(reponse[1])]]; }
        var debut = propreTexte.split(/\s:\s/)[0];
        var base = debut.split(' ').length <= 4 ? debut : propreTexte;
        // Un nombre dans la réponse : c'est lui qu'on attend (« En 2014. », « U = 0 V »).
        var chiffres = nombres(base);
        if (chiffres.length) { return [[{ texte: base, mots: [], nombres: chiffres }]]; }
        var liste = importants(mots(base));
        if (!liste.length) { liste = mots(base); }
        if (base.split(' ').length > 8) {
            // Une longue phrase : les mots déjà dans l'énoncé ne sont pas des mots clés.
            var deLEnonce = mots(enonce);
            var restants = liste.filter(function (m) { return !motPresent(m, deLEnonce); });
            if (restants.length) { liste = restants; }
        }
        liste = liste.filter(function (m, k) { return liste.indexOf(m) === k; });
        if (!liste.length || liste.length > 12) { return null; }
        return liste.map(function (m) { return [{ texte: m, mots: [m], nombres: [] }]; });
    }

    var ORTHOGRAPHE = /^(francais|anglais)$/.test(document.body.getAttribute('data-matiere') || '');

    /** Le texte d'une ligne d'énoncé, sans les boutons ni la traduction (js/traduction.js). */
    function texteEnonce(li) {
        var copie = li.cloneNode(true);
        copie.querySelectorAll('button, input, .trad-texte, [aria-hidden="true"]').forEach(function (e) { e.remove(); });
        return copie.textContent.replace(/\s+/g, ' ').trim();
    }

    /** Combien de mots clés il faut : tous jusqu'à 3, sinon 6 sur 10. */
    function seuil(n) { return n <= 3 ? n : Math.ceil(n * 0.6); }

    function activerPhrases(exercice) {
        if (exercice.dataset.actif || exercice.querySelector('.trou, .ac-champ, input, textarea, select')) { return; }
        var details = exercice.querySelector(':scope > details');
        if (!details) { return; }
        var titre = exercice.querySelector('h3, h4');
        var enonces = Array.prototype.filter.call(exercice.querySelectorAll('li'), function (l) {
            return !details.contains(l) && !l.closest('.aide-memoire') && !l.querySelector('li');
        });
        var corrections = Array.prototype.filter.call(details.querySelectorAll('li'), function (l) { return !l.querySelector('li'); });
        if (!enonces.length || enonces.length !== corrections.length) { return; }

        var lignes = [];
        for (var i = 0; i < enonces.length; i++) {
            var enonce = texteEnonce(enonces[i]);
            var cles = clesDe(corrections[i], enonce);
            if (!cles) { return; }   // une ligne illisible : tout l'exercice reste comme avant
            lignes.push({ enonce: enonces[i], cles: cles, motsEnonce: mots(enonce), motsCorrection: mots(corrections[i].textContent) });
        }

        // Un exercice à choisir (« Vrai ou faux », « Série ou dérivation ») :
        // écrire les deux réponses ne passe pas.
        var choix = [];
        var aChoisir = lignes.every(function (l) { return l.cles.length === 1 && l.cles[0].length === 1 && l.cles[0][0].mots.length === 1 && !l.cles[0][0].nombres.length; });
        if (aChoisir) {
            lignes.forEach(function (l) { var m = l.cles[0][0].mots[0]; if (choix.indexOf(m) === -1) { choix.push(m); } });
            var question = /\s(ou|or)\s|vrai|faux|true|false/i.test(titre ? titre.textContent : '');
            if (choix.length < 2 || choix.length > 4 || (choix.length === lignes.length && !question)) { choix = []; }
        }

        // Des réponses en lettres (« 1 → b », « d, e ») : écrire toutes les lettres ne passe pas.
        var lettres = [];
        lignes.forEach(function (l) {
            l.enLettres = l.cles.every(function (g) { return g.every(function (c) { return c.mots.length === 1 && /^[a-z]$/.test(c.mots[0]); }); });
            if (!l.enLettres) { return; }
            l.cles.forEach(function (g) { g.forEach(function (c) { if (lettres.indexOf(c.mots[0]) === -1) { lettres.push(c.mots[0]); } }); });
        });

        exercice.dataset.actif = '1';
        lignes.forEach(function (l, k) {
            var c = champ('Ta réponse, ligne ' + (k + 1));
            c.className = 'ac-champ ac-phrase';
            c.placeholder = 'Ta réponse';
            l.champ = c;
            l.enonce.appendChild(c);
        });

        var barre = creer('div', 'ac-barre');
        var verifier = creer('button', 'ac-verifier', 'Vérifier mes réponses');
        verifier.type = 'button';
        var bilan = creer('p', 'ac-retour');
        bilan.setAttribute('role', 'status');
        barre.appendChild(verifier);
        barre.appendChild(bilan);
        details.insertAdjacentElement('beforebegin', barre);
        var essai = verrouiller(exercice, details, 2);

        function noter(l) {
            var valeur = l.champ.value;
            var brut = valeur.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            var donnes = mots(valeur), chiffres = nombres(valeur);
            // L'énoncé recopié (« dent, dentiste, dentifrice, danser ») ne compte pas.
            if (l.motsEnonce.length >= 3 && donnes.length <= l.motsEnonce.length + 1) {
                var phrase = ' ' + l.motsEnonce.join(' ') + ' ';
                if ((' ' + donnes.join(' ') + ' ').indexOf(phrase) !== -1 && (' ' + l.motsCorrection.join(' ') + ' ').indexOf(phrase) === -1) { return 'faux'; }
            }
            // En français et en anglais, une réponse d'un seul mot s'écrit juste
            // (« illogique », pas « ilogique ») ; seuls les accents sont libres.
            var strict = ORTHOGRAPHE && l.cles.length === 1 && l.cles[0].length === 1 && l.cles[0][0].mots.length === 1;
            var trouves = l.cles.filter(function (groupe) {
                return groupe.some(function (cle) { return clePresente(cle, donnes, chiffres, valeur, brut, strict); });
            }).length;
            if (choix.length) {
                var attendu = l.cles[0][0].mots[0];
                var autre = choix.some(function (m) { return m !== attendu && motPresent(m, donnes); });
                if (autre) { return 'faux'; }
            }
            if (l.enLettres) {
                var attendues = [];
                l.cles.forEach(function (g) { g.forEach(function (c) { attendues.push(c.mots[0]); }); });
                var enTrop = donnes.some(function (m) { return lettres.indexOf(m) !== -1 && attendues.indexOf(m) === -1; });
                if (enTrop) { return 'faux'; }
            }
            if (trouves >= seuil(l.cles.length)) { return 'juste'; }
            return trouves > 0 ? 'presque' : 'faux';
        }

        function verifierTout() {
            var justes = 0, presque = 0, vides = 0;
            lignes.forEach(function (l) {
                l.champ.classList.remove('juste', 'faux', 'presque');
                if (!l.champ.value.trim()) { vides++; return; }
                var note = noter(l);
                l.champ.classList.add(note);
                if (note === 'juste') { justes++; }
                if (note === 'presque') { presque++; }
            });
            var total = lignes.length;
            var faux = total - justes - presque - vides;
            essai(!vides, justes === total);
            bilan.className = 'ac-retour ' + (justes === total ? 'juste' : 'faux');
            bilan.textContent = justes === total
                ? '✓ Tout est juste, bravo !'
                : justes + ' sur ' + total + '. ' +
                  (vides ? 'Remplis les cases vides. ' : '') +
                  (presque ? 'Orange : il manque un mot clé. ' : '') +
                  (faux > 0 ? 'Rouge : relis la leçon et corrige. ' : '') +
                  'Puis vérifie encore.';
        }
        verifier.addEventListener('click', verifierTout);
        lignes.forEach(function (l) {
            l.champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); verifierTout(); } });
            l.champ.addEventListener('input', function () { l.champ.classList.remove('juste', 'faux', 'presque'); });
        });
    }

    /* ============================================================
       4. Les exercices de rédaction : une zone de texte par étape
       ============================================================
       Demandé le 29/11 : Karniella rédige dans la page, elle ne lit pas
       seulement l'exemple. Le texte est personnel : on ne vérifie que sa
       longueur, étape par étape. L'exemple s'ouvre quand tout est écrit. */

    function activerRedaction(exercice, rang) {
        if (exercice.dataset.actif) { return; }
        var liste = exercice.querySelector(':scope > ol.redaction');
        if (!liste) { return; }
        var details = exercice.querySelector(':scope > details');
        var etapes = Array.prototype.slice.call(liste.querySelectorAll(':scope > li'));
        if (!etapes.length) { return; }
        exercice.dataset.actif = '1';

        var cle = 'karniella-redaction:' + window.location.pathname.split('/').pop().replace(/\.html$/, '') + ':' + rang;
        var garde = [];
        try { garde = JSON.parse(window.localStorage.getItem(cle)) || []; } catch (err) { garde = []; }

        var zones = etapes.map(function (li, k) {
            var z = creer('textarea', 'ac-champ ac-redaction');
            z.rows = 3;
            z.spellcheck = false;
            z.placeholder = 'Écris ici';
            z.setAttribute('aria-label', 'Ton texte, étape ' + (k + 1));
            z.value = typeof garde[k] === 'string' ? garde[k] : '';
            li.appendChild(z);
            return { champ: z, minimum: parseInt(li.getAttribute('data-mots'), 10) || 6 };
        });

        var barre = creer('div', 'ac-barre');
        var verifier = creer('button', 'ac-verifier', 'Vérifier mon texte');
        verifier.type = 'button';
        var bilan = creer('p', 'ac-retour');
        bilan.setAttribute('role', 'status');
        barre.appendChild(verifier);
        barre.appendChild(bilan);
        var entier = creer('div', 'ac-texte-entier');
        entier.hidden = true;
        liste.insertAdjacentElement('afterend', barre);
        barre.insertAdjacentElement('afterend', entier);
        var essai = details ? verrouiller(exercice, details, 0) : function (complet) {
            if (complet) { signaler(exercice, true); }
        };

        function compter(texte) { return texte.trim().split(/\s+/).filter(Boolean).length; }

        function verifierTout() {
            var vides = 0, courtes = [];
            zones.forEach(function (z, k) {
                z.champ.classList.remove('juste', 'presque');
                var n = compter(z.champ.value);
                if (!n) { vides++; return; }
                if (n < z.minimum) { courtes.push(k + 1); z.champ.classList.add('presque'); return; }
                z.champ.classList.add('juste');
            });
            var fini = !vides && !courtes.length;
            essai(fini, fini);
            bilan.className = 'ac-retour ' + (fini ? 'juste' : 'faux');
            entier.hidden = !fini;
            if (!fini) {
                bilan.textContent = (vides ? 'Remplis les cases vides. ' : '') +
                    (courtes.length ? 'Orange : écris une phrase plus longue (étape ' + courtes.join(', ') + '). ' : '') +
                    'Puis vérifie encore.';
                return;
            }
            bilan.textContent = '✓ Ton texte est écrit, bravo !';
            entier.textContent = '';
            entier.appendChild(creer('p', 'ac-texte-titre', '📓 Ton texte en entier. Relis-le, puis recopie-le dans ton cahier.'));
            zones.forEach(function (z) { entier.appendChild(creer('p', '', z.champ.value.trim())); });
        }
        verifier.addEventListener('click', verifierTout);
        zones.forEach(function (z) {
            z.champ.addEventListener('input', function () {
                z.champ.classList.remove('juste', 'presque');
                try { window.localStorage.setItem(cle, JSON.stringify(zones.map(function (a) { return a.champ.value; }))); } catch (err) { /* pas de mémoire : tant pis */ }
            });
        });
    }

    /* ============================================================
       Démarrage
       ============================================================ */

    function demarrer() {
        var exercices = document.querySelectorAll('.exercice');
        for (var i = 0; i < exercices.length; i++) {
            try { activerExercice(exercices[i]); } catch (err) { /* cet exercice reste comme avant */ }
            try { activerRedaction(exercices[i], i + 1); } catch (err) { /* cet exercice reste comme avant */ }
            try { activerPhrases(exercices[i]); } catch (err) { /* cet exercice reste comme avant */ }
        }

        var exemples = document.querySelectorAll('.exemple-exo');
        if (!exemples.length) { return; }
        var slug = window.location.pathname.split('/').pop().replace(/\.html$/, '');
        function lancer(parQuestion) {
            for (var k = 0; k < exemples.length; k++) {
                try { activerExemple(exemples[k], parQuestion); } catch (err) { /* cet exemple reste lisible */ }
            }
        }
        fetch('../data/section-questions.json')
            .then(function (r) { return r.json(); })
            .then(function (donnees) {
                var index = {};
                var groupes = donnees[slug] || {};
                Object.keys(groupes).forEach(function (cle) {
                    groupes[cle].forEach(function (q) {
                        var p = document.createElement('p');
                        p.innerHTML = q.question;
                        if (q.options) { index[p.textContent.trim()] = q; }
                    });
                });
                lancer(index);
            })
            .catch(function () { lancer({}); });   // hors-ligne sans cache : seulement les réponses courtes
    }

    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); } else { demarrer(); }
})();
