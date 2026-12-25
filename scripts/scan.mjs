// Scan quotidien des offres d'apprentissage IBODE, exécuté par GitHub Actions.
// Écrit offres.json et emplois.json (onglet « Emploi 3e année »), lus par l'appli à l'ouverture. Aucune clé n'est stockée dans la page.
// Clés propres à ce radar, jamais partagées avec un autre projet. Dans le dépôt GitHub (Settings > Secrets > Actions) :
//   IBODE_GROQ_KEY   (transmise ici sous le nom GROQ_API_KEY) : nouvelle clé Groq dédiée, pour la recherche web
//   IBODE_LBA_TOKEN  (transmise ici sous le nom LBA_TOKEN)    : jeton gratuit de l'API La bonne alternance, facultatif
//   variable GROQ_MODEL (facultatif) : modèle Groq avec recherche web, par défaut openai/gpt-oss-20b (groq/compound est retiré depuis le 21/09/2026)
import fs from 'node:fs';
import crypto from 'node:crypto';

const FILE = 'offres.json';
const LOC = { latitude: '48.1173', longitude: '-1.6778', radius: '60' }; // Rennes, pour les recruteurs
const MODEL = (/^(groq\/)?compound/i.test(process.env.GROQ_MODEL || '') ? '' : process.env.GROQ_MODEL) || 'openai/gpt-oss-20b';
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gp = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const h = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
const okUrl = u => (/^https:\/\//i.test(u || '') ? u : '');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// --- lecture de l'existant : les entrées « pinned » (saisies à la main ou par Claude) sont conservées
let prev = { jobs: [], recruiters: [] };
try { prev = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* premier scan */ }
const pinned = a => (a || []).filter(x => x.pinned);

// --- Source 1 : API La bonne alternance (officielle)
const nz = (x, kind) => ({
  id: String(gp(x, 'identifier.id') ?? gp(x, 'identifier.partner_job_id') ?? ''), kind,
  title: gp(x, 'offer.title') || (kind === 'recruteur' ? 'Recruteur identifié' : '(sans titre)'),
  company: gp(x, 'workplace.name') || gp(x, 'workplace.brand') || gp(x, 'workplace.legal_name') || '',
  city: gp(x, 'workplace.location.address') || '',
  url: okUrl(gp(x, 'apply.url') || gp(x, 'workplace.website') || ''),
  published: String(gp(x, 'offer.publication.creation') || '').slice(0, 10),
  start: String(gp(x, 'contract.start') || '').slice(0, 10),
  source: gp(x, 'identifier.partner_label') || 'La bonne alternance'
});
async function lba(extra) {
  const q = new URLSearchParams({ romes: 'J1504', ...extra });
  const r = await fetch('https://api.apprentissage.beta.gouv.fr/api/job/v1/search?' + q, {
    headers: { Authorization: 'Bearer ' + process.env.LBA_TOKEN, Accept: 'application/json' }
  });
  if (!r.ok) throw new Error('LBA HTTP ' + r.status);
  return r.json();
}
async function fromLba() {
  if (!process.env.LBA_TOKEN) return { jobs: [], recruiters: [] };
  try {
    const [a, b] = await Promise.all([lba({}), lba(LOC).catch(() => ({ recruiters: [] }))]);
    return {
      jobs: (a.jobs || []).map(x => nz(x, 'offre')).filter(x => x.id),
      recruiters: (b.recruiters || []).map(x => nz(x, 'recruteur')).filter(x => x.id).slice(0, 40)
    };
  } catch (e) { errors.push('API La bonne alternance : ' + e.message); return { jobs: [], recruiters: [] }; }
}

// --- Source 2 : recherche web par Groq (modèle avec navigation), plusieurs requêtes, relance en cas de limite
const QUERIES = [
  'offres d’apprentissage ou d’alternance infirmier de bloc opératoire (IBODE) en Bretagne pour la rentrée de septembre 2027',
  'offres d’apprentissage ou d’alternance IBODE sur Hellowork, France Travail, Indeed ou LinkedIn en France, rentrée 2027',
  'offres d’apprentissage IBODE dans les hôpitaux publics (CHU, centres hospitaliers) sur choisirleservicepublic.gouv.fr et PASS',
  'offres d’apprentissage ou d’alternance IBODE dans les cliniques et groupes privés (Elsan, Ramsay, Vivalto, Hôpitaux Privés Rennais)',
  'annonces Hublo ou plateformes de recrutement santé proposant un contrat d’apprentissage infirmier de bloc opératoire',
  'CFA et écoles IBODE qui cherchent ou relaient des employeurs pour un contrat d’apprentissage IBODE'
];
const NQ = Math.max(1, parseInt(process.env.SCAN_QUERIES, 10) || QUERIES.length); // variable SCAN_QUERIES : moins de requêtes = moins de quota
const PROMPT = q => `Date du jour : ${new Date().toISOString().slice(0, 10)}.
Recherche sur le web : ${q}.
Ne retiens que des annonces actuelles et réelles que tu as trouvées, avec leur lien direct (https). N'invente rien.
Réponds uniquement par un tableau JSON, sans texte autour, de la forme :
[{"title":"…","company":"…","city":"…","url":"https://…","published":"AAAA-MM-JJ ou vide","email":"adresse de recrutement réellement publiée, sinon vide","source":"site où tu l'as vue"}]
Si tu ne trouves rien, réponds [].`;

async function groq(q, brut) {
  for (let essai = 1; essai <= 4; essai++) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.GROQ_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, temperature: 0.3, max_completion_tokens: 2048, reasoning_effort: 'low', tool_choice: 'required', tools: [{ type: 'browser_search' }], messages: [{ role: 'user', content: brut ? q : PROMPT(q) }] })
    });
    if (r.status === 413) { if (essai < 4) { await sleep(1500); continue; } throw new Error('Groq : requête trop volumineuse (413)'); }
    if (r.status === 429 || r.status >= 500) { await sleep(essai * 15000); continue; } // limite : on attend puis on relance
    if (!r.ok) { let det = ''; try { det = String(((await r.json()).error || {}).message || '').slice(0, 170); } catch { /* corps absent */ } throw new Error('Groq HTTP ' + r.status + ' (modèle « ' + MODEL + ' »)' + (det ? ' : ' + det : '')); }
    const txt = gp(await r.json(), 'choices.0.message.content') || '';
    const m = txt.match(/\[[\s\S]*\]/);
    if (!m) return [];
    try { const a = JSON.parse(m[0]); return Array.isArray(a) ? a : []; } catch { return []; }
  }
  throw new Error('Groq : quota atteint (429) après 4 essais');
}
const pertinent = x => /ibode|bloc op/i.test([x.title, x.company, x.url].join(' ')) && /apprenti|alternan|cfa|ecole|école|institut|formation/i.test([x.title, x.company, x.url].join(' '));
async function joignable(u) { // une adresse qui renvoie 404 ou ne répond pas est écartée ; 403/429 (blocage des robots) est toléré
  try {
    const r = await fetch(u, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (radar-ibode)' } });
    return r.status < 400 || r.status === 403 || r.status === 429;
  } catch { return false; }
}
async function fromGroq() {
  if (!process.env.GROQ_API_KEY) return [];
  const out = []; let ok = 0;
  for (const q of QUERIES.slice(0, NQ)) {
    try { out.push(...await groq(q)); ok++; } catch (e) { errors.push(e.message); if (/HTTP (400|401|403|404)|quota atteint/.test(e.message)) break; } // clé, modèle refusé ou quota épuisé : inutile d'insister
  }
  if (ok < NQ) errors.push(`Recherche web : ${ok}/${NQ} requêtes abouties`);
  const vus = new Set(); const res = [];
  for (const x of out) {
    const url = okUrl(x && x.url); if (!url || !x.title) continue;
    const e = { id: 'gq-' + h(url), kind: 'offre', title: String(x.title).slice(0, 160), email: okMail(x.email), company: String(x.company || '').slice(0, 120),
      city: String(x.city || '').slice(0, 80), url, published: /^\d{4}-\d{2}-\d{2}$/.test(x.published || '') ? x.published : '',
      start: '', source: String(x.source || 'Recherche web').slice(0, 80) };
    const cle = norm(e.title + ' ' + e.company);
    if (vus.has(e.id) || vus.has(cle) || !pertinent(e)) continue;
    if (!(await joignable(url))) continue;
    vus.add(e.id); vus.add(cle); res.push(e);
  }
  return res;
}

// --- Adresses e-mail : une adresse n'est gardée que si elle figure sur la page citée
const okMail = v => (String(v || '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/) || [''])[0].toLowerCase();
async function surPage(m, u) {
  if (!m || !okUrl(u)) return false;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (radar-ibode)' } });
    return (await r.text()).toLowerCase().replace(/&#64;|&#x40;|%40/g, '@').includes(m);
  } catch { return false; }
}
let resteMails = Math.max(0, parseInt(process.env.SCAN_MAILS, 10) || 20); // recherches d'adresses par passage
async function completer(list, avant) {
  const connus = new Map((avant || []).map(x => [x.id, x]));
  for (const x of list) {
    const p = connus.get(x.id);
    if (p && p.email) x.email = p.email;
    else if (x.email && !x.pinned && !(await surPage(x.email, x.url))) x.email = '';
    if (p && p.essai) x.essai = p.essai;
  }
  if (!process.env.GROQ_API_KEY) return;
  const limite = Date.now() - 7 * 864e5; // nouvelle tentative au bout de 7 jours
  for (const x of list) {
    if (resteMails <= 0) break;
    if (x.email || (x.essai && Date.parse(x.essai) > limite)) continue;
    resteMails--;
    try {
      const a = await groq(`Cherche sur le web l’adresse e-mail officielle de recrutement (RH, direction des soins) de : ${x.company || x.title} ${x.city || ''}. N’invente et ne déduis aucune adresse. Réponds uniquement par [{"email":"…","url":"page https où elle figure"}] ou [].`, true);
      for (const y of a) { const m = okMail(y && y.email); if (await surPage(m, y.url)) { x.email = m; break; } }
      x.essai = new Date().toISOString().slice(0, 10);
    } catch (e) { console.log(' ! adresses :', e.message); resteMails = 0; }
  }
}

async function offres() {
// --- Assemblage
const [a, g] = await Promise.all([fromLba(), fromGroq()]);
const jobs = []; const seen = new Set();
for (const x of [...pinned(prev.jobs), ...a.jobs, ...g]) {
  const k = norm(x.title + ' ' + x.company);
  if (seen.has(x.id) || seen.has(k)) continue; seen.add(x.id); seen.add(k); jobs.push(x);
}
const recruiters = []; const rs = new Set();
for (const x of [...pinned(prev.recruiters), ...a.recruiters]) { if (rs.has(x.id)) continue; rs.add(x.id); recruiters.push(x); }

await completer(jobs, prev.jobs);
await completer(recruiters, prev.recruiters);

const aucuneSource = !process.env.LBA_TOKEN && !process.env.GROQ_API_KEY;
if (aucuneSource) errors.push('Aucune clé configurée (secrets IBODE_GROQ_KEY ou IBODE_LBA_TOKEN) : seules les entrées épinglées sont conservées.');
// Si toutes les sources ont échoué, on garde l'ancien fichier tel quel plutôt que de tout effacer
const tropVide = (a.jobs.length + g.length + a.recruiters.length) === 0 && errors.length > 0 && !aucuneSource;
const erreurs = [...new Set(errors)];
const sortie = tropVide ? { ...prev, errors: erreurs } : {
  scanned_at: new Date().toISOString(), by: 'scan automatique quotidien', zone: 'fr',
  jobs, recruiters, errors: erreurs
};
fs.writeFileSync(FILE, JSON.stringify(sortie, null, 1) + '\n');
// Met aussi à jour la copie intégrée dans index.html (l'appli fonctionne même si offres.json est introuvable)
try {
  const page = fs.readFileSync('index.html', 'utf8');
  const bloc = '<!--OFFRES--><script type="application/json" id="offresEmbed">' + JSON.stringify(sortie).replace(/</g, '\\u003c') + '</script><!--/OFFRES-->';
  if (/<!--OFFRES-->[\s\S]*?<!--\/OFFRES-->/.test(page)) fs.writeFileSync('index.html', page.replace(/<!--OFFRES-->[\s\S]*?<!--\/OFFRES-->/, () => bloc));
} catch (e) { console.log(' ! index.html non mis à jour :', e.message); }
console.log(`offres: ${sortie.jobs.length} · recruteurs: ${sortie.recruiters.length} · erreurs: ${errors.length}`);
erreurs.forEach(e => console.log(' !', e));

}
// --- Emploi 3e année (onglet « Emploi 3ᵉ année » de l'appli) -> emplois.json : mêmes clés, mêmes garde-fous (liens vérifiés)
async function emploi() {
const QE=[
'offres d’emploi aide-soignant ou faisant fonction d’aide-soignant pour étudiant infirmier à Rennes (CHU de Rennes, cliniques, EHPAD)',
'contrat d’allocation d’études ou offres réservées aux étudiants infirmiers de 3e année à Rennes et en Ille-et-Vilaine (CHU de Rennes, centres hospitaliers)',
'offres d’emploi infirmier diplômé d’État jeune diplômé juin ou juillet 2027 à Rennes et alentours (CHU de Rennes, Centre Eugène Marquis, Hôpitaux Privés Rennais, cliniques)',
'offres de CDD, vacations ou missions d’été pour étudiant infirmier ou aide-soignant à Rennes sur Hellowork, Indeed, France Travail, Hublo ou intérim santé',
'offres d’emploi pour étudiant infirmier 3e année (aide-soignant, FFAS, ASH, vacations) à Rennes sur Hellowork, France Travail, Indeed ou LinkedIn',
'offres d’emploi étudiant infirmier ou aide-soignant à Rennes dans les hôpitaux publics sur choisirleservicepublic.gouv.fr et PASS',
'offres d’emploi étudiant infirmier ou aide-soignant à Rennes dans les cliniques et groupes privés (Elsan, Ramsay, Vivalto, Hôpitaux Privés Rennais)',
'annonces Hublo ou plateformes de recrutement santé pour étudiant infirmier ou aide-soignant à Rennes',
'offres d’emploi étudiant infirmier ou aide-soignant à Rennes sur Meteojob, Optioncarriere, StudentJob, Jobaviz (jobs étudiants), Staffsanté ou Emploi Soignant',
'missions d’intérim santé pour étudiant infirmier faisant fonction d’aide-soignant à Rennes (Appel Médical, Adecco Médical, Vitalis Médical)',
'recrutement d’aide-soignant ou d’étudiant infirmier au CHGR, au Centre Eugène Marquis, au Pôle Saint-Hélier, chez VYV3 Bretagne, à l’ADMR et dans les EHPAD de Rennes et alentours'];
const pertEmp=x=>{const s=[x.title,x.company,x.url,x.city].join(' ');return /infirmi|\bide\b|aide.?soignant|\bffas\b|\bash\b|agent de service|auxiliaire|brancardier|allocation d.[ée]tudes|[ée]tudiant|vacat|soins|sant[ée]/i.test(s)&&/rennes|ille.et.vilaine|\(35\)|\b35\d{3}\b|cesson|saint.gr[ée]goire|chantepie|betton|bruz|vern.sur.seiche|le rheu|pac[ée]|mordelles|thorign[ée]|chartres.de.bretagne|saint.jacques/i.test(s)&&!/m[ée]decin|cadre de sant[ée]|directeur|directrice|pharmacien|kin[ée]sith|psychologue|orthophon/i.test(s)};
const EF = 'emplois.json', t0 = new Date().toISOString().slice(0, 10);
const addD = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
let prevE = { jobs: [] };
try { prevE = JSON.parse(fs.readFileSync(EF, 'utf8')); } catch { /* premier scan */ }
const errsE = []; const newE = []; let okE = 0;
if (process.env.GROQ_API_KEY) {
  const brut = [];
  for (const q of QE.map((_, i) => QE[(i + new Date().getUTCDate() * 3) % QE.length])) {
    try { brut.push(...await groq(q)); okE++; } catch (e) { errsE.push(e.message); if (/HTTP (400|401|403|404)|quota atteint/.test(e.message)) break; }
  }
  if (okE < QE.length) errsE.push(`Emploi 3e année : ${okE}/${QE.length} requêtes abouties`);
  const vus = new Set();
  for (const x of brut) {
    const url = okUrl(x && x.url); if (!url || !x.title) continue;
    const e = { id: 'em-' + h(url), kind: 'emploi', title: String(x.title).slice(0, 160), email: okMail(x.email), company: String(x.company || '').slice(0, 120), city: String(x.city || '').slice(0, 80), url,
      published: /^\d{4}-\d{2}-\d{2}$/.test(x.published || '') ? x.published : '', start: '', source: String(x.source || 'Recherche web').slice(0, 80), found: t0 };
    const cle = norm(e.title + ' ' + e.company);
    if (vus.has(e.id) || vus.has(cle) || !pertEmp(e)) continue;
    if (!(await joignable(url))) continue;
    vus.add(e.id); vus.add(cle); newE.push(e);
  }
}
const gardes = (prevE.jobs || []).filter(x => x.pinned || (x.found || t0) >= addD(t0, -45));
const emplois = []; const vuE = new Set();
for (const x of [...gardes, ...newE]) { const k = norm(x.title + ' ' + x.company); if (vuE.has(x.id) || vuE.has(k)) continue; vuE.add(x.id); vuE.add(k); emplois.push(x); }
await completer(emplois, prevE.jobs);
if (process.env.GROQ_API_KEY && okE === 0 && newE.length === 0) console.log(' ! Emploi 3e année : aucune recherche aboutie, emplois.json laissé tel quel');
else {
  const sortieE = { scanned_at: new Date().toISOString(), by: 'scan automatique quotidien', jobs: emplois, errors: [...new Set(errsE)] };
  fs.writeFileSync(EF, JSON.stringify(sortieE, null, 1) + '\n');
  try { // copie intégrée dans index.html (bloc EMPLOIS), comme pour les offres
    const page = fs.readFileSync('index.html', 'utf8');
    const bloc = '<!--EMPLOIS--><script type="application/json" id="emploisEmbed">' + JSON.stringify(sortieE).replace(/</g, '\\u003c') + '</script><!--/EMPLOIS-->';
    if (/<!--EMPLOIS-->[\s\S]*?<!--\/EMPLOIS-->/.test(page)) fs.writeFileSync('index.html', page.replace(/<!--EMPLOIS-->[\s\S]*?<!--\/EMPLOIS-->/, () => bloc));
  } catch (e) { console.log(' ! index.html non mis à jour (emplois) :', e.message); }
}
console.log(`emplois 3e année: ${emplois.length} (nouveaux : ${newE.length}) · erreurs: ${errsE.length}`);
errsE.forEach(e => console.log(' !', e));
}

// quota Groq limité : l’ordre alterne d’un jour à l’autre
for (const f of new Date().getUTCDate() % 2 ? [emploi, offres] : [offres, emploi]) await f();
