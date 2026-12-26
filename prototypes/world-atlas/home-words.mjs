// The words a player would click for a line of talk, from the game's English file.
export async function english() {
    const module = await import('../../locales/english.js');
    const table = module.default ?? Object.values(module).find(value => value && typeof value === 'object') ?? {};
    return key => table[key] ?? key;
}
