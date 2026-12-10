// Rights labels for the optional content in private_packs/manifest.json
// (foundation F2, agent default 2026-12-09; docs/audits/FOUNDATIONS_BLANK_SLATE_2026-12-09.md).
// The manifest may carry `rights: {"<pack folder>": "<licence tier>"}` beside
// `packs` and `supplements`; the existing readers ignore the extra key. Tiers
// reuse the world pack vocabulary (MC5-3/MC5-6). A folder with no label counts
// as private, so a later public build carries nothing by accident.
// Pure: reads a parsed manifest, loads and saves nothing.
import {LICENCE_TIERS, REFUSED_LICENCES} from './world_pack_manifest.js';

// Tiers a public build may carry. canon-reference ships because the game
// adapts it (Weibao 12-09: "after all there is a layer of adaptation").
// fanwork-private and private-research stay local; unlabelled stays private.
export const PUBLIC_TIERS = Object.freeze(['original', 'canon-reference', 'srd-cc-by', 'orc']);

const folder = path => typeof path === 'string' && /^[a-z0-9_-]+\/[a-z0-9_.-]+$/i.test(path) ? path.split('/')[0] : null;

export function packRights(manifest) {
    if (!manifest || typeof manifest !== 'object' || manifest.schema !== 1) throw Error('Invalid optional manifest.');
    const rights = manifest.rights ?? {};
    if (typeof rights !== 'object' || Array.isArray(rights)) throw Error('Invalid pack rights.');
    const known = [...LICENCE_TIERS, ...REFUSED_LICENCES];
    for (const [dir, tier] of Object.entries(rights))
        if (!/^[a-z0-9_-]+$/i.test(dir) || !known.includes(tier)) throw Error(`Unknown rights label for ${dir}.`);
    const paths = [...(manifest.packs ?? []), ...(manifest.supplements ?? [])];
    const folders = [...new Set(paths.map(folder).filter(Boolean))].sort();
    const entries = folders.map(dir => {
        const licence = Object.hasOwn(rights, dir) ? rights[dir] : null;
        return {folder: dir, licence, shippable: PUBLIC_TIERS.includes(licence)};
    });
    return {
        entries,
        unlabelled: entries.filter(e => e.licence === null).map(e => e.folder),
        publicFolders: entries.filter(e => e.shippable).map(e => e.folder),
        stale: Object.keys(rights).filter(dir => !folders.includes(dir)).sort(),
    };
}
