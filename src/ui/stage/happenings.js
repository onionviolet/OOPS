// What a life's own panel tells the picture: the work under way, the Gu it keeps, and an act that has just settled.
// The panel writes, live_stage.js reads. Nothing here is saved, and with nobody listening it is one assignment.
let story = null, listener = null, line = {text: '', error: false}, reader = null;
export const tellStory = next => { story = next; };
export const readStory = () => story;
/** {label, text}: the act's name and the line the game wrote about it, exactly as the panel shows it. */
export const tellDeed = deed => { listener?.(deed); };
export const onDeed = fn => { listener = fn; };
/** The panel's one result line, errors included, whenever it changes: the picture shows the same words and never an older success. */
export const tellLine = (text, error = false) => { line = {text: text || '', error}; reader?.(line); };
export const onLine = fn => { reader = fn; fn(line); };
/** Pure: the facts of a life's panel that a picture can show, or null when no life is under way. */
export function storyOf(view) {
    if (!view?.active) return null;
    const job = view.jobs?.[0], short = id => String(id).split('.').at(-1), done = {}, stock = {};
    for (const [id, n] of Object.entries(view.completions || {})) done[short(id)] = n;
    for (const [id, {count}] of Object.entries(view.stock || {})) stock[short(id)] = count;
    return {job: job?.label || '', act: job?.commandId ? short(job.commandId) : '', progress: job?.duration > 0 ? Math.round((1 - job.remaining / job.duration) * 24) / 24 : 0,
        done, stock, offers: (view.actions || []).map(a => short(a.id)), people: view.present || [], gu: (view.house?.gu || []).filter(g => g.kept && g.alive).map(g => ({name: g.label, hungry: !g.willEat}))};
}
