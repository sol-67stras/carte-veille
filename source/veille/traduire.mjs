// Traduit des titres en français avec les modèles libres de Firefox (Mozilla, MPL 2.0), sur la machine qui lance le relevé.
// Aucun titre n'est envoyé à un service de traduction. Lancé par collecte.py.
// Usage : node traduire.mjs DOSSIER_MODELES < [{"g":"ar","t":"…"}] > ["…"]
// Au premier lancement, télécharge environ 60 Mo dans DOSSIER_MODELES. L'empreinte de chaque fichier est vérifiée à chaque lancement.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const MODELES = 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/models/';
const AREN = 'ar-en/retrain_base-memory_X9fDxFreTOCslPKzb1CXTg/exported/', ENFR = 'en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/';
const FICHIERS = {
  'moteur.tgz': ['https://registry.npmjs.org/@browsermt/bergamot-translator/-/bergamot-translator-0.4.9.tgz', '9011be93222d839d7448ffdf00549d53ce8f541fd782ffc79779d1756397c41f'],
  'aren.model': [MODELES + AREN + 'model.aren.intgemm.alphas.bin.gz', '7b7af0282dc5f4d8805b9a298c2fa828967e3f09ca10f1942ebeea0b2cfc12fa'],
  'aren.lex': [MODELES + AREN + 'lex.50.50.aren.s2t.bin.gz', '4b45f14dbea40d368093a13563fc1ca48457ee70c1291c82b206f3baff210081'],
  'aren.vocab': [MODELES + AREN + 'vocab.aren.spm.gz', '51b4ee3f828d10015464523d0b4f5a6c086b0b2a9bde716a581001cf6c260366'],
  'enfr.model': [MODELES + ENFR + 'model.enfr.intgemm.alphas.bin.gz', '6322e296d4fecfe395a8d5723da4ec37ecbe6d7613bb1dfcf4b28e2a47498b68'],
  'enfr.lex': [MODELES + ENFR + 'lex.50.50.enfr.s2t.bin.gz', '2585ed98d3af0bc949865aedeb390493d591f56870814376e73e4144c41ed059'],
  'enfr.vocab': [MODELES + ENFR + 'vocab.enfr.spm.gz', '783abf3abe075afdf8d85d233994bef2c3a064e935ab1bed946820aff6ac002a'],
};
const dossier = resolve(process.argv[2]);
mkdirSync(dossier, { recursive: true });

async function fichier(nom) {
  const p = join(dossier, nom), [url, attendu] = FICHIERS[nom], bon = b => createHash('sha256').update(b).digest('hex') === attendu;
  if (existsSync(p)) { const b = readFileSync(p); if (bon(b)) return b; }
  const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`${nom} : réponse ${r.status}`);
  let b = Buffer.from(await r.arrayBuffer());
  if (url.endsWith('.gz')) b = gunzipSync(b);
  if (!bon(b)) throw new Error(`${nom} : empreinte inattendue`);
  writeFileSync(p + '.tmp', b); renameSync(p + '.tmp', p);
  return b;
}
const tampon = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

const titres = JSON.parse(readFileSync(0, 'utf8'));
await fichier('moteur.tgz');
execFileSync('tar', ['xzf', join(dossier, 'moteur.tgz'), '-C', dossier]);
writeFileSync(join(dossier, 'package/worker/package.json'), '{"type":"commonjs"}'); // sans quoi Node refuse de lancer le moteur
const { BatchTranslator, TranslatorBacking } = await import(pathToFileURL(join(dossier, 'package/translator.js')));

class Local extends TranslatorBacking {
  async loadModelRegistery() { return [{ from: 'ar', to: 'en', files: {} }, { from: 'en', to: 'fr', files: {} }]; }
  async loadTranslationModel({ from, to }) {
    const [model, lex, vocab] = await Promise.all(['model', 'lex', 'vocab'].map(x => fichier(`${from}${to}.${x}`)));
    return { model: tampon(model), shortlist: tampon(lex), vocabs: [tampon(vocab)], qualityModel: null, config: {} };
  }
}
const o = { workers: Math.min(4, availableParallelism(), Math.ceil(titres.length / 30) || 1), batchSize: 8, downloadTimeout: 0, pivotLanguage: 'en' }, local = new Local(o);
local.onerror = e => { console.error(e); process.exit(1); };
const tr = new BatchTranslator(o, local);
const out = await Promise.all(titres.map(({ g, t }) => tr.translate({ from: g, to: 'fr', text: t, html: false, qualityScores: false }).then(r => r.target.text.trim())));
await new Promise((ok, non) => process.stdout.write(JSON.stringify(out), e => e ? non(e) : ok()));
process.exit(0);
