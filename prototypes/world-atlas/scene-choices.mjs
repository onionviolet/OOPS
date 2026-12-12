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
