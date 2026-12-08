#!/usr/bin/env node
/**
 * verifier-compositions.js — Vérifie les sujets de composition blanche.
 *
 *   node scripts/verifier-compositions.js                 (tous les fichiers)
 *   node scripts/verifier-compositions.js data/compositions/svt.json
 *
 * Format : docs/prompt-compositions.md. Le script charge la correction de
 * js/composition.js et vérifie, pour chaque question, que la réponse modèle
 * rapporte tous ses points et qu'une réponse vide n'en rapporte aucun.
 * Sortie 1 s'il y a une erreur (les avertissements ne bloquent pas).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = path.join(__dirname, '..');
const DOSSIER = path.join(RACINE, 'data', 'compositions');

/* La correction du site, chargée sans navigateur. */
function chargerMoteur() {
    const window = { location: { search: '' }, addEventListener() {} };
    const document = {
        getElementById: () => null,
        addEventListener() {},
        readyState: 'complete',
        body: { classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }
    };
    window.document = document;
    const contexte = vm.createContext({ window, document, URLSearchParams, CustomEvent: function () {}, console });
    vm.runInContext(fs.readFileSync(path.join(RACINE, 'js', 'composition.js'), 'utf8'), contexte);
    return window.KarniellaComposition;
}

const TYPES = ['saisie', 'calcul', 'trous', 'vrai-faux', 'choix', 'relier', 'ordre', 'redaction', 'dictee', 'production', 'papier', 'schema'];
const GENRES = ['restitution', 'application', 'schema', 'texte', 'documents', 'dictee', 'production', 'situation'];

function lecons() {
    const p = JSON.parse(fs.readFileSync(path.join(RACINE, 'data', 'programme-5e.json'), 'utf8'));
    const ids = {};
    p.matieres.forEach((m) => (m.lecons || []).forEach((l) => { ids[l.id] = { matiere: m.id, prete: l.statut === 'prete' }; }));
    return ids;
}

/** La réponse parfaite d'une question, au format que le site enregistre. */
function reponseModele(q, C) {
    switch (q.type) {
        case 'saisie': case 'calcul': return q.reponse;
        case 'trous': return (String(q.texte).match(/\[\[(.*?)\]\]/g) || []).map((t) => t.slice(2, -2).split('|')[0]);
        case 'vrai-faux': return q.vrai ? 'vrai' : 'faux';
        case 'choix': return q.bonne;
        case 'relier': return q.paires.map((p) => p[1]);
        case 'ordre': return q.elements.map((e, i) => i + 1);
        case 'redaction': return q.corrige;
        case 'dictee': return q.texte;
        case 'production': return { texte: q.exemple, coches: q.criteres.map(() => true) };
        case 'papier': return { fini: true, coches: q.criteres.map(() => true) };
        default: return null;
    }
}

function verifierSvg(svg, ou, avert, erreur) {
    if (typeof svg !== 'string' || !/^<svg[\s>]/.test(svg.trim())) { erreur(ou + ' : le SVG doit commencer par <svg'); return; }
    if (!/viewBox=/.test(svg)) { erreur(ou + ' : SVG sans viewBox'); }
    if (!/role=['"]img['"]/.test(svg)) { avert(ou + ' : SVG sans role="img"'); }
    if (!/aria-label=/.test(svg)) { avert(ou + ' : SVG sans aria-label'); }
    if (/#[0-9a-fA-F]{3,6}\b|rgb\(|\b(fill|stroke)=['"](red|blue|green|black|white|yellow|orange|gray|grey)['"]/.test(svg)) {
        erreur(ou + ' : couleur écrite en dur dans le SVG (utiliser currentColor ou var(--rose))');
    }
    if (/<script|on[a-z]+=/i.test(svg)) { erreur(ou + ' : pas de script dans un SVG'); }
    const vb = svg.match(/viewBox=['"]([\d.\s-]+)['"]/);
    if (vb && Number(vb[1].trim().split(/\s+/)[2]) > 400) { avert(ou + ' : SVG large (' + vb[1] + ') : 320 de large au plus, pour un téléphone'); }
}

function verifierFichier(fichier, C, LECONS) {
    const nom = path.relative(RACINE, fichier);
    const erreurs = [], avertissements = [];
    const erreur = (m) => erreurs.push(m), avert = (m) => avertissements.push(m);
    let d;
    try { d = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { return { nom, erreurs: ['JSON illisible : ' + e.message], avertissements }; }

    const matiere = path.basename(fichier, '.json');
    if (d.matiere !== matiere) { erreur('"matiere" doit valoir "' + matiere + '"'); }
    if (!d.nom) { erreur('"nom" manque'); }
    if (!Array.isArray(d.sujets) || !d.sujets.length) { erreur('aucun sujet'); return { nom, erreurs, avertissements }; }
    const ids = {};
    const leconsVues = {};

    d.sujets.forEach((s, is) => {
        const S = 'sujet ' + (s.id || is + 1);
        if (!s.id) { erreur(S + ' : "id" manque'); }
        if (ids[s.id]) { erreur(S + ' : id en double'); }
        ids[s.id] = true;
        if (!s.titre) { erreur(S + ' : "titre" manque'); }
        if (!(s.duree > 0)) { erreur(S + ' : "duree" (minutes) manque'); }
        let total = 0;
        const types = {};
        (s.exercices || []).forEach((ex, ie) => {
            const E = S + ', exercice ' + (ie + 1);
            if (!ex.titre) { erreur(E + ' : "titre" manque'); }
            if (GENRES.indexOf(ex.genre) === -1) { erreur(E + ' : genre « ' + ex.genre + ' » inconnu (' + GENRES.join(', ') + ')'); }
            if (ex.document && !(ex.document.texte || '').trim()) { erreur(E + ' : document sans texte'); }
            if (ex.tableau && (!Array.isArray(ex.tableau.entetes) || !Array.isArray(ex.tableau.lignes))) { erreur(E + ' : tableau sans entetes ou lignes'); }
            if (ex.figure) { verifierSvg(ex.figure.svg, E + ', figure', avert, erreur); }
            let somme = 0;
            (ex.questions || []).forEach((q, iq) => {
                const Q = E + ', question ' + (iq + 1) + ' (' + q.type + ')';
                types[q.type] = true;
                if (TYPES.indexOf(q.type) === -1) { erreur(Q + ' : type inconnu'); return; }
                if (!q.q) { erreur(Q + ' : énoncé "q" manque'); }
                if (!(q.points > 0) || Math.round(q.points * 4) !== q.points * 4) { erreur(Q + ' : points au quart près (0,25 ; 0,5…)'); }
                somme += q.points || 0;
                if (!q.lecon) { erreur(Q + ' : "lecon" manque'); }
                else if (!LECONS[q.lecon]) { erreur(Q + ' : leçon inconnue « ' + q.lecon + ' »'); }
                else {
                    if (LECONS[q.lecon].matiere !== matiere) { avert(Q + ' : leçon d\'une autre matière'); }
                    if (!LECONS[q.lecon].prete) { erreur(Q + ' : leçon pas encore prête'); }
                    leconsVues[q.lecon] = true;
                }
                if (q.figure) { verifierSvg(q.figure.svg, Q + ', figure', avert, erreur); }
                // Champs propres à chaque type
                if (q.type === 'saisie' && !q.reponse) { erreur(Q + ' : "reponse" manque'); }
                if (q.type === 'calcul' && (q.reponse == null || q.reponse === '')) { erreur(Q + ' : "reponse" manque'); }
                if (q.type === 'trous' && !/\[\[.+?\]\]/.test(q.texte || '')) { erreur(Q + ' : "texte" sans [[trou]]'); }
                if (q.type === 'vrai-faux' && typeof q.vrai !== 'boolean') { erreur(Q + ' : "vrai" doit être true ou false'); }
                if (q.type === 'choix' && (!Array.isArray(q.options) || q.options.length < 2 || !(q.bonne >= 0 && q.bonne < q.options.length))) { erreur(Q + ' : "options" et "bonne" (indice) à revoir'); }
                if (q.type === 'relier') {
                    if (!Array.isArray(q.paires) || q.paires.length < 2 || q.paires.some((p) => !Array.isArray(p) || p.length !== 2)) { erreur(Q + ' : "paires" : [["gauche", "droite"], …]'); return; }
                    if (q.paires.length > 7) { avert(Q + ' : plus de 7 paires'); }
                }
                if (q.type === 'ordre' && (!Array.isArray(q.elements) || q.elements.length < 3)) { erreur(Q + ' : "elements" : 3 au moins, dans le bon ordre'); return; }
                if (q.type === 'redaction') {
                    if (!Array.isArray(q.idees) || !q.idees.length) { erreur(Q + ' : "idees" manque'); return; }
                    const sp = q.idees.reduce((a, i) => a + (i.points || 0), 0);
                    if (Math.abs(sp - q.points) > 1e-9) { erreur(Q + ' : les idées font ' + sp + ' pts, la question ' + q.points); }
                    q.idees.forEach((i, k) => {
                        if (!i.texte) { erreur(Q + ', idée ' + (k + 1) + ' : "texte" manque'); }
                        (i.mots || []).forEach((m) => String(m).split('&').forEach((morceau) => {
                            const c = C.compact(morceau);
                            if (c.length < 4 && !/\d/.test(c)) { avert(Q + ', idée ' + (k + 1) + ' : mot clé court « ' + morceau + ' » (il peut se trouver dans d\'autres mots)'); }
                        }));
                        if (!(i.mots || []).length) { erreur(Q + ', idée ' + (k + 1) + ' : aucun mot clé'); }
                    });
                    if (!q.corrige) { erreur(Q + ' : "corrige" manque'); }
                }
                if (q.type === 'dictee') {
                    const n = String(q.texte || '').split(/\s+/).filter(Boolean).length;
                    if (n < 25 || n > 90) { avert(Q + ' : dictée de ' + n + ' mots (40 à 70 conseillés)'); }
                }
                if (q.type === 'production') {
                    if (!(q.mots > 0)) { erreur(Q + ' : "mots" (minimum) manque'); }
                    if (!Array.isArray(q.criteres) || q.criteres.length < 3) { erreur(Q + ' : "criteres" : 3 au moins'); return; }
                    if (!q.exemple) { erreur(Q + ' : "exemple" manque'); return; }
                    const n = String(q.exemple).split(/\s+/).filter(Boolean).length;
                    if (n < q.mots) { erreur(Q + ' : l\'exemple a ' + n + ' mots, moins que le minimum (' + q.mots + ')'); }
                }
                if (q.type === 'papier') {
                    if (!Array.isArray(q.criteres) || q.criteres.length < 3) { erreur(Q + ' : "criteres" : 3 au moins'); return; }
                    if (!q.modele) { erreur(Q + ' : "modele" manque'); }
                    else if (q.modele.svg) { verifierSvg(q.modele.svg, Q + ', modèle', avert, erreur); }
                }
                if (['vrai-faux', 'choix', 'saisie', 'calcul'].indexOf(q.type) !== -1 && !q.corrige && q.type === 'vrai-faux') { avert(Q + ' : "corrige" conseillé (la bonne idée)'); }
                // La réponse modèle rapporte tout ; une réponse vide, rien.
                if (q.type !== 'schema') {
                    const parfait = C.corriger(q, reponseModele(q, C));
                    if (parfait.pts < q.points) {
                        const manque = (parfait.detail.idees || []).filter((i) => !i.ok).map((i) => '« ' + i.texte + ' »');
                        erreur(Q + ' : la réponse modèle n\'a que ' + parfait.pts + '/' + q.points + (manque.length ? ' : le corrigé ne contient aucun mot clé de ' + manque.join(', ') : ''));
                    }
                    const vide = C.corriger(q, q.type === 'production' ? { texte: '', coches: [] } : q.type === 'papier' ? { fini: false, coches: [] } : '');
                    if (vide.pts > 0) { erreur(Q + ' : une réponse vide rapporte ' + vide.pts + ' pt'); }
                }
            });
            if (Math.abs(somme - ex.points) > 1e-9) { erreur(E + ' : les questions font ' + somme + ' pts, l\'exercice ' + ex.points); }
            total += ex.points || 0;
        });
        if (Math.abs(total - 20) > 1e-9) { erreur(S + ' : total ' + total + ' / 20'); }
        if (Object.keys(types).length < 5) { avert(S + ' : seulement ' + Object.keys(types).length + ' types de questions (5 conseillés)'); }
    });

    Object.keys(LECONS).forEach((id) => {
        if (LECONS[id].matiere === matiere && LECONS[id].prete && !leconsVues[id]) { avert('la leçon « ' + id + ' » n\'est dans aucun sujet'); }
    });
    return { nom, erreurs, avertissements };
}

function main() {
    const C = chargerMoteur();
    const LECONS = lecons();
    const fichiers = process.argv.slice(2).length
        ? process.argv.slice(2).map((f) => path.resolve(f))
        : fs.readdirSync(DOSSIER).filter((f) => f.endsWith('.json')).map((f) => path.join(DOSSIER, f));
    let ko = 0;
    fichiers.forEach((f) => {
        const r = verifierFichier(f, C, LECONS);
        console.log((r.erreurs.length ? '✗ ' : '✓ ') + r.nom + ' : ' + r.erreurs.length + ' erreur(s), ' + r.avertissements.length + ' avertissement(s)');
        r.erreurs.forEach((m) => console.log('   ✗ ' + m));
        r.avertissements.forEach((m) => console.log('   ⚠ ' + m));
        if (r.erreurs.length) { ko++; }
    });
    process.exit(ko ? 1 : 0);
}

main();
