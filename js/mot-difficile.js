/**
 * mot-difficile.js — « C'est quoi ce mot ? » : chercher un mot difficile 🔎
 *
 * Demandé le 13/12 : chercher chaque mot un peu compliqué, comme sur Google,
 * dans une fenêtre qui remplace le chat, avec une image, et une définition qui
 * tient compte de la leçon.
 *
 * Chargé par chat-assistant.js (aucune page HTML à modifier).
 *
 * Comment Karniella l'ouvre :
 *   - elle sélectionne un mot de la leçon (appui long sur tablette, double-clic
 *     sur ordinateur) : un bouton « 🔎 C'est quoi ? » apparaît sous le mot ;
 *   - ou le bouton « 🔎 Un mot difficile » du chat, puis elle tape le mot.
 *
 * Ce que la fenêtre montre, du plus sûr au plus général :
 *   1. 📘 Dans ta leçon : la notion de la page qui contient le mot
 *      (data/chat/<slug>.json, hors-ligne) ;
 *   2. 🐴 Aya t'explique : le sens du mot dans CETTE leçon, par /api/chat
 *      (mode « mot »). Seulement si la clé API est posée sur le serveur ;
 *      sinon la partie reste cachée, sans message d'erreur ;
 *   3. 🖼️ et 🌍 : une image et deux phrases de Wikipédia (gratuit, sans clé),
 *      cherchées avec un mot de la matière pour garder le bon sens ;
 *   4. deux liens Google (recherche et images), en SafeSearch.
 *
 * Jamais pendant le quiz, ni dans un exercice, un exemple à compléter, une
 * activité ou « Sans regarder ! » : la définition donnerait la réponse.
 * Dans les leçons sur le corps (puberté, reproduction…), pas d'image ni de
 * lien externe : seulement la leçon et Aya.
 *
 * Pour essayer depuis la console : KarniellaMot.ouvrir('dérivation').
 */
(function () {
    'use strict';

    if (window.KarniellaMot) { return; }

    var RACINE = (function () {
        var script = document.currentScript;
        if (script && script.src) {
            return script.src.replace(/js\/mot-difficile\.js(\?.*)?$/, '');
        }
        return '';
    })();

    // Là où une définition donnerait la réponse : on ne propose pas le bouton.
    var EXCLUS = '.exercice, .exemple-exo, .rappel, .schema-interactif, [id^="quiz"], ' +
        '.quiz-container, .question-feedback, .trou, .ac-champ, ' +
        'button, input, textarea, select, label, a, #kc-fenetre, #md-fenetre, .rech-voile';

    // Leçons sur le corps : pas d'image ni de lien vers Internet.
    var SANS_EXTERNE = /puberte|abstinence|reproduction-mammiferes|sexu/i;

    // Un mot de la matière, ajouté à la recherche Wikipédia pour garder le bon
    // sens (« noyau » en SVT n'est pas « noyau » en physique).
    var INDICE_MATIERE = {
        'physique-chimie': 'physique',
        'svt': 'biologie',
        'mathematiques': 'mathématiques',
        'francais': 'grammaire',
        'tice': 'informatique'
    };

    var elFenetre, elSaisie, elCorps, elBoutonFlottant, elSous;
    var chatEtaitOuvert = false;
    var dernierFocus = null;
    var demandeEnCours = 0;
    var iaDisponible = true;

    /* ============================================================
       Texte
       ============================================================ */

    function normaliser(texte) {
        return String(texte || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    /** Forme simple d'un mot pour comparer : sans s ou x final. */
    function racine(mot) {
        return mot.length > 3 ? mot.replace(/[sx]$/, '') : mot;
    }

    function creer(balise, classe, texte) {
        var el = document.createElement(balise);
        if (classe) { el.className = classe; }
        if (texte !== undefined) { el.textContent = texte; }
        return el;
    }

    /* ============================================================
       La page
       ============================================================ */

    function contexte() {
        var chat = window.KarniellaChat && window.KarniellaChat.contexte;
        return chat || {};
    }

    function slug() {
        var c = contexte();
        if (c.slug) { return c.slug; }
        var fichier = window.location.pathname.split('/').pop() || 'index.html';
        return fichier.replace(/\.html$/, '') || 'index';
    }

    function detail() {
        return contexte().detail || null;
    }

    function externeAutorise() {
        return !SANS_EXTERNE.test(slug());
    }

    function quizEnCours() {
        return document.body.classList.contains('quiz-en-cours');
    }

    /**
     * La notion de la leçon qui contient le mot : titre + la phrase qui le
     * contient. Le titre qui contient le mot passe avant le texte.
     */
    function trouverDansLecon(mot) {
        var d = detail();
        if (!d || !d.notions) { return null; }
        var cles = normaliser(mot).split(' ').filter(Boolean).map(racine);
        if (!cles.length) { return null; }

        function contient(texte) {
            var mots = normaliser(texte).split(' ').map(racine);
            var chaine = ' ' + mots.join(' ') + ' ';
            return chaine.indexOf(' ' + cles.join(' ') + ' ') !== -1;
        }

        // Les exemples, exercices et activités contiennent des réponses :
        // on ne les cite pas.
        var A_EVITER = /^(exemple|exercice|quiz)\b|🕹|remets|range |relie /i;
        var meilleure = null;
        d.notions.forEach(function (n) {
            if (A_EVITER.test(String(n.titre || '').trim())) { return; }
            var score = 0;
            if (contient(n.titre)) { score += 2; }
            if (contient(n.texte)) { score += 2; }
            if (!score) { return; }
            // Un titre court (« En dérivation ») est souvent la définition.
            if (contient(n.titre) && String(n.titre || '').split(/\s+/).length <= 3) { score += 3; }
            if (!meilleure || score > meilleure.score) {
                meilleure = { notion: n, score: score };
            }
        });
        if (!meilleure) { return null; }

        var n = meilleure.notion;
        var phrases = (String(n.texte || '').match(/[^.!?]+[.!?]*/g) || []).map(function (x) { return x.trim(); });
        var phrase = null;
        for (var i = 0; i < phrases.length; i++) {
            if (contient(phrases[i])) {
                // La phrase avec le mot, et la suivante : souvent l'explication.
                phrase = phrases[i] + (phrases[i + 1] ? ' ' + phrases[i + 1] : '');
                break;
            }
        }
        return {
            titre: n.titre,
            texte: phrase || phrases.slice(0, 2).join(' '),
            onglet: n.onglet
        };
    }

    /** La phrase de la page autour de la sélection (pour donner le contexte à Aya). */
    function phraseAutour(selection) {
        if (!selection || !selection.rangeCount) { return ''; }
        var noeud = selection.anchorNode;
        var bloc = noeud && (noeud.nodeType === 1 ? noeud : noeud.parentElement);
        bloc = bloc && bloc.closest('p, li, td, figcaption, dd, h3, h4, div');
        var texte = bloc ? bloc.textContent.replace(/\s+/g, ' ').trim() : '';
        return texte.slice(0, 300);
    }

    /* ============================================================
       Sources
       ============================================================ */

    function demanderAya(mot, phrase, quandFini) {
        if (!iaDisponible || typeof window.fetch !== 'function' || navigator.onLine === false) {
            quandFini(null);
            return;
        }
        var question = 'Que veut dire « ' + mot + ' » dans ma leçon ?';
        if (phrase) { question += ' La phrase : « ' + phrase + ' »'; }
        window.fetch(RACINE + 'api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug: slug(), question: question.slice(0, 500), mode: 'mot', historique: [] })
        })
            .then(function (r) {
                if (r.status === 503 || r.status === 404) { iaDisponible = false; }
                if (!r.ok) { throw new Error('http ' + r.status); }
                return r.json();
            })
            .then(function (data) { quandFini(data && data.reponse ? data.reponse : null); })
            .catch(function () { quandFini(null); });
    }

    function urlWikipedia(recherche) {
        return 'https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*' +
            '&generator=search&gsrnamespace=0&gsrlimit=5&gsrsearch=' + encodeURIComponent(recherche) +
            '&prop=extracts%7Cpageimages%7Cpageprops&exintro=1&explaintext=1&exsentences=2' +
            '&piprop=thumbnail&pithumbsize=480&ppprop=disambiguation&redirects=1';
    }

    /** Choisit la page : pas d'homonymie, le titre proche du mot d'abord. */
    function choisirPage(data, mot) {
        var pages = data && data.query && data.query.pages;
        if (!pages) { return null; }
        var liste = Object.keys(pages).map(function (k) { return pages[k]; })
            .filter(function (p) { return !(p.pageprops && 'disambiguation' in p.pageprops) && p.extract; })
            .sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
        if (!liste.length) { return null; }
        var cle = racine(normaliser(mot));
        for (var i = 0; i < liste.length; i++) {
            if (racine(normaliser(liste[i].title)).indexOf(cle) === 0) { return liste[i]; }
        }
        return liste[0];
    }

    function chercherWikipedia(mot, quandFini) {
        if (typeof window.fetch !== 'function' || navigator.onLine === false) { quandFini(null); return; }
        var d = detail();
        var indice = d && INDICE_MATIERE[d.matiere];

        function essai(recherche, suite) {
            window.fetch(urlWikipedia(recherche))
                .then(function (r) { return r.ok ? r.json() : null; })
                .catch(function () { return null; })
                .then(function (data) {
                    var page = choisirPage(data, mot);
                    if (page) { quandFini(page); } else { suite(); }
                });
        }

        if (indice) {
            essai(mot + ' ' + indice, function () { essai(mot, function () { quandFini(null); }); });
        } else {
            essai(mot, function () { quandFini(null); });
        }
    }

    function lienGoogle(mot, images) {
        var d = detail();
        var q = images ? mot : 'définition ' + mot;
        var indice = d && INDICE_MATIERE[d.matiere];
        if (indice && !images) { q += ' ' + indice; }
        return 'https://www.google.com/search?safe=active&hl=fr&q=' + encodeURIComponent(q) +
            (images ? '&tbm=isch' : '');
    }

    /* ============================================================
       Affichage
       ============================================================ */

    function bloc(titre, classe) {
        var b = creer('section', 'md-bloc ' + (classe || ''));
        b.appendChild(creer('h3', 'md-bloc-titre', titre));
        return b;
    }

    /** Texte simple du modèle : **gras** et lignes, rien d'autre. */
    function rendreTexte(conteneur, texte) {
        String(texte).split('\n').forEach(function (ligne) {
            if (!ligne.trim()) { return; }
            var p = creer('p');
            ligne.replace(/^[-•]\s*/, '• ').split('**').forEach(function (morceau, j) {
                if (!morceau) { return; }
                p.appendChild(j % 2 ? creer('strong', '', morceau) : document.createTextNode(morceau));
            });
            conteneur.appendChild(p);
        });
    }

    function chercher(mot, phrase) {
        mot = String(mot || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        elCorps.textContent = '';
        if (!mot) {
            elCorps.appendChild(creer('p', 'md-astuce', 'Écris un mot, ou appuie longtemps sur un mot de ta leçon.'));
            return;
        }
        var numero = ++demandeEnCours;
        var externe = externeAutorise();

        elCorps.appendChild(creer('p', 'md-mot', mot));

        // 1. La leçon (tout de suite, hors-ligne).
        var lecon = trouverDansLecon(mot);
        var bLecon = bloc('📘 Dans ta leçon', 'md-lecon');
        if (lecon) {
            bLecon.appendChild(creer('p', 'md-notion', lecon.titre));
            bLecon.appendChild(creer('p', '', lecon.texte));
        } else if (phrase) {
            bLecon.appendChild(creer('p', 'md-phrase', '« ' + phrase + ' »'));
        } else {
            bLecon.appendChild(creer('p', 'md-vide', 'Ce mot n\'est pas dans cette leçon.'));
        }
        elCorps.appendChild(bLecon);

        // 2. Aya, avec le contexte de la leçon (si le serveur a une clé).
        var bAya = bloc('🐴 Aya t\'explique', 'md-aya');
        var attente = creer('p', 'md-attente', 'Aya réfléchit…');
        bAya.appendChild(attente);
        bAya.hidden = !iaDisponible;
        elCorps.appendChild(bAya);
        demanderAya(mot, phrase || (lecon && lecon.texte), function (reponse) {
            if (numero !== demandeEnCours) { return; }
            if (!reponse) { bAya.hidden = true; return; }
            attente.remove();
            rendreTexte(bAya, reponse);
            bAya.hidden = false;
        });

        if (!externe) { return; }

        // 3. Image et sens général (Wikipédia).
        var bImage = bloc('🖼️ En image', 'md-image');
        var bWiki = bloc('🌍 Sens général', 'md-wiki');
        var attenteWiki = creer('p', 'md-attente', 'Je cherche une image…');
        bImage.appendChild(attenteWiki);
        elCorps.appendChild(bImage);
        elCorps.appendChild(bWiki);
        bWiki.hidden = true;

        // 4. Google.
        var liens = creer('div', 'md-liens');
        [['🔎 Chercher sur Google', false], ['🖼️ Images sur Google', true]].forEach(function (l) {
            var a = creer('a', 'md-lien', l[0]);
            a.href = lienGoogle(mot, l[1]);
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            liens.appendChild(a);
        });
        elCorps.appendChild(liens);

        chercherWikipedia(mot, function (page) {
            if (numero !== demandeEnCours) { return; }
            attenteWiki.remove();
            if (page && page.thumbnail && page.thumbnail.source) {
                var fig = creer('figure', 'md-figure');
                var img = creer('img');
                img.src = page.thumbnail.source;
                img.alt = page.title;
                img.loading = 'lazy';
                img.addEventListener('error', function () { bImage.hidden = true; });
                fig.appendChild(img);
                fig.appendChild(creer('figcaption', '', page.title + ' (image : Wikipédia)'));
                bImage.appendChild(fig);
            } else {
                bImage.appendChild(creer('p', 'md-vide', 'Pas d\'image trouvée. Essaie « Images sur Google ».'));
            }
            if (page && page.extract) {
                bWiki.appendChild(creer('p', 'md-notion', page.title));
                bWiki.appendChild(creer('p', '', page.extract));
                var lire = creer('a', 'md-lien-wiki', 'Lire la suite sur Wikipédia');
                lire.href = 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_'));
                lire.target = '_blank';
                lire.rel = 'noopener noreferrer';
                bWiki.appendChild(lire);
                bWiki.hidden = false;
            }
        });
    }

    /* ============================================================
       Fenêtre (elle prend la place du chat)
       ============================================================ */

    var CSS = [
        '#md-fenetre{position:fixed;right:20px;bottom:20px;z-index:100000;width:370px;max-width:calc(100vw - 32px);',
        'height:min(640px,calc(100vh - 40px));display:none;flex-direction:column;overflow:hidden;',
        'background:var(--fond,#FFF9FB);border:1px solid var(--bord,rgba(72,40,55,.14));border-radius:22px;',
        'box-shadow:0 24px 70px rgba(73,30,50,.24);',
        "font-family:'Aptos','Avenir Next','Nunito Sans','Segoe UI',sans-serif;font-size:15px;color:var(--encre,#49353F)}",
        '#md-fenetre.md-ouvert{display:flex}',
        '#md-entete{background:linear-gradient(125deg,var(--entete-fonce,#35212D) 0%,#9D2F5C 100%);color:#fff;',
        'padding:15px 16px;display:flex;align-items:center;gap:10px;flex:0 0 auto}',
        '#md-entete .md-titre{font-weight:800;font-size:15px}',
        '#md-entete .md-sous{font-size:11px;opacity:.92}',
        '#md-fermer{margin-left:auto;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.24);color:#fff;',
        'width:36px;height:36px;border-radius:10px;cursor:pointer;font-size:15px;font-family:inherit;padding:0}',
        '#md-fermer:focus-visible,#md-form button:focus-visible,.md-lien:focus-visible{outline:3px solid var(--focus,#8A2BE2);outline-offset:2px}',
        '#md-form{display:flex;gap:8px;padding:10px 12px;border-bottom:1px solid var(--bord,rgba(72,40,55,.1));flex:0 0 auto}',
        '#md-saisie{flex:1;min-width:0;border:1px solid var(--bord,rgba(72,40,55,.25));border-radius:12px;padding:10px 12px;',
        'font:inherit;color:inherit;background:var(--surface,#fff)}',
        '#md-form button{border:0;border-radius:12px;padding:0 14px;background:var(--rose,#9D2F5C);color:#fff;font:inherit;font-weight:700;cursor:pointer}',
        '#md-corps{flex:1 1 auto;overflow-y:auto;padding:12px 14px 16px;display:flex;flex-direction:column;gap:10px}',
        '.md-mot{font-size:22px;font-weight:800;margin:2px 0 0;color:var(--rose,#9D2F5C)}',
        '.md-bloc{background:var(--surface,#fff);border:1px solid var(--bord,rgba(72,40,55,.12));',
        'border-left:4px solid var(--rose-clair,#C83F76);border-radius:14px;padding:10px 12px;line-height:1.5}',
        '.md-bloc p{margin:4px 0}',
        '.md-bloc-titre{font-size:13px;margin:0 0 4px;color:var(--rose,#9D2F5C)}',
        '.md-notion{font-weight:700}',
        '.md-vide,.md-attente,.md-astuce{color:var(--encre-douce,#7a6470);font-style:italic}',
        '.md-figure{margin:4px 0 0;text-align:center}',
        '.md-figure img{max-width:100%;max-height:220px;border-radius:10px;object-fit:contain;background:#fff}',
        '.md-figure figcaption{font-size:12px;color:var(--encre-douce,#7a6470);margin-top:4px}',
        '.md-liens{display:flex;flex-wrap:wrap;gap:8px}',
        '.md-lien{flex:1 1 140px;text-align:center;text-decoration:none;font-weight:700;padding:10px;border-radius:12px;',
        'border:1px solid var(--bord,rgba(157,47,92,.25));color:var(--rose,#9D2F5C);background:var(--surface,#fff)}',
        '.md-lien-wiki{color:var(--rose,#9D2F5C);font-weight:700;font-size:13px}',
        '#md-bouton{position:fixed;z-index:100001;display:none;border:0;border-radius:999px;padding:9px 14px;',
        'background:var(--rose,#9D2F5C);color:#fff;font-family:inherit;font-size:14px;font-weight:700;line-height:1;cursor:pointer;',
        'box-shadow:0 8px 20px rgba(73,30,50,.28)}',
        '#md-bouton.md-visible{display:block}',
        'html.md-ouverte #kc-bulle{visibility:hidden}',
        '@media (max-width:768px){#md-fenetre{right:0;bottom:0;left:0;top:0;width:100%;max-width:100%;height:100%;',
        'border-radius:0;border-width:0}}'
    ].join('\n');

    function construire() {
        if (elFenetre) { return; }
        var style = creer('style');
        style.id = 'md-styles';
        style.textContent = CSS;
        document.head.appendChild(style);

        elFenetre = creer('div');
        elFenetre.id = 'md-fenetre';
        elFenetre.setAttribute('role', 'dialog');
        elFenetre.setAttribute('aria-modal', 'true');
        elFenetre.setAttribute('aria-label', 'Chercher un mot difficile');

        var entete = creer('div');
        entete.id = 'md-entete';
        var titres = creer('div');
        titres.appendChild(creer('div', 'md-titre', '🔎 Un mot difficile'));
        elSous = creer('div', 'md-sous', '');
        titres.appendChild(elSous);
        var fermerBtn = creer('button', '', '✕');
        fermerBtn.id = 'md-fermer';
        fermerBtn.type = 'button';
        fermerBtn.setAttribute('aria-label', 'Fermer et revenir');
        fermerBtn.addEventListener('click', fermer);
        entete.appendChild(titres);
        entete.appendChild(fermerBtn);

        var form = creer('form');
        form.id = 'md-form';
        elSaisie = creer('input');
        elSaisie.id = 'md-saisie';
        elSaisie.type = 'search';
        elSaisie.autocomplete = 'off';
        elSaisie.placeholder = 'Écris un mot…';
        elSaisie.setAttribute('aria-label', 'Le mot à chercher');
        var go = creer('button', '', 'Chercher');
        go.type = 'submit';
        form.appendChild(elSaisie);
        form.appendChild(go);
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            chercher(elSaisie.value, '');
        });

        elCorps = creer('div');
        elCorps.id = 'md-corps';
        elCorps.setAttribute('aria-live', 'polite');

        elFenetre.appendChild(entete);
        elFenetre.appendChild(form);
        elFenetre.appendChild(elCorps);
        document.body.appendChild(elFenetre);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && elFenetre.classList.contains('md-ouvert')) { fermer(); }
        });
    }

    function ouvrir(mot, phrase) {
        if (quizEnCours()) {
            document.dispatchEvent(new CustomEvent('karniella:lecon-fermee'));
            return;
        }
        construire();
        cacherBouton();
        if (!elFenetre.classList.contains('md-ouvert')) {
            dernierFocus = document.activeElement;
            // La fenêtre prend la place du chat : on le range, et on le
            // rouvrira en fermant.
            var chat = document.getElementById('kc-fenetre');
            chatEtaitOuvert = !!(chat && chat.classList.contains('kc-ouvert'));
            if (chatEtaitOuvert && window.KarniellaChat) { window.KarniellaChat.fermer(); }
        }
        var d = detail();
        elSous.textContent = d && d.titre ? d.titre : '';
        elFenetre.classList.add('md-ouvert');
        document.documentElement.classList.add('md-ouverte');
        elSaisie.value = mot || '';
        chercher(mot || '', phrase || '');
        if (!mot) { elSaisie.focus(); } else { document.getElementById('md-fermer').focus(); }
    }

    function fermer() {
        if (!elFenetre || !elFenetre.classList.contains('md-ouvert')) { return; }
        demandeEnCours++;
        elFenetre.classList.remove('md-ouvert');
        document.documentElement.classList.remove('md-ouverte');
        if (chatEtaitOuvert && window.KarniellaChat && !quizEnCours()) {
            window.KarniellaChat.ouvrir();
        } else if (dernierFocus && typeof dernierFocus.focus === 'function') {
            dernierFocus.focus();
        }
        chatEtaitOuvert = false;
    }

    /* ============================================================
       Bouton « C'est quoi ? » sous un mot sélectionné
       ============================================================ */

    var selectionRetenue = null;
    var minuteur = null;
    // Sur tablette, toucher le bouton efface la sélection : on garde le mot
    // tant que le doigt est sur le bouton.
    var appuiBouton = false;

    function cacherBouton() {
        if (elBoutonFlottant) { elBoutonFlottant.classList.remove('md-visible'); }
        selectionRetenue = null;
    }

    function selectionValide(sel) {
        if (!sel || sel.isCollapsed || !sel.rangeCount || quizEnCours()) { return null; }
        var texte = String(sel.toString()).replace(/\s+/g, ' ').trim()
            .replace(/^[«"'(\s]+|[»"').,;:!?\s]+$/g, '');
        if (texte.length < 3 || texte.length > 40) { return null; }
        if (texte.split(' ').length > 3 || !/[a-zA-ZÀ-ÿ]/.test(texte)) { return null; }

        var noeud = sel.anchorNode;
        var el = noeud && (noeud.nodeType === 1 ? noeud : noeud.parentElement);
        if (!el || !el.closest('main, .content, .tab-content')) { return null; }
        if (el.closest(EXCLUS)) { return null; }
        var fin = sel.focusNode && (sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement);
        if (fin && fin.closest(EXCLUS)) { return null; }
        return texte;
    }

    function surSelection() {
        window.clearTimeout(minuteur);
        minuteur = window.setTimeout(function () {
            if (elFenetre && elFenetre.classList.contains('md-ouvert')) { return; }
            if (appuiBouton) { return; }
            var sel = window.getSelection();
            var mot = selectionValide(sel);
            if (!mot) { cacherBouton(); return; }
            var rect = sel.getRangeAt(0).getBoundingClientRect();
            if (!rect || (!rect.width && !rect.height)) { cacherBouton(); return; }
            selectionRetenue = { mot: mot, phrase: phraseAutour(sel) };
            elBoutonFlottant.classList.add('md-visible');
            var largeur = elBoutonFlottant.offsetWidth || 140;
            var gauche = Math.min(Math.max(8, rect.left + rect.width / 2 - largeur / 2),
                window.innerWidth - largeur - 8);
            // Sous le mot : au-dessus, le menu du téléphone le cacherait.
            var haut = rect.bottom + 10;
            if (haut > window.innerHeight - 50) { haut = Math.max(8, rect.top - 50); }
            elBoutonFlottant.style.left = gauche + 'px';
            elBoutonFlottant.style.top = haut + 'px';
        }, 300);
    }

    function brancherSelection() {
        elBoutonFlottant = creer('button', '', '🔎 C\'est quoi ?');
        elBoutonFlottant.id = 'md-bouton';
        elBoutonFlottant.type = 'button';
        // Sur mousedown, la sélection disparaîtrait avant le clic.
        elBoutonFlottant.addEventListener('mousedown', function (e) { e.preventDefault(); });
        elBoutonFlottant.addEventListener('pointerdown', function () {
            appuiBouton = true;
            window.setTimeout(function () { appuiBouton = false; }, 1500);
        });
        elBoutonFlottant.addEventListener('click', function () {
            appuiBouton = false;
            if (!selectionRetenue) { return; }
            var s = selectionRetenue;
            var sel = window.getSelection();
            if (sel) { sel.removeAllRanges(); }
            ouvrir(s.mot, s.phrase);
        });
        document.body.appendChild(elBoutonFlottant);
        document.addEventListener('selectionchange', surSelection);
        window.addEventListener('scroll', cacherBouton, { passive: true });
    }

    function initialiser() {
        construire();
        brancherSelection();
        document.addEventListener('karniella:quiz-verrou', function (e) {
            if (e.detail && e.detail.ferme) { cacherBouton(); fermer(); }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initialiser);
    } else {
        initialiser();
    }

    window.KarniellaMot = {
        ouvrir: ouvrir,
        fermer: fermer,
        trouverDansLecon: trouverDansLecon
    };
})();
