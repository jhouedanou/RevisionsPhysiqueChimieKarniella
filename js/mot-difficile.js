/**
 * mot-difficile.js — « C'est quoi ce mot ? » 🔎
 *
 * Demandé le 13/12, puis simplifié le même jour (« pas de clé IA, un truc
 * simple et basique ») :
 *   - un bandeau en haut de chaque leçon : elle tape un mot, « Chercher » ;
 *   - elle sélectionne un mot de la leçon : un bouton « 🔎 C'est quoi ? »
 *     apparaît sous le mot (appui long sur tablette, double-clic sur PC) ;
 *   - clic droit sur un mot : Gemini s'ouvre avec la question déjà écrite,
 *     qui nomme la leçon (la question est aussi copiée, au cas où).
 *
 * La fenêtre prend la place du chat. Elle montre la notion de la leçon qui
 * contient le mot (hors-ligne), une image de Wikipédia (gratuit, sans clé),
 * le sens du Wiktionnaire (celui de la matière d'abord), l'extrait et
 * l'image de Wikipédia, et trois boutons : Google, Images Google, Gemini.
 *
 * Jamais pendant le quiz, ni dans un exercice, un exemple à compléter, une
 * activité ou « Sans regarder ! » : ça donnerait la réponse.
 * Leçons sur le corps (puberté, reproduction…) : pas d'image ni de lien.
 *
 * Console : KarniellaMot.ouvrir('dérivation'), KarniellaMot.gemini('nœud').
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

    /** Domaines du Wiktionnaire qui vont avec la matière : ils choisissent
        le bon sens du mot (« nœud » en électricité, pas en couture). */
    var DOMAINES_MATIERE = {
        'physique-chimie': /physique|chimie|électricité|électronique|optique|mécanique|métrologie/i,
        'svt': /biologie|botanique|zoologie|anatomie|physiologie|médecine|écologie|géologie|mycologie|microbiologie|agriculture/i,
        'mathematiques': /mathématiques|géométrie|arithmétique|algèbre|analyse/i,
        'francais': /grammaire|linguistique|littérature|rhétorique|conjugaison|poésie/i,
        'anglais': /grammaire|linguistique/i,
        'histoire-geo': /histoire|géographie|politique|géologie|climatologie/i,
        'edhc': /droit|politique|sociologie/i,
        'tice': /informatique|électronique/i
    };

    var elFenetre, elSaisie, elCorps, elBoutonFlottant, elSous;
    var chatEtaitOuvert = false;
    var dernierFocus = null;
    var demandeEnCours = 0;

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

    /** La phrase de la page autour de la sélection (pour donner le contexte à Gemini). */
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

    /* ---------- Wiktionnaire : la définition du mot ---------- */

    function urlWiktionnaire(titre) {
        return 'https://fr.wiktionary.org/w/api.php?action=parse&format=json&formatversion=2&origin=*' +
            '&prop=wikitext&redirects=1&page=' + encodeURIComponent(titre);
    }

    /** Du wikitexte au texte simple : liens, gras, modèles. */
    function nettoyerWiki(t) {
        var domaines = [];
        t = t.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<[^>]+>/g, '');
        // Modèles : {{lien|mot|fr}} et {{w|mot}} gardent le mot ;
        // {{électricité|fr}} devient un domaine ; les autres disparaissent.
        for (var i = 0; i < 4; i++) {
            t = t.replace(/\{\{([^{}]*)\}\}/g, function (m, corps) {
                var p = corps.split('|');
                var nom = p[0].trim();
                if (/^(lien|l|w|ws|nom w pc)$/i.test(nom)) { return (p[2] && nom === 'w' ? p[2] : p[1] || '').trim(); }
                if (/^(term|terme|cf)$/i.test(nom)) { return p[1] ? '(' + p[1].trim() + ')' : ''; }
                if (p.length <= 3 && /^[a-zà-ÿ\s’'-]{3,30}$/i.test(nom)) { domaines.push(nom); }
                return '';
            });
        }
        t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
            .replace(/'''?/g, '')
            .replace(/\s+([,.;:])/g, '$1')
            .replace(/\s+/g, ' ')
            .replace(/^[\s,.;:]+/, '')
            .trim();
        return { texte: t, domaines: domaines };
    }

    /** Les sens du mot en français (lignes « # » de la section française). */
    function lireDefinitions(wikitexte) {
        var debut = wikitexte.search(/==\s*\{\{langue\|fr\}\}\s*==/);
        if (debut < 0) { return null; }
        var section = wikitexte.slice(debut + 5);
        var fin = section.search(/\n==\s*\{\{langue\|/);
        if (fin >= 0) { section = section.slice(0, fin); }
        var sens = [];
        var renvoi = null;
        section.split('\n').forEach(function (ligne) {
            if (!/^#(?![*:#])/.test(ligne)) { return; }
            var brut = ligne.replace(/^#\s*/, '');
            // « Pluriel de lampe », « Troisième personne du singulier de… » : renvoi.
            var r = brut.match(/^(?:'')?[^\[]{0,80}?\bde(?:'')?\s*(?:'')?\s*\[\[([^\]|#]+)/i);
            var propre = nettoyerWiki(brut);
            if (!propre.texte || propre.texte.length < 3) { return; }
            if (r && /^(pluriel|féminin|masculin|.*personne|participe|forme)/i.test(propre.texte)) {
                if (!renvoi) { renvoi = r[1].trim(); }
                return;
            }
            sens.push(propre);
        });
        return { sens: sens, renvoi: renvoi };
    }

    /** Le sens qui va avec la matière d'abord, puis l'ordre du dictionnaire. */
    function choisirSens(sens, matiere) {
        var dom = DOMAINES_MATIERE[matiere];
        var tries = sens.slice();
        if (dom) {
            tries.sort(function (a, b) {
                var va = a.domaines.some(function (d) { return dom.test(d); }) ? 0 : 1;
                var vb = b.domaines.some(function (d) { return dom.test(d); }) ? 0 : 1;
                return va - vb;
            });
        }
        return tries.slice(0, 2).map(function (s) {
            return s.texte.length > 220 ? s.texte.slice(0, 217).replace(/\s+\S*$/, '') + '…' : s.texte;
        });
    }

    function chercherWiktionnaire(mot, quandFini) {
        if (typeof window.fetch !== 'function' || navigator.onLine === false) { quandFini(null); return; }
        var d = detail();
        var matiere = d && d.matiere;
        var essais = [mot];
        if (mot.toLowerCase() !== mot) { essais.push(mot.toLowerCase()); }
        var renvoiSuivi = false;

        function lire(titre) {
            return window.fetch(urlWiktionnaire(titre))
                .then(function (r) { return r.ok ? r.json() : null; })
                .catch(function () { return null; })
                .then(function (data) {
                    var w = data && data.parse && data.parse.wikitext;
                    return w ? { titre: data.parse.title || titre, defs: lireDefinitions(w) } : null;
                });
        }

        function suivant() {
            if (!essais.length) { quandFini(null); return; }
            lire(essais.shift()).then(function (res) {
                if (!res || !res.defs) { suivant(); return; }
                if (!res.defs.sens.length && res.defs.renvoi && !renvoiSuivi) {
                    renvoiSuivi = true;
                    essais = [res.defs.renvoi];
                    suivant();
                    return;
                }
                if (!res.defs.sens.length) { suivant(); return; }
                quandFini({ titre: res.titre, sens: choisirSens(res.defs.sens, matiere) });
            });
        }
        suivant();
    }

    function lienGoogle(mot, images) {
        var d = detail();
        var q = images ? mot : 'définition ' + mot;
        var indice = d && INDICE_MATIERE[d.matiere];
        if (indice && !images) { q += ' ' + indice; }
        return 'https://www.google.com/search?safe=active&hl=fr&q=' + encodeURIComponent(q) +
            (images ? '&tbm=isch' : '');
    }

    /** La question pour Gemini : le mot, la leçon, la phrase. */
    function questionGemini(mot, phrase) {
        var d = detail();
        var q = 'Explique à une élève de 5e, en 3 phrases simples, le mot « ' + mot + ' »';
        if (d && d.titre) { q += ' dans la leçon « ' + d.titre + ' »'; }
        if (phrase) { q += '. La phrase : « ' + phrase.slice(0, 200) + ' »'; }
        return q + '. Donne un exemple.';
    }

    var elToast = null;
    function toast(texte) {
        if (!elToast) {
            elToast = creer('div');
            elToast.id = 'md-toast';
            elToast.setAttribute('role', 'status');
            document.body.appendChild(elToast);
        }
        elToast.textContent = texte;
        elToast.classList.add('md-visible');
        window.clearTimeout(elToast.minuteur);
        elToast.minuteur = window.setTimeout(function () { elToast.classList.remove('md-visible'); }, 4000);
    }

    /** Ouvre Gemini avec la question écrite, et la copie aussi. */
    function gemini(mot, phrase) {
        if (!externeAutorise() || quizEnCours()) { return; }
        var q = questionGemini(mot, phrase);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(q).catch(function () {});
        }
        window.open('https://gemini.google.com/app?q=' + encodeURIComponent(q), '_blank', 'noopener');
        toast('Question copiée. Colle-la si Gemini est vide.');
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

        if (!externe) { return; }

        // 2. Le sens du mot (Wiktionnaire), puis Wikipédia : texte et image.
        var bDef = bloc('📖 Le dictionnaire', 'md-def');
        var attenteDef = creer('p', 'md-attente', 'Je cherche le sens…');
        bDef.appendChild(attenteDef);
        elCorps.appendChild(bDef);

        var bWiki = bloc('🌍 Wikipédia', 'md-wiki');
        var attenteWiki = creer('p', 'md-attente', 'Je cherche sur Wikipédia…');
        bWiki.appendChild(attenteWiki);
        elCorps.appendChild(bWiki);

        // 3. Chercher ailleurs.
        var liens = creer('div', 'md-liens');
        [['🔎 Google', lienGoogle(mot, false)], ['🖼️ Images', lienGoogle(mot, true)]].forEach(function (l) {
            var a = creer('a', 'md-lien', l[0]);
            a.href = l[1];
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            liens.appendChild(a);
        });
        var g = creer('button', 'md-lien', '✨ Gemini');
        g.type = 'button';
        g.addEventListener('click', function () { gemini(mot, phrase); });
        liens.appendChild(g);
        elCorps.appendChild(liens);

        chercherWiktionnaire(mot, function (res) {
            if (numero !== demandeEnCours) { return; }
            attenteDef.remove();
            if (!res) {
                bDef.appendChild(creer('p', 'md-vide', 'Pas trouvé dans le dictionnaire.'));
                return;
            }
            if (normaliser(res.titre) !== normaliser(mot)) {
                bDef.appendChild(creer('p', 'md-notion', res.titre));
            }
            var ol = creer('ol', 'md-sens');
            res.sens.forEach(function (t) { ol.appendChild(creer('li', '', t)); });
            bDef.appendChild(ol);
            bDef.appendChild(creer('p', 'md-source', 'Source : Wiktionnaire'));
        });

        chercherWikipedia(mot, function (page) {
            if (numero !== demandeEnCours) { return; }
            attenteWiki.remove();
            if (!page) {
                bWiki.appendChild(creer('p', 'md-vide', 'Pas de page trouvée.'));
                return;
            }
            bWiki.appendChild(creer('p', 'md-notion', page.title));
            if (page.extract) { bWiki.appendChild(creer('p', '', page.extract)); }
            if (page.thumbnail && page.thumbnail.source) {
                var fig = creer('figure', 'md-figure');
                var img = creer('img');
                img.src = page.thumbnail.source;
                img.alt = page.title;
                img.loading = 'lazy';
                img.addEventListener('error', function () { fig.remove(); });
                fig.appendChild(img);
                bWiki.appendChild(fig);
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
        '.md-sens{margin:0;padding-left:20px}.md-sens li{margin:0 0 6px}',
        '.md-source{margin:6px 0 0;font-size:12px;color:var(--encre-douce,#7a6470)}',
        '.md-liens{display:flex;flex-wrap:wrap;gap:8px}',
        '.md-lien{flex:1 1 90px;text-align:center;text-decoration:none;font-weight:700;padding:10px;border-radius:12px;',
        'border:1px solid var(--bord,rgba(157,47,92,.25));color:var(--rose,#9D2F5C);background:var(--surface,#fff)}',
        '.md-lien-wiki{color:var(--rose,#9D2F5C);font-weight:700;font-size:13px}',
        '#md-bouton{position:fixed;z-index:100001;display:none;border:0;border-radius:999px;padding:9px 14px;',
        'background:var(--rose,#9D2F5C);color:#fff;font-family:inherit;font-size:14px;font-weight:700;line-height:1;cursor:pointer;',
        'box-shadow:0 8px 20px rgba(73,30,50,.28)}',
        '#md-bouton.md-visible{display:block}',
        'html.md-ouverte #kc-bulle{visibility:hidden}',
        '#md-bandeau{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px;',
        'padding:8px 12px;border-radius:14px;background:var(--rose-tres-pale,#F9EAF0);',
        'border:1px solid var(--bord,rgba(157,47,92,.2));box-sizing:border-box}',
        '#md-bandeau label{font-weight:700;color:var(--rose,#9D2F5C)}',
        '#md-bandeau input{flex:1 1 160px;min-width:0;border:1px solid var(--bord,rgba(72,40,55,.25));border-radius:10px;',
        'padding:8px 10px;font:inherit;background:var(--surface,#fff);color:inherit}',
        '#md-bandeau button{border:0;border-radius:10px;padding:8px 14px;background:var(--rose,#9D2F5C);color:#fff;',
        'font:inherit;font-weight:700;cursor:pointer}',
        '#md-bandeau button:focus-visible,#md-bandeau input:focus-visible{outline:3px solid var(--focus,#8A2BE2);outline-offset:2px}',
        '.md-bandeau-astuce{flex-basis:100%;font-size:12px;color:var(--encre-douce,#7a6470)}',
        'body.quiz-en-cours #md-bandeau{display:none}',
        'button.md-lien{font:inherit;font-weight:700;cursor:pointer}',
        '#md-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100002;display:none;',
        'background:var(--entete-fonce,#35212D);color:#fff;padding:10px 16px;border-radius:12px;font-size:14px;',
        'box-shadow:0 8px 20px rgba(0,0,0,.25);max-width:calc(100vw - 32px)}',
        '#md-toast.md-visible{display:block}',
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

        if (!zoneAutorisee(sel.anchorNode) || !zoneAutorisee(sel.focusNode)) { return null; }
        return texte;
    }

    /** Un nœud du cours, hors exercices, quiz et activités. */
    function zoneAutorisee(noeud) {
        var el = noeud && (noeud.nodeType === 1 ? noeud : noeud.parentElement);
        if (!el || !el.closest('main, .content, .tab-content')) { return false; }
        return !el.closest(EXCLUS + ', #md-bandeau');
    }

    /** Le mot sous le pointeur (clic droit sans sélection). */
    function motAuPoint(x, y) {
        var r = null;
        if (document.caretRangeFromPoint) {
            r = document.caretRangeFromPoint(x, y);
        } else if (document.caretPositionFromPoint) {
            var pos = document.caretPositionFromPoint(x, y);
            if (pos) { r = document.createRange(); r.setStart(pos.offsetNode, pos.offset); }
        }
        if (!r || !r.startContainer || r.startContainer.nodeType !== 3) { return null; }
        if (!zoneAutorisee(r.startContainer)) { return null; }
        var t = r.startContainer.textContent;
        var lettre = /[A-Za-zÀ-ÿœŒæÆ'’-]/;
        var a = r.startOffset, b = r.startOffset;
        while (a > 0 && lettre.test(t[a - 1])) { a--; }
        while (b < t.length && lettre.test(t[b])) { b++; }
        // « l'électron » -> « électron »
        var mot = t.slice(a, b).split(/['’]/).pop().replace(/^-+|-+$/g, '');
        return mot.length >= 3 ? mot : null;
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

    function brancherClicDroit() {
        document.addEventListener('contextmenu', function (e) {
            if (quizEnCours() || !externeAutorise()) { return; }
            var sel = window.getSelection();
            var mot = selectionValide(sel);
            var phrase = mot ? phraseAutour(sel) : '';
            if (!mot) {
                mot = motAuPoint(e.clientX, e.clientY);
                if (mot) {
                    var bloc = e.target.closest && e.target.closest('p, li, td, figcaption, dd, h3, h4');
                    phrase = bloc ? bloc.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
                }
            }
            if (!mot) { return; }   // ailleurs : le menu habituel
            e.preventDefault();
            cacherBouton();
            gemini(mot, phrase);
        });
    }

    /** Le bandeau en haut de la leçon : un champ, un bouton. */
    function poserBandeau() {
        if (!document.querySelector('.tab-content') || document.getElementById('md-bandeau')) { return; }
        var form = creer('form');
        form.id = 'md-bandeau';
        form.setAttribute('role', 'search');
        var label = creer('label', '', '🔎 Un mot difficile ?');
        label.setAttribute('for', 'md-bandeau-saisie');
        var champ = creer('input');
        champ.id = 'md-bandeau-saisie';
        champ.type = 'search';
        champ.autocomplete = 'off';
        champ.placeholder = 'Écris-le ici';
        var go = creer('button', '', 'Chercher');
        go.type = 'submit';
        var astuce = creer('span', 'md-bandeau-astuce', 'Ou touche longtemps un mot de la leçon.');
        form.appendChild(label);
        form.appendChild(champ);
        form.appendChild(go);
        form.appendChild(astuce);
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            if (champ.value.trim()) { ouvrir(champ.value, ''); champ.value = ''; }
        });
        // Dans la colonne du contenu, au-dessus du premier onglet : à côté
        // de la liste des onglets (à gauche sur grand écran), pas dessous.
        var premier = document.querySelector('.tab-content');
        premier.parentElement.insertBefore(form, premier);
    }

    function initialiser() {
        construire();
        poserBandeau();
        brancherSelection();
        brancherClicDroit();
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
        gemini: gemini,
        trouverDansLecon: trouverDansLecon
    };
})();
