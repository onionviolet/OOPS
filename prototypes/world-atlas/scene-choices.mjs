// Read only the already filtered scene projection. A missing decision is not a refusal.
export function recordedOptions(detail = {}) {
    const options = [...(detail.options || [])];
    for (const choice of detail.choices || []) {
        for (const text of new Set([choice.text, ...(choice.alternatives || [])])) {
            if (!text || options.some(o => o.text === text && o.locator === choice.locator)) continue;
            const chosen = text === choice.text;
            options.push({text, needs: [], taken: chosen ? true : null,
                label: chosen ? choice.label : null, locator: choice.locator});
        }
    }
    return options;
}

// A second mention can lack an outcome without contradicting a recorded
// decision. Leave competing decisions and different requirements separate.
export function deskOptions(options) {
    const rows = [...options].sort((a,b)=>Number(b.taken)-Number(a.taken));
    const mentions = new Map();
    for (const row of rows) {
        if (row.taken != null || !row.locator || row.needs?.length) continue;
        const matches = rows.filter(other => other.text === row.text && other.taken != null &&
            other.locator && other.locator !== row.locator);
        if (matches.length === 1) mentions.set(row, matches[0]);
    }
    return rows.filter(row=>!mentions.has(row)).map(row=>({
        row, mentions: rows.filter(other=>mentions.get(other)===row)
    }));
}

export function sceneChoices(scenes, {archive = false, places = new Map(), query = '', untaken = false} = {}) {
    const q = query.trim().toLowerCase();
    return scenes.filter(scene => {
        // Historical LOTM wave and graded-stage identities, separate from lotm1c... manual reads.
        if (archive && !scene.shards?.some(key => /^(?:s[7-9]v|[bw]\d+s\d+)$/.test(key))) return false;
        const options = recordedOptions(scene.detail);
        if (!options.length || (untaken && !options.some(o => o.taken === false))) return false;
        return !q || [scene.id, scene.place, places.get(scene.place), scene.locator, ...(scene.shards || []),
            ...options.flatMap(o => [o.text, o.locator, ...(o.needs || [])])]
            .some(value => value?.toLowerCase().includes(q));
    });
}
