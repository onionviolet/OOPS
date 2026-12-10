// Lists the rights label of each optional content folder in
// private_packs/manifest.json and what a public build could carry (F2).
// Prints folder names and tiers only, never pack contents. Read-only.
//   node scripts/pack_rights.mjs [--manifest path]
import {existsSync, readFileSync} from 'node:fs';
import {packRights} from '../src/pack_rights.js';

const at = process.argv.indexOf('--manifest');
const path = at > 0 ? process.argv[at + 1] : 'private_packs/manifest.json';
if (!existsSync(path)) {
    console.log(`No ${path}: a build from this checkout carries no optional content.`);
    process.exit(0);
}
const r = packRights(JSON.parse(readFileSync(path, 'utf8')));
for (const e of r.entries) console.log(`${e.shippable ? 'public ' : 'private'}  ${e.folder}  ${e.licence ?? '(no label, private by default)'}`);
console.log(`${r.entries.length} folders: ${r.publicFolders.length} public, ${r.unlabelled.length} unlabelled.`);
if (r.stale.length) console.log(`Labels with no folder in the manifest: ${r.stale.join(', ')}`);
