#!/usr/bin/env node
/*
 * Vérifie les histoires de data/aventures/ (js/aventure.js) :
 * chapitres = onglets de la leçon, répliques de 10 mots au plus, choix
 * corrects, décor et états connus, balises posées dans la page.
 * Sans argument, il signale aussi toute leçon de 5e/ qui n'a pas d'histoire.
 * Usage : node scripts/verifier-aventures.js [slug…]
 */
const fs = require('fs');
const path = require('path');
const racine = path.join(__dirname, '..');
const DECORS = ['garage', 'labo', 'jardin', 'classe', 'chantier', 'village', 'ecole', 'quartier', 'salle'];
const ETATS = ['fige', 'action', 'joie', 'salue', 'tourne', 'panique'];
const QUI = ['g', 'd', 'aya'];
const mots = t => String(t).replace(/[«»!?:;,.…"]/g, ' ').trim().split(/\s+/).filter(Boolean).length;

let slugs = process.argv.slice(2);
let total = 0;
if (!slugs.length) {
    slugs = fs.readdirSync(path.join(racine, 'data/aventures')).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, ''));
    // Toute leçon en cartes a son aventure : une leçon sans histoire est une erreur.
    // (5e/lecon.html, la page provisoire d'une leçon tapée, n'en a pas.)
    fs.readdirSync(path.join(racine, '5e')).filter(f => f.endsWith('.html') && f !== 'lecon.html').forEach(f => {
        const slug = f.replace(/\.html$/, '');
        if (slugs.includes(slug)) { return; }
        if (/js\/cartes-lecon\.js/.test(fs.readFileSync(path.join(racine, '5e', f), 'utf8'))) {
            console.log('✗ ' + slug + ' : leçon sans aventure (il manque data/aventures/' + slug + '.json)');
            total++;
        }
    });
}
for (const slug of slugs) {
    const err = [];
    let h;
    try { h = JSON.parse(fs.readFileSync(path.join(racine, 'data/aventures', slug + '.json'), 'utf8')); } catch (e) { console.log('✗ ' + slug + ' : JSON illisible (' + e.message + ')'); total++; continue; }
    const fichier = path.join(racine, '5e', slug + '.html');
    if (!fs.existsSync(fichier)) { console.log('✗ ' + slug + ' : pas de page 5e/' + slug + '.html'); total++; continue; }
    const page = fs.readFileSync(fichier, 'utf8');
    const onglets = [...page.matchAll(/class="tab-button[^"]*"[^>]*data-onglet="([^"]+)"/g)].map(m => m[1]);
    if (!/data-aventure=/.test(page)) { err.push('la page n\'a pas data-aventure sur <body>'); }
    if (!/css\/aventure\.css/.test(page)) { err.push('la page ne charge pas css/aventure.css'); }
    if (!/cartes-lecon\.js[\s\S]*aventure\.js/.test(page)) { err.push('js/aventure.js doit être chargé après js/cartes-lecon.js'); }
    if (!h.titre) { err.push('pas de titre'); }
    if (!DECORS.includes(h.decor)) { err.push('décor inconnu : ' + h.decor); }
    if (h.enseigne && h.enseigne.length > 20) { err.push('enseigne trop longue (20 caractères au plus)'); }
    if (!h.personnages || !h.personnages.g || !h.personnages.d) { err.push('il faut les personnages « g » et « d »'); }
    const ch = h.chapitres || {};
    onglets.forEach(o => { if (!ch[o]) { err.push('pas de chapitre pour l\'onglet ' + o); } });
    Object.keys(ch).forEach(id => {
        const c = ch[id], ou = id + ' : ';
        if (!onglets.includes(id)) { err.push(ou + 'cet onglet n\'existe pas dans la page'); }
        if (!c.titre || mots(c.titre) > 6) { err.push(ou + 'titre absent ou trop long (6 mots au plus)'); }
        if (c.etat && !ETATS.includes(c.etat)) { err.push(ou + 'état inconnu ' + c.etat); }
        const scene = c.scene || [];
        if (scene.length < 2 || scene.length > 5) { err.push(ou + 'une scène a 2 à 5 répliques (' + scene.length + ')'); }
        scene.concat(c.fin ? [c.fin] : []).forEach((l, k) => {
            const la = ou + 'réplique ' + (k + 1) + ' ';
            if (!QUI.includes(l.qui)) { err.push(la + ': « qui » inconnu ' + l.qui); }
            if (!l.texte) { err.push(la + ': pas de texte'); }
            else if (mots(l.texte) > 10) { err.push(la + ': plus de 10 mots (« ' + l.texte + ' »)'); }
            if (l.etat && !ETATS.includes(l.etat)) { err.push(la + ': état inconnu ' + l.etat); }
            if (l.choix) {
                if (l.choix.length < 2 || l.choix.length > 3) { err.push(la + ': 2 ou 3 choix'); }
                if (!(l.bonne >= 0 && l.bonne < l.choix.length)) { err.push(la + ': « bonne » hors des choix'); }
                if (!l.juste || !l.faux) { err.push(la + ': il faut « juste » et « faux »'); }
                l.choix.concat([l.juste || '', l.faux || '']).forEach(t => { if (mots(t) > 10) { err.push(la + ': plus de 10 mots (« ' + t + ' »)'); } });
            }
        });
        if (!c.fin) { err.push(ou + 'pas de « fin »'); }
    });
    const film = h.film || {};
    if (!film.modele || film.modele.length < 4 || film.modele.length > 8) { err.push('film.modele : 4 à 8 phrases'); }
    (film.modele || []).forEach(t => { if (mots(t) > 14) { err.push('film.modele : plus de 14 mots (« ' + t + ' »)'); } });
    console.log((err.length ? '✗ ' : '✓ ') + slug + ' : ' + err.length + ' erreur(s)');
    err.forEach(e => console.log('    ' + e));
    total += err.length;
}
process.exit(total ? 1 : 0);
