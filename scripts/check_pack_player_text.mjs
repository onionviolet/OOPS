#!/usr/bin/env node
// Flags authoring language in player-visible strings of a private cast pack.
// Usage: node scripts/check_pack_player_text.mjs <pack.json> [--allow <file>]
// Allowlist: one exact JSON path per line, by id ($.householdActs.acts[id=kj3t.tue].report, preferred) or by index
// ($.householdActs.acts[3].report); '#' starts a comment.
// Without --allow, a file named player_text_allow.txt beside the pack is used when present.
// Exit 1 when any hit remains, 0 when clean.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Keys the cast host and place_acts render to the player (act label/description/report/costLabel/costReason,
// knowledge values in effects, reasons, flavour, conclusions, titles, report text).
export const PLAYER_KEYS = new Set(['label', 'description', 'report', 'value', 'reason', 'flavour', 'conclusion', 'title',
 'blurb', 'text', 'costLabel', 'costReason', 'what', 'clockLabel', 'dateLabel', 'anchorLabel', 'belief', 'question',
 'signal', 'method', 'template', 'name']);
// Subtrees that are provenance, never shown.
export const SKIP_KEYS = new Set(['basis', 'sourceTiming', 'buildSourceIdentity', 'sourceIdentity', 'revisionNote', 'sourceIds',
 'locator', 'locators', 'additionalLocators', 'sourceOrder', 'sourceWindow', 'routeLocator', 'timingBasis', 'minutesBasis',
 'originBasis', 'placeResolutionBasis', 'sourceNote', 'sourceOrderNote', 'attributionNote', 'custodyNote', 'resolutionNote',
 'uncertainty', 'reviewActor', 'sourceCorrection', 'cashEvidence', 'references']);
export const PATTERNS = [
 /\bis authored\b/i, /\bauthored to\b/i, /\bnot given\b/i, /\bnot shown\b/i, /\binferred from\b/i,
 /\bstand-in\b/i, /\bstands? in for\b/i,
 /\bch\d{1,4}\b/, /\bP\d{3}(?:-P?\d{3})?\b/, /zh\s*第/, /\(SHOWN\)/, /\bSTATED\b/, /\bINFERENCE\b/, /\bUNCERTAIN\b/,
];

export function scanPack(pack, {allow = new Set()} = {}) {
 const hits = [];
 // Each string has an index path ($.a[3].b) and, where an array element carries a string id, an id path
 // ($.a[id=x].b) that survives inserting rows earlier in the array. The allowlist accepts either.
 const walk = (v, p, q, key) => {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${p}[${i}]`, typeof x?.id === 'string' ? `${q}[id=${x.id}]` : `${q}[${i}]`, key));
  if (v && typeof v === 'object') {
   for (const [k, x] of Object.entries(v)) {
    if (SKIP_KEYS.has(k)) continue;
    walk(x, `${p}.${k}`, `${q}.${k}`, k);
   }
   return;
  }
  if (typeof v !== 'string' || !PLAYER_KEYS.has(key) || allow.has(p) || allow.has(q)) return;
  if (PATTERNS.some(re => re.test(v))) hits.push({path: p, idPath: q, text: v});
 };
 walk(pack, '$', '$', '');
 return hits;
}

export const excerpt = (s, n = 100) => {
 const i = Math.min(...PATTERNS.map(re => { const m = re.exec(s); return m ? m.index : Infinity; }));
 const start = Math.max(0, i - 30);
 return s.slice(start, start + n).replace(/\s+/g, ' ');
};

export function loadAllow(file) {
 if (!file || !fs.existsSync(file)) return new Set();
 return new Set(fs.readFileSync(file, 'utf8').split('\n').map(l => l.replace(/#.*$/, '').trim()).filter(Boolean));
}

export function run(argv, out = console.log) {
 const args = argv.slice(), pi = args.indexOf('--allow');
 let allowFile = '';
 if (pi >= 0) allowFile = args.splice(pi, 2)[1];
 const packPath = args[0];
 if (!packPath) { out('usage: check_pack_player_text.mjs <pack.json> [--allow <file>]'); return 2; }
 if (!fs.existsSync(packPath)) { out(`pack not found: ${packPath}`); return 2; }
 allowFile ||= path.join(path.dirname(packPath), 'player_text_allow.txt');
 const hits = scanPack(JSON.parse(fs.readFileSync(packPath, 'utf8')), {allow: loadAllow(allowFile)});
 for (const h of hits) out(`${h.idPath}: ${excerpt(h.text)}`);
 out(hits.length ? `${hits.length} authoring-language hit(s)` : 'pack player text clean');
 return hits.length ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) process.exitCode = run(process.argv.slice(2));
